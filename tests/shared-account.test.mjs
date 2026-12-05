import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const model = await readFile(new URL('../SHARED_ACCOUNT_DATA_MODEL.md', import.meta.url), 'utf8');
const entitlement = await readFile(new URL('../supabase/migrations/202612050003_mobile_store_entitlements.sql', import.meta.url), 'utf8');
const reset = await readFile(new URL('../supabase/diagnostics/20261205_prelaunch_reset_inventory.sql', import.meta.url), 'utf8');
const cap = await readFile(new URL('../capacitor.config.ts', import.meta.url), 'utf8');

test('shared account contract explicitly covers all three platforms and user-owned records', () => {
  for (const platform of ['Web', 'iOS', 'Android']) assert.match(model, new RegExp(platform));
  for (const table of ['flights.user_id','aircraft.user_id','pilot_profiles.user_id','flight_signoffs.user_id']) assert.ok(model.includes(table));
});

test('native app points to curated shared app assets', () => {
  assert.match(cap, /appId: 'org\.mypilotbook\.app'/);
  assert.match(cap, /webDir: 'native-web'/);
});

test('mobile entitlements are linked to auth users and readable only by their owner', () => {
  assert.match(entitlement, /user_id uuid not null references auth\.users\(id\)/);
  assert.match(entitlement, /auth\.uid\(\) = user_id/);
  assert.match(entitlement, /revoke all on public\.mobile_store_transactions from anon, authenticated/i);
  assert.match(entitlement, /revoke all on public\.mobile_entitlements from anon, authenticated/i);
  assert.doesNotMatch(entitlement, /drop table/i);
});

test('pre-launch inventory is read-only', () => {
  assert.match(reset, /READ-ONLY INVENTORY ONLY/);
  assert.doesNotMatch(reset, /\b(delete|truncate|drop|update|insert)\s+(from\s+)?(public\.|auth\.)/i);
});
