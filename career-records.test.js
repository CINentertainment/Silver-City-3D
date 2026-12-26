'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const saveKey='silver-city-rescue-v1';
const get=(s,id)=>s.units.find(u=>u.id===id);
function actor(s,id,x,y){s.index=s.order.indexOf(id);s.turn={moved:false,acted:false,reposition:false};const u=get(s,id);if(x!==undefined)Object.assign(u,{x,y});return u;}
function settle(s,won=false){
 s.phase=won?'victory':'failure';const p=won?E.settle(s):E.archiveFailure(s);
 assert.ok(p);assert.ok(E.validCareer(p));assert.equal(won?E.settle(s):E.archiveFailure(s),null);return p;
}
const clear=(p,id='rescue',difficulty='agent')=>settle(E.start(p,id,undefined,difficulty),true);
const loss=(p,id='rescue',difficulty='agent')=>settle(E.start(p,id,undefined,difficulty),false);
const row=(p,id='rook')=>p.career.recruits[id];
function prepared(){let p=clear(E.newProfile());p=clear(p,'service');p=clear(p,'siege');return p;}

test('new and earlier profiles have no invented service; first real settlement records exact telemetry and squad members',()=>{
 let p=E.newProfile();assert.equal(p.career,undefined);assert.ok(E.validCareer(p));
 const s=E.start(p);const a=actor(s,'rook',4,2),enemy=get(s,'watch');Object.assign(enemy,{x:3,y:2,hp:100,maxHP:100});
 assert.ok(E.attack(s,enemy,'',()=>0));actor(s,'iven');assert.ok(E.guard(s));
 get(s,'tarn').hp=0;
 p=settle(s);assert.equal(p.career.first,1);assert.equal(p.career.through,1);assert.equal(p.career.count,1);
 assert.deepEqual(Object.keys(p.career.recruits).sort(),s.units.filter(u=>u.side==='ally'&&!u.civilian).map(u=>u.id).sort());
 assert.equal(row(p).wins,0);assert.equal(row(p).attempts,1);assert.equal(row(p).survived,1);assert.equal(row(p).measured,1);
 const report=p.runHistory.rescue[0].combat.recruits.rook;
 assert.deepEqual(row(p).totals,Object.fromEntries(E.combatFields.map(k=>[k,report[k]])));
 assert.equal(row(p,'iven').totals.guards,1);assert.equal(row(p,'tarn').survived,0);
 assert.equal(row(p).recent[0].n,p.runHistory.rescue[0].journalSequence);
 assert.deepEqual(E.careerMilestones(row(p)).filter(x=>x.achieved).map(x=>x.label),['First deployment']);
 assert.deepEqual(E.careerMilestones(undefined),[]);
 const original=JSON.stringify(p);E.careerMilestones(row(p));assert.equal(JSON.stringify(p),original);
});

test('legacy checkpoints record actual survival and outcomes without claiming unmeasured combat; older history remains separate',()=>{
 let p=clear(E.newProfile());delete p.career;
 const old=E.copy(p),s=E.start(p,'service');delete s.combatTelemetry;delete s.replay;get(s,'rook').hp=0;
 const result=settle(s);
 assert.deepEqual(result.runHistory.rescue,old.runHistory.rescue);
 assert.equal(result.career.first,2);assert.equal(result.career.count,1);assert.equal(row(result).attempts,1);
 assert.equal(row(result).survived,0);assert.equal(row(result).measured,0);
 assert.equal(row(result).recent[0].combat,null);assert.ok(Object.values(row(result).totals).every(n=>!n));
 assert.ok(E.validCareer(E.copy(result)));
});

test('weapon branch, outright failures, first clear, elite and squad honor participation are distinct; reserve members are excluded',()=>{
 let p=E.newProfile();p.units.tarn.deployed=false;
 p=clear(p);assert.equal(row(p).firstClears,1);assert.equal(p.career.recruits.tarn,undefined);
 p.units.rook.branch='Gun';p=clear(p,'rescue','veteran');let r=row(p);
 assert.deepEqual(r.branches,{Sword:{attempts:1,wins:1},Gun:{attempts:1,wins:1}});
 assert.equal(r.eliteClears,1);assert.equal(r.firstClears,1);assert.equal(r.honors.elite,1);
 p.units.rook.deployed=false;p.units.tarn.deployed=true;p=loss(p);
 assert.equal(row(p).attempts,2);assert.equal(row(p,'tarn').attempts,1);assert.equal(row(p,'tarn').wins,0);
 assert.equal(p.career.count,3);assert.ok(E.validCareer(p));
});

