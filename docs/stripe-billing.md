# Fresnel subscription billing

Implemented with Stripe-hosted Checkout, one customer per studio per environment, immutable Stripe Prices and owner-only Customer Portal access. No card data reaches Fresnel. The publishable key is not required by this redirect-only integration, but may remain configured.

## Finish sandbox setup

1. Apply `supabase/migrations/202611290001_stripe_billing.sql` to the existing project. It is independent of the pending social-upload migration. Use Supabase SQL Editor or the normal reviewed migration process. Do not blindly push unrelated pending migrations.
2. In the same Vercel environment, set sensitive server variables:
   - `STRIPE_SECRET_KEY`: key from the Fresnel sandbox (prefer a restricted key with Products, Prices, Customers and Checkout Sessions write; Subscriptions read; Billing Portal Sessions write and configurations read as required).
   - `SUPABASE_SERVICE_ROLE_KEY`: private Supabase service-role key. Never prefix it with NEXT_PUBLIC, send it to the browser, commit it, or print it.
   - `STRIPE_APP_URL`: exact HTTPS origin for the preview deployment, no path. It must be accessible to Stripe and the user. Do not use the live origin for a preview environment.
3. In Fresnel master admin → Pricing, tick “Publish to Stripe as well as the website” and publish. It adopts a unique exact-name `Fresnel Website` product if present. Each plan gets its own Product with monthly/yearly Prices. Repeated syncs reuse matching Prices; changed amounts create new Prices. Old Prices are retained for existing subscribers. The annual amount is annual-monthly-equivalent × 12, in AUD.
4. In the Fresnel sandbox, create a **snapshot** webhook destination for this deployed URL: `<STRIPE_APP_URL>/api/stripe/webhook`. Subscribe to:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
5. Save that destination’s signing secret as sensitive `STRIPE_WEBHOOK_SECRET` in the same Vercel environment. The endpoint verifies the raw-body signature and rejects test/live mismatches. It retrieves current subscription state and retries on database failures.
6. Create a sandbox Customer Portal configuration. Enable payment method updates, invoice history and cancellation **at period end**. Leave plan/quantity changes and immediate cancellation disabled for this initial release. Store its `bpc_...` ID as `STRIPE_PORTAL_CONFIGURATION_ID`. This integration uses that explicit configuration, never an arbitrary default portal.
7. Set `STRIPE_BILLING_ENABLED=true`, redeploy that environment. Test-mode checkout is restricted to platform admins or verified accounts explicitly listed in `STRIPE_SANDBOX_TEST_EMAILS`, and only for studios they own. This allowlist never grants platform-admin access. A test subscription never updates the studio’s live account plan.
8. Sign in as that studio owner and open `/studio/billing`. Complete a Checkout using Stripe’s test card `4242 4242 4242 4242`, a future expiry, arbitrary CVC and valid postcode. Confirm the signed webhook updates the sandbox subscription. Verify billing portal invoice history, card update, period-end cancellation, failed renewal, duplicate delivery and pricing republish without repricing existing subscriptions. Verify checkout for another studio and access by team members are denied.

Keys alone do not enable checkout. The feature flag defaults off, the private database connection and webhook secret must be present, and the database tables and current catalogue must exist. Hosted preview protection must allow webhook deliveries; otherwise use a dedicated publicly reachable staging deployment rather than weakening unrelated deployments.

## Price publishing and permissions

Website-only publishing works before billing is linked. Once a catalogue exists, the admin must sync to Stripe rather than accidentally change only the display. Stripe API preparation occurs first; the database publishes website prices and the live catalogue together in one transaction. Sandbox sync updates only the test catalogue and never the public website prices; master admin and test checkout show those saved sandbox amounts. If Stripe or database publication fails, website prices remain unchanged. Retry safely: products and prices are reused/idempotent. A successful Stripe creation followed by a database failure may leave unused prices in Stripe; it cannot charge a customer.

Checkout accepts only plan IDs and billing periods, never a customer-supplied amount, customer ID, studio ID from an unverified session, or Stripe Price ID. The current studio must be owned by the signed-in user and match the submitted form. The selected catalogue amount must match the public price. A durable database checkout attempt supplies idempotency, prevents concurrent checkouts for different plans, and expires after 40 minutes. Changing plans or billing periods expires the previous open Stripe checkout before reserving a new one; ownership and the checkout attempt are checked before resetting it. A completed checkout cannot be replaced this way. Stripe subscriptions are checked directly before creating a new checkout so delayed events cannot create a second paid subscription through Fresnel.

Billing tables use RLS; authenticated users can read only their own billing accounts/subscriptions and cannot write them. Catalogue reads and publishing are platform-admin only. Webhook writes use a server-only service-role client. Verified events are recorded once; stale events and attempts to reactivate an ended subscription are ignored. A late cancellation for an old subscription cannot pause another active subscription.

## Tax and live activation

Automatic tax is deliberately disabled. No GST rate or tax invoice label is added. Stripe Prices use inclusive tax behaviour to preserve the intended sticker price if tax is configured later; this setting by itself does not collect GST. Confirm Australian registration and overseas obligations before enabling live payments.

Do not enable real payments merely because sandbox tests pass. Storage, AI credits and export allowances are still proposed, and this change does not implement usage metering or enforce tool access by subscription. Live subscription events update `platform_studio_accounts` plan/status; existing complimentary accounts are preserved. No existing portfolio is automatically deleted, taken offline or locked on a payment failure. Agree and implement the final entitlements, renewal-failure grace period, customer terms and cancellation/refund policy before charging customers.

For live rollout: use live keys, sync the catalogue again (sandbox Price IDs cannot be used live), create a separate live portal configuration and webhook/signing secret, set the production origin, and verify with an authorised live payment/refund. Keep the sandbox and live webhook destinations on deployments that use their corresponding keys. Never share secrets in chat.

## Checks

- `npm test`: billing amount calculations, catalog reuse/immutable prices, duplicate-product detection and webhook signature/environment rejection, plus existing application regression tests.
- `npm run test:billing-db`: isolated PostgreSQL migration/RLS, admin/owner permissions, checkout idempotency, duplicate and out-of-order events, cancellation and test/live isolation. Does not contact hosted services.
- `npm run build`: requires the existing Supabase build environment.

A real sandbox Checkout and portal round trip remain required after the hosted settings above are supplied. Local mocks and SQL checks do not prove the external account configuration.
