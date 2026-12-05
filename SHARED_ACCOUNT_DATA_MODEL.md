# PILOT BOOK — Shared account and cross-platform records

## Product rule
Every pilot has one PILOT BOOK account and one authoritative flight history shared by Web, iOS and Android. A flight recorded on any platform must appear on the other platforms after synchronization. There are no separate platform databases.

## Existing data model
The current Web application already reads and writes the same Supabase project using the authenticated user identity. The application uses user-scoped records in:
- `flights.user_id`
- `aircraft.user_id`
- `pilot_profiles.user_id`
- `flight_signoffs.user_id`

The native apps must use this same Supabase account and data contract. Supabase Row Level Security remains the ownership boundary. A user-supplied ID in the client is never proof of authorization.

## Synchronization requirements
- Online writes go to the shared Supabase account.
- Offline writes are queued locally under the authenticated account ID.
- Reconnect sync reconciles with the shared server records.
- Stable client UUIDs/idempotency keys prevent duplicate flight creation.
- Conflict detection must not silently overwrite a newer server record.
- Switching accounts must not expose another account's offline cache.
- A successful write on one platform must become visible on the others after refresh/sync.

## Subscription distinction
Web remains free. Native iOS and Android are free to install, include one month trial and then an annual subscription (price pending). Native subscription status must never block Web access or split the user's records. Verified store transactions are associated with the signed-in PILOT BOOK user. Apple and Google transactions are independently verified; the account entitlement service maps verified status to that user.

## Pre-launch test-data reset
The current Web production project has a small tester population. Its existing test accounts and records are not to be migrated into the public launch dataset. Reset is a separate controlled operation:
1. Inventory account and row counts.
2. Create and verify a restorable export/backup.
3. Identify the exact test Auth users and dependent rows.
4. Review the inventory and backup.
5. Delete only the approved pre-launch test users and owned test records.
6. Verify counts and referential integrity.
7. Never repeat this reset after public launch; all subsequent accounts and records are real user data.

Do not run broad TRUNCATE/DROP commands or the existing drop/recreate profile migration as a reset shortcut. The read-only inventory SQL is in `supabase/diagnostics/20261205_prelaunch_reset_inventory.sql`. No deletion is performed by that script.

## Release acceptance tests
- Create account on Web; sign in on iOS and Android with same account.
- Create flight on each platform; verify all three views show the same server record.
- Edit/delete flights on each platform and verify propagation.
- Create/edit aircraft and profile on all platforms and verify shared state.
- Test offline creation on mobile and web; reconnect and verify exactly-once sync.
- Test account switching and private-data isolation.
- Verify RLS blocks one account reading or mutating another account's rows.
- Confirm Web remains free when native trial/subscription expires.
- Verify trial and subscription status against Apple/Google sandbox transactions.
