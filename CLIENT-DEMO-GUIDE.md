# NOOR — Client Demo & Feature Walkthrough

This guide is the presentation script for the client-preview build. The seeded catalogue, campaigns and promotion records are explicitly marked as sample data in the admin workspace. Replace every sample product, price, photo, campaign, creator and policy detail with approved business information before live trading.

## 1. Customer storefront

| Area | What to demonstrate | Sample state |
|---|---|---|
| Brand header | Responsive menu, NOOR brand mark, shop navigation, search, wishlist and bag actions | Active |
| Hero campaign | One editable campaign title, supporting copy, image and CTA | Published demo campaign |
| Promotional cards | Three editable supporting campaigns; inactive/empty cards are not rendered | Three active demo cards |
| Shop by category | Dynamic category tiles and category-filtered collections | Five sample categories |
| Most loved | Featured product range controlled by the product admin | Four featured sample pieces |
| Trending at NOOR | Up to twenty active products ordered by admin priority and sales signals | Twenty seeded trending sample pieces |
| Product detail | Five photographs for each colour; selecting a colour changes the gallery. Each colour has its own Bust (inches), Length (inches) and stock combinations | Sample variant galleries and measurement rows |
| Wishlist and cart | Save products, review the wishlist, add/remove items and proceed to checkout | Functional browser-local flow; not synced across devices |
| Brand and editorial | Story, values, gallery, contact, FAQ and legal-policy routes | Starter content; legal drafts need business review |

## 2. Checkout presentation

1. Add a sample product and select a colour plus its Bust/Length measurements.
2. Proceed to checkout and enter customer name, email, mobile number and delivery address. Customer OTP verification is not part of this release.
3. The customer can optionally tick the follow-up consent box. Contact information is stored for abandoned-cart follow-up only after that explicit choice.
4. Enter `DIWALI20` in the single offer-code field to demonstrate a store coupon. The server recalculates the discounted total and charges.
5. Remove it and enter `AYESHA10` to demonstrate a creator referral. The customer discount is 10%; the demo partner's commission is 8% and is kept separate from the customer's saving.
6. Review the example Shipping, Premium packaging (demo), and Illustrative GST (demo) rows. These values are illustrative and must be replaced with approved commercial/tax rules.
7. In a staging environment, use COD for an internal order walkthrough or Razorpay Test Mode for a payment walkthrough. Live payment credentials must not be used in a client demo.

## 3. Admin workspace

| Admin area | Client-facing explanation | Seeded demo content |
|---|---|---|
| Overview | Catalogue, inventory, order and revenue snapshot; demo records are called out separately | Sample counts shown for products, categories, coupons and creators |
| Products & media | Create/edit/archive products, prices, stock, main categories/subcategories, fabric labels, featured/trending status, colour galleries and measurement rows | Up to 20 sample products, five main categories and five-image colour galleries |
| Orders & fulfilment | Search/filter orders, update fulfilment, export all matching CSV/PDF, download an individual order-summary PDF, sync Shiprocket, assign AWB, request pickup, generate manifest and review tracking | Four clearly marked demo orders; sample records are never submitted to Shiprocket. PDF order summaries are not GST tax invoices |
| Offers & referrals | Manage company coupons separately from creator codes; review attribution, commission states and payout controls | `DIWALI20` and `AYESHA10`; sample referral orders show attributed sales, pending and payable commission. Demo payout is disabled |
| Storefront & checkout | Publish hero, up to three campaign cards, seasonal loader and dynamic server-calculated charges | Active hero, three cards, active loader and three illustrative charges |
| Cart activity | Review anonymous cart/checkout item snapshots and permissioned follow-up leads; mark contacted/dismissed/converted | Sample demo activities; contact fields are shown only for explicitly opted-in entries. Demo entries cannot be actioned |
| Contact inbox | Review customer enquiry messages | Empty until a test enquiry is submitted |

## 4. Product catalogue and admin workflow

- Create a main category, then create its direct subcategories by selecting the parent. The product form uses cascading main-category and subcategory selection; only a two-level taxonomy is supported.
- Create the article-level details once: name, description, price, product details, fabric composition, category/subcategory and shared merchandising settings.
- Add each colour with **Add another colour**. Supply its five images and its own Bust (inches), Length (inches), SKU and stock rows. Both bust and length are required together, or both left blank for one-size options. Product-level details are reused across colours.
- Use up to twelve fabric labels. They appear as fabric badges on product cards and the product detail page.
- Wishlist is stored in the visitor's browser. It is not account-based or synchronised between devices.

