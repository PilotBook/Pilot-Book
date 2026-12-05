# PILOT BOOK

A private digital flight logbook PWA for pilots. The app supports FAA, EASA, UK CAA, Transport Canada, ANAC Brazil and configurable ICAO / national profiles. It is an organisational tool and is **not certified or approved by any aviation authority**. Check regulatory requirements with the relevant authority before relying on any record.

## Architecture

- `index.html` — responsive app shell, navigation, accessible forms and report view.
- `app.js` — Supabase authentication, per-user CRUD, flight mapping, reporting and offline queue coordination.
- `core.js` — testable time, timezone, authority profile, backup, merge and conflict helpers.
- `offline-store.js` — IndexedDB cache and mutation queue partitioned by authenticated user ID. Flight mutations never use localStorage.
- `i18n.js` — EN / PT / ES language selection and UI translations.
- `sw.js` — versioned web shell cache and network-first same-origin static resources. Supabase API responses are cross-origin and are never cached.
- `install.js` — browser installation prompt and iOS Add to Home Screen guidance.
- `supabase/migrations/` — additive SQL authored for review. **No migration is run against production by this branch.**

The existing flight fields remain readable through the legacy `extra_data` mapping. Regulatory additions are stored in dedicated columns plus `regulatory_data` JSON, while original flight and aircraft snapshots remain unchanged. The aircraft table remains independent: changing an aircraft record never rewrites historical flight registrations.

## Supabase setup

1. Configure the Supabase project URL and publishable client key for the target environment. Only a publishable key belongs in browser code; never commit a service-role key.
2. In a disposable local or staging Supabase project, inspect the existing `public.flights` schema and policies.
3. Review and apply `supabase/migrations/202612050001_global_logbook_offline.sql` to that non-production project only. This migration adds columns and tables, enables row-level security, adds an owner guard to flights, and records flight edit audit events. It does not update or delete existing flight or aircraft rows.
4. Verify the migration in staging, including all policy behavior, before separately considering any production migration. Production execution requires explicit approval.
5. The pre-existing `public.aircraft` table and its own-user policies are used unchanged.

The migration creates `pilot_profiles`, `flight_audit`, and `flight_signoffs`; profile and sign-off tables have own-user policies. The flight owner guard is restrictive (`auth.uid() = user_id`), so it intersects the existing permissive policies instead of widening them.

## Regulatory data and totals

Each flight stores departure and arrival local dates/times, an IANA timezone when supplied, a UTC offset, and a computed UTC timestamp. Arrival date is independently retained and can roll over to the next day. A timezone name is preferred for daylight-saving conversion; otherwise the explicit offset is used. A nonexistent local time during a daylight-saving transition is rejected for correction.

FAA, EASA, UK CAA, Transport Canada and ANAC Brazil use version-labelled presets. Other authorities can use a configurable ruleset reference and additional role / credit names. Presets organise data only and do not claim regulatory validity. Roles, conditions, day/night and instrument durations, NVG, take-offs, landings, approaches, crew, training, instructor details and FSTD sessions are stored as fields. FSTD durations are excluded from aircraft flight totals and regular flight experience totals.

Calculated totals come from saved records. Imported starting totals remain a separate profile baseline and are included in complete backups; they are not silently mixed with calculated flight totals.

## Offline and sync behavior

- Sign in while online to load and cache the account's records. If the app is opened offline later, the user must explicitly choose **Open offline copy on this device** and acknowledge that this is a local-device copy, not a fresh online authentication. Reconnection requires a valid Supabase session to sync.
- After a successful load, flights and aircraft are cached in IndexedDB under the account user ID. Queued create, update and delete operations carry stable idempotency keys and are replayed in order. Offline profile and flight updates recognise writes already committed by the server after a lost response.
- Flight creates use `(user_id, client_uuid)` upsert idempotency. Updates and deletes compare the latest `updated_at` to the version the pilot edited. A newer server revision becomes an explicit conflict and is not overwritten automatically.
- The Sync control offers a deliberate choice: keep the server record or replace the rechecked server revision with the queued copy. If the device is shared, sign out; cached rows remain partitioned by account and are not cleared so they can sync on the next sign-in. Offline IndexedDB data is not encrypted at rest; anyone with access to the same browser profile or device may be able to inspect it. Do not use offline mode on shared or unmanaged devices.
- Only same-origin app assets are cached by the service worker. It never caches authenticated Supabase responses. Cache upgrades remove only older `pilot-book-web-*` Cache Storage entries; IndexedDB records and authentication storage remain untouched.

Offline use is subject to browser storage quotas, private-browsing behavior, account session expiry and device availability. An offline-created entry is local until the Sync state confirms upload. Export backups regularly, especially before changing devices or clearing browser data.

## Backup, restore and reports

The JSON backup format is versioned and includes flights, aircraft, pilot profile, regulatory preferences, imported starting totals, export time and documented time units. Restore validates the file, previews record counts, deduplicates known flight IDs and aircraft registrations, and only adds missing records; it never deletes server records. For an export from another account, the restored records are created under the currently authenticated user and remain subject to that user's RLS policies.

CSV contains flight and regulatory fields, including local time, timezone, UTC offset, role, FSTD and sign-off metadata. Use **Print report** and the browser's print-to-PDF option for a printable logbook. Confirm totals and timezone interpretation before using an export for official purposes.

## Language and accessibility

EN, PT and ES can be selected in the top bar. The responsive layout supports desktop and narrow mobile screens with safe-area spacing and bottom navigation. Forms have visible labels, keyboard focus styling and touch targets of at least 44 CSS pixels. Please test with keyboard-only navigation, a screen reader and high contrast settings before a public launch.

## Local development and checks

Serve the repository over `localhost` or HTTPS for the service worker:

```powershell
python -m http.server 8787 --bind 127.0.0.1
```

Open `http://127.0.0.1:8787/`. Automated checks use Node.js built-in test runner and need no paid services or package installation:

```powershell
node --test tests/*.test.mjs
node --check app.js
node --check core.js
node --check offline-store.js
node --check i18n.js
node --check sw.js
```

GitHub Actions runs those tests and JavaScript syntax checks on feature pushes and pull requests.

## Privacy and security notes

Pilot addresses, licence identifiers, training details and flight records are personal data. Keep the repository public source free of actual pilot records. Supabase RLS remains the access boundary; client-side user filters are an additional safeguard, not a replacement. Review policies in a staging project, check cross-account isolation with two test users, rotate any leaked keys, and avoid screenshots containing personal records.

A typed instructor name and timestamp in this app is an audit entry, not a cryptographic signature, identity verification or authority-approved countersignature. No product certification, legal compliance or acceptance by FAA, EASA or another authority is represented.

## Official domain and free web edition

- Canonical web address: https://mypilotbook.org/
- The web edition remains free. Installing the PWA on a device does not turn it into a paid native store app.
- The manifest and canonical metadata use the official domain. The install helper displays the browser's native install prompt where available and explains iOS Safari's Add to Home Screen flow.
- The app's offline cache contains only same-origin application assets. Authenticated Supabase API responses are not cached.

## iOS and Android native apps

The intended iOS and Android store editions are paid downloads, separately from the free web edition. Native store packaging and publishing are not yet complete. See [MOBILE_RELEASE_PLAN.md](MOBILE_RELEASE_PLAN.md) for the Capacitor path, device test matrix, required legal/store metadata, and owner approvals. Do not describe the PWA install flow as an App Store or Google Play release.
