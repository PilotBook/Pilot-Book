import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');

test('all JavaScript sources, including the inline app, parse',()=>{
  for(const name of ['app.js','core.js','offline-store.js','i18n.js','sw.js'])new vm.Script(fs.readFileSync(path.join(root,name),'utf8'),{filename:name});
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const inline=[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  inline.forEach((match,index)=>new vm.Script(match[1],{filename:`index.inline-${index}.js`}));
  assert.match(html,/<script src="\.\/app\.js"><\/script>/);
});

test('PWA manifest is valid and all precached local assets exist',()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
  assert.equal(manifest.display,'standalone');
  const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  const list=sw.match(/const ASSETS=\[(.*?)\];/s);assert.ok(list);
  for(const asset of [...list[1].matchAll(/'\.\/([^']*)'/g)].map(x=>x[1]))assert.ok(fs.existsSync(path.join(root,asset)),`missing cached asset ${asset}`);
});

test('production reset migration is scoped to the explicitly approved pilot data reset',()=>{
  const dir=path.join(root,'supabase','migrations');
  const files=fs.readdirSync(dir).filter(name=>name.endsWith('.sql'));
  assert.ok(files.length>0,'migration is present');
  const sql=files.map(name=>fs.readFileSync(path.join(dir,name),'utf8')).join('\n').toLowerCase();
  assert.match(sql,/add column if not exists client_uuid/);
  assert.match(sql,/drop table if exists public\.pilot_profiles cascade/);\n  assert.match(sql,/create table public\.pilot_profiles/);
  assert.match(sql,/flights_owner_guard on public\.flights as restrictive/);
  assert.match(sql,/enable row level security/);
  assert.match(sql,/auth\.uid\(\)\s*=\s*user_id/);
  assert.match(sql,/create unique index if not exists flights_user_client_uuid_unique/);
  assert.doesNotMatch(sql,/\bdrop\s+table\b|\btruncate\b|\bdelete\s+from\s+public\.(flights|aircraft|pilot_profiles)\b/);
});

test('app avoids caching authenticated Supabase API responses in service-worker cache',()=>{
  const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  assert.match(sw,/if\(!sameOrigin\)return/);
  assert.match(sw,/pilot-book-staging-v1/);
  assert.match(sw,/pilot-book-staging-/);
});

test('legacy flight record mapping and user scoping remain present',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8')+fs.readFileSync(path.join(root,'app.js'),'utf8');
  for(const field of ['flight_date','departure','arrival','flight_time_hours','extra_data'])assert.ok(html.includes(field),`legacy flight field ${field}`);
  assert.match(html,/currentUser\.id/);
});

test('aircraft CRUD is scoped to the signed-in user and matches the public schema',()=>{
  const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
  for(const column of ['registration','manufacturer','model','category','engine_type','serial_number','year_manufactured','notes','user_id'])assert.ok(app.includes(column),`aircraft field ${column}`);
  for(const operation of ["from('aircraft').select", "from('aircraft').insert", "from('aircraft').update", "from('aircraft').delete"])assert.ok(app.includes(operation),`missing ${operation}`);
  assert.match(app,/from\('aircraft'\)\.select\('\*'\)\.eq\('user_id',currentUser\.id\)/);
  assert.match(app,/from\('aircraft'\)\.update\(payload\)\.eq\('id',editingAircraftId\)\.eq\('user_id',currentUser\.id\)\.eq\('updated_at',prior\._updatedAt\)/);
  assert.match(app,/from\('aircraft'\)\.delete\(\)\.eq\('id',id\)\.eq\('user_id',currentUser\.id\)\.select\('id'\)/);
});

test('offline mutations are private, idempotent and compare server versions before updates',()=>{
  const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
  const offline=fs.readFileSync(path.join(root,'offline-store.js'),'utf8');
  assert.match(offline,/key=\(userId,id\)=>`\$\{userId\}:\$\{id\}`/);
  assert.match(offline,/row\.userId===userId/);
  assert.match(app,/onConflict:'user_id,client_uuid'/);
  assert.match(app,/updated_at',source\._updatedAt\)/);
  assert.match(app,/existing\.updated_at!==source\._updatedAt/);
  assert.match(app,/operation==='aircraft_delete'/);
});

test('cached offline identity is restored only when the browser is offline and aircraft sync uses the active owner',()=>{
  const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
  assert.match(app,/async function loadOfflineIdentity\(\)\{if\(online\(\)\)return false;/);
  assert.match(app,/localStorage\.getItem\('pilotbook_active_user_id'\)/);
  assert.match(app,/localStorage\.removeItem\('pilotbook_active_user_id'\)/);
  assert.match(app,/aircraft_create/);
  assert.match(app,/insert\(\{\.\.\.fields,user_id:currentUser\.id\}\)/);
});;


test('offline aircraft update strips local-only metadata before Supabase writes',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.equal((app.match(/_conflict,_updatedAt,\.\.\.fields/g)||[]).length,2);
});
test('offline aircraft create retry recognizes an identical row after a lost response',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(app,/alreadyApplied=comparable\.every/);
 assert.match(app,/if\(alreadyApplied\)\{await Offline\.removeQueue/);
 assert.match(app,/Registration already exists with different aircraft details/);
});

test('flight conflict review badge is an actionable control',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(app,/data-conflict-review/);
 assert.match(app,/if\(review\)\{resolveConflicts\(\);return\}/);
});

test('offline aircraft update retry recognizes a write already committed by the server',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(app,/alreadyApplied=item\.operation==='aircraft_update'&&comparable\.every/);
 assert.match(app,/if\(alreadyApplied\)\{await Offline\.removeQueue/);
});

test('offline profile retry recognizes a profile already committed by the server',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(app,/profileAlreadyApplied=Boolean\(currentProfile\)/);
 assert.match(app,/if\(profileAlreadyApplied\)\{profileUpdatedAt=currentProfile\.updated_at/);
});
test('offline flight update retry recognizes a write already committed by the server',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(app,/flightAlreadyApplied=item\.operation==='update'/);
 assert.match(app,/if\(flightAlreadyApplied\)\{if\(item\.record\.signoff_status==='signed'\)await syncSignoff/);
});

test('retry comparison loads complete server profile and flight rows',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(app,/async function getServerFlight\(id\)\{const \{data,error\}=await sb\.from\('flights'\)\.select\('\*'\)/);
 assert.match(app,/async function getServerProfile\(\)\{const \{data,error\}=await sb\.from\('pilot_profiles'\)\.select\('\*'\)/);
});

test('offline cached records require an explicit local access acknowledgement',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(html,/id="offlineAccess"/);
 const start=app.indexOf('async function loadOfflineIdentity()');
 const end=app.indexOf('async function openOfflineCopy()',start);
 assert.ok(start>=0&&end>start);
 const offer=app.slice(start,end);
 assert.match(offer,/offlineAccess/);
 assert.doesNotMatch(offer,/currentUser=/);
 assert.match(app,/async function openOfflineCopy\(\)[\s\S]*?confirm\('Open the locally saved Pilot Book/);
});