## 5. Sample promotion terms

- **DIWALI20** — sample company coupon: 20% off, ₹1,999 minimum basket, ₹600 maximum discount, 200 total uses, one use per customer.
- **AYESHA10** — sample creator referral: customer receives 10% off (max ₹500, minimum ₹1,499); demo creator commission is 8% of qualifying net merchandise value. Commission is not a real payment and is payable only after delivery in the normal order lifecycle.

These codes are active only in the demo database to let the customer preview the flow. Delete or deactivate them before live sales.

## 6. Demo setup

1. Use a separate staging/demo Atlas database, never a live sales database.
2. Copy `server/.env.example` to `server/.env` and fill in the staging `MONGODB_URI`.
3. Set `DEMO_SEED_ENABLED=true` and `DEMO_SEED_CONFIRM=SEED_SAMPLE_CONTENT`.
4. Run `npm run seed:demo` from the repository root.
5. Set `VITE_DEMO_CONTENT=true` in the Vercel preview/demo environment and redeploy.
6. For Razorpay, use test keys. For Shiprocket, use a test/demo account if available; do not sync demo sample records. The seeded script does not create external payment or shipment transactions.
7. Before launch, set `VITE_DEMO_CONTENT=false`, remove demo products/categories/coupon/referral/sample orders and sample coupon redemptions from the production database, replace all sample product and campaign media/copy/prices/stock, validate the actual GST/fee policy and legal documents, and verify all provider webhooks.

The seed is guarded and preserves existing non-demo products/categories, coupon/referral codes and managed homepage content by default. It recognises the eight known demo catalogue slugs from the earlier NOOR sample seed and upgrades those records to the current five-photo/trending format. Use `DEMO_SEED_OVERWRITE=true` only on a disposable demo database to refresh the known sample slugs and primary homepage settings.

## 7. Delivery and acceptance checklist

- [ ] Hero campaign and three supporting cards render; admin can edit each and deactivate the sections.
- [ ] Category tiles and product cards load local demo imagery without relying on third-party hotlinks.
- [ ] Trending grid shows the seeded collection and respects admin ordering.
- [ ] Colour selection changes to a colour-specific five-image gallery.
- [ ] Wishlist and cart persist correctly for the browser session/user experience implemented.
- [ ] Coupon and creator code both work through the one checkout field; server quote matches final order total.
- [ ] Demo charge rows are visible and itemised in the checkout summary.
- [ ] OTP is absent; customer contact number remains collected for delivery.
- [ ] Razorpay Test Mode and COD test path are exercised in staging.
- [ ] A real test order is created, reviewed in Admin → Orders, and shipped through a configured Shiprocket test account before production.
- [ ] Admin identifies demo records clearly, and sample codes/content are removed or replaced before live launch.
- [ ] Cart activity captures contact details only after explicit follow-up consent; demo activities cannot be actioned.
- [ ] All matching order CSV and PDF exports work with filters; individual order-summary PDFs download. Confirm these summaries are not used as GST invoices without approval.
- [ ] For a real non-demo order, complete Shiprocket sync → AWB assignment → pickup request → manifest generation and verify webhook tracking updates.
- [ ] Customer tracking lookup accepts the order reference and checkout mobile number and displays the AWB/courier tracking link when assigned.

## 8. Important boundary

This is a client-preview dataset and a feature walkthrough, not proof of live commercial readiness or a load-test result. Cart follow-up contact fields require explicit customer consent; anonymous visitors are not silently identified. All-matching CSV export is server-streamed. All-matching PDF is browser-generated and limited to 5,000 orders; per-order PDF is an operational payment/order summary, not a tax invoice. Wishlist is browser-local. Shiprocket must be configured and tested with an actual Shiprocket API user before AWB, pickup, manifest and live tracking can work. The source still requires environment-specific builds, Atlas connectivity, payment/shipping provider setup, browser testing, concurrency/load testing, privacy/legal review, and replacement of sample photography and terms before live launch.
