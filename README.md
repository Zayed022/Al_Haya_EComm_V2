# NOOR — Abaya & Modestwear Commerce

A React + Vite storefront and Express + MongoDB Atlas API for an abaya and crochet retailer. The application is organized into separate pages, reusable components, contexts, API clients, controllers, routes, models, services, and styles. The existing storefront design is retained; checkout, product-variant media, fulfilment, and admin operations are extended without replacing the visual system.

## Implemented commerce workflows

### Storefront and product variants

- Responsive storefront, category collections, product details, cart, checkout, order confirmation, and brand information pages.
- Product variants retain their own SKU, size, colour, stock, and a required colour-specific image whenever a colour is configured.
- When a shopper changes colour/variant, the product detail gallery prioritises that variant's image. The cart and order line snapshot use the selected variant image as well.
- Add a variant image in **Admin → Products & media**. For a colour offered in multiple sizes, reuse the same colour image on each size variant. The admin validates that every colour has an image before saving.
- Stock is checked again on the server and decremented conditionally inside a MongoDB transaction when an order is reserved.

### Coupons and creator referrals

Coupon codes and creator/referral codes are separate programmes:

- **Coupons** provide the customer discount. Admin can configure percentage or fixed-value discounts, minimum order value, optional maximum discount, total usage limit, per-customer limit, active state, and start/end dates.
- **Referral codes** attribute an order to a creator/partner. Admin can configure a percentage commission or a fixed commission per order. The commission is calculated from merchandise value after coupon discounts, is stored on the order, and remains pending until delivery.
- Cancelled or returned/RTO orders do not earn referral commission. Delivered orders become payable. The admin can record a payout as paid after an actual bank/UPI transfer and save an optional transfer reference. The app does **not** initiate bank or UPI payouts.
- Customers see one offer-code field. A submitted code resolves to either a store coupon or a creator referral; both programmes cannot be stacked on one order. The browser receives a quote for display, but the server revalidates the selected code and recalculates totals in the order transaction. Browser-provided prices and discounts are not trusted.

Admin path: `/admin/promotions`.

### Checkout and payments

- Razorpay is the primary online payment option when the public `VITE_RAZORPAY_KEY_ID` is configured in the frontend build.
- COD is retained for internal testing and order-flow verification. It is not removed from the checkout or API.
- Product prices, delivery charge, discounts, order total, coupon use, and stock reservation are calculated/validated by the backend.
- Razorpay payment verification checks the signature, retrieves the payment from Razorpay, and validates captured status, order ID, INR currency, and amount against the stored order.
- Razorpay webhook requests use the raw request body and `RAZORPAY_WEBHOOK_SECRET`. Configure the `payment.captured` event.
- A customer's browser callback is not the sole source of truth: the signed webhook can reconcile a captured payment if the browser closes after payment. If a shopper abandons a pending payment without closing the Razorpay modal cleanly, an admin should review and cancel the stale `payment_pending` order from Admin → Orders to release its reserved inventory and coupon use; a scheduled gateway-aware reservation reconciler is a recommended next production operation.

### Shiprocket fulfilment

- Confirmed COD orders and captured Razorpay orders are sent to Shiprocket when the integration credentials and pickup location are configured.
- Each order carries the NOOR order number as the Shiprocket channel order ID. Before a retry creates an external order, the integration searches Shiprocket for the same channel order ID to reduce duplicate orders after ambiguous network timeouts.
- If Shiprocket is not configured or an API call fails, the customer order remains stored. Admin can retry an individual order or run a day-wise batch from **Admin → Orders & fulfilment**. For an order already synced to Shiprocket, cancel it in Shiprocket first and wait for the cancellation webhook before cancelling it in the store admin; this avoids leaving an active courier order behind.
- The day-wise batch uses India business-date boundaries and processes up to five orders per click in a bounded parallel group to stay within the Vercel request duration. Run it again until no eligible orders remain.
- Shiprocket status webhooks update the order's tracking data and fulfilment state. Delivered COD orders are marked paid; returned/RTO orders do not earn referral commission.
- Configure the exact pickup-location name already registered in Shiprocket. Confirm serviceability, dimensions, weight, labels, pickup scheduling, reverse logistics, and COD remittance in the Shiprocket account before using live shipments.

Admin paths: `/admin/orders` and `/admin/promotions`.

## Technology and project layout

