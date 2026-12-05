import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const core=require('../core.js');

test('duration helpers preserve hours beyond 24 and reject malformed values',()=>{
  assert.equal(core.toMinutes('125:08'),7508);
  assert.equal(core.formatMinutes(7508),'125:08');
  assert.equal(core.toMinutes('02:70'),0);
});

test('local and UTC times account for explicit offsets and date rollover',()=>{
  assert.equal(core.localDateTimeToUTC('2026-12-05','01:30',60),'2026-12-05T00:30:00.000Z');
  assert.equal(core.arrivalRollover('2026-12-05','23:40','00:15'),1);
  assert.equal(core.localDateTimeToUTC('2026-12-05','00:15',0,1),'2026-12-06T00:15:00.000Z');
  assert.throws(()=>core.localDateTimeToUTC('2026-12-05','01:00',999),/offset/);
});

test('named IANA zones calculate UTC from the selected local date, including summer time',()=>{
  assert.equal(core.localDateTimeInZoneToUTC('2026-07-12','12:00','Europe/Lisbon'),'2026-07-12T11:00:00.000Z');
  assert.equal(core.localDateTimeInZoneToUTC('2026-01-12','12:00','Europe/Lisbon'),'2026-01-12T12:00:00.000Z');
  assert.throws(()=>core.localDateTimeInZoneToUTC('2026-03-29','01:30','Europe/Lisbon'),/daylight-saving/);
});

test('authority presets are explicit, versioned and extensible',()=>{
  for(const key of ['FAA','EASA','UK_CAA','TRANSPORT_CANADA','ANAC_BRAZIL','ICAO_OTHER']){
    const profile=core.authorityProfile(key);assert.ok(profile.ruleset);assert.ok(profile.version);assert.ok(profile.functions.includes('Other'));
  }
  assert.deepEqual(core.authorityProfile('custom').name,core.AUTHORITIES.ICAO_OTHER.name);
});

test('legacy flight backups remain readable and invalid backups are rejected',()=>{
  const parsed=core.validateBackup({formatVersion:2,flights:[{date:'2020-01-01',total:'01:25',from:'LPPT'}]});
  assert.equal(parsed.flights.length,1);assert.equal(parsed.schemaVersion,2);
  assert.throws(()=>core.validateBackup({flights:[{date:'2020-01-01',total:'bad'}]}),/invalid flight/);
});

test('new backups include all private account datasets and documented units',()=>{
  const data=core.makeBackup({flights:[{id:'f1'}],aircraft:[{id:'a1'}],profile:{legal_name:'Pilot'},regulatorySettings:{authority:'EASA'},startingTotals:{total:'10:00'}});
  assert.equal(data.schemaVersion,3);assert.equal(data.flights.length,1);assert.equal(data.aircraft.length,1);assert.equal(data.units.time,'HH:MM');
});

test('backup merge deduplicates stable IDs and never removes existing rows',()=>{
  const merged=core.mergeByStableId([{_id:'old',date:'2020-01-01'}],[{_id:'old',date:'changed'},{_id:'new'}]);
  assert.equal(merged.length,2);assert.equal(merged[0].date,'2020-01-01');
  assert.throws(()=>core.mergeByStableId([], [{}]),/stable id/);
});

test('offline sync only applies against the observed server version',()=>{
  assert.equal(core.classifyConflict({baseUpdatedAt:'2026-01-01T00:00:00Z'},{updated_at:'2026-01-01T00:00:00Z'}).action,'apply');
  assert.equal(core.classifyConflict({baseUpdatedAt:'2026-01-01T00:00:00Z'},{updated_at:'2026-01-02T00:00:00Z'}).action,'keep-both-and-review');
  assert.equal(core.classifyConflict({},{ }).state,'conflict');
});

test('calculated flight totals remain separate from imported starting totals',()=>{
  const result=core.summarize([{total:'01:30',night:'00:20',role:'PIC',pic:'01:30'}],{total:'12:00',pic:'04:00'});
  assert.equal(result.calculated.total,'1:30');assert.equal(result.starting.total,'12:00');assert.equal(result.combined.total,'13:30');
});
