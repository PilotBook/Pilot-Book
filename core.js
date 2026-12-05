;(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.PilotBookCore=api;
})(typeof globalThis==='undefined'?this:globalThis,function(){
  'use strict';
  const AUTHORITIES={
    FAA:{name:'FAA · United States',ruleset:'14 CFR Part 61 / §61.51',version:'2026.1',functions:['PIC','Co-pilot / SIC','Solo','SPIC','PICUS','Dual','Cruise-relief','FI','FE','Other']},
    EASA:{name:'EASA · European Union',ruleset:'Part-FCL / FCL.050',version:'2026.1',functions:['PIC','Co-pilot / SIC','Solo','SPIC','PICUS','Dual','Cruise-relief','FI','FE','Other']},
    UK_CAA:{name:'UK CAA · United Kingdom',ruleset:'UK Part-FCL',version:'2026.1',functions:['PIC','Co-pilot / SIC','Solo','SPIC','PICUS','Dual','Cruise-relief','FI','FE','Other']},
    TRANSPORT_CANADA:{name:'Transport Canada',ruleset:'CARs Standard 421',version:'2026.1',functions:['PIC','Co-pilot / SIC','Solo','Dual','Instructor','Examiner','Other']},
    ANAC_BRAZIL:{name:'ANAC · Brazil',ruleset:'RBAC 61',version:'2026.1',functions:['PIC','Co-pilot / SIC','Solo','Dual','Instrutor','Examinador','Other']},
    ICAO_OTHER:{name:'ICAO / Other national authority',ruleset:'Configurable national ruleset',version:'custom',functions:['PIC','Co-pilot / SIC','Solo','Dual','Instructor','Examiner','Other']}
  };
  function toMinutes(value){const m=String(value||'').match(/^(\d{1,4}):([0-5]\d)$/);return m?Number(m[1])*60+Number(m[2]):0}
  function formatMinutes(value){const n=Math.max(0,Math.round(Number(value)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
  function localDateTimeToUTC(date,time,offsetMinutes,rolloverDays=0){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error('Invalid local date or time');
    const offset=Number(offsetMinutes);if(!Number.isInteger(offset)||offset < -840||offset>840)throw new Error('UTC offset must be between −14:00 and +14:00');
    const [y,m,d]=date.split('-').map(Number),[h,min]=time.split(':').map(Number);
    return new Date(Date.UTC(y,m-1,d+Number(rolloverDays||0),h,min)-offset*60000).toISOString();
  }
  function localDateTimeInZoneToUTC(date,time,timeZone,rolloverDays=0){
    if(!timeZone)return localDateTimeToUTC(date,time,0,rolloverDays);
    const [y,m,d]=date.split('-').map(Number),[h,min]=time.split(':').map(Number),target=Date.UTC(y,m-1,d+Number(rolloverDays||0),h,min);
    const formatter=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    let guess=target;
    for(let i=0;i<4;i++){const parts=Object.fromEntries(formatter.formatToParts(new Date(guess)).map(p=>[p.type,p.value]));const shown=Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day),Number(parts.hour),Number(parts.minute));guess=target-(shown-guess)}
    const check=Object.fromEntries(formatter.formatToParts(new Date(guess)).map(p=>[p.type,p.value]));
    if(Number(check.year)!==y||Number(check.month)!==m||Number(check.day)!==d+Number(rolloverDays||0)||Number(check.hour)!==h||Number(check.minute)!==min)throw new Error('Local time does not exist in this timezone because of a daylight-saving transition');
    return new Date(guess).toISOString();
  }
  function arrivalRollover(departureDate,departureTime,arrivalTime){
    if(!departureDate||!departureTime||!arrivalTime)return 0;
    return arrivalTime<departureTime?1:0;
  }
  function authorityProfile(key){return AUTHORITIES[key]||AUTHORITIES.ICAO_OTHER}
  function normalizeFlight(row){const f=row||{};return {...f,role:f.role||f.pilot_role||'Other',total:f.total||formatMinutes(Number(f.flight_time_hours||0)*60),_id:f._id||f.id||null,_updatedAt:f._updatedAt||f.updated_at||null,_clientUuid:f._clientUuid||f.client_uuid||null}}
  function makeBackup({flights=[],aircraft=[],profile={},regulatorySettings={},startingTotals={}}={},now=new Date()){
    return {app:'PILOT BOOK',schemaVersion:3,exportedAt:now.toISOString(),units:{time:'HH:MM',distance:'nautical miles',speed:'knots',timezone:'local time and UTC offset'},flights,aircraft,profile,regulatorySettings,startingTotals};
  }
  function validateBackup(input){
    const data=typeof input==='string'?JSON.parse(input):input;
    if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('Backup must be a JSON object');
    const flights=Array.isArray(data)?data:(data.flights||[]),aircraft=Array.isArray(data.aircraft)?data.aircraft:[];
    if(!Array.isArray(flights)||flights.some(f=>!f||typeof f!=='object'||(!f.date&&!f.flight_date)||!/^\d{1,4}:[0-5]\d$/.test(f.total||formatMinutes(Number(f.flight_time_hours||0)*60))))throw new Error('Backup contains an invalid flight record');
    if(aircraft.some(a=>!a||typeof a!=='object'||!a.registration))throw new Error('Backup contains an invalid aircraft record');
    return {schemaVersion:Number(data.schemaVersion||data.formatVersion||1),flights,aircraft,profile:data.profile||{},regulatorySettings:data.regulatorySettings||{},startingTotals:data.startingTotals||{}};
  }
  function mergeByStableId(existing,incoming,key='_id'){
    const result=new Map((existing||[]).map(row=>[String(row[key]||row.id||row._clientUuid||row.client_uuid),row]));
    for(const row of incoming||[]){const stable=String(row[key]||row.id||row._clientUuid||row.client_uuid||'');if(!stable)throw new Error('Every imported record must have a stable id');if(!result.has(stable))result.set(stable,row)}
    return [...result.values()];
  }
  function classifyConflict(local,server){
    if(!server)return {state:'missing-server-record',action:'manual-review'};
    const expected=local.baseUpdatedAt||null,actual=server.updated_at||null;
    if(!expected||!actual||String(actual)!==String(expected))return {state:'conflict',action:'keep-both-and-review'};
    return {state:'safe-to-apply',action:'apply'};
  }
  function summarize(flights=[],startingTotals={}){
    const totals={};for(const flight of flights){for(const key of ['total','pic','night','actual','simulated'])totals[key]=(totals[key]||0)+toMinutes(flight[key])}
    return {calculated:Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,formatMinutes(v)])),starting:startingTotals,combined:Object.fromEntries(Object.keys(totals).map(k=>[k,formatMinutes(totals[k]+toMinutes(startingTotals[k]))]))};
  }
  return {AUTHORITIES,toMinutes,formatMinutes,localDateTimeToUTC,localDateTimeInZoneToUTC,arrivalRollover,authorityProfile,normalizeFlight,makeBackup,validateBackup,mergeByStableId,classifyConflict,summarize};
});
