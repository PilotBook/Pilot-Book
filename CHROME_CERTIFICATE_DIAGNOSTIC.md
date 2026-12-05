# Chrome certificate diagnostic — self-hosted Supabase SDK

## Why this test exists

Chrome DevTools reported a valid and trusted certificate for the main origin and a secure TLS connection, but also reported that active content had recently been allowed to run with certificate errors. The Network capture showed the Supabase SDK request to:

`https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2`

The request was served from memory cache with HTTP 200. That status alone does not establish whether the earlier certificate warning came from this CDN.

## Controlled test

This branch changes the Supabase SDK to a same-origin bundle:

- `index.html` loads `./vendor/supabase.js`.
- `app.js` no longer creates a script element or falls back to jsDelivr.
- `vendor/supabase-entry.js` exposes only the `createClient` function required by the app.
- A branch-only GitHub Actions workflow builds the bundle and uploads a 7-day artifact for inspection.

No GitHub Pages deployment, production workflow, DNS, Supabase database, authentication configuration, or user records are changed.

## Test procedure

1. Download the CI artifact `pilot-book-self-hosted-sdk-diagnostic`.
2. Extract it, preserving the `vendor/` folder.
3. Serve the extracted directory over HTTPS from a temporary test origin (do not use the production domain).
4. Open DevTools → Security and Network.
5. Confirm the only Supabase SDK request is same-origin `/vendor/supabase.js`.
6. Compare the Security overview with the current production site.

## Interpretation

- If the active-content certificate warning disappears, the external CDN path is implicated; investigate the CDN/browser trust path before considering any production change.
- If the warning remains, the CDN was not the cause. Continue by inspecting other active content and local browser/network certificate inspection.
- The main certificate and TLS connection were reported as valid/trusted in the supplied Chrome screenshot; this branch does not replace or reissue the domain certificate.

## Safety

This is diagnostic code only. Do not merge or deploy to production as part of this test. The bundle is generated in CI and is not committed as a binary source file.
