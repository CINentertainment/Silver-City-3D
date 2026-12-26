'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const key='silver-city-rescue-v1',A='field-supply-standard',B='field-sweep-standard',C='field-relay-recruit';
const pack=p=>JSON.stringify({format:'silver-city-3d-save',version:1,profile:p});
const prepared=()=>{const p=E.newProfile();p.clears={rescue:1,service:1,siege:1};p.wins=1;return E.updateRoster(p);};
function register(p,route=[A,B]){const n=E.registerFieldTour(p,route);assert.ok(n);return n;}
function result(s,won=true){assert.ok(s);s.phase=won?'victory':'failure';const p=won?E.settle(s):E.archiveFailure(s);assert.ok(p);assert.equal(won?E.settle(s):E.archiveFailure(s),null);return p;}
function strip(p){const n=E.copy(p);delete n.fieldTour;for(const runs of Object.values(n.runHistory??{}))for(const r of runs)delete r.fieldTour;return n;}
test('bounded exact route, unlocked variants, no profile mutation, no duplicate or prototype IDs',()=>{
 const p=prepared(),base=E.copy(p);assert.equal(E.registerFieldTour(E.newProfile(),[A,B]),null);
 for(const route of [[],[A],[A,A],[A,'__proto__'],[A,'field-cache-commander'],[A,B,C,A,B],null,[A,{}]])assert.equal(E.registerFieldTour(p,route),null);
 const t=register(p,[B,A,C]);assert.deepEqual(p,base);assert.deepEqual(t.fieldTour.route,[B,A,C]);
 assert.deepEqual(strip(t),p);assert.ok(E.validCampaignProgression(t));assert.equal(E.registerFieldTour(t,[A,B]),null);
 assert.deepEqual(E.removeFieldTour(t),p);assert.equal(E.removeFieldTour(p),null);
});
test('marked defeat, retry and victories advance only the exact leg and retain ordinary rewards',()=>{
 let p=register(prepared());const orig=strip(p);
 const ordinary=E.startOperation(orig,A),marked=E.startFieldTourLeg(p);
 assert.equal(marked.episode,A);assert.ok(E.validTacticalState(marked));
 const raw=E.copy(marked);delete raw.fieldTour;delete raw.snapshot.fieldTour;assert.deepEqual(raw,E.copy(ordinary));
 p=result(marked,false);const normalFailure=result(ordinary,false);assert.deepEqual(strip(p),E.copy(normalFailure));
 assert.equal(p.fieldTour.results[0].attempts,1);assert.equal(p.fieldTour.results[0].last.won,false);assert.equal(E.fieldTourNext(p.fieldTour),0);
 assert.equal(marked.fieldTourResult,'retry');assert.ok(E.validFieldTour(p));
 const before=p.fieldTour;const unrelated=result(E.startOperation(p,A));assert.deepEqual(unrelated.fieldTour,before);
 assert.ok(E.validFieldTour(unrelated));p=unrelated;
 for(const [i,id] of [A,B].entries()){
   const s=E.startFieldTourLeg(p),n=E.startOperation(strip(p),id);assert.equal(s.episode,id);
   const next=result(s),normal=result(n);assert.deepEqual(strip(next),E.copy(normal));
   assert.ok(E.validFieldTour(next));assert.equal(next.fieldTour.results[i].last.credits,next.runHistory[id][0].credits);
   assert.equal(s.fieldTourResult,i===0?'advanced':'completed');assert.ok(E.validFieldTourArchive(next,next.runHistory[id][0],id));p=next;
 }
 assert.equal(E.fieldTourNext(p.fieldTour),-1);assert.equal(E.startFieldTourLeg(p),null);assert.ok(E.validCampaignProgression(p));
 const removed=E.removeFieldTour(p);assert.deepEqual(strip(removed),strip(p));assert.ok(E.validCampaignProgression(removed));
});
test('readiness reflects live deployed squad, supplies, capacity, away status and registered Gauntlets',()=>{
 const p=register(prepared());let r=E.fieldTourReadiness(p,A);assert.ok(r.ready);assert.equal(r.carried,0);assert.equal(r.team.length,4);
 p.units.rook.items=['Medkit','Medkit','Dressing'];r=E.fieldTourReadiness(p,A);assert.equal(r.carried,3);assert.equal(r.medical,2);
 p.units.rook.items=Array(8).fill('Medkit');assert.equal(E.fieldTourReadiness(p,A).ready,false);assert.equal(E.startFieldTourLeg(p),null);
 p.units.rook.items=[];p.expedition={remaining:1,team:['rook']};assert.equal(E.startFieldTourLeg(p),null);delete p.expedition;
 p.gauntletRun={id:'supplyline'};assert.equal(E.startFieldTourLeg(p),null);delete p.gauntletRun;
 for(const u of Object.values(p.units))u.deployed=false;assert.equal(E.startFieldTourLeg(p),null);
 assert.ok(E.validFieldTour(p));
});
test('corrupt or stale itinerary, invalid marker, cross-leg, incompatible modes and forged outcome rejected',()=>{
 const p=register(prepared()),s=E.startFieldTourLeg(p);
 for(const mutate of [b=>b.fieldTour.leg=1,b=>b.fieldTour.route.reverse(),b=>b.fieldTour.extra=1,b=>b.directive='reinforced',b=>b.patrol='staggered',b=>b.practice={},b=>b.gauntlet={},b=>b.snapshot.fieldTour.results[0].attempts=1]){
   const b=E.copy(s);mutate(b);assert.equal(E.validFieldTourState(b),false);assert.equal(E.validTacticalState(b),false);b.phase='victory';assert.equal(E.settle(b),null);
 }
 const won=result(s),next=E.startFieldTourLeg(won);
 for(const mutate of [t=>t.route.reverse(),t=>t.results[1].last=t.results[0].last,t=>t.results[0].last.credits++,t=>t.results[0].last.sequence++,t=>t.results[0].attempts=0,t=>t.results[0].last.won=false]){
   const b=E.copy(won);mutate(b.fieldTour);assert.equal(E.validFieldTour(b),false);
 }
 assert.ok(E.validTacticalState(next));const bad=E.copy(won);bad.runHistory[A][0].fieldTour.leg=1;assert.equal(E.validFieldTour(bad),false);
});
test('older bounded journal/archive retention does not erase completed tour summary',()=>{
 let p=register(prepared());p=result(E.startFieldTourLeg(p));p=result(E.startFieldTourLeg(p));
 const snapshot=E.copy(p.fieldTour);
 for(let i=0;i<65;i++){p=result(E.startOperation(p,A));assert.ok(E.validFieldTour(p));}
 assert.deepEqual(p.fieldTour,snapshot);assert.equal(p.runHistory[A].length,E.archiveLimit);assert.equal(p.journal.entries.length,E.journalLimit);
});
function openGame(file,storage=new Map(),cloud=false){
 const hooks={},panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};
 let fail=false,cloudHooks;
 const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},location:{protocol:'file:'},
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>{if(fail)throw Error('disk unavailable');storage.set(k,v);}},setTimeout:()=>1,clearTimeout:()=>{}});
 const run=code=>vm.runInContext(code,ctx);
 for(const [,script] of fs.readFileSync(path.join(__dirname,file),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
  if(cloud&&script.includes('const buildNumber ='))ctx.SilverCloud={read:()=>storage.get(key),save:v=>{if(fail)throw Error('disk unavailable');storage.set(key,v);},start:h=>cloudHooks=h};
  run(script);
 }
 function click(action,value='',unsafe=false){
  if(!unsafe){const tag=[...panel.innerHTML.matchAll(/<button[^>]*>/g)].find(([t])=>t.includes('data-action="'+action+'"')&&t.includes('data-value="'+value+'"'));assert.ok(tag&&!tag[0].includes(' disabled'),action+' '+value);}
  hooks.click({target:{closest:()=>({dataset:{action,value}})}});
 }
 const change=(operation,value)=>hooks.change({target:{dataset:{change:operation},value}});
 return {panel,run,click,change,storage,fail:v=>fail=v,cloudHooks};
}
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' draft reorder, transactional save, suspended exact route, defeat and completion',()=>{
   const storage=new Map([[key,JSON.stringify(prepared())]]),g=openGame(file,storage);
   assert.match(g.panel.innerHTML,/Custom Field Tours/);g.click('menu','field-tours');
   assert.match(g.panel.innerHTML,/Plan itinerary/);assert.doesNotMatch(g.panel.innerHTML,/data-action="tour-deploy"/);
   g.change('tour-pick',A);g.click('tour-add');g.change('tour-pick',B);g.click('tour-add');
   g.click('tour-up',B);g.fail(true);g.click('tour-register');assert.equal(JSON.parse(storage.get(key)).fieldTour,undefined);
   g.fail(false);g.click('tour-register');assert.deepEqual(JSON.parse(storage.get(key)).fieldTour.route,[B,A]);
   g.click('tour-squad');assert.match(g.panel.innerHTML,/Return to Field Tours/);g.click('menu','field-tours');
   g.click('tour-deploy');assert.match(g.panel.innerHTML,/Custom Field Tour · Leg 1 \/ 2/);
   g.click('suspend-battle');let r=openGame(file,storage);assert.match(r.panel.innerHTML,/Suspended battle/);
   r.click('resume-battle');assert.equal(r.run('state.episode'),B);
   r.run('state.phase="failure";render()');assert.match(r.panel.innerHTML,/Leg failed/);r.click('prep');
   assert.match(r.panel.innerHTML,/1 settled attempt/);
   r.click('tour-deploy');r.run('state.phase="victory";render()');assert.match(r.panel.innerHTML,/Leg cleared/);r.click('prep');
   r.click('tour-deploy');r.run('state.phase="victory";render()');assert.match(r.panel.innerHTML,/Tour completed/);r.click('prep');
   const saved=JSON.parse(storage.get(key));assert.equal(E.fieldTourNext(saved.fieldTour),-1);assert.equal(saved.fieldTour.results[0].attempts,2);
   r.run('globalThis.backupText='+JSON.stringify(pack(saved)));assert.deepEqual(JSON.parse(r.run('JSON.stringify(readBackup(backupText))')),saved);
   r.click('tour-archive',A);assert.match(r.panel.innerHTML,/Custom Field Tour · Leg 2 \/ 2/);r.click('menu','field-tours');
   r.click('tour-ask');r.click('tour-cancel');r.click('tour-ask');r.fail(true);r.click('tour-confirm');assert.ok(JSON.parse(storage.get(key)).fieldTour);
   r.fail(false);r.click('tour-confirm');assert.equal(JSON.parse(storage.get(key)).fieldTour,undefined);
 });
 test(file+' rejects mismatched suspended itinerary and invalid backup; abandoned attempt keeps plan',()=>{
   const p=register(prepared()),storage=new Map([[key,JSON.stringify(p)]]),g=openGame(file,storage);
   g.click('menu','field-tours');g.click('tour-deploy');g.click('suspend-battle');
   const saved=JSON.parse(storage.get(key)),tampered=E.copy(saved);tampered.suspended.battle.fieldTour.leg=1;
   const invalid=openGame(file,new Map([[key,JSON.stringify(tampered)]]));assert.doesNotMatch(invalid.panel.innerHTML,/Suspended battle/);
   const mismatched=E.copy(saved);mismatched.fieldTour.route.reverse();
   assert.doesNotMatch(openGame(file,new Map([[key,JSON.stringify(mismatched)]] )).panel.innerHTML,/Suspended battle/);
   g.click('ask-discard');g.click('confirm-discard');assert.deepEqual(JSON.parse(storage.get(key)).fieldTour,p.fieldTour);
   const bad={...p,fieldTour:{...p.fieldTour,route:[A,A]}};
   g.run('globalThis.backupText='+JSON.stringify(pack(bad)));assert.throws(()=>g.run('readBackup(backupText)'),/Invalid save data/);
   const recovery=openGame(file,new Map([[key,JSON.stringify(bad)]]));recovery.click('menu','field-tours');assert.match(recovery.panel.innerHTML,/Saved tour unavailable/);
   recovery.click('tour-ask');recovery.click('tour-confirm');assert.equal(JSON.parse(recovery.storage.get(key)).fieldTour,undefined);
 });
}

