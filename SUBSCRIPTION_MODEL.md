# PILOT BOOK — Subscription model

## Confirmed decisions
- Web/PWA is free and remains accessible regardless of mobile subscription status.
- iOS and Android apps are free to install.
- Native apps offer a one-month free trial, followed by a paid annual subscription.
- Annual price, currencies and territories remain pending approval.
- Trial conversion and renewal terms must be clearly disclosed in the relevant store purchase sheet.
- Store billing is handled by Apple StoreKit and Google Play Billing, with server-side transaction verification.

## Account and entitlement
One PILOT BOOK account and one flight history are shared by Web, iOS and Android. A verified mobile subscription is attached to the signed-in PILOT BOOK user; it does not create a separate mobile identity or separate copy of flight data. Web access remains free even when the mobile subscription is expired or cancelled.

Apple and Google transactions are independently verified. The backend maps verified store transactions to the same account entitlement record. Purchase restore and cross-device status refresh are required. No client-side flag is accepted as proof of payment.

## Trial and annual subscription
1. User installs native app free.
2. User signs in or creates one PILOT BOOK account.
3. Store presents one-month trial and annual renewal terms.
4. User explicitly confirms in Apple/Google billing UI.
5. Backend verifies signed transaction/purchase token and links entitlement to PILOT BOOK user.
6. Renewals, cancellations, refunds, grace periods, billing retries and expiry are reconciled server-side.
7. Web remains free and uses the same user-owned flight data.

## Pending approvals
- Annual price and territory/currency strategy.
- Store product identifiers.
- Final grace-period and account-hold behavior.
- Store developer account setup and final store submission.

## Security
Never commit Apple private keys, Google service credentials or Supabase service-role keys. Use sandbox transactions in development. Process store server notifications, make transaction handling idempotent and preserve an audit trail. Trial eligibility is enforced by stores/server, not client-side dates.
