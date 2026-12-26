'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),vm=require('node:vm');
const ids=Object.values(E.operations).filter(m=>m.containment);
const op=(g='junctionhold',difficulty='standard')=>'field-'+g+'-'+difficulty;
const profile=()=>{const p=E.newProfile();p.clears={rescue:1,service:1,siege:1,blackout:1};p.wins=1;return E.updateRoster(p);};
const allies=s=>s.units.filter(u=>u.side==='ally'),enemies=s=>s.units.filter(u=>u.side==='enemy');
const kill=s=>enemies(s).forEach(u=>u.hp=0);
const stations=s=>E.operations[s.episode].controlZones;
function setStations(s){stations(s).forEach((z,i)=>Object.assign(allies(s)[i],{x:z.x,y:z.y}));}
function round(s){const r=s.round;let n=0;while(s.phase==='battle'&&s.round===r&&n++<60)E.finishTurn(s);assert.ok(n<60);assert.ok(E.validTacticalState(s),'checkpoint at '+s.round+' '+s.phase);}
function advance(s,n){while(s.phase==='battle'&&s.round<n){kill(s);round(s);}}
function clear(g='junctionhold'){const s=E.startOperation(profile(),op(g));setStations(s);while(s.phase==='battle'){kill(s);round(s);}assert.equal(s.phase,'victory');return s;}

