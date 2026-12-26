'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),vm=require('node:vm');
const {controlledSignal,clearedRecord}=require('./field-test-fixtures');
const missions=Object.values(E.operations).filter(m=>m.signal),id='field-signalvault-standard',key='silver-city-rescue-v1';
const profile=()=>{const p=E.newProfile();p.clears={rescue:1,service:1,siege:1,blackout:1};p.wins=1;return E.updateRoster(p);};
const kill=s=>s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0);
const xy=k=>k.split(',').map(Number);
function setup(m=id){const s=E.startOperation(profile(),m);kill(s);return s;}
function turn(s,actor,key){
 let n=0;while(s.phase==='battle'&&(E.active(s)?.id!==actor.id||s.turn.acted)&&n++<100)E.finishTurn(s);
 assert.equal(s.phase,'battle');const [x,y]=xy(key);Object.assign(actor,{x,y});return [x,y];
}
function runClear(m=id){const s=controlledSignal(setup(m));assert.equal(s.phase,'victory');assert.ok(E.validTacticalState(s));return s;}
test('Three distinct signal maps, twelve difficulty variants, objective terrain and exact campaign gates',()=>{
 assert.equal(missions.length,12);assert.equal(new Set(missions.map(m=>m.map.join('\n'))).size,3);
 for(const m of missions){
  assert.equal(E.startOperation(E.newProfile(),m.id),null);
  const q=profile(),s=E.startOperation(q,m.id),d=E.signalStatus(s);assert.ok(s&&E.validTacticalState(s));
  assert.equal(d.alert,0);assert.deepEqual(d.decoded,[]);assert.equal(d.carrier,null);
  assert.ok(d.nodes.every(n=>E.tile(...xy(n.key),m.id)==='P'));assert.equal(E.tile(...xy(d.archive.key),m.id),'P');
  assert.ok(d.exits.every(k=>E.tile(...xy(k),m.id)==='X'));
  q.records??={};q.records[m.id]=clearedRecord(m.id,{rounds:8,standing:4,deployed:4,suppliesUsed:0,squadBoarded:0,crewExtracted:0});
  assert.ok(E.startOperation(q,m.id,undefined,'gridcontrol'));assert.ok(E.startOperation(q,m.id,undefined,'sealed'));
  for(const [id,u] of Object.entries(q.units))u.deployed=id==='rook';assert.equal(E.startOperation(q,m.id),null);
 }
});
test('Decode in either order, one action per activation, archive gate and carrier-only explicit extraction',()=>{
 const s=setup(),cfg=E.operations[id].signal,a=E.active(s),b=s.units.find(u=>u.side==='ally'&&u.id!==a.id),[p,q]=cfg.nodes;
 assert.equal(E.interact(s,...turn(s,a,cfg.archive.key)),false);
 assert.match(E.interaction(s,...xy(cfg.archive.key)).message,/Decode all/);
 assert.ok(E.interact(s,...turn(s,a,q.key)));assert.equal(E.interact(s,...xy(p.key)),false);
 assert.equal(E.interact(s,...turn(s,b,q.key)),false);
 assert.ok(E.interact(s,...turn(s,b,p.key)));assert.ok(E.interact(s,...turn(s,a,cfg.archive.key)));
 assert.equal(E.signalStatus(s).carrier,a.id);assert.equal(E.interact(s,...turn(s,b,'1,6')),false);
 assert.equal(E.interact(s,...turn(s,a,'2,1')),false);assert.equal(E.interact(s,1,1),false);
 assert.ok(E.interact(s,...turn(s,a,'1,1')));assert.equal(s.phase,'victory');assert.ok(E.validTacticalState(s));
});
test('All variants settle once with exact receipts, replay, rewards and save validation',()=>{
 for(const m of missions){
  const s=runClear(m.id),q=E.settle(s);assert.ok(q&&E.validCampaignProgression(q)&&E.validBattleReplay(q));
  const run=q.runHistory[m.id][0];assert.ok(E.validSignalArchive(run,m.id));assert.equal(run.summary.signalsDecoded,m.signal.nodes.length);
  assert.equal(run.signalEvents.length,2+m.signal.nodes.length);assert.equal(run.summary.evidenceExtracted,1);
  assert.equal(run.signalChecks.length,run.summary.rounds-1);assert.equal(E.settle(s),null);
 }
});
test('Completed-round proximity adds at most one alert and stops at the exact cap',()=>{
 const s=E.startOperation(profile(),id),m=E.operations[id],a=s.units.find(u=>u.side==='ally'),foes=s.units.filter(u=>u.side==='enemy');
 Object.assign(a,{x:4,y:3});Object.assign(foes[0],{x:3,y:3});Object.assign(foes[1],{x:4,y:2});
 while(s.phase==='battle')E.finishTurn(s);
 assert.equal(s.phase,'failure');assert.equal(s.failureReason,'Signal alert limit reached');
 assert.equal(s.round,m.signal.limit.agent);assert.equal(s.signalChecks.length,s.round);
 assert.ok(s.signalChecks.every(c=>c.witness&&c.witness.ally===a.id));assert.ok(E.validTacticalState(s));
 const q=E.archiveFailure(s);assert.ok(q&&E.validCampaignProgression(q));assert.equal(q.credits,s.snapshot.credits);
});
test('No detection with enemies defeated; deadline and evidence loss fail without victory rewards',()=>{
 const s=setup();while(s.phase==='battle')E.finishTurn(s);
 assert.equal(s.round,E.operations[id].signal.deadline.agent);assert.equal(s.failureReason,'Signal window expired');
 assert.ok(s.signalChecks.every(c=>c.witness===null));assert.ok(E.validTacticalState(s));
 const q=E.archiveFailure(s);assert.ok(q&&E.validCampaignProgression(q));assert.equal(q.credits,s.snapshot.credits);
 const t=setup(),a=E.active(t),m=E.operations[id];
 for(const n of m.signal.nodes)assert.ok(E.interact(t,...turn(t,a,n.key)));
 assert.ok(E.interact(t,...turn(t,a,m.signal.archive.key)));a.hp=0;E.finishTurn(t);
 assert.equal(t.failureReason,'Evidence carrier lost');assert.ok(E.validTacticalState(t));const p=E.archiveFailure(t);assert.ok(p&&E.validCampaignProgression(p));assert.equal(p.runHistory[id][0].signalLost,true);
});
test('Extraction does not require eliminating opponents; alert receipts and replay validate',()=>{
 const s=E.startOperation(profile(),id),m=E.operations[id],a=s.units.find(u=>u.side==='ally');
 for(const n of m.signal.nodes){const [x,y]=xy(n.key);const foe=s.units.find(u=>u.side==='enemy'&&u.x===x&&u.y===y);if(foe)foe.hp=0;assert.ok(E.interact(s,...turn(s,a,n.key)));}
 assert.ok(E.interact(s,...turn(s,a,m.signal.archive.key)));assert.ok(E.interact(s,...turn(s,a,'1,1')));
 assert.equal(s.phase,'victory');assert.ok(E.live(s).some(u=>u.side==='enemy'));assert.ok(E.validTacticalState(s));
 const q=E.settle(s);assert.ok(q&&E.validBattleReplay(q));assert.equal(q.battleReplay.frames.at(-1).metrics.evidenceExtracted,1);
 const bad=E.copy(q);bad.battleReplay.frames.at(-1).metrics.evidenceExtracted=0;assert.equal(E.validBattleReplay(bad),false);
});
test('Reject forged active actions, round checks, archive events, records and unrelated mission fields',()=>{
 const s=runClear(),p=E.settle(E.copy(s));
 for(const mutate of [t=>t.signalEvents.pop(),t=>t.signalEvents[0].target='1,1',t=>t.signalEvents[1].actor='invented',t=>t.signalEvents[1].x=0,t=>t.signalEvents[1].round=0,t=>t.signalChecks.pop(),t=>t.signalChecks[0].round=2,t=>t.signalChecks[0].witness={ally:'fake',enemy:'fake',ax:2,ay:2,ex:3,ey:2},t=>t.turn.acted=false]){
  const t=E.copy(s);mutate(t);assert.equal(E.validTacticalState(t),false);
 }
 for(const mutate of [t=>t.records[id].evidenceExtracted=0,t=>t.runHistory[id][0].summary.signalAlert=1,t=>t.runHistory[id][0].signalEvents.pop(),t=>t.runHistory[id][0].signalChecks.pop(),t=>t.runHistory[id][0].signalLost=true]){
  const t=E.copy(p);mutate(t);assert.equal(E.validCampaignProgression(t),false);
 }
 const old=E.startOperation(profile(),'field-supply-standard');old.signalEvents=[];assert.equal(E.validTacticalState(old),false);
});
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' signal briefing, battle HUD, suspend and backup validation',()=>{
  const s=runClear(),settled=E.settle(s),p=profile(),storage=new Map([[key,JSON.stringify(p)]]),hooks={};
  const panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};
  const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},location:{protocol:'file:'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>1,clearTimeout:()=>{}});
  const run=code=>vm.runInContext(code,ctx);
  for(const [,script] of fs.readFileSync(file,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
  const click=(action,value)=>hooks.click({target:{closest:()=>({dataset:{action,value}})}});
  click('menu','operations');assert.match(panel.innerHTML,/Signal Vault Intercept/);assert.match(panel.innerHTML,/Echo Relay Watch/);assert.match(panel.innerHTML,/Ghost Archive Recovery/);assert.match(panel.innerHTML,/Signal interception plan/);
  click('operation-deploy',id);assert.match(panel.innerHTML,/Signal interception · Alert 0\/9/);assert.match(panel.innerHTML,/Evidence archive/);
  const checkpoint=run('JSON.stringify(state)');click('suspend-battle','');click('resume-battle','');assert.equal(run('JSON.stringify(state)'),checkpoint);
  const backup=JSON.stringify({format:'silver-city-3d-save',version:1,profile:settled});assert.ok(run('readBackup('+JSON.stringify(backup)+')'));
  const bad=E.copy(settled);bad.runHistory[id][0].signalEvents.pop();assert.throws(()=>run('readBackup('+JSON.stringify(JSON.stringify({format:'silver-city-3d-save',version:1,profile:bad}))+')'),/Invalid save/);
 });
}
