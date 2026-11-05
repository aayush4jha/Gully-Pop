# GULLY POP store

The online store for GULLY POP: roasted makhana from Darbhanga, Bihar. One Node.js process serves the storefront (`public/`), a JSON API, Razorpay payments and an admin dashboard at `/admin`.

- **No npm dependencies.** Node.js 22.13 or newer (`.nvmrc` pins 22). Storage is the SQLite database built into Node (`node:sqlite`), nothing to install.
- **One database file**, `DATA_DIR/gullypop.db`, holds orders, products, prices, settings, coupons, subscribers, messages, admin accounts and the audit log.
- **Customer data is encrypted at rest** (AES-256-GCM) with a key you keep (`DATA_KEY`).
- **Automatic daily backups**, kept for 14 days.

Contents: [Run it locally](#run-it-locally) · [First run: owner account](#first-run-create-the-owner-account) · [Daily operations](#daily-operations) · [Where data lives](#where-data-lives) · [Backups and restore](#backups-and-restore) · [Encryption key](#the-encryption-key-data_key) · [Payments](#payments) · [Security](#security-model) · [Environment variables](#environment-variables) · [Deploying](#deploying) · [Go-live checklist](#go-live-checklist) · [Troubleshooting](#troubleshooting) · [API](#api-reference)

## Run it locally

```bash
cd website
nvm use              # Node 22 (or any Node >= 22.13)
cp .env.example .env # optional; see "Environment variables"
npm run dev          # restarts on file changes; or: npm start
npm test             # temp folders only; never touches data/
```

Open http://localhost:3000 for the store and http://localhost:3000/admin for the dashboard.

In development, if `.env` has no `DATA_KEY` and there is no database yet, the server generates one into `.env` and prints a warning. Back that key up if the local data matters. In production (`NODE_ENV=production`) the server refuses to start without `DATA_KEY`.

## First run: create the owner account

There are no passwords or tokens in the code or config. The first admin account is created like this:

1. **Start the server.** While no admin exists, it prints a box like this in its log:

   ```
   ========================================================================
     FIRST-RUN SETUP: no admin account exists yet.

     1. Open /admin on this site (for example http://localhost:3000/admin)
     2. Enter this one-time setup code:   K7QPM-ZX4RB
     3. Create the owner account (name, email, password)

     The code works once and expires at 2026-11-05T10:30:00.000Z (60 minutes).
     Restart the server for a new code, or run: npm run admin:create
   ========================================================================
   ```

   On Render or Railway the log is on the service's **Logs** page; on a VPS, `journalctl -u gullypop -f`.
2. **Open `/admin`.** You'll see **Create the first admin account**.
3. **Type the setup code** (dashes and case don't matter), your name, email and a password twice. The rules are shown on the form: at least 12 characters, not your email name, not a common password or the store name. A few random words work well.
4. Click **Create owner account**. You're signed in as the store **owner**.

The code works only once, expires after 60 minutes, and is disabled after 10 wrong tries. A restart prints a fresh code while no admin exists. Only a hash of the code is kept, in memory.

Prefer the terminal? On the server run `npm run admin:create` (prompts for email, name and a hidden password; add `-- --staff` for a staff account).

**Forgot the password?** Someone with server access runs `npm run admin:reset-password`. It sets a new password, unlocks the account and signs out all of its sessions.

## Daily operations

Everything happens in `/admin`. Owners see every tab; **staff** see Orders, Subscribers, Messages and Account.

| Tab | What you do there |
| --- | --- |
| **Orders** | Search by order ID, exact phone number, exact email, or name. Click an order to see the address, items, totals, payment and timeline. Change the status (`confirmed` → `packed` → `shipped` → `delivered`), add courier and tracking ID, and add notes. Notes are internal unless you tick "Show this note to the customer". **Export CSV** downloads the current filter (Excel-friendly). |
| **Products** | Edit name, short text, badge, and under *More details* the tagline, description, ingredients, allergens, shelf life and highlights; *In stock* and *Visible in the shop*, and each pack size's label, weight, packs, price and MRP. Add or remove pack sizes. Edit Build Your Box sizes, price per pack and allowed flavours. Changes are live immediately. A product with orders can't be deleted, only hidden; hidden products disappear from the shop and checkout. |
| **Coupons** | Add or edit codes: percent or flat, minimum order, optional max discount, optional expiry date, and optional maximum uses (counted when an order is placed, inside the same database transaction, so the limit holds even with simultaneous orders). Switch off with *Active*. |
| **Settings** | Free-shipping threshold, shipping fee, cash on delivery (on/off, fee, maximum), dispatch and delivery text, contact details, legal details (company name, FSSAI, GSTIN, registered address), max quantity per item, blocked pincodes, and demo mode (development only). |
| **Subscribers / Messages** | Newsletter signups (with "Copy all emails") and contact-form messages. |
| **Account** | Change your name or email (needs your current password), change your password (signs out all other devices), see signed-in devices and sign them out. |
| **Admins** | Owners add staff or owners (with a temporary password they change under Account), change roles, unlock locked accounts, remove admins. The last owner can't be removed or demoted. |
| **Audit log** | Every sign-in (including failures), and every change made in the admin: who, what, when, from which IP. Passwords are never logged. |

Order statuses: `pending_payment`, `payment_failed`, `confirmed` (COD placed), `paid`, `packed`, `shipped`, `delivered`, `cancelled`, `refunded`. Marking a COD order `delivered` records the cash as collected. "Paid revenue" counts orders with a recorded payment that aren't cancelled or refunded.

Sessions end after 2 hours without activity, and after 12 hours in any case. After 5 wrong passwords an account is locked for 15 minutes; one network (IP) gets 20 sign-in attempts per 15 minutes.

## Where data lives

```
DATA_DIR/                    (default website/data; on a host, a persistent disk)
  gullypop.db                the database: the source of truth
  gullypop.db-wal, -shm      SQLite's write-ahead log; part of the database while the server runs
  backups/                   automatic and manual backups
data/products.json           first-run SEED for products and Build Your Box
data/config.json             first-run SEED for settings and coupons
```

**The JSON files are only seeds.** On the very first start they're copied into the database; after that the database is the source of truth and edits happen in `/admin`. Editing the JSON files later changes nothing by itself. If you do edit product copy or prices in `products.json` (for example in a pull request), apply it with `npm run catalog:import`. It takes a backup, updates every product in the file (keeping whether each is visible), adds new ones and replaces Build Your Box. Admin edits to those products are overwritten, and orders, settings and coupons aren't touched.

**Old file-based data.** Earlier versions saved orders as `DATA_DIR/orders/*.json` plus `subscribers.jsonl` and `messages.jsonl`. On first start these are imported into the database (encrypted), customers' old order links keep working, and a `.migrated` marker is written next to them. Importing is idempotent. The original files are kept but hold **plaintext** customer data: once you've checked the orders in `/admin` and have a backup, delete `DATA_DIR/orders/*.json` and the `.jsonl` files.

Run **one** server process per `DATA_DIR`. SQLite is perfect for one shop on one server; it doesn't fit running several copies behind a load balancer.

## Backups and restore

- **Automatic:** a backup is written at startup if the newest one is more than 24 hours old, then checked hourly, so about one a day. The newest `BACKUP_KEEP` (default 14) are kept.
- **Manual:** `npm run backup` (safe while the store is running).
- Files are `DATA_DIR/backups/gullypop-YYYYMMDD-HHMM.db` (India time). Each is a complete, consistent database made with SQLite's `VACUUM INTO`. Migrations and key rotations also leave `pre-migration-*` / `pre-rotation-*` copies.

**Copy backups off the server.** A disk can fail or a host account can be lost. For example, from your own computer or another server, daily:

```bash
rsync -a user@your-server:/srv/gullypop/data/backups/ ~/gullypop-backups/
```

On Render or Railway, use the provider's disk/volume snapshots too, and download a backup now and then (Render: Shell tab; Railway: `railway run`), or have a cron job upload `backups/` to object storage. Customer data inside backups is encrypted, so they're safe to store elsewhere, but **they are useless without `DATA_KEY`.** Keep the key in a password manager, separately from the backups.

**Restore:**

1. Stop the server.
2. Move the current files aside: `mv data/gullypop.db data/gullypop.db.old; mv data/gullypop.db-wal data/gullypop.db-wal.old 2>/dev/null; rm -f data/gullypop.db-shm`
3. Copy the backup in: `cp data/backups/gullypop-20261105-0300.db data/gullypop.db`
4. Start the server with the `DATA_KEY` that was in use when the backup was taken. If the key doesn't match, the server refuses to start rather than writing with the wrong key.

Test a restore once before launch, on your own computer.

## The encryption key (DATA_KEY)

`DATA_KEY` is 32 random bytes (base64). Create one with `npm run gen-key`. It encrypts customer names, phones, emails, addresses and notes, plus subscriber emails and contact messages (AES-256-GCM; every value has its own random IV and is bound to its row). It also derives, via HKDF, a separate key for **blind indexes**: HMACs of the normalised phone and lowercased email that let the store look up orders by exact phone/email (tracking page, admin search, subscriber de-duplication) without storing them in plaintext.

- **Back it up** in a password manager now. Lose it and the customer data, including every backup, is unreadable. There is no recovery.
- The server checks the key against the database at startup and refuses to start on a mismatch.
- Admin emails and password hashes aren't encrypted (they aren't customer data and are needed for sign-in). Order amounts, products and statuses are stored in plain form so the dashboard and stats work.

### Rotating DATA_KEY

Do this if the key may have leaked, or as routine hygiene:

1. `npm run gen-key` and note the new key.
2. Set `DATA_KEY=<new key>` and `DATA_KEY_OLD=<current key>`, then restart. The server reads both, and new data uses the new key.
3. `npm run rotate-key`. It takes a backup first, then re-encrypts everything and rebuilds the blind indexes with the new key. It's quick for a small store; run it at a quiet time.
4. Remove `DATA_KEY_OLD` and restart. Keep the old key with any backups taken before the rotation, since only it can read them.

## Payments

| Setup | `payments` in `/api/config` | Online checkout |
| --- | --- | --- |
| `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` set | `online: true, provider: "razorpay"` | Real Razorpay checkout |
| No keys, demo mode on (development only) | `online: false, demo: true` | Simulated payment, for previews |
| No keys, production or demo off | `online: false, demo: false` | Refused; cash on delivery only |

In production demo payments are always off, whatever the setting says. How an online order gets paid:

1. The order is saved as `pending_payment` and a Razorpay order is created for the exact total.
2. The browser sends the checkout result to `/api/orders/:id/verify`; the server checks Razorpay's signature (HMAC-SHA256) and marks the order `paid`.
3. Razorpay's webhook also marks it paid, which covers customers who close the tab. Both paths are idempotent.

If Razorpay can't be reached, the customer sees an error, the order is marked `payment_failed`, and any coupon use is released.

**Razorpay setup:** create API keys (start with `rzp_test_` keys) and set `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`. Add a webhook to `https://<your-domain>/api/razorpay/webhook` with events `payment.captured` and `order.paid` (plus `payment.failed` if you want failed attempts noted), and set its secret as `RAZORPAY_WEBHOOK_SECRET`. Make sure payments are captured automatically. Test with test cards or UPI `success@razorpay`. For launch, repeat in **live mode** (separate keys and webhook).

## Security model

- **Customer data:** encrypted at rest (see above). Order access keys (the `?k=` in a customer's order link) are stored only as SHA-256 hashes. The tracking page needs the order ID **and** the phone number, compared through the blind index.
- **Admin sign-in:** email + password; passwords hashed with scrypt (N=2^15, r=8, p=1, 64-byte key, random 16-byte salt). Unknown emails take the same time as wrong passwords, and every failure gets the same message. Lockout and per-IP throttling as above.
- **Sessions:** 32-byte random token in an `HttpOnly; SameSite=Strict` cookie, `Secure` with the `__Host-` prefix over HTTPS. Only its SHA-256 is stored. A new session is created at every sign-in. Changing a password signs out the other devices.
- **CSRF:** every admin write needs the per-session `X-CSRF-Token` header **and** an `Origin`/`Referer` matching the site.
- **Headers:** CSP (storefront allows only Razorpay Checkout and Google Fonts; the admin allows nothing third-party but fonts and can't be framed: `frame-ancestors 'none'`, `X-Frame-Options: DENY`), `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Resource-Policy: same-origin`, `Cross-Origin-Opener-Policy` (`same-origin` on the admin, `same-origin-allow-popups` on the storefront so Razorpay's bank/wallet pop-ups keep working), HSTS with `FORCE_HTTPS=1`. Admin and order responses are `Cache-Control: no-store`.
- **Input:** JSON-only API (415 otherwise; the webhook is the exception), 32 KB body limit, per-IP rate limits, server-side prices only.
- **Logs:** one line per request with method, path, status and time. Never query strings, bodies, cookies, headers or customer data.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` on the live server: demo payments off, `DATA_KEY` required, loud warnings for missing payment config. |
| `DATA_KEY` | none | **Required.** 32-byte base64 encryption key (`npm run gen-key`). |
| `DATA_KEY_OLD` | none | Only during a key rotation. |
| `DATA_DIR` | `./data` | Database and backups. Use a persistent disk in production. |
| `PORT` / `HOST` | `3000` / all | Where to listen (`HOST=127.0.0.1` behind nginx). |
| `TRUST_PROXY` | `0` | `1` behind one proxy (Render, Railway, nginx). Needed for real client IPs, Secure cookies and admin sign-in. |
| `FORCE_HTTPS` | off | `1`: redirect HTTP to HTTPS and send HSTS. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | none | Online payments. |
| `RAZORPAY_WEBHOOK_SECRET` | none | Enables `/api/razorpay/webhook`. |
| `BACKUP_KEEP` | `14` | Routine backups to keep. |
| `BACKUP_DIR` | `DATA_DIR/backups` | Where backups go. |
| `BACKUP_AUTO` | on | `0` turns automatic backups off. |
| `CATALOG_DIR` | `./data` | Where the seed `products.json` / `config.json` are read from on first run. |
| `RATE_LIMIT_ORDERS`, `_QUOTE`, `_TRACK`, `_POST` | `10`, `120`, `20`, `60` | Per-IP requests per minute. |
| `LOG` | on | `0` turns off request logging. |

`.env` next to `server.js` is loaded at startup; real environment variables win. **There is no `ADMIN_TOKEN` any more.** Admin access is by account (see First run).

## Deploying

The app is a single long-running Node process that writes to its own disk. Any host works that runs `npm start`, gives you a **persistent disk**, and puts HTTPS in front.

### Render

1. New **Web Service** from the repo; root directory `website`; build command empty; start command `npm start`. Node comes from `.nvmrc`/`engines` (22).
2. **Add a Persistent Disk** (e.g. mount path `/var/data`, 1 GB is plenty) and set `DATA_DIR=/var/data`. Without a disk, every deploy wipes your orders. Disks need a paid instance and limit you to one instance, which is right for this app. Deploys have a few seconds of downtime.
3. Environment: `NODE_ENV=production`, `DATA_KEY`, `TRUST_PROXY=1`, `FORCE_HTTPS=1`, the Razorpay variables.
4. Health check path: `/api/health`. Add your domain (Render issues the certificate).
5. Open **Logs**, find the setup code, then go to `https://<your-domain>/admin`.

### Railway

New service from the repo (root `website`, start `npm start`). Attach a **Volume** (e.g. mount `/data`) and set `DATA_DIR=/data`, plus `NODE_ENV=production`, `DATA_KEY`, `TRUST_PROXY=1`, `FORCE_HTTPS=1` and Razorpay. Read the setup code from the deploy logs.

### VPS (Ubuntu) with systemd, nginx and certbot

```bash
# as root: Node 22, a user, the code
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs nginx certbot python3-certbot-nginx
useradd --system --create-home --home-dir /srv/gullypop gullypop
# copy the repo to /srv/gullypop/app, then:
install -d -o gullypop -m 700 /srv/gullypop/data
cd /srv/gullypop/app/website && sudo -u gullypop node scripts/gen-key.js   # put the key in .env below
sudo -u gullypop tee .env >/dev/null <<'EOF'
NODE_ENV=production
DATA_KEY=<paste>
DATA_DIR=/srv/gullypop/data
HOST=127.0.0.1
PORT=3000
TRUST_PROXY=1
FORCE_HTTPS=1
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
EOF
chmod 600 .env
```

```ini
# /etc/systemd/system/gullypop.service
[Unit]
Description=GULLY POP store
After=network.target

[Service]
User=gullypop
WorkingDirectory=/srv/gullypop/app/website
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=full
ReadWritePaths=/srv/gullypop/data /srv/gullypop/app/website

[Install]
WantedBy=multi-user.target
```

```nginx
# /etc/nginx/sites-available/gullypop  (then: ln -s ../sites-available/gullypop /etc/nginx/sites-enabled/)
server {
  server_name gullypop.in www.gullypop.in;
  client_max_body_size 64k;
  gzip on;
  gzip_types text/css application/javascript text/javascript application/json image/svg+xml;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

```bash
systemctl daemon-reload && systemctl enable --now gullypop
certbot --nginx -d gullypop.in -d www.gullypop.in     # HTTPS + automatic renewal
journalctl -u gullypop -f                              # logs (the setup code appears here)
```

For off-site backups, add a cron job on another machine that runs the `rsync` shown under [Backups](#backups-and-restore).

## Go-live checklist

- [ ] `NODE_ENV=production`, `TRUST_PROXY=1`, and `FORCE_HTTPS=1` once HTTPS works.
- [ ] `DATA_DIR` on a persistent disk or volume.
- [ ] `DATA_KEY` set, **and saved in a password manager**.
- [ ] Owner account created with the setup code; staff accounts added; everyone has a strong, unique password.
- [ ] `npm run backup` works; one backup downloaded off the server and restored on your own computer as a test.
- [ ] Razorpay account activated; **live** keys and a **live-mode** webhook with `RAZORPAY_WEBHOOK_SECRET`; automatic capture on; startup log shows no Razorpay warnings.
- [ ] Products tab: real prices, MRPs and pack weights; nothing out of stock by mistake. Ingredients, allergens, nutrition and shelf life from the manufacturer are in the product data.
- [ ] Settings tab: real contact email/phone/address, dispatch/delivery text without brackets, company legal name, FSSAI licence number, GSTIN, registered address; COD limits and blocked pincodes match your courier.
- [ ] Coupons reviewed (remove sample codes you don't want).
- [ ] Legal pages reviewed (privacy, terms, shipping, returns/refunds). Razorpay checks these. Prices are final and GST-inclusive; GST invoices come from your accounting tool.
- [ ] End-to-end on the live site: a COD order, a real online payment (then refund it in Razorpay), the webhook shows as delivered in Razorpay, status updates in the admin, the tracking page.
- [ ] Old `DATA_DIR/orders/*.json` and `.jsonl` files deleted after checking they were imported.
- [ ] `npm test` passes on the server's Node version.

## Troubleshooting

- **"This request was blocked because it didn't come from this site" / can't sign in behind a proxy:** set `TRUST_PROXY=1`, and make sure the proxy passes `Host` and `X-Forwarded-Proto`.
- **Setup code expired or lost:** restart the server (a new code is printed while no admin exists), or run `npm run admin:create`.
- **Locked out:** wait 15 minutes, ask another owner to unlock you (Admins tab), or run `npm run admin:reset-password` on the server.
- **"DATA_KEY does not match":** the server is running with a different key from the one the database was created with. Restore the original key. During a rotation, set the previous key as `DATA_KEY_OLD`.
- **Startup warnings about Razorpay:** COD still works; add the keys/webhook secret to accept online payments.

## API reference

All responses are JSON. Errors look like `{ "error": "code", "message": "…" }`; validation errors add `fields`, e.g. `{ "error": "validation", "fields": { "customer.phone": "Enter a 10-digit mobile number" } }`. POST/PATCH/PUT bodies must be JSON (`Content-Type: application/json`), 32 KB max.

**Storefront (public)**

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | `{ ok, db }` |
| GET | `/api/config` | Public settings, `payments` mode, `blockedPincodePrefixes`, `states`. Never coupons or secrets. |
| GET | `/api/products` | `{ products, buildBox }`; visible products only. |
| POST | `/api/quote` | `{ items, coupon?, pincode?, paymentMethod? }` → lines, totals, coupon, shipping, COD, pincode, errors. |
| POST | `/api/orders` | Places an order → 201 `{ orderId, accessKey, status, total, payment }`. |
| GET | `/api/orders/:id?k=<accessKey>` | The order, for the confirmation page. |
| POST | `/api/orders/:id/verify` | Razorpay checkout result. |
| POST | `/api/orders/:id/demo-pay` | Demo mode only (never in production). |
| POST | `/api/razorpay/webhook` | Signed by Razorpay. |
| POST | `/api/track` | `{ orderId, phone }` → status and timeline only. |
| POST | `/api/subscribe` | `{ email }`. `_hp` honeypot field accepted. |
| POST | `/api/contact` | `{ name, email, phone?, topic, message }`. |

**Admin** (session cookie; writes need `X-CSRF-Token` and a same-origin `Origin`; 🔒 = owner only)

| Method | Path |
| --- | --- |
| GET / POST | `/api/admin/setup` (first run only) |
| POST | `/api/admin/login`, `/api/admin/logout` |
| GET | `/api/admin/me` → `{ email, name, role, csrfToken, sessionExpiresAt }` |
| PATCH | `/api/admin/account` · POST `/api/admin/account/password` |
| GET | `/api/admin/sessions` · DELETE `/api/admin/sessions/:id` · POST `/api/admin/sessions/revoke-others` |
| GET | `/api/admin/orders?status=&q=&limit=&offset=` · `/api/admin/orders/:id` · `/api/admin/orders.csv` |
| PATCH | `/api/admin/orders/:id` `{ status?, courier?, trackingId?, note?, internal? }` |
| GET | `/api/admin/stats`, `/api/admin/subscribers`, `/api/admin/messages` |
| 🔒 GET / PATCH / DELETE | `/api/admin/products`, `/api/admin/products/:id` · PUT `/api/admin/build-box` |
| 🔒 GET / PATCH | `/api/admin/settings` |
| 🔒 GET / POST / PATCH | `/api/admin/coupons`, `/api/admin/coupons/:code` |
| 🔒 GET / POST / PATCH / DELETE | `/api/admin/admins`, `/api/admin/admins/:id` |
| 🔒 GET | `/api/admin/audit?limit=&before=` |

## Project layout

```
server.js            HTTP server: static files, public API, router, security headers, rate limits
lib/db.js            SQLite connection, pragmas, versioned migrations, transactions
lib/repo.js          all data access (encryption and blind indexes applied here)
lib/vault.js         AES-256-GCM encryption, HKDF key derivation, blind indexes
lib/auth.js          scrypt passwords, password policy, tokens, setup codes
lib/admin-api.js     /api/admin routes
lib/admin-validate.js  validation for settings, products, coupons, admins
lib/pricing.js       quote(): every rupee the store charges is computed here
lib/orders.js        order status changes, payment marking, CSV
lib/importer.js      first-run seeding and the one-time import of old JSON files
lib/backup.js        VACUUM INTO backups and the daily schedule
lib/bootstrap.js     opens the store (DB + key check + seeding); shared by the server and the CLIs
scripts/             gen-key, backup, rotate-key, catalog-import, admin (create / reset-password)
public/              storefront, plus admin.html, js/admin.js, css/admin.css
test/                node:test suites (pricing, storefront, db, auth, admin)
```
