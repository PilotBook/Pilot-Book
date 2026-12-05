# PILOT BOOK — Native subscription backend (staging)

## Scope

This phase prepares the database structure for native iOS and Android subscriptions. It does not activate billing, create App Store / Google Play products, or change Web/PWA access.

The Web/PWA remains free. Native apps are free to install, with a one-month store-managed trial followed by an annual subscription. Annual price and cross-platform entitlement policy remain undecided.

## Migration

File: `supabase/migrations/202612050003_native_subscription_entitlements.sql`

Apply this migration only in the disposable Supabase project `pilot-book-staging`, after reviewing the SQL. Do not run it in production.

The migration creates:

- `pilot_native_subscriptions`: server-verified subscription state, linked to the authenticated PILOT BOOK user.
- `pilot_store_notification_events`: idempotency and audit metadata for Apple/Google server notifications. It stores a SHA-256 digest, not the raw notification payload.

Authenticated users can read only their own subscription row. Clients cannot insert, update, or delete subscription state. Store notification records are not readable by clients. Writes are reserved for the trusted server using the Supabase service role.

## Required server-side flow (not implemented in this phase)

1. Native client starts the platform purchase sheet (StoreKit / Google Play Billing).
2. Client sends signed transaction evidence / purchase token to a trusted verification endpoint.
3. Endpoint verifies the evidence with Apple or Google using server-held credentials.
4. Endpoint resolves the signed-in PILOT BOOK user and checks transaction ownership, product, environment, trial and renewal dates.
5. Endpoint upserts the verified subscription row and records notification IDs idempotently.
6. Apple App Store Server Notifications and Google Real-time Developer Notifications trigger the same reconciliation logic.
7. Client reads its own verified subscription status. It never writes entitlement state itself.

Do not store raw purchase tokens, Apple private keys, Google service-account credentials, or Supabase service-role keys in the app or repository.

## Validation checklist

- [ ] Review migration SQL.
- [ ] Confirm the Supabase project is `pilot-book-staging`.
- [ ] Apply migration in staging only.
- [ ] Confirm tables and indexes exist.
- [ ] Confirm an authenticated pilot can read only their own subscription row.
- [ ] Confirm client insert/update/delete is denied.
- [ ] Confirm anonymous access is denied.
- [ ] Confirm notification-event table is inaccessible to client roles.
- [ ] Keep production untouched.

## Not included

- Store product creation or price selection.
- StoreKit / Google Play purchase SDK integration.
- Apple or Google credentials and notification endpoints.
- Subscription verification Edge Functions.
- Paywall or native app release.
- Any production database, web app, DNS, or deployment change.