test('recorded career aggregates exceed bounded recent history and journal retention without double counting',()=>{
 let p=E.newProfile();
 for(let i=0;i<75;i++){
   p.units.rook.branch=i%2?'Sword':'Gun';const s=E.start(p);actor(s,'rook');assert.ok(E.guard(s));p=settle(s,i%3===0);
 }
 const r=row(p);
 assert.equal(r.attempts,75);assert.equal(r.wins,25);assert.equal(r.survived,75);assert.equal(r.totals.guards,75);
 assert.equal(r.recent.length,E.careerLimit);assert.equal(r.recent[0].n,75);assert.equal(r.recent.at(-1).n,66);
 assert.equal(r.branches.Gun.attempts,38);assert.equal(r.branches.Sword.attempts,37);
 assert.equal(p.runHistory.rescue.length,E.archiveLimit);assert.equal(p.journal.entries.length,E.journalLimit);
 assert.equal(p.career.first,1);assert.equal(p.career.through,75);assert.equal(p.career.count,75);
 assert.ok(E.validCareer(JSON.parse(JSON.stringify(p))));assert.ok(JSON.stringify(p.career).length<E.careerBudget);
 assert.ok(E.careerMilestones(r).find(m=>m.label==='Seasoned service').achieved);
});

test('all finite roster identities retain independent counters and bounded records across rotation',()=>{
  let p=E.newProfile();const catalog=[...E.recruits,E.technician,...E.summonPool];
  for(const recruit of catalog)if(!p.units[recruit.id]){
    p.units[recruit.id]={...E.copy(p.units.rook),deployed:false,branch:recruit.branches[0],skills:recruit.learning.slice(0,3)};
  }
  const counts={};for(let pass=0;pass<12;pass++)for(let i=0;i<catalog.length;i+=4){
    const ids=catalog.slice(i,i+4).map(u=>u.id);
    for(const id of Object.keys(p.units))p.units[id].deployed=ids.includes(id);
    p=loss(p);for(const id of ids)counts[id]=(counts[id]??0)+1;
  }
  for(const [id,n] of Object.entries(counts)){assert.equal(row(p,id).attempts,n);assert.equal(row(p,id).recent.length,E.careerLimit);}
  assert.equal(Object.keys(p.career.recruits).length,catalog.length);
  assert.ok(JSON.stringify(p.career).length<E.careerBudget);assert.ok(E.validCareer(E.copy(p)));
});

test('campaign, challenge, operation and gauntlet legs count, while unfinished and practice never affect career',()=>{
 let p=prepared();const n=p.career.count;
 const drill=E.startTraining(p,'counter','rook');drill.phase='victory';assert.equal(E.settle(drill),null);
 const workshop=E.startWorkshop(p);workshop.phase='victory';const pr=E.settleWorkshop(p,workshop);
 if(pr)assert.deepEqual(pr.career,p.career);
 const academy=E.startAcademy(p,E.academyOrder[0]);academy.phase='failure';const ap=E.settleAcademy(p,academy);
 if(ap)assert.deepEqual(ap.career,p.career);
 assert.equal(E.archiveFailure(E.start(p)),null);assert.equal(p.career.count,n);
 p=settle(E.startChallenge(p,undefined,'veteran'),false);
 assert.equal(row(p).recent[0].mission,E.relayChallenge.id);
 p=settle(E.startOperation(p,'field-supply-standard'),true);
 let prerequisites=0;for(const leg of E.gauntlets.supplyline.legs)if(!p.records?.[leg.operation]){p=settle(E.startOperation(p,leg.operation),true);prerequisites++;}
 assert.ok(E.beginGauntlet(p,'supplyline'));p=settle(E.startGauntletLeg(p),false);
 assert.equal(p.career.count,n+3+prerequisites);assert.equal(row(p).recent[0].mission,E.gauntlets.supplyline.legs[0].operation);
 assert.equal(p.runHistory[row(p).recent[0].mission][0].gauntlet.id,'supplyline');
 assert.ok(E.validCareer(p));
});

test('older executable gap is explicit and later records resume without retroactive credits',()=>{
 let p=clear(E.newProfile()),career=E.copy(p.career);
 p=loss(p);p.career=career;assert.ok(E.validCareer(p)); // simulate an older build preserving optional data
 p=loss(p);assert.equal(p.career.count,2);assert.equal(p.career.through,3);assert.deepEqual(row(p).recent.map(e=>e.n),[3,1]);
 assert.equal(row(p).attempts,2);assert.equal(row(p).wins,1);
});

test('strict schema, foreign identities, bounds, forged outcomes and telemetry fail validation; corrupt data cannot affect rewards',()=>{
 const p=clear(E.newProfile());const mutations=[
   c=>c.version=2,c=>c.first=0,c=>c.through=2,c=>c.count=3,c=>c.recruits.watch=E.copy(c.recruits.rook),
   c=>c.recruits.rook.attempts=2,c=>c.recruits.rook.survived=2,c=>c.recruits.rook.measured=2,c=>c.recruits.rook.totals.healing=999,
   c=>c.recruits.rook.totals.hits=1,c=>c.recruits.rook.honors.squad=2,c=>c.recruits.rook.branches.Sword.wins=0,
   c=>c.recruits.rook.recent[0].branch='Gun',c=>c.recruits.rook.recent[0].combat[0]=2,c=>c.recruits.rook.recent[0].survived=false,
   c=>c.recruits.rook.recent[0].mission='glasslineexit',c=>c.recruits.rook.recent[0].won=false,
   c=>c.recruits.rook.recent[0].honors.push('unknown'),c=>c.recruits.rook.recent.push(c.recruits.rook.recent[0]),
   c=>c.recruits.rook.recent[0].extra='bad'
 ];
 for(const mutate of mutations){const q=E.copy(p);mutate(q.career);assert.equal(E.validCareer(q),false,mutate.toString());}
 const q=E.copy(p);q.runHistory.rescue[0].squad={};assert.equal(E.validCareer(q),false);
 const good=E.start(p),bad=E.copy(good);bad.snapshot.career.recruits.rook.totals.healing=999;
 good.phase=bad.phase='victory';const x=E.settle(good),y=E.settle(bad);
 assert.ok(x&&y);assert.equal(y.career.recruits.rook.totals.healing,999);assert.equal(E.validCareer(y),false);
 delete x.career;delete y.career;assert.deepEqual(x,y);
});

