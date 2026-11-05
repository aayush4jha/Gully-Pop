# GULLY POP store

The online store for GULLY POP: roasted makhana from Darbhanga, Bihar. One Node.js process serves the storefront (`public/`), a JSON API, Razorpay payments and a small admin dashboard.

- No dependencies. Needs Node.js 18 or newer and nothing else (no `npm install`).
- Prices, products and store settings live in two JSON files you can edit by hand.
- Orders are saved as one JSON file each. There is no database to run.

## Run it locally

```bash
cd website
cp .env.example .env        # optional: set ADMIN_TOKEN, Razorpay test keys
node server.js              # or: npm start
```

Open http://localhost:3000 for the store and http://localhost:3000/admin for the admin. With no Razorpay keys and `"demo": true` in `data/config.json`, checkout shows a simulated payment step, so you can try the whole flow without a payment account.

Run the tests (they use temporary folders and never touch `data/`):

```bash
npm test                    # same as: node --test test/
```

## Project layout

```
server.js            HTTP server: static files, API, security headers, rate limits
lib/pricing.js       quote(): every rupee the store charges is computed here
lib/store.js         saves orders, subscribers and messages to disk
lib/validate.js      checkout / contact validation, the 36 states and union territories
data/products.json   products, variants, prices, Build Your Box  (you edit this)
data/config.json     shipping, COD, coupons, contact and legal details  (you edit this)
data/orders/         one file per order, created by the server
public/              storefront, plus admin.html, js/admin.js, css/admin.css
test/                node:test suite
```

## Changing prices, products and settings

Edit `data/products.json` or `data/config.json` and save. The server checks the files on every request and picks up changes without a restart. If you save broken JSON, the server keeps using the last good version and prints the error in its log, so check the log after editing. Keys starting with `_` (like `_note`) are comments and are never sent to browsers.

**products.json**

- Each product has `variants` with `price` and `mrp` in whole rupees, and `packs` (packs in that variant).
- Set `"inStock": false` on a product (or a single variant) to stop it being sold. It still shows, marked out of stock.
- `buildBox.sizes` sets the Build Your Box sizes and the price per pack; `buildBox.eligible` lists which flavours can go in it.

**config.json**

| Key | Meaning |
| --- | --- |
| `demo` | `true` shows the preview banner and allows simulated payments when Razorpay isn't configured. Set to `false` before launch. |
| `freeShippingThreshold`, `shippingFee` | Shipping is free when the subtotal after discount is at least the threshold, otherwise `shippingFee`. |
| `cod.enabled`, `cod.fee`, `cod.maxOrderTotal` | Cash on delivery. The maximum is checked against the COD order's total, including the COD fee. |
| `coupons` | Codes (case-insensitive). `type` is `percent` or `flat`, `value`, `minSubtotal`, `label`. Optional: `maxDiscount` (cap for percent codes), `expiresAt` (ISO date), `active: false`. Codes are never sent to the browser. |
| `maxQtyPerLine` | Most of one item a customer can order in one go (default 20). |
| `blockedPincodePrefixes` | Pincode prefixes you can't deliver to, such as `["744", "682559"]`. |
| `dispatchDays`, `deliveryDays`, `contact`, `legal` | Shown on the site (footer, policies, order pages). |

The server always recalculates prices itself. Whatever price a browser sends is ignored.

## Payments

What happens at checkout depends on the server's environment and on `config.json`:

| Setup | `payments` in `/api/config` | Online checkout |
| --- | --- | --- |
| `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` set | `online: true, provider: "razorpay", demo: false` | Real Razorpay checkout. `demo` in config.json is ignored for payments. |
| No keys, `"demo": true` | `online: false, demo: true` | Simulated payment (button that marks the order paid). For previews only. |
| No keys, `"demo": false` | `online: false, demo: false` | Online payment is refused; cash on delivery only. |

Cash on delivery works in every mode while `cod.enabled` is `true`.

How an online order gets paid:

1. `POST /api/orders` saves the order as `pending_payment` and creates a Razorpay order for the exact total.
2. The storefront opens Razorpay Checkout. When the customer pays, it sends the result to `POST /api/orders/:id/verify`; the server checks Razorpay's signature and marks the order `paid`.
3. Razorpay also calls the webhook. If the customer closes the tab before step 2 finishes, the webhook still marks the order paid. Both paths are safe to repeat.

If Razorpay can't be reached when the order is placed, the customer sees an error, the order is marked `payment_failed`, and nothing is charged.

### Setting up Razorpay

