'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),vm=require('node:vm');
const {controlledEngineering,clearedRecord}=require('./field-test-fixtures');
const missions=Object.values(E.operations).filter(m=>m.engineering),id='field-braceway-standard',key='silver-city-rescue-v1';
const profile=()=>{const p=E.newProfile();p.clears={rescue:1,service:1,siege:1,blackout:1};p.wins=1;return E.updateRoster(p);};
const kill=s=>s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0),xy=k=>k.split(',').map(Number);
function setup(m=id){const s=E.startOperation(profile(),m);kill(s);return s;}
function turn(s,actor,key){
 let n=0;while(s.phase==='battle'&&(E.active(s)?.id!==actor.id||s.turn.acted)&&n++<100)E.finishTurn(s);
 assert.equal(s.phase,'battle');const [x,y]=xy(key);Object.assign(actor,{x,y});return [x,y];
}
function runClear(m=id){const s=controlledEngineering(setup(m));assert.equal(s.phase,'victory');assert.ok(E.validTacticalState(s));return s;}
test('Three engineering maps, twelve difficulty variants, unique objective tiles and campaign gates',()=>{
 assert.equal(missions.length,12);assert.equal(new Set(missions.map(m=>m.map.join('\n'))).size,3);
 for(const m of missions){
  assert.equal(E.startOperation(E.newProfile(),m.id),null);
  const q=profile(),s=E.startOperation(q,m.id),d=E.engineeringStatus(s);assert.ok(s&&E.validTacticalState(s));
  assert.equal(d.materials,2);assert.equal(d.sites[0].integrity,1);assert.ok(d.sites.slice(1).every(n=>n.integrity===0));
  const keys=[...d.sites.map(n=>n.key),d.cache,d.console];assert.equal(new Set(keys).size,keys.length);assert.ok(keys.every(k=>E.tile(...xy(k),m.id)==='P'));
  q.records??={};q.records[m.id]=clearedRecord(m.id,{rounds:8,standing:4,deployed:4,suppliesUsed:0,squadBoarded:0,crewExtracted:0});
  assert.ok(E.startOperation(q,m.id,undefined,'gridcontrol'));assert.ok(E.startOperation(q,m.id,undefined,'sealed'));
  for(const [id,u] of Object.entries(q.units))u.deployed=id==='rook';assert.equal(E.startOperation(q,m.id),null);
 }
});
test('Cache once, repair and build consume different material amounts, explicit commission requires full integrity',()=>{
 const s=setup(),m=E.operations[id],cfg=m.engineering,a=E.active(s),[p,q]=cfg.sites,stock=E.copy(s.snapshot.stock);
 assert.equal(E.interact(s,...turn(s,a,cfg.console)),false);assert.match(E.interaction(s,...xy(cfg.console)).message,/full integrity/);
 assert.ok(E.interact(s,...turn(s,a,q.key)));assert.equal(E.engineeringStatus(s).materials,0);
 assert.equal(E.interact(s,...turn(s,a,p.key)),false);assert.match(E.interaction(s,...xy(p.key)).message,/One mission material/);
 assert.ok(E.interact(s,...turn(s,a,cfg.cache)));assert.equal(E.engineeringStatus(s).materials,cfg.stock);
 assert.equal(E.interact(s,...turn(s,a,cfg.cache)),false);assert.match(E.interaction(s,...xy(cfg.cache)).message,/already collected/);
 assert.ok(E.interact(s,...turn(s,a,p.key)));assert.equal(E.engineeringStatus(s).sites[0].integrity,2);
 assert.equal(E.interact(s,...xy(p.key)),false);
 assert.ok(E.interact(s,...turn(s,a,p.key)));assert.equal(E.engineeringStatus(s).sites[0].integrity,3);
 assert.equal(E.interact(s,...turn(s,a,p.key)),false);
 assert.ok(E.interact(s,...turn(s,a,cfg.console)));assert.equal(s.phase,'victory');
 assert.deepEqual(s.snapshot.stock,stock);assert.equal(E.missionSummary(s).materialsSpent,4);assert.ok(E.validTacticalState(s));
});
test('Each threatened nonzero installation loses one integrity per completed round; destroyed installation can be rebuilt',()=>{
 const hard='field-braceway-commander',s=E.startOperation(profile(),hard),cfg=E.operations[hard].engineering,a=s.units.find(u=>u.side==='ally'),foes=s.units.filter(u=>u.side==='enemy');
 Object.assign(foes[0],{x:4,y:2});Object.assign(foes[1],{x:3,y:1});
 const old=s.round;while(s.round===old&&s.phase==='battle')E.finishTurn(s);
 let d=E.engineeringStatus(s);assert.equal(d.sites[0].integrity,0);assert.equal(d.damage,1);assert.equal(s.engineeringChecks[0].hits.length,1);
 assert.equal(s.engineeringChecks[0].hits[0].site,cfg.sites[0].key);assert.ok(E.validTacticalState(s));
 Object.assign(foes[0],{x:9,y:6});Object.assign(foes[1],{x:9,y:5});Object.assign(foes[2],{x:7,y:6});
 assert.ok(E.interact(s,...turn(s,a,cfg.sites[0].key)));
 d=E.engineeringStatus(s);assert.equal(d.sites[0].integrity,3);assert.equal(d.materials,0);assert.equal(d.built,1);
 assert.ok(E.interact(s,...turn(s,a,cfg.cache)));
 assert.ok(E.interact(s,...turn(s,a,cfg.sites[1].key)));assert.ok(E.interact(s,...turn(s,a,cfg.console)));
 assert.equal(s.phase,'victory');assert.ok(E.live(s).some(u=>u.side==='enemy'));assert.ok(E.validTacticalState(s));
 const p=E.settle(s);assert.ok(p&&E.validCampaignProgression(p)&&E.validBattleReplay(p));assert.equal(p.runHistory[hard][0].summary.installationDamage,1);
});
test('Simultaneous pressure is per installation, never stacked by multiple hostiles, and clear hostiles cause no damage',()=>{
 const hard='field-braceway-commander',s=E.startOperation(profile(),hard),cfg=E.operations[hard].engineering,a=s.units.find(u=>u.side==='ally'),foes=s.units.filter(u=>u.side==='enemy');
 Object.assign(foes[0],{x:4,y:2});Object.assign(foes[1],{x:3,y:1});Object.assign(foes[2],{x:8,y:3});
 assert.ok(E.interact(s,...turn(s,a,cfg.sites[1].key)));
 const old=s.round;while(s.round===old&&s.phase==='battle')E.finishTurn(s);
 const hits=s.engineeringChecks.at(-1).hits;assert.equal(hits.length,2);assert.deepEqual(hits.map(x=>x.site),cfg.sites.map(x=>x.key));
 assert.equal(E.engineeringStatus(s).sites[1].integrity,2);kill(s);
 const r=s.round;while(s.round===r&&s.phase==='battle')E.finishTurn(s);assert.deepEqual(s.engineeringChecks.at(-1).hits,[]);
});
test('All variants settle only once with exact receipts, mission materials, replay and save validation',()=>{
 for(const m of missions){
  const s=runClear(m.id),q=E.settle(s);assert.ok(q&&E.validCampaignProgression(q)&&E.validBattleReplay(q));
  const run=q.runHistory[m.id][0];assert.ok(E.validEngineeringArchive(run,m.id));assert.equal(run.summary.installationsReady,m.engineering.sites.length);
  assert.equal(run.summary.installationIntegrity,3*m.engineering.sites.length);assert.equal(run.summary.materialsSpent,2*m.engineering.sites.length);
  assert.equal(run.engineeringChecks.length,run.summary.rounds-1);assert.equal(E.settle(s),null);
 }
});
test('Deadline expiry and squad defeat are terminal, with no new clear rewards',()=>{
 const s=setup();while(s.phase==='battle')E.finishTurn(s);
 assert.equal(s.round,E.operations[id].engineering.deadline.agent);assert.equal(s.failureReason,'Engineering window expired');assert.ok(E.validTacticalState(s));
 const q=E.archiveFailure(s);assert.ok(q&&E.validCampaignProgression(q));assert.equal(q.credits,s.snapshot.credits);
 const t=setup();t.units.filter(u=>u.side==='ally').forEach(u=>u.hp=0);E.finishTurn(t);
 assert.equal(t.phase,'failure');assert.equal(t.failureReason,'Squad defeated');assert.ok(E.validTacticalState(t));assert.ok(E.archiveFailure(t));
});
test('Reject forged receipts, archive metrics, unrelated mission fields and replay terminal metrics',()=>{
 const s=runClear(),p=E.settle(E.copy(s));
 for(const mutate of [t=>t.engineeringEvents.pop(),t=>t.engineeringEvents[0].target='1,1',t=>t.engineeringEvents[1].actor='invented',t=>t.engineeringEvents[1].x=0,t=>t.engineeringEvents[1].round=0,t=>t.engineeringChecks.pop(),t=>t.engineeringChecks[0].round=2,t=>t.engineeringChecks[0].hits=[{site:'3,2',enemy:'fake',x:4,y:2}],t=>t.turn.acted=false]){
  const t=E.copy(s);mutate(t);assert.equal(E.validTacticalState(t),false);
 }
 for(const mutate of [t=>t.records[id].engineeringCommissioned=0,t=>t.runHistory[id][0].summary.materialsSpent=0,t=>t.runHistory[id][0].engineeringEvents.pop(),t=>t.runHistory[id][0].engineeringChecks.pop()]){
  const t=E.copy(p);mutate(t);assert.equal(E.validCampaignProgression(t),false);
 }
 const replay=E.copy(p);replay.battleReplay.frames.at(-1).metrics.engineeringCommissioned=0;assert.equal(E.validBattleReplay(replay),false);
 const old=E.startOperation(profile(),'field-supply-standard');old.engineeringEvents=[];assert.equal(E.validTacticalState(old),false);
});
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' engineering briefing, HUD, markers, suspend and backup validation',()=>{
  const s=runClear(),settled=E.settle(s),p=profile(),storage=new Map([[key,JSON.stringify(p)]]),hooks={};
  const panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};
  const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},location:{protocol:'file:'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>1,clearTimeout:()=>{}});
  const run=code=>vm.runInContext(code,ctx);
  for(const [,script] of fs.readFileSync(file,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
  const click=(action,value)=>hooks.click({target:{closest:()=>({dataset:{action,value}})}});
  click('menu','operations');assert.match(panel.innerHTML,/Concourse Brace Installation/);assert.match(panel.innerHTML,/Pumpworks Shield Repair/);assert.match(panel.innerHTML,/Refuge Barrier Commissioning/);assert.match(panel.innerHTML,/Field engineering plan/);
  click('operation-deploy',id);assert.match(panel.innerHTML,/Field engineering · Materials 2/);assert.match(panel.innerHTML,/West brace · Integrity 1\/3/);assert.match(panel.innerHTML,/Field control · Locked/);
  const checkpoint=run('JSON.stringify(state)');click('suspend-battle','');click('resume-battle','');assert.equal(run('JSON.stringify(state)'),checkpoint);
  const backup=JSON.stringify({format:'silver-city-3d-save',version:1,profile:settled});assert.ok(run('readBackup('+JSON.stringify(backup)+')'));
  const bad=E.copy(settled);bad.runHistory[id][0].engineeringEvents.pop();assert.throws(()=>run('readBackup('+JSON.stringify(JSON.stringify({format:'silver-city-3d-save',version:1,profile:bad}))+')'),/Invalid save/);
 });
}
