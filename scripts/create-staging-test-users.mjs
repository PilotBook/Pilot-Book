#!/usr/bin/env node
/**
 * Create or reset disposable FAA/EASA test users in the isolated Pilot Book staging project.
 *
 * Required environment:
 *   SUPABASE_URL=https://osotssamisglowbcwfaj.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY=<staging service_role/secret key>
 *   PILOTBOOK_TEST_PASSWORD=<optional shared temporary password>
 *
 * If PILOTBOOK_TEST_PASSWORD is omitted, secure random passwords are generated.
 * If supplied, the same temporary password is set for BOTH test accounts.
 * Never commit the service-role key or paste it into ChatGPT.
 * Run locally: node scripts/create-staging-test-users.mjs
 */
import { randomBytes } from 'node:crypto';

const EXPECTED_URL = 'https://osotssamisglowbcwfaj.supabase.co';
const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const sharedTestPassword = process.env.PILOTBOOK_TEST_PASSWORD || '';

if (url !== EXPECTED_URL) {
  throw new Error(`Refusing to run: SUPABASE_URL must be exactly ${EXPECTED_URL}`);
}
if (!serviceKey) {
  throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY. Set it locally; never commit or share it.');
}
if (sharedTestPassword && sharedTestPassword.length < 8) {
  throw new Error('PILOTBOOK_TEST_PASSWORD must contain at least 8 characters.');
}

const pilots = [
  { email: 'pilot.faa.test@pilotbook.dev', authority: 'FAA', rules: '14 CFR Part 61 / §61.51' },
  { email: 'pilot.easa.test@pilotbook.dev', authority: 'EASA', rules: 'Regulation (EU) No 1178/2011' },
];

async function request(method, path, body, prefer) {
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;
  const response = await fetch(`${url}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch {}
  if (!response.ok) {
    const message = data.msg || data.message || data.error_description || data.error || raw || response.statusText;
    throw new Error(`${path} failed (${response.status}): ${message}`);
  }
  return data;
}

const listing = await request('GET', '/auth/v1/admin/users?page=1&per_page=100');
const existingUsers = listing.users || [];

for (const pilot of pilots) {
  const password = sharedTestPassword || randomBytes(24).toString('base64url');
  const existing = existingUsers.find(user => (user.email || '').toLowerCase() === pilot.email);
  let userId;

  if (existing?.id) {
    await request('PUT', `/auth/v1/admin/users/${existing.id}`, { password });
    userId = existing.id;
  } else {
    const created = await request('POST', '/auth/v1/admin/users', {
      email: pilot.email,
      password,
      email_confirm: true,
      user_metadata: {
        pilot_book_test_account: true,
        primary_authority: pilot.authority,
      },
    });
    userId = created.id || created.user?.id;
    if (!userId) throw new Error(`Auth user created for ${pilot.email}, but no user ID was returned.`);
  }

  console.log(`\n${existing ? 'Reset' : 'Created'} ${pilot.authority} staging account`);
  console.log(`Email: ${pilot.email}`);
  console.log(`Password: ${password}`);
  console.log('Save this password now; it will not be printed again.');

  await request('POST', '/rest/v1/pilot_profiles?on_conflict=user_id', {
    user_id: userId,
    primary_authority: pilot.authority,
    ruleset_reference: pilot.rules,
    ruleset_version: '2026.1',
    regulatory_preferences: {
      authority: pilot.authority,
      ruleset_reference: pilot.rules,
      staging_test_account: true,
    },
  }, 'resolution=merge-duplicates,return=minimal');
}

console.log('\nBoth staging users are ready. Both passwords were reset/generated in this run.');
