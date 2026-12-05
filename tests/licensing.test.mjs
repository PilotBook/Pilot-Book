import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const migration=fs.readFileSync(path.join(root,'supabase/migrations/202612050002_commercial_licensing_foundation.sql'),'utf8').toLowerCase();

test('commercial licensing migration is additive and isolated from production deployment',()=>{
  assert.match(migration,/create table if not exists public\.pilot_entitlements/);
  assert.match(migration,/create table if not exists public\.pilot_offer_campaigns/);
  assert.match(migration,/create table if not exists public\.pilot_offer_codes/);
  assert.match(migration,/references auth\.users\(id\) on delete cascade/);
  assert.doesNotMatch(migration,/\bdrop\s+table\b|\btruncate\b|\bdelete\s+from\s+public\.(flights|aircraft|pilot_profiles)\b/);
});

test('entitlements are private and users can only read their own access',()=>{
  assert.match(migration,/alter table public\.pilot_entitlements enable row level security/);
  assert.match(migration,/auth\.uid\(\) = user_id/);
  assert.match(migration,/revoke all on public\.pilot_entitlements from anon, authenticated/);
  assert.match(migration,/grant select on public\.pilot_entitlements to authenticated/);
});

test('trial can be started once per authenticated account and lasts 30 days',()=>{
  assert.match(migration,/pilot_entitlements_one_trial_per_user/);
  assert.match(migration,/pilot_book_start_trial_after_signup/);
  assert.match(migration,/pilot_book_ensure_trial\(\)/);
  assert.match(migration,/now\(\)\+interval '30 days'/);
  assert.match(migration,/on conflict \(user_id\) where source = 'trial' do nothing/);
});

test('offer codes are stored as hashes and redeemed atomically once',()=>{
  assert.match(migration,/code_hash text not null unique/);
  assert.match(migration,/extensions\.digest\(convert_to\(upper\(btrim\(p_code\)\)/);
  assert.match(migration,/where code_hash = v_hash for update/);
  assert.match(migration,/status='redeemed', redeemed_by=v_user_id, redeemed_at=now\(\)/);
  assert.match(migration,/status = 'available'/);
  assert.match(migration,/restricted_email/);
  assert.match(migration,/revoke all on public\.pilot_offer_campaigns, public\.pilot_offer_codes from anon, authenticated/);
});

test('only authenticated users can redeem their own code and query their own access',()=>{
  assert.match(migration,/v_user_id uuid := auth\.uid\(\)/);
  assert.match(migration,/grant execute on function public\.pilot_book_redeem_offer_code\(text\) to authenticated/);
  assert.match(migration,/grant execute on function public\.pilot_book_get_my_access\(\) to authenticated/);
  assert.match(migration,/grant execute on function public\.pilot_book_ensure_trial\(\) to authenticated/);
});