test('fixed Gauntlet and Workshop settlements cannot advance a custom itinerary',()=>{
 let p=prepared();
 const {clearedRecord}=require('./field-test-fixtures');
 p.records=Object.fromEntries(E.gauntlets.supplyline.legs.map(({operation})=>[operation,clearedRecord(operation,{rounds:7,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})]));
 p=register(p);const t=E.copy(p.fieldTour);
 assert.ok(E.beginGauntlet(p,'supplyline'));assert.equal(E.startFieldTourLeg(p),null);
 p=result(E.startGauntletLeg(p));assert.deepEqual(p.fieldTour,t);assert.ok(E.validFieldTour(p));E.abandonGauntlet(p);
 const w=E.startWorkshop(p);assert.ok(w);for(const unit of w.units.filter(u=>u.side==='enemy'))unit.hp=0;E.finishTurn(w);assert.equal(w.phase,'victory');const next=E.settleWorkshop(p,w);
 assert.ok(next);assert.deepEqual(next.fieldTour,t);assert.equal(next.credits,p.credits);
});
test('web account checkpoint adapter validates exact tour and rejects tampered cloud saves',()=>{
 const p=register(prepared()),storage=new Map([[key,JSON.stringify(p)]]),g=openGame('web/silver-city/play/index.html',storage,true);
 assert.ok(g.cloudHooks);g.cloudHooks.validate(JSON.stringify(p));
 g.click('menu','field-tours');g.click('tour-deploy');g.click('suspend-battle');
 const data=JSON.parse(storage.get(key));assert.ok(data.suspended.battle.fieldTour);g.cloudHooks.validate(JSON.stringify(data));
 const stale=E.copy(data);stale.fieldTour.route.reverse();assert.throws(()=>g.cloudHooks.validate(JSON.stringify(stale)),/checkpoint is invalid/);
 const bad=E.copy(data);bad.fieldTour.results[0].attempts=1;assert.throws(()=>g.cloudHooks.validate(JSON.stringify(bad)),/Invalid save data/);
});
