const productGrid = document.querySelector("#product-grid");
const productsStatus = document.querySelector("#products-status");
const cartItems = document.querySelector("#cart-items");
const cartTotal = document.querySelector("#cart-total");
const bagCount = document.querySelector("#bag-count");
const checkoutForm = document.querySelector("#checkout-form");
const orderStatus = document.querySelector("#order-status");

const products = new Map();
const cart = new Map();
let orderInProgress = false;
const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
});

document.querySelector("#year").textContent = new Date().getFullYear();

function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

async function requestJson(url, options) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || "Something went wrong. Please try again.");
    }
    return data;
}

function renderProducts(items) {
    productGrid.replaceChildren();

    items.forEach((product) => {
        products.set(product.id, product);

        const card = makeElement("article", "product-card");
        card.dataset.productId = product.id;
        const art = makeElement("div", "product-art");
        art.style.backgroundColor = product.color;
        art.setAttribute("aria-hidden", "true");
        art.append(makeElement("span", "", product.emoji));

        const details = makeElement("div", "product-details");
        details.append(makeElement("p", "product-category", product.category));

        const titleRow = makeElement("div", "product-title-row");
        titleRow.append(
            makeElement("h3", "", product.name),
            makeElement("span", "product-price", money.format(product.price))
        );

        const description = makeElement("p", "product-description", product.description);
        const quantity = cart.get(product.id) || 0;
        const addButton = makeElement(
            "button",
            "add-button",
            quantity >= 10 ? "Limit reached" : "Add to bag"
        );
        addButton.type = "button";
        addButton.disabled = orderInProgress || quantity >= 10;
        addButton.addEventListener("click", () => {
            if (orderInProgress) return;
            if ((cart.get(product.id) || 0) >= 10) {
                orderStatus.textContent = "You can add up to 10 of each item.";
                return;
            }
            cart.set(product.id, (cart.get(product.id) || 0) + 1);
            orderStatus.textContent = "";
            updateProductButtons();
            renderCart();
        });

        details.append(titleRow, description, addButton);
        card.append(art, details);
        productGrid.append(card);
    });

    productsStatus.textContent = "";
}

function updateProductButtons() {
    productGrid.querySelectorAll(".product-card").forEach((card) => {
        const quantity = cart.get(card.dataset.productId) || 0;
        const button = card.querySelector(".add-button");
        button.disabled = orderInProgress || quantity >= 10;
        button.textContent = quantity >= 10 ? "Limit reached" : "Add to bag";
    });
}

function renderCart() {
    cartItems.replaceChildren();
    let itemCount = 0;
    let total = 0;

    cart.forEach((quantity, id) => {
        const product = products.get(id);
        if (!product) return;

        itemCount += quantity;
        total += product.price * quantity;

        const row = makeElement("article", "cart-item");
        const art = makeElement("div", "cart-item-art", product.emoji);
        art.style.backgroundColor = product.color;
        art.setAttribute("aria-hidden", "true");

        const details = makeElement("div");
        details.append(
            makeElement("h3", "", product.name),
            makeElement("p", "", `${money.format(product.price)} each`)
        );

        const controls = makeElement("div", "cart-item-controls");
        const decrease = makeElement("button", "quantity-button", "−");
        decrease.type = "button";
        decrease.disabled = orderInProgress;
        decrease.setAttribute("aria-label", `Remove one ${product.name}`);
        decrease.addEventListener("click", () => {
            if (orderInProgress) return;
            if (quantity <= 1) cart.delete(id);
            else cart.set(id, quantity - 1);
            updateProductButtons();
            renderCart();
        });

        const quantityLabel = makeElement("span", "", String(quantity));
        const increase = makeElement("button", "quantity-button", "+");
        increase.type = "button";
        increase.disabled = orderInProgress || quantity >= 10;
        increase.setAttribute("aria-label", `Add one ${product.name}`);
        increase.addEventListener("click", () => {
            if (orderInProgress || quantity >= 10) return;
            cart.set(id, quantity + 1);
            updateProductButtons();
            renderCart();
        });

        const remove = makeElement("button", "remove-button", "Remove");
        remove.type = "button";
        remove.disabled = orderInProgress;
        remove.addEventListener("click", () => {
            if (orderInProgress) return;
            cart.delete(id);
            updateProductButtons();
            renderCart();
        });

        controls.append(decrease, quantityLabel, increase, remove);
        row.append(art, details, controls);
        cartItems.append(row);
    });

    if (cart.size === 0) {
        cartItems.append(makeElement(
            "p",
            "empty-bag",
            "Your bag is taking a little breather. Add something lovely above."
        ));
    }

    bagCount.textContent = String(itemCount);
    cartTotal.textContent = money.format(total);
}

checkoutForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    orderStatus.textContent = "";

    if (cart.size === 0) {
        orderStatus.textContent = "Add something to your bag before placing an order.";
        return;
    }

    const submitButton = checkoutForm.querySelector('button[type="submit"]');
    orderInProgress = true;
    submitButton.disabled = true;
    submitButton.textContent = "Placing your order...";
    updateProductButtons();
    renderCart();

    try {
        const order = await requestJson("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: checkoutForm.elements.name.value.trim(),
                email: checkoutForm.elements.email.value.trim(),
                items: Array.from(cart, ([id, quantity]) => ({ id, quantity }))
            })
        });

        cart.clear();
        checkoutForm.reset();
        renderCart();
        orderStatus.textContent = `Thanks! Your demo order ${order.orderId} is confirmed.`;
    } catch (error) {
        orderStatus.textContent = error.message;
    } finally {
        orderInProgress = false;
        submitButton.disabled = false;
        submitButton.innerHTML = 'Place demo order <span aria-hidden="true">→</span>';
        updateProductButtons();
        renderCart();
    }
});

async function loadProducts() {
    try {
        const data = await requestJson("/api/products");
        renderProducts(data.products);
    } catch (error) {
        productsStatus.textContent = error.message;
    }
}

renderCart();
loadProducts();
