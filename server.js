const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const port = Number(process.env.PORT) || 3000;
const root = __dirname;
const products = [
    {
        id: "weekend-tote",
        name: "The Weekend Tote",
        category: "Everyday carry",
        description: "Room for the little things and the just-in-case things.",
        price: 34,
        emoji: "👜",
        color: "#e8d7be"
    },
    {
        id: "slow-morning-mug",
        name: "Slow Morning Mug",
        category: "For your rituals",
        description: "A favorite-sized ceramic mug for slower starts.",
        price: 22,
        emoji: "☕",
        color: "#d8e2d2"
    },
    {
        id: "sunny-side-cap",
        name: "Sunny Side Cap",
        category: "Out and about",
        description: "Easy shade for long walks and open windows.",
        price: 28,
        emoji: "🧢",
        color: "#ead4c7"
    },
    {
        id: "little-break-candle",
        name: "Little Break Candle",
        category: "At home",
        description: "A soft, fresh scent to make the room feel like yours.",
        price: 26,
        emoji: "🕯️",
        color: "#e6e2ca"
    }
];
const productById = new Map(products.map((product) => [product.id, product]));
const orders = new Map();
const publicFiles = new Map([
    ["/", ["index.html", "text/html; charset=utf-8"]],
    ["/index.css", ["index.css", "text/css; charset=utf-8"]],
    ["/app.js", ["app.js", "text/javascript; charset=utf-8"]]
]);

function sendJson(response, statusCode, data) {
    response.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
    });
    response.end(JSON.stringify(data));
}

function makeError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

async function readJsonBody(request) {
    const chunks = [];
    let size = 0;

    for await (const chunk of request) {
        size += chunk.length;
        if (size > 16 * 1024) {
            throw makeError("Request body is too large.", 413);
        }
        chunks.push(chunk);
    }

    try {
        return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        throw makeError("Request body must be valid JSON.", 400);
    }
}

function createOrder(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw makeError("Please provide your details and items.", 400);
    }

    const name = typeof payload.name === "string" ? payload.name.trim() : "";
    const email = typeof payload.email === "string" ? payload.email.trim() : "";
    if (name.length < 1 || name.length > 80) {
        throw makeError("Enter a name between 1 and 80 characters.", 400);
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw makeError("Enter a valid email address.", 400);
    }
    if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 20) {
        throw makeError("Add between 1 and 20 items to your order.", 400);
    }

    const quantities = new Map();
    for (const item of payload.items) {
        if (!item || typeof item.id !== "string" || !productById.has(item.id)) {
            throw makeError("One of the selected products is not available.", 400);
        }
        if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
            throw makeError("Each item quantity must be between 1 and 10.", 400);
        }

        const quantity = (quantities.get(item.id) || 0) + item.quantity;
        if (quantity > 10) {
            throw makeError("You can order up to 10 of each item.", 400);
        }
        quantities.set(item.id, quantity);
    }

    const items = Array.from(quantities, ([id, quantity]) => {
        const product = productById.get(id);
        return {
            id,
            name: product.name,
            quantity,
            unitPrice: product.price
        };
    });
    const totalCents = items.reduce(
        (sum, item) => sum + Math.round(item.unitPrice * 100) * item.quantity,
        0
    );
    const order = {
        orderId: randomUUID(),
        name,
        email,
        items,
        total: totalCents / 100,
        createdAt: new Date().toISOString()
    };

    orders.set(order.orderId, order);
    return order;
}

async function handleRequest(request, response) {
    const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

    if (url.pathname === "/api/products") {
        if (request.method !== "GET") {
            sendJson(response, 405, { error: "Use GET to load products." });
            return;
        }
        sendJson(response, 200, { products });
        return;
    }

    if (url.pathname === "/api/orders") {
        if (request.method !== "POST") {
            sendJson(response, 405, { error: "Use POST to place an order." });
            return;
        }
        const order = createOrder(await readJsonBody(request));
        sendJson(response, 201, {
            orderId: order.orderId,
            total: order.total,
            message: "Your demo order has been placed."
        });
        return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
        sendJson(response, 405, { error: "Method not allowed." });
        return;
    }

    const file = publicFiles.get(url.pathname);
    if (!file) {
        sendJson(response, 404, { error: "Page not found." });
        return;
    }

    const [fileName, contentType] = file;
    const contents = await fs.promises.readFile(path.join(root, fileName));
    response.writeHead(200, {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff"
    });
    response.end(request.method === "HEAD" ? undefined : contents);
}

const server = http.createServer((request, response) => {
    handleRequest(request, response).catch((error) => {
        if (error.statusCode) {
            sendJson(response, error.statusCode, { error: error.message });
            return;
        }

        console.error("Request failed:", error);
        sendJson(response, 500, { error: "The server could not complete your request." });
    });
});

server.listen(port, () => {
    console.log(`Good Goods is running at http://localhost:${port}`);
});
