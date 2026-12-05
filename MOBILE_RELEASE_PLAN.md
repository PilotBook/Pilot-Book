# Pilot Book — iOS and Android release preparation

## Product decision
- The browser-based edition at https://mypilotbook.org/ remains free.
- The intended iOS and Android store editions are paid downloads.
- No payment provider, subscription, in-app purchase, developer account, or paid service is configured by this preparation work.

## Current web foundation
The application is a responsive Progressive Web App (PWA) with a web manifest, service worker, offline shell, and existing 192 px / 512 px icons. The official domain is the canonical origin. This branch adds an install affordance for supported browsers and platform-specific Add to Home Screen guidance for iOS Safari.

A PWA install is not the same as an App Store or Google Play listing. The install button installs the web app where the browser supports it; it does not claim that a native store app is available.

## Native packaging path
Recommended next engineering step: package the existing app as a Capacitor application, using locally bundled web assets rather than a remote-only WebView. Keep Supabase as the existing backend and retain the same account/data model. Native projects must be built and tested separately on:
- iOS: Xcode on macOS, physical iPhone testing, signing and App Store Connect.
- Android: Android Studio, physical-device testing, signing and Google Play Console.

Before native release builds, verify:
1. Authentication, password reset and session renewal inside WKWebView and Android WebView.
2. Flight create/edit/delete, aircraft, reports, backup/restore and offline queue/sync.
3. Network loss, expired sessions, app background/resume and device rotation.
4. Keyboard, safe areas, screen-reader labels, privacy indicators and external links.
5. Data export, account deletion, support contact and privacy disclosures.
6. No service-role key or other backend secret is bundled in the app.

## Store release blockers / owner decisions
These items are not configured and must not be invented:
- Apple Developer and Google Play developer accounts and any applicable fees.
- Final paid price in each storefront and supported countries.
- Legal seller/developer name and support contact.
- Public Privacy Policy and Terms URLs, including data retention, deletion and international transfers.
- Store privacy/data-safety declarations and age/content ratings.
- App Store screenshots, promotional artwork, final icon set and store descriptions.
- Whether paid download alone is the complete commercial model, or whether any future features require in-app purchases. No such purchases are implemented.

## Aviation and user-safety positioning
The app currently states that it is not approved by an aviation authority. Preserve this disclosure in all store descriptions and onboarding. Do not market the app as an authority-approved or certified electronic flight record unless formal approval is obtained.

## Release sequence
1. Review and test this branch on a non-production preview.
2. Approve and merge web/PWA changes separately.
3. Implement and test Capacitor packaging in a dedicated native branch.
4. Complete privacy, legal, support and store metadata.
5. Obtain explicit owner approval for developer account fees and final prices.
6. Submit iOS and Android builds for store review.
7. Announce native apps only after both store listings are approved and live.
