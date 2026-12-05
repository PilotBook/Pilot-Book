# PILOT BOOK — Commercial licensing foundation

## Approved product decisions
- Free tier: 30-day PRO trial, then Free.
- Paid plans: monthly and annual subscriptions (pricing remains indicative and is not activated here).
- Lifetime: offered for Web, iOS and Android, subject to each store's purchase and offer rules.
- Initial pilot campaign: 50 one-use Founder codes.
- Founder offer: PRO access without a scheduled expiry (service availability and published terms still apply).

## Phase 1 scope
This branch adds only the database foundation:
- Per-user entitlements with plan, source, status and optional expiry.
- A 30-day PRO trial created at signup and an idempotent RPC to activate/check it for accounts that existed before this migration.
- Offer campaigns and one-time offer-code records. Only SHA-256 hashes are stored; raw codes are intended to be generated and delivered by a trusted server-side admin function in a later phase.
- An authenticated redemption RPC that locks the code row, checks campaign dates and optional email restriction, then grants the entitlement once.
- An authenticated access RPC that returns the highest active entitlement for the current user.
- RLS and grants prevent normal clients from listing or managing campaigns and codes.

## Safety boundaries
- This migration is authored on `feature/licensing-foundation` from `staging/mobile-preview`.
- It has NOT been applied to staging or production Supabase.
- It does not change `app.js`, the current sign-in flow, flight/aircraft tables, production branch, or Pages deployment.
- No payment provider, store account, paid service, or live campaign has been configured.
- The 50 Founder codes have NOT been generated or activated.
- Existing users receive a trial only when the future app integration calls `pilot_book_ensure_trial()`; the migration does not silently backfill accounts.

## Next implementation steps after schema review
1. Add the migration to the isolated staging Supabase project and verify policies/functions.
2. Add app UI for trial status and code redemption.
3. Build a protected admin Edge Function for campaign creation and code generation. It must use server-side secrets only and return raw codes once.
4. Add automated database tests for redemption races, expired campaigns, restricted emails, trial idempotency and entitlement precedence.
5. Add Web billing and then Apple/Google billing adapters.
6. Merge to staging only after tests and explicit approval; production remains untouched until separate approval.