```text
api/
  index.js                     Vercel serverless Express entry point
client/
  src/components/              Shared UI components
  src/context/                 Cart and direct-checkout state
  src/data/                    Demo-only fallback catalogue
  src/pages/                   Storefront, checkout, and admin screens
  src/services/                Same-origin API client
  src/styles/                  Existing design system and targeted additions
server/
  src/config/                  MongoDB Atlas connection
  src/controllers/             HTTP request handlers
  src/middleware/               Admin authentication
  src/models/                  Product, order, coupon, partner, and event schemas
  src/routes/                  Express route declarations
  src/services/                Pricing, inventory, payments, and Shiprocket logic
  src/scripts/                 Development catalogue seed
vercel.json                    One-project Vercel routing/build configuration
```

## Requirements

- Node.js 20 or newer.
- MongoDB Atlas. Checkout uses transactions, so use an Atlas deployment that supports replica-set transactions.
- Razorpay test credentials for online-payment testing.
- Shiprocket API credentials and an already configured pickup location for shipment handoff.
- Cloudinary credentials for admin product/variant image uploads.

## Local development

### 1. Backend

```bash
cd server
npm install
```

Copy `server/.env.example` to `server/.env`, then configure `MONGODB_URI`, `JWT_SECRET`, and `COOKIE_SECRET`. Keep this file private. Start the API:

```bash
npm run dev
```

The local API health check is `http://localhost:4000/api/health`.

### 2. Frontend

In a second terminal:

```bash
cd client
npm install
```

Copy `client/.env.example` to `client/.env.local`. The local Vite API address is `http://localhost:4000/api`. Start the storefront:

```bash
npm run dev
```

Open `http://localhost:5173`. Production builds automatically use same-origin `/api`; `VITE_API_URL` is only used by a local browser on `localhost` or `127.0.0.1`.

### 3. Seed a development catalogue

With the backend environment configured, run:

```bash
cd server
npm run seed:catalog
```

Only run this against a development database. The seed data contains sample fashion images and copy; replace those with the retailer's actual product images, product details, variant SKUs, colour images, and stock before launch.

### 4. Create the first administrator

Temporarily set `ADMIN_BOOTSTRAP_KEY` in `server/.env` and make a POST request to `/api/auth/bootstrap-admin` with:

```json
{
  "name": "Store Admin",
  "email": "admin@example.com",
  "password": "a-long-unique-password",
  "bootstrapKey": "the-same-one-time-key-from-server-env"
}
```

The password must be at least 12 characters. Remove `ADMIN_BOOTSTRAP_KEY` immediately after the administrator is created. The bootstrap endpoint returns unavailable when the key is absent. Sign in at `/admin`.

## Environment variables

Do not copy server secrets into the `client` folder. `VITE_*` variables are compiled into browser-visible JavaScript and must never contain private credentials.

### Server-only variables

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Atlas connection string |
| `MONGODB_MAX_POOL_SIZE` | Per-function MongoDB pool limit; default 10 |
| `JWT_SECRET` | Admin session token signing |
| `COOKIE_SECRET` | Reserved cookie/session secret for deployment configuration |
| `ADMIN_BOOTSTRAP_KEY` | Temporary first-admin bootstrap key; remove after setup |
| `NODE_ENV` | Set to `production` in Vercel Production |
| `CLIENT_ORIGIN` | Exact storefront origin, e.g. `https://your-domain` |
| `PUBLIC_APP_URL` | Public storefront URL |
| `RAZORPAY_KEY_ID` | Razorpay public key ID on server |
| `RAZORPAY_KEY_SECRET` | Razorpay private key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook signature secret |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `CLOUDINARY_UPLOAD_FOLDER` | Cloudinary folder, default `noor/products` |
| `SHIPROCKET_EMAIL` | Shiprocket API user email |
| `SHIPROCKET_PASSWORD` | Shiprocket API user password |
| `SHIPROCKET_PICKUP_LOCATION` | Exact preconfigured pickup location name |
| `SHIPROCKET_COURIER_ID` | Optional numeric courier ID to request; omit to let Shiprocket choose |
| `SHIPROCKET_WEBHOOK_TOKEN` | Secret token configured for Shiprocket webhook verification |
| `SHIPROCKET_LENGTH_CM` / `BREADTH_CM` / `HEIGHT_CM` | Default package dimensions; adjust to packed products |
| `SHIPROCKET_WEIGHT_KG` | Default package weight; adjust to actual packed products |

### Browser-visible build variables

| Variable | Purpose |
|---|---|
| `VITE_RAZORPAY_KEY_ID` | Public Razorpay key ID used to display and open Razorpay Checkout |
| `VITE_API_URL` | Local development only; production always uses same-origin `/api` |

Generate separate strong server secrets, for example with Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Run this separately for each secret. Do not commit `.env`, `.env.local`, or credentials. The repository includes `.env.example` files only; actual environment files are intentionally excluded.