test('Three original containment maps, 12 difficulty variants, campaign gates and independent mastery',()=>{
 assert.equal(ids.length,12);assert.equal(new Set(ids.map(m=>m.map.join('\n'))).size,3);
 let p=E.newProfile();for(const m of ids)assert.equal(E.startOperation(p,m.id),null);
 p.clears={rescue:1};for(const m of ids)assert.equal(E.operationUnlocked(p,m.id),false);
 for(const key of ['service','siege','blackout']){
  p.clears[key]=1;for(const m of ids)assert.equal(E.operationUnlocked(p,m.id),Boolean(p.clears[m.requires]));
 }
 p=profile();for(const m of ids){
  const s=E.startOperation(p,m.id);assert.ok(E.validTacticalState(s));
  assert.ok(m.controlZones.every(z=>E.tile(z.x,z.y,m.id)!=='#'));
  assert.ok(E.commandObjective(p,'operation:field-'+m.group+'-standard'));
  assert.ok(m.entries.every(([x,y])=>E.tile(x,y,m.id)==='.'&&!m.controlZones.some(z=>z.x===x&&z.y===y)));
  assert.ok(E.escalationPlan(m.id,m.difficulty));assert.equal(s.containmentChecks.length,0);
 }
 for(const [id,u] of Object.entries(p.units))u.deployed=id==='rook';
 for(const m of ids)assert.equal(E.startOperation(p,m.id),null);
});
test('Initial patrol defeat is not victory; blocked reinforcement entries retry and prohibit early hold',()=>{
 const s=E.startOperation(profile(),op());kill(s);
 const a=allies(s),entries=E.operations[s.episode].entries;
 for(let i=0;i<entries.length;i++)Object.assign(a[i],{x:entries[i][0],y:entries[i][1]});
 round(s);assert.equal(s.round,2);assert.equal(s.escalationEvents.length,0);assert.equal(E.escalationStatus(s).waiting,true);
 round(s);assert.equal(s.round,3);assert.equal(s.escalationEvents.length,0);assert.equal(s.controlHeld,0);
 setStations(s);round(s);assert.equal(s.round,4);assert.equal(s.escalationEvents.length,2);assert.equal(s.controlHeld,0);
 // Free the entry tiles by defeating the arrived wave in a controlled fixture.
 kill(s);round(s);assert.equal(s.round,5);assert.equal(E.escalationStatus(s).complete,true);assert.equal(s.controlHeld,0);
 round(s);assert.equal(s.controlHeld,1);assert.equal(s.phase,'battle');
 round(s);assert.equal(s.phase,'victory');assert.equal(s.controlHeld,2);
 assert.ok(E.settle(s));
});
test('Consecutive holds reset for vacant station and terminal victory does not require defeating all enemies',()=>{
 const s=E.startOperation(profile(),op());setStations(s);
 advance(s,4);assert.equal(s.controlHeld,0);round(s);assert.equal(s.controlHeld,1);
 Object.assign(allies(s)[1],{x:6,y:6});round(s);assert.equal(s.controlHeld,0);
 setStations(s);round(s);assert.equal(s.controlHeld,1);round(s);assert.equal(s.phase,'victory');
 assert.ok(enemies(s).some(u=>u.hp>0));assert.equal(s.containmentChecks.length,s.round);
 const p=E.settle(s);assert.ok(p&&E.validBattleReplay(p)&&E.validCampaignProgression(p));
 assert.equal(p.records[s.episode].controlHeld,2);
 const run=p.runHistory[s.episode][0];assert.ok(E.validEscalationArchive(run,s.episode));assert.equal(run.containmentChecks.length,s.round);
});
test('Deadline failure, relay destruction and insufficient standing recruits never grant clear rewards',()=>{
 const s=E.startOperation(profile(),op());while(s.phase==='battle')round(s);
 assert.equal(s.round,E.escalationPlan(s.episode,s.difficulty).deadline);assert.equal(s.phase,'failure');assert.equal(s.failureReason,'Containment deadline expired');
 const f=E.archiveFailure(s);assert.ok(f&&E.validCampaignProgression(f)&&E.validBattleReplay(f));
 assert.equal(f.credits,s.snapshot.credits);assert.equal(f.records?.[s.episode],undefined);assert.equal(E.settle(s),null);
 const last=E.startOperation(profile(),op()),deadline=E.escalationPlan(last.episode,last.difficulty).deadline;
 advance(last,deadline-1);setStations(last);round(last);assert.equal(last.controlHeld,1);round(last);
 assert.equal(last.phase,'victory');assert.equal(last.round,deadline);assert.ok(E.settle(last));
 const b=E.startOperation(profile(),op('bulwark'));b.relayIntegrity=0;E.finishTurn(b);assert.equal(b.phase,'failure');assert.ok(E.archiveFailure(b));
 let p=profile();for(const [id,u] of Object.entries(p.units))u.deployed=['rook','iven'].includes(id);
 const d=E.startOperation(p,op());allies(d)[0].hp=0;E.finishTurn(d);assert.equal(d.phase,'failure');assert.ok(E.archiveFailure(d));
});
test('Malformed wave identity, hold receipts and archive summaries reject without settlement',()=>{
 const s=clear();
 for(const change of [
  t=>t.controlHeld=1,t=>t.containmentChecks.pop(),t=>t.containmentChecks[0].round=2,
  t=>t.containmentChecks.at(-1).occupants=['rook','rook'],t=>t.escalationEvents[0].id='invented',
  t=>t.escalationEvents[0].round=1,t=>t.escalationEvents[0].x=0,t=>t.units.pop()
 ]){const t=E.copy(s);change(t);assert.equal(E.validTacticalState(t),false);assert.equal(E.settle(t),null);}
 const p=E.settle(s),id=s.episode;for(const change of [
  t=>t.records[id].controlHeld=1,t=>t.runHistory[id][0].containmentChecks.at(-1).occupants[0]='no-recruit',
  t=>t.runHistory[id][0].summary.reinforcementsArrived--,t=>t.runHistory[id][0].escalationEvents.pop()
 ]){const t=E.copy(p);change(t);assert.equal(E.validCampaignProgression(t),false);}
 const old=E.startOperation(profile(),'field-supply-standard');old.containmentChecks=[];assert.equal(E.validTacticalState(old),false);
});
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' contains operation briefing, live objective and exact backup/archive validation',()=>{
  const p=profile(),s=clear('bulwark'),settled=E.settle(s);
  const storage=new Map([['silver-city-rescue-v1',JSON.stringify(p)]]),hooks={};
  const panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};
  const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},location:{protocol:'file:'},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>1,clearTimeout:()=>{}});
  const run=code=>vm.runInContext(code,ctx);for(const [,script] of fs.readFileSync(file,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
  const click=(action,value)=>hooks.click({target:{closest:()=>({dataset:{action,value}})}});
  click('menu','operations');assert.match(panel.innerHTML,/Shelter Relay Defense/);assert.match(panel.innerHTML,/Twin Junction Hold/);assert.match(panel.innerHTML,/Pressure Lock Containment/);assert.match(panel.innerHTML,/Reinforcement forecast/);assert.match(panel.innerHTML,/Stations:/);
  click('operation-deploy',op('bulwark'));assert.equal(run('state.episode'),op('bulwark'));assert.match(panel.innerHTML,/Arrival phase/);
 const checkpoint=run('JSON.stringify(state)');click('suspend-battle','');assert.match(panel.innerHTML,/Resume battle/);
 click('resume-battle','');assert.equal(run('JSON.stringify(state)'),checkpoint);
  const backup=JSON.stringify({format:'silver-city-3d-save',version:1,profile:settled});
  assert.ok(run('readBackup('+JSON.stringify(backup)+')'));
  const malformed=E.copy(settled);malformed.runHistory[s.episode][0].containmentChecks.pop();
  assert.throws(()=>run('readBackup('+JSON.stringify(JSON.stringify({format:'silver-city-3d-save',version:1,profile:malformed}))+')'),/Invalid save/);
 });
}
