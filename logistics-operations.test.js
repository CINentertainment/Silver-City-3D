'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),vm=require('node:vm');
const {clearedRecord}=require('./field-test-fixtures');
const id=g=>'field-'+g+'-standard';
const pack=Object.values(E.operations).filter(m=>m.logisticsPack);
const prepared=()=>{let p=E.newProfile();p.clears={rescue:1,service:1,siege:1,blackout:1};p.wins=4;return E.updateRoster(p);};
function act(s,name,x,y){
  const u=s.units.find(u=>u.id===name);
  s.index=s.order.indexOf(name);assert.ok(s.index>=0);
  s.turn={moved:false,acted:false,reposition:false};
  if(x!==undefined)Object.assign(u,{x,y});return u;
}
function prepareEscort(){
  const s=E.startOperation(prepared(),id('convoy'));
  s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0);
  act(s,'rook',7,5);assert.ok(E.interact(s,8,5));assert.equal(E.interact(s,8,5),false);
  assert.equal(s.escortReleaseRound,1);assert.equal(s.units.filter(u=>u.civilian).length,2);
  assert.ok(E.validTacticalState(s));assert.ok(E.validReplayState(s));
  // Simulate actual remaining actions until the workers enter next round's order.
  while(s.round===1)E.finishTurn(s);
  assert.ok(E.validTacticalState(s));
  return s;
}
test('Three original logistics maps and 12 variants unlock at exact milestones, require two recruits, and start valid',()=>{
  assert.equal(pack.length,12);assert.equal(new Set(pack.map(m=>JSON.stringify(m.map))).size,3);
  const p=E.newProfile();for(const m of pack)assert.equal(E.startOperation(p,m.id),null);
  p.clears={rescue:1};for(const m of pack)assert.equal(E.operationUnlocked(p,m.id),false);
  for(const milestone of ['service','siege','blackout']){
    p.clears[milestone]=1;
    for(const m of pack)assert.equal(E.operationUnlocked(p,m.id),Boolean(p.clears[m.requires]));
  }
  for(const m of pack){const s=E.startOperation(p,m.id);assert.ok(s&&E.validTacticalState(s));assert.ok(E.validReplayState(s));assert.equal(E.operationProgress(p,m.id).total,4);}
  const solo=prepared();for(const u of Object.values(solo.units))u.deployed=false;solo.units.rook.deployed=true;
  for(const m of pack)assert.equal(E.startOperation(solo,m.id),null);
});
test('Escort waits at exit without living nearby recruit; both workers and exact departure receipts are required',()=>{
  const s=prepareEscort(),crew=s.units.filter(u=>u.civilian);
  // Controlled positions exercise real activation-end logic without teleporting in the legal-action suite.
  const squad=s.units.filter(u=>u.side==='ally'&&!u.civilian);
  squad.forEach((u,i)=>Object.assign(u,{x:6+i,y:3}));
  act(s,crew[0].id,1,1);assert.equal(E.escortScreen(s,crew[0]),null);E.finishTurn(s);
  assert.ok(!crew[0].extracted);assert.equal(s.escortDepartures.length,0);assert.match(s.log.join(' '),/waits at extraction/);
  Object.assign(squad[0],{x:3,y:1});act(s,crew[0].id);
  assert.equal(E.escortScreen(s,crew[0]).id,squad[0].id);
  E.finishTurn(s);assert.equal(s.escortDepartures.length,1);assert.ok(crew[0].extracted);
  assert.equal(s.phase,'battle');assert.ok(E.validTacticalState(s));
  const invalid=E.copy(s);invalid.escortDepartures[0].x=9;assert.equal(E.validTacticalState(invalid),false);
  const missing=E.copy(s);missing.escortDepartures=[];assert.equal(E.validTacticalState(missing),false);
  const bad=E.copy(s);bad.escortDepartures=[null];assert.equal(E.validTacticalState(bad),false);
  const fake=E.copy(s);fake.phase='victory';assert.equal(E.settle(fake),null);
  act(s,crew[1].id,1,1);E.finishTurn(s);assert.equal(s.phase,'victory');
  assert.ok(E.validTacticalState(s));assert.ok(E.validReplayState(s));const result=E.settle(s);assert.ok(result);
  assert.ok(E.validCampaignProgression(result));assert.ok(E.validBattleReplay(result));assert.equal(E.settle(s),null);
  assert.equal(result.records[s.episode].crewExtracted,2);
  assert.deepEqual(result.clears,s.snapshot.clears);
  const forged=E.copy(result);forged.records[s.episode].crewExtracted=1;assert.equal(E.validCampaignProgression(forged),false);
});
test('A lost worker immediately fails escort and cannot earn any rewards',()=>{
  const s=prepareEscort(),u=s.units.find(u=>u.civilian);act(s,u.id);u.hp=0;E.finishTurn(s);
  assert.equal(s.phase,'failure');assert.equal(E.settle(s),null);assert.ok(E.validTacticalState(s));
  const p=E.archiveFailure(s);assert.ok(p);assert.equal(p.credits,s.snapshot.credits);assert.equal(p.records?.[s.episode],undefined);
  assert.ok(E.validCampaignProgression(p));
});
test('Supply access keys are required; the drop preserves the countdown and late withdrawal fails',()=>{
  const s=E.startOperation(prepared(),id('stores'));s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0);
  act(s,'rook',9,3);assert.match(E.interaction(s,9,4).message,/locked/);assert.equal(E.interact(s,9,4),false);
  act(s,'rook',8,2);assert.ok(E.interact(s,8,1));assert.equal(E.interact(s,8,1),false);
  act(s,'rook',3,6);assert.ok(E.interact(s,3,5));assert.equal(s.lockdownDeadline,undefined);
  act(s,'rook',9,3);assert.ok(E.interact(s,9,4));const deadline=s.lockdownDeadline;
  assert.equal(deadline,s.round+E.operations[s.episode].pickupDeadline.agent);
  assert.ok(E.validTacticalState(s));
  const early=E.copy(s);early.phase='victory';assert.equal(E.settle(early),null);
  const dropped=E.copy(s);act(dropped,'rook').hp=0;E.finishTurn(dropped);
  assert.equal(dropped.stationLog.dropped,true);assert.equal(dropped.stationLog.carrier,null);
  act(dropped,'iven',8,3);assert.ok(E.interact(dropped,9,3));assert.equal(dropped.lockdownDeadline,deadline);
  act(dropped,'iven',1,1);E.finishTurn(dropped);assert.equal(dropped.phase,'victory');assert.ok(E.settle(dropped));
  const late=E.copy(s);late.round=deadline;while(late.phase==='battle')E.finishTurn(late);
  assert.equal(late.failureReason,'Emergency stockroom sealed');assert.ok(E.archiveFailure(late));assert.equal(E.settle(late),null);
});
test('Pump relay must remain intact through full defense window; repaired relay and loss are validated',()=>{
  const p=prepared();p.units.rook.items=['Relay Patch'];
  const s=E.startOperation(p,id('conduit')),m=E.operations[s.episode];
  const fake=E.copy(s);fake.phase='victory';assert.equal(E.settle(fake),null);
  const r=act(s,'rook',3,3);s.relayIntegrity=5;assert.ok(E.relayPatchAvailable(s,4,3,0));assert.ok(E.useRelayPatch(s,4,3,0));assert.equal(s.relayIntegrity,6);assert.equal(r.items.length,0);
  const dead=E.copy(s);dead.relayIntegrity=0;dead.phase='failure';assert.ok(E.validTacticalState(dead));assert.ok(E.archiveFailure(dead));
  s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0);
  while(s.phase==='battle')E.finishTurn(s);
  assert.equal(s.phase,'victory');assert.equal(s.round,m.defense.rounds);assert.ok(E.validTacticalState(s));
  const p2=E.settle(s);assert.ok(p2);assert.ok(E.validCampaignProgression(p2));
  assert.equal(p2.records[s.episode].relayIntegrity,6);
  const malformed=E.copy(p2);malformed.records[s.episode].rounds=1;assert.equal(E.validCampaignProgression(malformed),false);
});
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' logistics cards, objective labels and new-format archive validation coexist with version-1 backup',()=>{
  const p=prepared(),storage=new Map([['silver-city-rescue-v1',JSON.stringify(p)]]),hooks={};
  const panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};
  const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},location:{protocol:'file:'},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>1,clearTimeout:()=>{}});
  const run=code=>vm.runInContext(code,ctx);
  for(const [,script] of fs.readFileSync(file,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
  hooks.click({target:{closest:()=>({dataset:{action:'menu',value:'operations'}})}});
  assert.match(panel.innerHTML,/Freight Crew Escort/);assert.match(panel.innerHTML,/Emergency Stores/);assert.match(panel.innerHTML,/Pump Control Defense/);assert.match(panel.innerHTML,/Logistics &amp; Escort/);
  assert.equal(run('buildNumber'),'0.69.0');
  const backup=profile=>JSON.stringify({format:'silver-city-3d-save',version:1,profile});
  const cleared=E.copy(p);
  cleared.records=Object.fromEntries(pack.map(m=>[m.id,clearedRecord(m.id,{rounds:5,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})]));
  assert.ok(run('readBackup('+JSON.stringify(backup(cleared))+')'));
  cleared.records[id('convoy')].crewExtracted=1;
  assert.throws(()=>run('readBackup('+JSON.stringify(backup(cleared))+')'),/Invalid save/);
 });
}