## Deploy frontend and backend together on one Vercel project

The Express backend does not need a separate Render deployment. `api/index.js` is the Vercel Function entry point, and `vercel.json` routes `/api/*` to it while serving the Vite build from `client/dist`.

1. Import the repository into Vercel with **Root Directory** set to `./` (repository root), not `client` or `server`.
2. Set **Framework Preset** to **Other**. Do not use the multi-service `Services` preset for this single-function layout.
3. Build Command: `npm run build`.
4. Output Directory: `client/dist`.
5. Install Command: leave the default.
6. Add the server-only environment variables above to Vercel. Add `VITE_RAZORPAY_KEY_ID` as a Production environment variable so it is available during the frontend build. Do not set `VITE_API_URL` in Production.
7. Set `NODE_ENV=production`, `CLIENT_ORIGIN` to the exact deployed site origin, and `PUBLIC_APP_URL` to the deployed site URL. Do not set `PORT` in Vercel.
8. Deploy, then test `https://YOUR_DOMAIN/api/health`, storefront product requests, admin login, COD test checkout, and Razorpay test checkout.

The Vercel API and static storefront share one domain. The frontend uses relative `/api` requests in production, so no browser request should point to `localhost:4000`. `vercel.json` sets a 60-second maximum execution duration for the Express function; tune this only after observing real API timings and the selected Vercel plan.

## Razorpay setup

1. Start in Razorpay **Test Mode** and add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in server environment variables.
2. Add only the public key ID as `VITE_RAZORPAY_KEY_ID` in the frontend build environment.
3. Configure the webhook URL as `https://YOUR_DOMAIN/api/payments/razorpay/webhook` with the same webhook secret and subscribe to `payment.captured`.
4. Enable/confirm automatic payment capture in the Razorpay dashboard. The app verifies that the fetched payment is captured before confirming the order.
5. Test successful payment, failed payment, modal dismissal, webhook delivery, duplicate webhook delivery, and the customer closing the browser after payment. Do not switch to live keys until these pass.

## Shiprocket setup

1. Enable API access in Shiprocket and create/use an API user.
2. Configure the exact pickup location in Shiprocket first; copy its name exactly into `SHIPROCKET_PICKUP_LOCATION`.
3. Add `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, pickup location, package dimensions/weight, and `SHIPROCKET_WEBHOOK_TOKEN` to Vercel Production environment variables.
4. Configure Shiprocket's shipment/order status webhook to call `https://YOUR_DOMAIN/api/shipping/webhook` and send the configured token in the `x-api-key` header. The callback path intentionally avoids the provider's reserved words in webhook URLs.
5. Place a low-value test COD order and a Razorpay test order. Confirm that each appears in the Shiprocket panel with correct address, payment type, items, package dimensions, and channel order ID.
6. Review AWB/courier assignment, tracking URL, pickup scheduling, cancellation, delivery, RTO, and COD settlement in Shiprocket. Use Admin → Orders to retry an order if the provider was unavailable.

## Operational and scale notes

- Product/variant stock reservation and order creation use MongoDB transactions; order and integration records have indexes for the main lookup paths. Admin order reads are paginated and capped.
- The backend recalculates price, delivery, coupons, and commissions. The frontend quote is only a preview.
- Shiprocket is an external dependency. A provider timeout must not erase a customer order; the app stores the order and exposes a retry path. Review failed/unsynced states in Admin → Orders.
- Referral commissions are a ledger, not an automated payout integration. Only mark paid after the creator has actually received the agreed transfer.
- Express's current rate limits are process-local. For multi-instance/high-volume production, use a shared Redis-backed rate-limit store, a durable queue/outbox worker for slow external calls, centralised logs/alerts, an automated stale-payment reservation reconciler, and load tests sized to the actual Vercel and Atlas plans.
- This codebase has not been load-tested at 100,000 or 1,000,000 concurrent users. No deployment can be described as supporting that scale without workload testing, capacity planning, database sizing, and external-service quota checks. Use staged traffic tests before large campaigns.
- Add a documented refund/return approval workflow before enabling live customer returns; the admin status records a return but does not issue a Razorpay refund automatically.
- Confirm backups/restore, privacy/terms, shipping and returns policy, actual stock counts, image rights, price/tax rules, shipping dimensions, customer support, and monitoring before launch.


## Client presentation / demo content

The client-preview package includes local sample campaign photography in `client/public/demo-assets`, twenty local fallback products, and a guarded MongoDB seed that prepares a fuller demo catalogue and admin dataset. Set `VITE_DEMO_CONTENT=true` in the frontend build environment for a preview even before the demo database is seeded. For a fully interactive admin and checkout walkthrough, point `server/.env` at a **separate staging/demo MongoDB database**, then set:

