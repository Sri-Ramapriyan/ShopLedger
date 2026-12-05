# ShopLedger

ShopLedger is a small Node.js and Express point of sale app for product sales, inventory, customer Khata balances, GST invoices, and sales reports. The browser interface is in `public/`; API routes are in `routes/`; business logic is in `lib/`.

![ShopLedger architecture](docs/architecture.svg)

## Requirements

- Node.js 18 or newer
- npm 8 or newer (the lockfile uses lockfile version 3)

## Run locally

```powershell
npm ci
```

On a fresh clone, create the local database from the sanitized example before running tests or starting the app:

```powershell
Copy-Item data/db.example.json data/db.json
```

Do not run that command over an existing `data/db.json`; it contains local application data.

Then run the tests and start the server:

```powershell
npm test
npm start
```

Open <http://localhost:3000>. Set `PORT` to use a different port, for example:

```powershell
$env:PORT = '3001'
npm start
```

The app reads and writes `data/db.json`. Order creation, cancellation, and Khata settlement update this file. Use a disposable copy of the project when manually testing those write routes.

The admin export endpoint is disabled unless `ADMIN_KEY` is set in the process environment. For example, in PowerShell, set a private value with `$env:ADMIN_KEY = 'your-private-key'` before starting the app. Do not put that value in source control.

## Main features

- Product catalog with stock and reserved-quantity display.
- Order creation with coupon validation, GST calculation, and cash/UPI/Khata payment modes.
- Customer credit balances and settlement history.
- Order register, dashboard reports, and GST reconciliation.
- Printable invoices at `/orders/:id/invoice`.

## Order and tax calculations

Checkout totals are calculated by `lib/pricing.js`. Coupon discounts are calculated from the pre-tax subtotal, capped according to `config.js`, and apportioned across order lines. GST is calculated per line using the configured HSN slab, with the configured default rate as fallback.

Invoice calculations in `lib/invoice.js` reuse checkout pricing so invoice subtotal, discount, GST, and total match the billed order.

Order history normalizes stored `DD/MM/YYYY` dates and date-picker `YYYY-MM-DD` values into sortable calendar keys. Khata settlement amounts are converted to numbers and must be positive and finite. Inventory allows purchase of the exact remaining sellable quantity, and cancelling an order restores its stock once.

## Tests

Run the complete test suite with:

```powershell
node --test
```

Tests use Node's built-in test runner and assertion library. Regression tests for orders, invoices, and inventory are in `test/`.

## Data and publishing

`data/db.json` is the local JSON database and is ignored by Git. It may contain customer names, contact details, balances, orders, and audit entries; never publish real data. `data/db.example.json` contains only synthetic demo records. Credentials belong in environment variables, never in source files.
