# Pilot Book — Free Beta PWA

## What this is
A no-cost, installable Progressive Web App (PWA) for early product testing. It runs in a mobile/desktop browser and can be added to the iOS or Android home screen. It is not yet a native App Store / Google Play application.

## Features
- Flight log entry form with FAA/EASA profile selection and aircraft categories.
- Local device storage using browser localStorage.
- Flight history, search/filter, summary totals and CSV export.
- Offline shell caching after first visit (service worker).
- No paid backend, no subscriptions, no analytics and no external API dependency.

## Critical limitations
- Records are stored only in the current browser on the current device. Clearing browser data can delete them. Export CSV backups regularly.
- No account, password recovery, cloud sync, instructor attestation, cryptographic signature, tamper-evident audit trail or official authority approval.
- Some screens and aircraft/profile sections remain roadmap placeholders.
- Do not use this beta as the sole legally required flight record or as a substitute for an approved/accepted logbook.
- It is a PWA, not a compiled native iOS/Android binary.

## Run locally
Open `index.html` in a browser for a basic preview. PWA installation/offline caching requires HTTPS or localhost.

## Free public hosting option
1. Create a free GitHub account if you do not have one.
2. Create a public repository named `pilot-book`.
3. Upload all files in this folder to the repository root.
4. In repository Settings → Pages, choose Deploy from a branch, select `main` and `/root`.
5. Wait for the GitHub Pages URL to become active. This step requires your own GitHub login; I cannot create or publish into your account from this chat.
6. Open the URL on iPhone using Safari → Share → Add to Home Screen.
7. On Android, open the URL in Chrome → menu → Install app / Add to Home screen.

GitHub Pages is free for public repositories under its applicable plan terms. Hosting is public; do not enter sensitive personal information in a public repo. The app's flight records are kept in each user's browser, not in GitHub.

## Later native publication
To publish through App Store and Google Play, wrap/rebuild this PWA or use Flutter. Store developer accounts have fees, so native store publication cannot be completed at zero cost. Apple iOS builds/signing also require macOS and Xcode.