```dotenv
DEMO_SEED_ENABLED=true
DEMO_SEED_CONFIRM=SEED_SAMPLE_CONTENT
DEMO_SEED_OVERWRITE=false
```

Run the following from the repository root:

```bash
npm run seed:demo
```

The seed creates/updates up to 20 demo products across five categories, five-photo galleries per colour, 3 active home promotional cards, an active campaign hero, a seasonal loader, three illustrative checkout charges, coupon `DIWALI20`, creator code `AYESHA10`, and four clearly labelled sample orders. Sample orders are excluded from revenue KPIs and cannot be sent to Shiprocket or used for real creator payouts. Sample records are marked `demoData` and surfaced as DEMO SAMPLE in the admin. The example creator terms are a 10% customer discount and 8% creator commission; these are illustrative only.

**Never run the demo seed against a live sales database.** It creates active sample prices/discounts/creator terms and updates the known demo product slugs. The default seeder preserves existing non-demo products/categories and existing configured homepage content. `DEMO_SEED_OVERWRITE=true` forcibly refreshes the sample slugs and replaces the primary homepage/charge configuration; use that only on a disposable demo database after a backup. Switch `VITE_DEMO_CONTENT=false`, remove all demo products/categories, coupons, referral partners, sample orders and coupon redemptions, and replace sample catalogue/charges before opening a live store. The hero, card, loading and gallery imagery is illustrative demo artwork, not the retailer's actual inventory photography.

See [CLIENT-DEMO-GUIDE.md](CLIENT-DEMO-GUIDE.md) for a client presentation walkthrough and the status of each module.

## Validation

Run the production frontend build from the repository root:

```bash
npm run build
```

The backend can be syntax-checked with Node.js using `node --check` on each file under `server/src` and `api`. End-to-end integration tests still require valid Atlas, Razorpay, Cloudinary, and Shiprocket test credentials; those tests cannot be completed using this source archive alone.


## NOOR vNext storefront, checkout and operations

### Storefront campaign controls

Sign in as an administrator and open **Storefront & checkout**. You can activate one campaign hero, up to three supporting cards, a seasonal loading image/message, and up to twenty checkout charge rows. Charges support fixed or percentage values, a subtotal or post-discount base, an optional free-above threshold, activation, and display order. Charge definitions are revalidated server-side and copied into each order's `charges` snapshot so later price-setting edits do not rewrite historical order totals. Use distinct internal keys such as `shipping`, `cgst`, `sgst`, `packing`, or `late_night`; use one unique key per row. Tax labels/rates and invoice treatment must be approved by your accountant before live trading.

### Colour galleries and trending products

Each colour-specific product variant requires five photos: front/main, back, side, detail one and detail two. Upload all five in Products & media before saving that coloured SKU. A colour selection changes the active product gallery to that variant's gallery. Mark up to twenty active products as Trending and set their display priority; the public home page sorts by priority, then units sold.

### One customer offer-code field

Customers enter one code at checkout. The server resolves it to either a store coupon or a creator referral. Admin coupon management and creator/referral management stay separate. Referral setup contains both the customer's discount terms and the creator's commission terms. Creator commission remains pending until delivery is recorded, becomes payable at delivery, and is manually marked paid after an actual bank/UPI transfer. The admin page records the payout reference; it does not send money.

### Shipping and payment

Razorpay credentials are server-only; `VITE_RAZORPAY_KEY_ID` is the only Razorpay value that belongs in a frontend build. Keep COD enabled for internal tests and operational use only as intended by the business. Razorpay webhooks must be configured with the exact `RAZORPAY_WEBHOOK_SECRET`. Shiprocket requires an API user created in Shiprocket Settings → API, plus `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_PICKUP_LOCATION`, and a random `SHIPROCKET_WEBHOOK_TOKEN`. Configure the Shiprocket webhook to call `https://YOUR-DOMAIN/api/shipping/webhook` and send the token as `x-api-key`. COD orders and captured Razorpay orders are submitted to Shiprocket when the service is configured; admins can also retry and batch-sync eligible orders. The Shiprocket order includes shipping and additional configured checkout charges in its transaction charge field.

### Product measurements, colour reuse, fabric and taxonomy

New catalogue options use **Bust (inches)** and **Length (inches)** instead of a conventional size label. Both measurements must be supplied together or both left blank for one-size products. Each colour group has its own five-image gallery and its own measurement/stock rows. When adding another colour to an existing article, use **Add another colour**: the product name, description, category, subcategory, fabric composition, price and other article-level details stay shared; enter the new colour, its bust/length/stock rows and its five photographs. SKU values remain unique per stock option. Old records with a legacy `size` value remain readable for backward compatibility.

