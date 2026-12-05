# PILOT BOOK — Shared account and cross-platform records

## Product rule

Every pilot has one PILOT BOOK identity and one account-owned flight history. The same account is used on Web, iOS and Android. A flight, aircraft, pilot profile, regulatory preferences and instructor sign-off saved on any platform must be visible on the other platforms after synchronization.

There are not separate platform databases and there is no platform-specific copy of a pilot's authoritative records.

## Data ownership

The current application already scopes its Supabase operations to the authenticated user:
- `flights.user_id`
- `aircraft.user_id`
- `pilot_profiles.user_id`
- `flight_signoffs.user_id`

The application loads and writes these resources through the same Supabase project and authenticated user identity. The native apps must use this same account/backend contract. Supabase Row Level Security must enforce ownership; a client-supplied user ID is never sufficient authorization.

## Synchronization behavior

- Online writes are saved to the shared Supabase account.
- Offline writes are queued locally under the authenticated account ID.
- On reconnect, queued operations are reconciled with the shared server records.
- Use stable client UUIDs/idempotency keys to prevent duplicate flight creation.
- Preserve conflict detection; do not silently overwrite a newer server record.
- Switching accounts must never expose another account's offline cache.
- A successful write on one platform must become visible on the other after refresh/sync.

## Platform and subscription distinction

The Web app remains free. Native iOS and Android installations use the same PILOT BOOK account and data. A verified mobile subscription controls access to paid native-app functionality only; it must not block Web access or split the user's flight data. Store purchase evidence is verified server-side and linked to the signed-in PILOT BOOK user.

Cross-store account recognition must be consistent: a pilot signs into the same PILOT BOOK account on all platforms. Store transactions remain independently verified by Apple or Google; the account-level entitlement service maps verified store status to that user. No client-side premium flag is trusted.

## Existing test data reset

The current Web production project has a small tester population and its current records are explicitly not part of the public launch dataset. The launch reset is a separate, controlled operation:
1. Inventory account and row counts by table.
2. Create and verify a restorable backup/export.
3. Prepare the exact list of test Auth users and dependent records.
4. Obtain final confirmation of the inventory and backup.
5. Delete only the approved pre-launch test users and their owned test data.
6. Verify zero test accounts and zero orphaned records.
7. Do not repeat this reset after public launch. All accounts and records created after launch are real user data and must be retained.

Do not run a broad table truncate, drop production tables, or execute a destructive migration before the inventory and backup have been reviewed. The current schema migration containing a drop/recreate of `pilot_profiles` is not a substitute for this controlled reset and must not be run as a reset script.

## Release acceptance tests

- Create account on Web; sign in on iOS and Android with same account.
- Create flight on each platform; verify all three views show the same server record.
- Edit/delete flight on each platform; verify changes propagate.
- Create/edit aircraft and profile on all platforms; verify shared state.
- Test offline creation on mobile and web; reconnect and verify exactly-once sync.
- Test account switching and confirm private data isolation.
- Verify Row Level Security prevents one account reading or mutating another account's rows.
- Confirm Web remains free when native trial/subscription expires.
- Verify native trial and subscription status against Apple/Google sandbox transactions.
