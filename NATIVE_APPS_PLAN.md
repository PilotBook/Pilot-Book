# PILOT BOOK — Native iOS and Android

## Launch model
- Coordinated public release target: Web, iOS and Android.
- Web/PWA stays free.
- Native apps are free to install, include a one-month free trial and then an annual subscription; price is pending approval.
- The same PILOT BOOK account and flight history are used on all three platforms.

## Architecture
The existing Web application is the shared application layer and is wrapped with Capacitor. All clients authenticate against the same Supabase project. Flights, aircraft, pilot profile, regulatory preferences and instructor sign-offs remain account-owned and shared cross-platform. Do not fork data stores by platform.

- App ID: `org.mypilotbook.app`
- Display name: `PILOT BOOK`
- Native web assets: generated into `native-web/` by `npm run build:native-web`.
- Capacitor version: 9.1.0.
- Native targets: iOS and Android.

## Native build
1. Install Node.js 22+.
2. Run `npm install`.
3. Run `npm run build:native-web`.
4. Run `npx cap add ios` and `npx cap add android` (once per target).
5. Run `npm run cap:sync`.
6. Open iOS with Xcode on macOS and Android with Android Studio.
7. Test on physical devices before store release.

The CI workflow `.github/workflows/native-scaffold.yml` generates both project scaffolds and uploads them as an artifact. Project generation in CI is not equivalent to a signed store-ready build. iOS compilation/signing requires macOS/Xcode and Apple signing assets; Android release signing requires the approved Android signing configuration.

## Shared-data release gates
Test account sign-in on all platforms; create/edit/delete flights on each; verify cross-platform visibility; test offline queue and idempotent reconnect; verify account switching; and verify Supabase RLS isolation. No production reset before inventory and backup review.

## Store release
- iOS uses Apple StoreKit / In-App Purchase.
- Android uses Google Play Billing.
- Verify store transactions server-side and associate entitlements with the signed-in PILOT BOOK user.
- Provide restore purchases, subscription status, cancellation/expiry/refund handling and required privacy/store disclosures.
- No price, store product, paid service or store submission is activated without approval.
