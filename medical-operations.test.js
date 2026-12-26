'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),vm=require('node:vm');
const {controlledMedical,clearedRecord}=require('./field-test-fixtures');
const missions=Object.values(E.operations).filter(m=>m.medical);
const id='field-triageline-standard',key='silver-city-rescue-v1';
const profile=()=>{const p=E.newProfile();p.clears={rescue:1,service:1,siege:1,blackout:1};p.wins=1;return E.updateRoster(p);};
const kill=s=>s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0);
const xy=k=>k.split(',').map(Number);
function setup(m=id){const s=E.startOperation(profile(),m);kill(s);return s;}
function turn(s,actor,key){
 let n=0;while(s.phase==='battle'&&(E.active(s)?.id!==actor.id||s.turn.acted)&&n++<100)E.finishTurn(s);
 assert.equal(s.phase,'battle');const [x,y]=xy(key);Object.assign(actor,{x,y});return [x,y];
}
function runClear(m=id){const s=controlledMedical(setup(m));assert.equal(s.phase,'victory');assert.ok(E.validTacticalState(s));return s;}
test('Three emergency response maps, twelve exact variants, original casualty/cache/exit tiles and campaign gates',()=>{
 assert.equal(missions.length,12);assert.equal(new Set(missions.map(m=>m.map.join('\n'))).size,3);
 const p=E.newProfile();
 for(const m of missions)assert.equal(E.startOperation(p,m.id),null);
 const q=profile();for(const m of missions){
  const s=E.startOperation(q,m.id),d=E.medicalStatus(s);assert.ok(s&&E.validTacticalState(s));
  assert.equal(d.kits,1);assert.equal(d.evacuated,0);assert.equal(d.cacheCollected,false);
  assert.ok(d.patients.every(p=>E.tile(...xy(p.key),m.id)==='P'));assert.equal(E.tile(...xy(d.cache.key),m.id),'P');
  assert.ok(d.exits.every(k=>E.tile(...xy(k),m.id)==='X'));assert.equal(d.kits+d.cache.kits,d.patients.length);
  q.records??={};q.records[m.id]=clearedRecord(m.id,{rounds:8,standing:4,deployed:4,suppliesUsed:0,squadBoarded:0,crewExtracted:0});
  assert.ok(E.startOperation(q,m.id,undefined,'gridcontrol'));assert.ok(E.startOperation(q,m.id,undefined,'sealed'));
 }
 for(const [id,u] of Object.entries(q.units))u.deployed=id==='rook';
 for(const m of missions)assert.equal(E.startOperation(q,m.id),null);
});
test('Stabilize, carry, and explicit exit action consume individual actions; one-time cache and one casualty per recruit',()=>{
 const s=setup(),cfg=E.operations[id].medical,a=E.active(s),b=s.units.find(u=>u.side==='ally'&&u.id!==a.id),[p,q]=cfg.patients;
 const initialStock=E.copy(s.snapshot.stock);
 Object.assign(a,{x:2,y:3});assert.equal(E.interact(s,...xy(p.key)),false);
 assert.equal(E.interact(s,...turn(s,a,p.key)),true);assert.equal(E.medicalStatus(s).kits,0);
 assert.equal(E.interact(s,...xy(p.key)),false);
 assert.equal(E.interact(s,...turn(s,b,q.key)),false);
 assert.match(E.interaction(s,...xy(q.key)).message,/No mission kits/);
 assert.ok(E.interact(s,...turn(s,a,p.key)));assert.equal(E.medicalStatus(s).patients[0].carrier,a.id);
 assert.ok(E.interact(s,...turn(s,b,cfg.cache.key)));assert.equal(E.medicalStatus(s).kits,1);
 assert.equal(E.interact(s,...turn(s,b,cfg.cache.key)),false);
 assert.ok(E.interact(s,...turn(s,b,q.key)));
 assert.equal(E.interact(s,...turn(s,a,q.key)),false);assert.match(E.interaction(s,...xy(q.key)).message,/already carries/);
 Object.assign(a,{x:2,y:1});assert.equal(E.interact(s,1,1),false);
 assert.ok(E.interact(s,...turn(s,a,'1,1')));assert.equal(s.phase,'battle');
 assert.ok(E.interact(s,...turn(s,b,q.key)));assert.ok(E.interact(s,...turn(s,b,'1,6')));assert.equal(s.phase,'victory');
 assert.deepEqual(s.snapshot.stock,initialStock);assert.equal(E.missionSummary(s).medicalKitsUsed,2);assert.ok(E.validTacticalState(s));
 const settled=E.settle(s);assert.ok(settled&&E.validCampaignProgression(settled));assert.equal(E.settle(s),null);
});
test('Every variant settles once and archives exact patient evidence independent of the global supply inventory',()=>{
 for(const m of missions){
  const s=runClear(m.id),q=E.settle(s);assert.ok(q&&E.validCampaignProgression(q));
  const run=q.runHistory[m.id][0];assert.ok(E.validMedicalArchive(run,m.id));assert.equal(run.summary.patientsEvacuated,m.medical.patients.length);
  assert.equal(run.medicalEvents.length,1+3*m.medical.patients.length);assert.deepEqual(run.medicalLost,[]);
 }
});
test('Deadline and carrier loss are terminal failures; no clear rewards or duplicate settlement',()=>{
 const s=setup();while(s.phase==='battle')E.finishTurn(s);
 assert.equal(s.round,E.operations[id].medical.deadline.agent);assert.equal(s.phase,'failure');assert.equal(s.failureReason,'Evacuation window expired');
 const q=E.archiveFailure(s);assert.ok(q&&E.validCampaignProgression(q));assert.equal(q.credits,s.snapshot.credits);assert.equal(E.settle(s),null);
 const t=setup(),a=E.active(t),p=E.operations[id].medical.patients[0];
 assert.ok(E.interact(t,...turn(t,a,p.key)));assert.ok(E.interact(t,...turn(t,a,p.key)));
 a.hp=0;E.finishTurn(t);assert.equal(t.phase,'failure');assert.equal(t.failureReason,'A casualty carrier was lost');
 const archive=E.archiveFailure(t);assert.ok(archive&&E.validCampaignProgression(archive));assert.deepEqual(archive.runHistory[id][0].medicalLost,[p.key]);
 assert.equal(E.archiveFailure(t),null);
});
test('Extraction can win on the inclusive deadline with hostiles still standing; replay retains terminal metrics',()=>{
 const s=E.startOperation(profile(),id),m=E.operations[id],a=s.units.find(u=>u.side==='ally');
 assert.ok(E.interact(s,...turn(s,a,m.medical.cache.key)));
 for(const [i,p] of m.medical.patients.entries()){
  assert.ok(E.interact(s,...turn(s,a,p.key)));assert.ok(E.interact(s,...turn(s,a,p.key)));
  if(i===m.medical.patients.length-1){
   while(s.round<m.medical.deadline.agent)E.finishTurn(s);
  }
  assert.ok(E.interact(s,...turn(s,a,'1,1')));
 }
 assert.equal(s.phase,'victory');assert.equal(s.round,m.medical.deadline.agent);
 assert.ok(E.live(s).some(u=>u.side==='enemy'));assert.ok(E.validTacticalState(s));
 const q=E.settle(s);assert.ok(q&&E.validBattleReplay(q));assert.equal(q.battleReplay?.mission,id);
 assert.equal(q.battleReplay.frames.at(-1).metrics.patientsEvacuated,2);
 const bad=E.copy(q);bad.battleReplay.frames.at(-1).metrics.patientsEvacuated=1;assert.equal(E.validBattleReplay(bad),false);
});
test('Tampered active receipts and archived summary or event chains fail validation',()=>{
 const s=runClear(),p=E.settle(E.copy(s));
 for(const mutate of [t=>t.medicalEvents.pop(),t=>t.medicalEvents[0].target='1,1',t=>t.medicalEvents[1].actor='invented',t=>t.medicalEvents[1].x=0,t=>t.medicalEvents[1].round=0,t=>t.medicalEvents.at(-1).patient='3,2',t=>t.medicalEvents.at(-1).x=2,t=>t.turn.acted=false]){
  const t=E.copy(s);mutate(t);assert.equal(E.validTacticalState(t),false);assert.equal(E.settle(t),null);
 }
 for(const mutate of [t=>t.records[id].patientsEvacuated=1,t=>t.runHistory[id][0].summary.medicalCache=0,t=>t.runHistory[id][0].medicalEvents.pop(),t=>t.runHistory[id][0].medicalLost=['8,2']]){
  const t=E.copy(p);mutate(t);assert.equal(E.validCampaignProgression(t),false);
 }
 const old=E.startOperation(profile(),'field-supply-standard');old.medicalEvents=[];assert.equal(E.validTacticalState(old),false);
});
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' emergency response briefing, accessible controls, suspend and import validation',()=>{
  const s=runClear(),settled=E.settle(s),p=profile(),storage=new Map([[key,JSON.stringify(p)]]),hooks={};
  const panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};
  const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},location:{protocol:'file:'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>1,clearTimeout:()=>{}});
  const run=code=>vm.runInContext(code,ctx);
  for(const [,script] of fs.readFileSync(file,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
  const click=(action,value)=>hooks.click({target:{closest:()=>({dataset:{action,value}})}});
  click('menu','operations');assert.match(panel.innerHTML,/Concourse Triage/);assert.match(panel.innerHTML,/Tramway Casualty Recovery/);assert.match(panel.innerHTML,/Shelter Evacuation/);assert.match(panel.innerHTML,/Casualty evacuation plan/);
  click('operation-deploy',id);assert.match(panel.innerHTML,/Casualty evacuation · 0\/2 out/);assert.match(panel.innerHTML,/Mission kit cache/);
  const checkpoint=run('JSON.stringify(state)');click('suspend-battle','');click('resume-battle','');assert.equal(run('JSON.stringify(state)'),checkpoint);
  const backup=JSON.stringify({format:'silver-city-3d-save',version:1,profile:settled});assert.ok(run('readBackup('+JSON.stringify(backup)+')'));
  const bad=E.copy(settled);bad.runHistory[id][0].medicalEvents.pop();assert.throws(()=>run('readBackup('+JSON.stringify(JSON.stringify({format:'silver-city-3d-save',version:1,profile:bad}))+')'),/Invalid save/);
 });
}