Categories support two levels: a main category and its direct subcategories. Create the main category first, then create subcategories with that main category as the parent. In the product form, select the main category and then one of its active subcategories. The API validates that the selected subcategory belongs to the selected main category; deeper nesting is intentionally not supported.

Use the **Fabric composition** field to add up to twelve fabric labels, such as Nida, Zoom, Korean Nida, Georgette, or Crochet Cotton. These labels are displayed as fabric badges on product cards and product detail pages. Keep labels factual and consistent across the catalogue.

### Cart activity and follow-up leads

The site records anonymous cart/checkout activity using a browser visitor ID, item/variant snapshots, quantities and estimated value. Customer name, email and phone are stored in this activity only when the customer explicitly checks the optional follow-up consent box and submits checkout activity. This is intended for permission-based follow-up, not silent collection of contact details from anonymous visitors. Admin → Cart activity supports filtering by stage/status and allows staff to mark a lead contacted, dismissed or converted. Activity records expire automatically after 30 days. Demo activities are visibly marked and cannot be actioned as real customer leads. Do not contact customers who did not give the relevant consent, and follow the store's published privacy policy.

### Orders, exports, invoices and customer tracking

Admin → Orders is paginated and supports search plus fulfilment, payment and Shiprocket status filters. **Export all matching CSV** streams the complete filtered order set from the server; **Export all matching PDF** retrieves matching orders in pages and is capped at 5,000 records to avoid excessive browser memory. Page-only CSV is separate. Each order has a one-click PDF document labelled **Order Invoice / Payment Summary**. It is an operational order summary, not a GST tax invoice unless NOOR's approved legal/tax identity, registration details, tax breakup and compliant invoice numbering are added and reviewed. Have the accountant approve the final invoice format before using it for tax records.

Customers can open **Track an order**, enter the NOOR order reference and the 10-digit mobile number used at checkout, and see the order/fulfilment status, AWB, courier name and courier tracking link when available. Admin users see the same shipment identifiers and statuses in the order detail. A public tracking lookup is rate-limited; for high-volume public launch, move rate limiting to a shared Redis-backed store.

### Shiprocket fulfilment sequence

The supported admin workflow is: (1) sync an eligible paid Razorpay or confirmed COD order to Shiprocket; (2) assign an AWB to the returned shipment ID; (3) request courier pickup; (4) generate the manifest after AWB assignment and pickup request; (5) receive shipment status changes through the authenticated webhook. Admin → Orders exposes each step, the AWB, tracking URL, pickup/manifest errors and retry controls. Shiprocket's API documentation specifies that an AWB is required before pickup, and that the manifest is generated after AWB assignment and a successful pickup request. If a pickup request times out after Shiprocket may have accepted it, check the Shiprocket panel before retrying; the local lock is designed to prevent accidental duplicate pickup attempts. A webhook or Shiprocket account is required for live status updates.

### Wishlist persistence boundary

The wishlist page and add/remove actions are enabled. Wishlist contents are stored in the visitor's browser; they are not currently attached to a verified customer account or synchronised across devices/browsers.

### Legal page publication

The site includes Privacy, Returns & Refunds, and Terms pages. These are starter drafts, not a legal opinion or a declaration of compliance. Before live sales, the business must insert its correct legal entity name, registered/contact address, grievance contact where applicable, privacy contact, data-retention practices, return window, product exclusions, cancellation process, COD refund process, and realistic refund timeline. Have the final copy reviewed for the business's actual practices and applicable Indian requirements.

### Local development environment

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env.local`. Keep `VITE_API_URL` only in the local client file. Never put MongoDB credentials, Razorpay secrets, Shiprocket passwords, Cloudinary API secrets, JWT secrets, or cookie secrets in `client/.env*` or any `VITE_` variable. Add the backend credentials to the Vercel project Environment Variables for Production and redeploy after changes.

### Operational limits and launch validation

The implementation uses MongoDB transactions and indexes for critical inventory, coupon usage and order state changes. Vercel serverless functions and third-party providers still have plan, timeout, throughput and rate limits. The repository has not been load-tested for 100,000 simultaneous users; before a large creator campaign, run realistic load and payment/stock concurrency tests, add a shared Redis-backed rate limiter and durable queue for non-blocking provider calls, configure error monitoring/alerts, and validate MongoDB Atlas capacity. No software release can promise zero defects or perfect availability.
