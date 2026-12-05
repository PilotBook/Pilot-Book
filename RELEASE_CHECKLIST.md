# PILOT BOOK release checklist

## Before any production migration

- [ ] Review the additive migration and the current `flights` and `aircraft` schemas in a disposable/staging Supabase project.
- [ ] Apply it only to staging first; verify own-user RLS with two separate accounts.
- [ ] Confirm legacy flight rows and Aircraft Management rows remain byte-for-byte unchanged after migration.
- [ ] Test profile persistence, flight audit rows, instructor sign-offs, FSTD rows and idempotent retry.
- [ ] Check the branch CI run and complete local automated test suite.
- [ ] Review migration rollback/recovery plan and take a verified Supabase backup.

## Product and device validation

- [ ] Desktop 1440 × 900: dashboard, flight entry, aircraft management, regulatory profile, reports and print-to-PDF.
- [ ] Mobile 390 × 844 and 360 × 800: no horizontal viewport overflow, safe-area inset, bottom navigation, 44 px controls and search field width.
- [ ] Test a current iPhone Safari and Android Chrome on real devices, including install and cold-start offline use.
- [ ] Test offline flight create, edit and delete; reconnect; verify exactly-once sync and explicit conflict choices.
- [ ] Test account switch and sign-out; confirm user A's IndexedDB cache never appears in user B's session.
- [ ] Test backup/restore preview and merge using synthetic data, including an old-format backup.
- [ ] Review EN, PT and ES copy, keyboard operation, focus order, screen-reader labels and WCAG AA contrast.

## Release controls

- [ ] Confirm no test data or screenshots contain pilot personal information.
- [ ] Confirm no production migration was run without separate approval.
- [ ] Confirm no production deployment occurred.
- [ ] Confirm explicit non-certification disclaimer and known limitations are present.