1. Create a Razorpay account and finish KYC (needed for live mode).
2. In **Account & Settings > API Keys**, generate keys. Put them in `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Start with test keys (`rzp_test_...`).
3. In **Webhooks**, add `https://<your-domain>/api/razorpay/webhook` with the events `payment.captured` and `order.paid` (add `payment.failed` if you want failed attempts noted on the order). Choose a secret and set the same value as `RAZORPAY_WEBHOOK_SECRET`.
4. Make sure payments are captured automatically (Razorpay's capture settings), otherwise payments stay "authorized".
5. In test mode, pay with Razorpay's test cards or the test UPI ID `success@razorpay`, then check the order in the admin and the webhook delivery log in the Razorpay dashboard.
6. For launch, repeat steps 2 and 3 in **live mode**. Live mode has its own keys and its own webhook.

Webhooks need a public HTTPS URL, so they can't reach `localhost`. Locally, the verify step alone is enough to mark orders paid.

## Admin

Set `ADMIN_TOKEN` to a long random string:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Then open `/admin` and paste the token. It is kept only for that browser tab (sessionStorage). Without `ADMIN_TOKEN` every admin endpoint answers 503.

The dashboard shows order counts, paid revenue and today's orders; lets you filter and search orders (by ID, name, phone or email); and opens any order to see the address, items, totals, payment details and timeline. From there you can change the status, add the courier and tracking ID, and add a note. Notes are internal unless you tick "Show this note to the customer", in which case they appear on the public tracking page. **Export CSV** downloads the current filter as an Excel-friendly file. The Subscribers and Messages tabs list newsletter signups and contact-form messages.

Statuses: `pending_payment`, `payment_failed`, `confirmed` (COD placed), `paid`, `packed`, `shipped`, `delivered`, `cancelled`, `refunded`. Marking a COD order `delivered` records the cash as collected. "Paid revenue" counts orders with a recorded payment that are not cancelled or refunded.

## Where data is stored

Everything goes under `DATA_DIR` (default `website/data/`):

- `orders/<order-id>.json`: one file per order. Writes go to a temp file first, then get renamed, so a crash can't leave half an order.
- `subscribers.jsonl`: one line per newsletter signup.
- `messages.jsonl`: one line per contact-form message.

These files contain customers' personal data. They are git-ignored, so keep them out of version control and back them up (copying the folder is enough). Run **one** server process per data folder.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on. |
| `HOST` | all interfaces | Interface to bind, e.g. `127.0.0.1` behind nginx. |
| `ADMIN_TOKEN` | unset | Enables the admin. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | unset | Enable Razorpay. |
| `RAZORPAY_WEBHOOK_SECRET` | unset | Enables `/api/razorpay/webhook`. |
| `DATA_DIR` | `./data` | Orders, subscribers, messages. |
| `CATALOG_DIR` | `./data` | Where `products.json` and `config.json` are read from. |
| `PUBLIC_DIR` | `./public` | Static files. |
| `TRUST_PROXY` | `0` | Number of proxies in front of the app (use `1` on Render, Railway or behind nginx). |
| `RATE_LIMIT_ORDERS`, `RATE_LIMIT_QUOTE`, `RATE_LIMIT_TRACK`, `RATE_LIMIT_POST` | `10`, `120`, `20`, `60` | Per-IP requests per minute for placing orders, quotes, tracking, and every other public POST. `0` means unlimited. The webhook and admin calls aren't limited (admin has its own lockout after 20 wrong tokens a minute). |
| `LOG` | on | `0` turns off request logging. |

A `.env` file next to `server.js` is loaded at startup if present.

## Deploying

The app is a single long-running Node process that writes to its own disk. Any host that runs `node server.js` and gives you a **persistent** disk works. Put it behind HTTPS.

### Render

1. New **Web Service** from the repo. Root directory: `website`. Build command: leave empty (or `echo ok`). Start command: `node server.js`.
2. Add a **persistent disk** (for example mounted at `/var/data`) and set `DATA_DIR=/var/data`. Without a disk, every deploy or restart wipes your orders. Disks need a paid instance type.
3. Set the environment variables: `ADMIN_TOKEN`, the Razorpay ones, and `TRUST_PROXY=1`. Render provides `PORT`.
4. Health check path: `/api/health`.
5. Add your custom domain. Render issues the HTTPS certificate.

### Railway

Create a service from the repo with root `website` and start command `node server.js`. Attach a **volume** and point `DATA_DIR` at its mount path. Set the same variables as above, including `TRUST_PROXY=1`.

### VPS behind nginx

```ini
# /etc/systemd/system/gullypop.service
[Unit]
Description=GULLY POP store
After=network.target

[Service]
WorkingDirectory=/srv/gullypop/website
ExecStart=/usr/bin/node server.js
Environment=HOST=127.0.0.1 PORT=3000 TRUST_PROXY=1 DATA_DIR=/srv/gullypop/data
# Secrets (ADMIN_TOKEN, Razorpay keys) go in /srv/gullypop/website/.env, which the app loads itself.
User=gullypop
Restart=always

[Install]
WantedBy=multi-user.target
```

```nginx
server {
  server_name gullypop.in www.gullypop.in;
  client_max_body_size 64k;
  gzip on;
  gzip_types text/css application/javascript text/javascript application/json image/svg+xml;
  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

Get a certificate with `certbot --nginx`, then `systemctl enable --now gullypop`. Logs: `journalctl -u gullypop -f`. Back up `/srv/gullypop/data` (for example a nightly `tar` or `rsync` to another machine).

## Pre-launch checklist

- [ ] `data/config.json`: `"demo": false`.
- [ ] `data/products.json`: real prices, MRPs and pack weights; ingredients, allergens, nutrition and shelf life from the manufacturer. No `[placeholder]` text left anywhere.
- [ ] `data/config.json`: real contact email, phone and registered address; `dispatchDays` and `deliveryDays` without brackets.
- [ ] Legal details: company legal name, **FSSAI licence number** and **GSTIN** in `legal`. Packaging labels match what the site says.
- [ ] Legal pages reviewed: privacy, terms, shipping, and returns/refunds. Razorpay checks these, and a contact page, when activating your account.
- [ ] Prices on the site are final, GST-inclusive prices. This app doesn't produce GST invoices, so issue those from your accounting or invoicing tool.
- [ ] Razorpay: account activated, **live** keys set, **live-mode** webhook created with `RAZORPAY_WEBHOOK_SECRET`, automatic capture on. Place one real order, then refund it from the Razorpay dashboard.
- [ ] `ADMIN_TOKEN` set to a long random value and stored somewhere safe.
- [ ] HTTPS on the real domain (and `http://` redirects to `https://`).
- [ ] `DATA_DIR` on a persistent disk, with backups.
- [ ] `TRUST_PROXY=1` when behind Render, Railway or nginx.
- [ ] Coupons, COD limits and blocked pincodes match what your courier actually serves.
- [ ] End-to-end test on the live site: a COD order, an online order, the webhook delivery (Razorpay dashboard), status updates in the admin, and the tracking page.
- [ ] `npm test` passes.

## API reference

All responses are JSON. Errors look like `{ "error": "code", "message": "Human readable" }`, and validation errors add `fields`, for example `{ "error": "validation", "message": "...", "fields": { "customer.phone": "Enter a 10-digit mobile number" } }`.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | `{ ok: true }` |
| GET | `/api/config` | Public settings and `payments` mode. Never includes coupon codes or secrets. |
| GET | `/api/products` | `{ products, buildBox }` |
| POST | `/api/quote` | `{ items, coupon?, pincode?, paymentMethod? }` returns lines, totals, coupon, shipping, COD fee, pincode check, errors. |
| POST | `/api/orders` | Places an order. 201 `{ orderId, accessKey, status, total, payment }`. |
| GET | `/api/orders/:id?k=<accessKey>` | The order for its confirmation page. |
| POST | `/api/orders/:id/verify` | Razorpay Checkout result: `{ accessKey, razorpay_order_id, razorpay_payment_id, razorpay_signature }`. |
| POST | `/api/orders/:id/demo-pay` | `{ accessKey }`. Demo mode only. |
| POST | `/api/razorpay/webhook` | Razorpay only (signed). |
| POST | `/api/track` | `{ orderId, phone }`; status and timeline only, no address. |
| POST | `/api/subscribe` | `{ email }` |
| POST | `/api/contact` | `{ name, email, phone?, topic, message }`; topic is `order`, `wholesale`, `collab` or `other`. |
| GET | `/api/admin/orders?status=&q=` | Bearer token. Newest first. |
| GET / PATCH | `/api/admin/orders/:id` | PATCH `{ status?, courier?, trackingId?, note?, internal? }` |
| GET | `/api/admin/orders.csv?status=&q=` | CSV export. |
| GET | `/api/admin/subscribers`, `/api/admin/messages`, `/api/admin/stats` | Bearer token. |

POST bodies are limited to 32 KB. Public POSTs are rate-limited per IP (see the environment variables). `/api/subscribe` and `/api/contact` accept an optional `_hp` field for a hidden honeypot input: if it's filled in, the server answers `{ ok: true }` and stores nothing.