function openGame(file,storage=new Map()){
 const handlers={},panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(key,handler)=>handlers[key]=handler};
 const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},
 location:{protocol:'file:'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>1,clearTimeout:()=>{}});
 const run=code=>vm.runInContext(code,ctx);
 for(const [,script] of fs.readFileSync(path.join(__dirname,file),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
 function click(action,value='',unsafe=false){
  if(!unsafe){const tag=[...panel.innerHTML.matchAll(/<button[^>]*>/g)].find(([t])=>t.includes('data-action="'+action+'"')&&t.includes('data-value="'+value+'"'));assert.ok(tag&&!tag[0].includes(' disabled'),action+' '+value);}
  handlers.click({target:{closest:()=>({dataset:{action,value}})}});
 }
 function change(operation,value){handlers.change({target:{dataset:{change:operation},value}});}
 return {panel,run,click,change,storage};
}
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' dossiers are read-only, navigable, accurate and private to local save',()=>{
  let p=clear(E.newProfile());p.units.tarn.deployed=false;p=loss(p);const storage=new Map([[saveKey,JSON.stringify(p)]]);
  const g=openGame(file,storage),before=storage.get(saveKey);
  g.click('menu','career');assert.match(g.panel.innerHTML,/Recruit Service Records &amp; Career Progression/);
  assert.match(g.panel.innerHTML,/Weapon-branch service/);assert.match(g.panel.innerHTML,/Career milestones/);assert.match(g.panel.innerHTML,/Latest 2 of 2/);
  g.change('career-recruit','tarn');assert.match(g.panel.innerHTML,/Latest 1 of 1/);
  g.change('career-recruit','unknown');assert.equal(g.run('careerRecruit'),'tarn');
  g.click('career-archive','rescue:2',true);assert.equal(g.run('menu'),'career'); // excluded recruit cannot select an unrelated attempt
  g.click('career-archive','rescue:1');assert.match(g.panel.innerHTML,/After-Action Archive/);
  g.click('menu','squad');g.click('career-open','iven');assert.equal(g.run('careerRecruit'),'iven');
  assert.equal(storage.get(saveKey),before);
  assert.equal(g.run('readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile})).career.count'),2);
  assert.throws(()=>g.run('(()=>{const p=E.copy(profile);p.career.recruits.rook.totals.healing=999;return readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile:p}));})()'),/Invalid save data/);
 });
 test(file+' empty and malformed records safe; checkpoint persists career with exact settlement once',()=>{
  const storage=new Map([[saveKey,JSON.stringify(E.newProfile())]]);let g=openGame(file,storage);
  g.click('menu','career');assert.match(g.panel.innerHTML,/No recorded deployments for this recruit yet/);
  let p=clear(E.newProfile());p.career.recruits.rook.totals.healing=999;storage.set(saveKey,JSON.stringify(p));g=openGame(file,storage);
  g.click('menu','career');assert.match(g.panel.innerHTML,/Service record data is invalid/);assert.equal(g.run('profile.clears.rescue'),1);
  p=clear(E.newProfile());storage.set(saveKey,JSON.stringify(p));g=openGame(file,storage);
  g.run('state=E.start(profile);wireAnimations(state);E.guard(state);render()');
  const checkpoint=JSON.parse(storage.get(saveKey));assert.deepEqual(checkpoint.suspended.battle.snapshot.career,checkpoint.career);
  const tampered=E.copy(checkpoint);tampered.suspended.battle.snapshot.career.recruits.rook.totals.healing=999;
  const t=openGame(file,new Map([[saveKey,JSON.stringify(tampered)]]));assert.equal(t.run('suspendedBattle'),null);
  g=openGame(file,storage);assert.ok(g.run('suspendedBattle'));g.run('state=E.copy(suspendedBattle.battle);wireAnimations(state);state.phase="failure";render()');
  assert.match(g.panel.innerHTML,/Recruit service records updated/);g.click('results-career');assert.match(g.panel.innerHTML,/Recruit Service Records/);assert.equal(g.run('profile.career.count'),2);
  assert.equal(JSON.parse(storage.get(saveKey)).career.count,2);
 });
}
