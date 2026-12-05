# PILOT BOOK — Native iOS and Android

## Product decision

- The Web/PWA version remains free.
- iOS and Android are separate native app-store releases and will be paid.
- One PILOT BOOK account is used across platforms; flight data remains synchronized through the existing Supabase account.
- Do not introduce web trials, web access codes, or web paywalls.
- No production database, web deployment, DNS, store submission, paid service, or paid account changes are authorized by this development branch.

## Technical approach

The existing responsive web application is retained as the shared application layer and wrapped with Capacitor 9.1.0. This avoids a rewrite and keeps the flight-entry, reporting, offline queue, and account logic consistent across Web, iOS, and Android.

- App ID: `org.mypilotbook.app`
- Display name: `PILOT BOOK`
- Web assets: repository root (`index.html`)
- Native targets: iOS and Android
- Native builds require Node.js 24+, Xcode 27+ on macOS for iOS, and Android Studio 2026.1.4+ with Android SDK for Android.

## Monetization — implementation gate

The native applications must use the relevant store billing system for digital app functionality:
- Apple In-App Purchase / StoreKit on iOS.
- Google Play Billing on Android.

Do not add an external checkout, license-code unlock, or server-side entitlement bypass in the native apps. The exact product type (paid upfront download, non-consumable unlock, or subscription) and prices must be approved before billing products are created or wired into the app. No purchases are active in this foundation.

## Build setup

1. Install Node.js 24 or later.
2. Run `npm install`.
3. Generate native projects:
   - `npx cap add ios`
   - `npx cap add android`
4. Run `npm run cap:sync`.
5. Open the platform project:
   - `npm run cap:ios` (macOS with Xcode)
   - `npm run cap:android` (Android Studio)

Generated native project files should be committed after they have been created and verified on their respective toolchains.

## Release safeguards

- Work only on a feature branch until a reviewed pull request is approved.
- Keep the existing free Web/PWA build unchanged.
- Keep production Supabase and DNS untouched.
- Never commit Supabase service-role keys, signing certificates, provisioning profiles, or Play service-account credentials.
- Before store submission: test sign-in, offline creation, reconnect/sync, conflict handling, backup/restore, account deletion, accessibility, and store purchase restore/verification.
- App-store publication requires explicit approval and the relevant developer accounts.
