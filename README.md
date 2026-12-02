# Good Goods

A small, example ecommerce storefront with a browser frontend and a Node.js backend. Product cards are loaded from the backend, and the demo checkout posts order details back to it.

## Run locally

1. Install [Node.js](https://nodejs.org/) if it is not already installed.
2. From this folder, start the server:
   - **Windows PowerShell:** `npm.cmd start`
   - **Command Prompt, macOS, or Linux:** `npm start`
3. Open `http://localhost:3000`.

No third-party packages are required. Set the `PORT` environment variable to use a different port.

## What is included

- Responsive product catalog loaded from `GET /api/products`
- Shopping bag with quantity controls and a live subtotal
- Demo checkout submitted to `POST /api/orders`
- Server-side input checks and total calculation

This is a learning example, not a production checkout. Orders are kept in memory and disappear when the server restarts. It does not process payments or save customer details to a database.
