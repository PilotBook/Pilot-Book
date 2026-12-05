# PILOT BOOK — Subscription model (iOS and Android)

## Confirmed product decisions

- Web/PWA remains free.
- Native iOS and Android apps use a paid subscription model.
- Prices are intentionally undecided.
- No billing provider, store product, trial length, renewal period, or price is to be activated until separately approved.
- Development and tests remain isolated from production. No spend, paid service, store submission, production database change, or DNS change is authorized.

## Proposed purchase experience

1. The native app is free to download.
2. A signed-in pilot can view the subscription offer and current access state.
3. The app starts a purchase through the platform's own billing interface (Apple StoreKit on iOS; Google Play Billing on Android).
4. The native client sends the signed purchase evidence to a server-side verification endpoint.
5. The backend verifies the purchase with the relevant store, records the entitlement against the PILOT BOOK account, and returns the verified access state.
6. On app launch and restore, the client refreshes access state. Store renewals, cancellations, refunds, grace periods, billing retries and expirations must be reconciled server-side.
7. The Web/PWA stays free and must not be blocked by native subscription status.

## Cross-platform account policy — needs product approval

A purchase made on one store may be associated with the pilot's PILOT BOOK account, but Apple and Google receipts must each be independently verified. Before implementation, decide whether an active iOS subscription should unlock Android and vice versa for the same account. This has commercial and store-policy implications and must not be assumed.

## Subscription terms — pending

- Billing cadence: not selected.
- Price / currencies / territories: not selected.
- Free trial: not selected.
- Introductory offers: not selected.
- Grace period / account hold behavior: to be designed against store capabilities.
- Cancellation: user manages renewal in the relevant store; access remains until the verified paid-through date, subject to store status.
- Refunds and revocations: entitlement removed only after server verification.
- Restore purchases: required in both native apps.

## Security and compliance requirements

- Never trust a client-side "isPremium" flag or local storage as proof of payment.
- Never put Apple private keys, Google service-account credentials, or Supabase service-role keys in app code or Git.
- Verify purchase tokens / signed transactions on a trusted server.
- Process Apple App Store Server Notifications and Google Real-time Developer Notifications.
- Make purchase processing idempotent and preserve an audit trail.
- Handle account deletion, subscription status disclosure, privacy policy, terms, support URL and store metadata before submission.
- Use sandbox/test store accounts only during development.

## Implementation phases

### Phase A — native shell
Capacitor configuration, iOS/Android targets, build documentation and smoke tests. No billing SDK and no store products yet.

### Phase B — entitlement backend in staging
Design additive-only schema and server-side verification endpoints in a disposable Supabase staging project. Test with sandbox transactions only. Do not execute migrations in production.

### Phase C — native billing integration
Integrate StoreKit and Google Play Billing once subscription cadence, cross-platform entitlement policy and store products are approved. Include purchase, restore, renewal, cancellation, refund and expiry tests.

### Phase D — store release candidate
Test on physical iOS and Android devices, complete privacy and store disclosures, prepare screenshots and listing, and submit only after explicit approval.

## Current status

Only Phase A's repository foundation is being prepared. No subscription purchase can currently be made, no store product exists, and the Web version remains free.
