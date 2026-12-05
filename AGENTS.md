# ShopLedger project instructions

## Project at a glance

- ShopLedger is a Node.js and Express point of sale app with inventory, order history, GST invoices, reports, and customer Khata balances.
- `server.js` is the entry point. It serves `public/`, mounts the routers under `/api`, and serves printable invoices at `/orders/:id/invoice`.
- `routes/` handles HTTP requests. `lib/` contains business logic. `config.js` holds shop, tax, coupon, inventory, and port settings; the admin export key must come from `ADMIN_KEY`, never a source literal.
- `data/db.json` is the ignored local application database. `lib/store.js` reads and writes it as a whole JSON file. `data/db.example.json` is the sanitized demo seed for a fresh checkout.
- The browser app is `public/index.html`, `public/js/app.js`, and `public/css/style.css`.
- `README.md` documents local setup, the main features, and the current order, invoice, settlement, and inventory behavior.

## Working in this repository

- Read the relevant route and library modules before changing behavior. Keep changes focused on the requested issue and preserve existing APIs and unrelated behavior.
- Check the current working tree and branch before editing when Git metadata is available. Do not overwrite the user's changes or create commits unless asked.
- Avoid new dependencies unless the task requires them. Do not add or change files outside the requested scope without a clear reason.
- Explain any necessary scope expansion before making it. Do not hardcode credentials or commit secrets.

## Orders, pricing, and GST

- Order creation is handled by `routes/orders.js`. It resolves submitted product IDs against stored products, checks stock, validates coupons, calculates totals, updates Khata/inventory when applicable, appends an audit entry, and saves the database.
- Keep checkout calculations centralized in `lib/pricing.js`. `pricing.computeTotals(items, coupon)` calculates subtotal, coupon discount, post-discount per-line taxable amounts, GST, CGST/SGST, and total.
- `lib/tax.js` resolves an explicit item GST rate or the configured HSN slab from `config.js`, then falls back to the configured default. `lib/coupons.js` normalizes and validates coupon codes and applies minimum-order and maximum-discount rules.
- Invoice calculations in `lib/invoice.js` must agree with checkout for the same order items and coupon. Prefer reusing `pricing.computeTotals` over duplicating tax or discount logic.
- When changing pricing or invoice behavior, cover mixed HSN slabs, coupons with and without caps, no coupon, and relevant empty or invalid inputs.

## Dates, settlements, and inventory

- Stored order dates use `DD/MM/YYYY`; date-picker filters use `YYYY-MM-DD`. `dates.normalizeDateKey` returns a sortable `YYYY-MM-DD` key, and `orders.list` uses it for both filtering and newest-first sorting.
- Settlement logic lives in `ledger.recordSettlement`. Convert accepted numeric strings before arithmetic and reject zero, negative, and non-finite amounts without changing the customer or settlement list.
- `inventory.getSellableStock` is physical stock minus reserved stock. `inventory.check` must permit a quantity equal to sellable stock and reject quantities above it.
- `inventory.reserve` reduces physical stock when an order is placed. On cancellation, `inventory.release` restores the order line quantity using the line's `id`; preserve quote reservations. `orders.cancel` must remain idempotent so repeated cancellation cannot restore stock twice.
- When changing these behaviors, cover exact available stock, above-stock requests, reserved stock, a pending order's stock before/after reserve/cancel, and a duplicate cancellation.

## Tests and local verification

- Tests use Node's built-in `node:test` and `node:assert`; run the suite with `npm test`.
- For regression tests, prefer deterministic in-memory fixtures. Do not make tests depend on or write to `data/db.json`.
- Run the relevant tests first, then the full test suite after a behavior change. Report test results accurately; do not claim tests or manual checks that were not run.
- Install dependencies with `npm ci` when a lockfile is present. Start the app with `npm start`; the default port is 3000 and can be set with `PORT`.
- Routes such as order creation, cancellation, and Khata settlement write `data/db.json`. For manual HTTP testing of write routes, use a temporary copy of the project and its data file. Never use a live or valuable database for test requests.
- Keep setup guidance in `README.md` and these project instructions aligned when commands or supported behavior change.

## Data and security care

- Treat `data/db.json` as user data. Do not reset, reformat, replace, or mutate it to make tests pass. Preserve it unless the user explicitly requests a data change.
- Before publishing to a public remote, inspect `data/db.json` for personal data and `config.js` for credentials. Do not push customer data or secrets; ask for direction if removing or replacing them requires a broader change.
- `lib/store.js` performs synchronous whole-file JSON writes. Be alert to partial-write, concurrent-update, and rollback implications when changing persistence or multi-step order operations.
- Review validation and authorization at the route boundary, especially for quantities, customer IDs, settlements, and admin operations. Do not expose secrets or expand access as part of an unrelated change.
