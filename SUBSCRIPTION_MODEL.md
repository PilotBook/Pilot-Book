# PILOT BOOK — Subscription model (iOS and Android)

## Confirmed product decisions

- Web/PWA remains free, without a paywall.
- Native iOS and Android apps are free to download.
- Native apps offer a **one-month free trial**, followed by a **paid annual subscription**.
- The annual subscription price is undecided and must be approved before store products are created.
- The trial and annual renewal must be clearly disclosed before the user confirms enrollment. The user must be able to cancel through the relevant app store before the trial ends to avoid the first charge.
- No billing provider, store product, price, or paid service is to be activated without separate approval.
- Development and tests remain isolated from production. No production database change, DNS change, paid service, or store submission is authorized.

## Proposed purchase experience

1. The native app is free to download and install.
2. A signed-in pilot sees the one-month free trial offer and the annual subscription terms.
3. The pilot explicitly starts the trial through the platform's own billing interface (Apple StoreKit on iOS; Google Play Billing on Android). The store must show the exact trial end date, annual price, billing cadence and renewal conditions before confirmation.
4. The trial runs for one store-defined month. At its end, the subscription converts to the paid annual period and the store charges the then-approved annual price, unless the pilot cancels before conversion.
5. The native client sends signed purchase evidence to a server-side verification endpoint.
6. The backend verifies the purchase with the relevant store, records the entitlement against the PILOT BOOK account, and returns the verified access state.
7. On app launch and restore, the client refreshes access state. Store renewals, cancellations, refunds, grace periods, billing retries and expirations must be reconciled server-side.
8. The Web/PWA remains free and must not be blocked by native subscription status.

## Cross-platform account policy — needs product approval

A purchase made on one store may be associated with the pilot's PILOT BOOK account, but Apple and Google transactions must each be independently verified. Before implementation, decide whether an active iOS subscription should unlock Android and vice versa for the same account. This has commercial and store-policy implications and must not be assumed.

## Subscription terms — confirmed / pending

- Download price: free.
- Free trial: one month.
- Paid period after trial: annual, recurring unless cancelled.
- Annual price / currencies / territories: not decided.
- Introductory offers beyond the one-month trial: not decided.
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
- Ensure trial eligibility is enforced by the stores and server-side entitlement logic, not by a client-side date that can be reset.

## Implementation phases

### Phase A — native shell
Capacitor configuration, iOS/Android targets, build documentation and smoke tests. No billing SDK and no store products yet.

### Phase B — entitlement backend in staging
Design additive-only schema and server-side verification endpoints in a disposable Supabase staging project. Test with sandbox transactions only. Do not execute migrations in production.

### Phase C — native billing integration
Integrate StoreKit and Google Play Billing for a one-month free trial converting to an annual subscription once the price and cross-platform entitlement policy are approved. Include purchase, restore, renewal, cancellation, refund, trial conversion and expiry tests.

### Phase D — store release candidate
Test on physical iOS and Android devices, complete privacy and store disclosures, prepare screenshots and listing, and submit only after explicit approval.

## Current status

The native foundation and subscription model are under review in a feature branch. No subscription purchase can currently be made, no store product exists, and the Web version remains free.
