'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const saveKey='silver-city-rescue-v1';
function ready(){
 let p=E.newProfile();p.clears={rescue:1,siege:1,blackout:1};p.bonds={'iven|rook':3};p.credits=1000;assert.ok(E.placeFacility(p,'command',0));return E.updateRoster(p);
}
const get=(s,id)=>s.units.find(u=>u.id===id);
const actor=(s,id,x,y)=>{s.index=s.order.indexOf(id);s.turn={moved:false,acted:false,reposition:false};const u=get(s,id);if(x!==undefined)Object.assign(u,{x,y});return u;};
function record(){
 const s=E.start(E.newProfile());
 assert.ok(E.guard(s));E.finishTurn(s);
 s.phase='failure';return {s,p:E.archiveFailure(s)};
}

test('successful actions and one enemy activation are recorded; invalid actions and forecasts are not',()=>{
 const s=E.start(E.newProfile());assert.ok(E.validReplayState(s));
 assert.equal(s.replay.frames.length,1);const initial=E.copy(s.replay.frames[0]);
 const a=actor(s,'rook',4,2),foe=get(s,'watch');Object.assign(foe,{x:3,y:2,hp:18});
 assert.equal(E.move(s,100,100),false);
 E.forecast(a,foe);assert.deepEqual(s.replay.frames,[initial]);
 const rolls=[0,.999,0,.999];assert.ok(E.attack(s,foe,'',()=>rolls.shift()));assert.equal(rolls.length,0);
 const after=s.replay.frames.at(-1);assert.equal(after.kind,'attack');assert.equal(after.actor,'rook');assert.ok(after.logs.length);
 assert.equal(after.units.find(u=>u[0]==='watch')[5],foe.hp);
 assert.equal(after.performance.find(p=>p[0]==='rook')[1],1);
 assert.equal(E.attack(s,foe),false);assert.equal(s.replay.frames.length,2);
 E.finishTurn(s);assert.equal(s.replay.frames.at(-1).kind,'end');
 actor(s,'shot');const before=s.replay.frames.length;E.enemyTurn(s,()=>.5);
 assert.equal(s.replay.frames.length,before+1);assert.equal(s.replay.frames.at(-1).kind,'enemy');
 assert.ok(E.validReplayState(s));
});

test('movement, guard, items, linked assault, reserve and tactical orders remain actual actions',()=>{
 const s=E.start(ready());let a=actor(s,'rook',4,2),mate=get(s,'iven'),foe=get(s,'watch');
 Object.assign(mate,{x:4,y:3});Object.assign(foe,{x:3,y:2,hp:18});
 const path=E.reachable(s,a).find(x=>x.x!==a.x||x.y!==a.y);assert.ok(E.move(s,path.x,path.y));
 assert.equal(s.replay.frames.at(-1).kind,'move');
 actor(s,'rook',4,2);a.items=['Medkit'];mate.hp-=2;assert.ok(E.itemAction(s,mate,0));assert.equal(s.replay.frames.at(-1).kind,'item');
 actor(s,'rook',4,2);assert.ok(E.issueOrder(s,'brace',mate));assert.equal(s.replay.frames.at(-1).kind,'order');
 actor(s,'rook',4,2);assert.ok(E.linkAssault(s,foe,mate,()=>0));assert.equal(s.replay.frames.at(-1).kind,'link');
 assert.ok(E.validReplayState(s));
 const reserve=E.start(ready());const target=E.reserveTargets(reserve)[0];assert.ok(E.reserveActivation(reserve,target));
 assert.equal(reserve.replay.frames.at(-1).kind,'reserve');
});

test('objective interactions record actual state progression and no fabricated preview events',()=>{
 const s=E.start(ready(),'service');assert.ok(s);
 actor(s,'rook',4,6);const before=s.replay.frames[0];
 assert.equal(E.interaction(s,5,6).kind,'power');assert.equal(s.replay.frames.length,1);
 assert.ok(E.interact(s,5,6));const f=s.replay.frames.at(-1);assert.equal(f.kind,'interaction');
 assert.equal(f.objective.powered,true);assert.ok(E.replayReview(f,before).objective.some(v=>v.key==='powered'&&v.before===false&&v.after===true));
 assert.equal(E.interact(s,5,6),false);assert.equal(s.replay.frames.length,2);assert.ok(E.validReplayState(s));
});
test('completed replay matches archived attempt and is read-only; old checkpoints and practice do not manufacture events',()=>{
 const {s,p}=record();assert.ok(E.validBattleReplay(p));
 assert.equal(p.battleReplay.attempt,p.runHistory.rescue[0].journalSequence);
 assert.equal(p.battleReplay.frames.at(-1).kind,'outcome');assert.equal(p.battleReplay.won,false);
 const before=E.copy(p),r=p.battleReplay;E.replayReview(r.frames[1],r.frames[0]);assert.deepEqual(E.copy(p),before);
 const old=E.start(p);delete old.replay;E.guard(old);E.finishTurn(old);assert.equal(old.replay,undefined);
 old.phase='failure';const p2=E.archiveFailure(old);assert.deepEqual(p2.battleReplay,r);
 const drill=E.startTraining(p,'counter','rook');assert.equal(drill.replay,undefined);
 assert.equal(E.startWorkshop(ready()).replay,undefined);
 assert.equal(E.startAcademy(ready(),E.academyOrder[0]).replay,undefined);
 assert.equal(E.archiveFailure(s),null);
 const next=E.start(p2);next.phase='failure';const p3=E.archiveFailure(next);
 assert.equal(p3.battleReplay.attempt,3);assert.equal(p3.battleReplay.frames.length,2);
});

test('bounded retention preserves deployment and adjacent tail with explicit gaps',()=>{
 const s=E.start(E.newProfile());
 for(let n=0;n<200;n++){actor(s,'rook');assert.ok(E.guard(s));}
 assert.equal(s.replay.frames.length,E.replayLimit);assert.equal(s.replay.frames[0].n,0);assert.ok(s.replay.frames[1].n>1);
 assert.equal(s.replay.frames.at(-1).n,200);assert.ok(JSON.stringify(s.replay).length<=E.replayBudget);
 assert.ok(E.validReplayState(s));assert.equal(E.replayReview(s.replay.frames[1],s.replay.frames[0]),null);
 assert.ok(E.replayReview(s.replay.frames[2],s.replay.frames[1]));
 const restored=E.copy(s);assert.ok(E.validReplayState(restored));actor(restored,'rook');E.guard(restored);assert.equal(restored.replay.frames.at(-1).n,201);
 restored.phase='failure';const profile=E.archiveFailure(restored);assert.ok(E.validBattleReplay(profile));
 assert.equal(profile.battleReplay.frames.at(-1).n,202);
});

test('tampered optional replay cannot become authoritative or invalidate ordinary combat',()=>{
 const {p}=record();
 for(const mutate of [
   r=>r.version=2,r=>r.mission='__proto__',r=>r.attempt=99,r=>r.won=true,r=>r.context='wrong',
   r=>r.frames[0].units[0][3]=999,r=>r.frames[0].units[0][5]=-1,r=>r.frames[0].performance[0][2]=1,
   r=>r.frames[0].logs=['x'.repeat(201)],r=>r.frames[1].n=0,r=>r.frames.at(-1).metrics.suppliesUsed=9,
   r=>r.frames[0].objective.gates=[['a',{}]],r=>r.frames[0].extra=true,r=>r.frames.push(null)]){
    const bad=E.copy(p);mutate(bad.battleReplay);assert.equal(E.validBattleReplay(bad),false);
 }
 const bad=E.copy(p);bad.runHistory.rescue={};assert.equal(E.validBattleReplay(bad),false);
 let a=E.start(E.newProfile()),b=E.copy(a);b.replay.frames[0].units[0][5]=-1;
 assert.equal(E.validReplayState(b),false);
 a.phase=b.phase='failure';const pa=E.archiveFailure(a),pb=E.archiveFailure(b);
 assert.equal(pb.battleReplay,undefined);delete pa.battleReplay;assert.deepEqual(pa,pb);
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
 test(file+' replay review, navigation, archive, strict backup and no storage writes',()=>{
  const {p}=record();p.battleReplay.frames[0].logs.push('<script>synthetic</script>');const storage=new Map([[saveKey,JSON.stringify(p)]]);
  const g=openGame(file,storage);const original=storage.get(saveKey);
  g.click('menu','replay');assert.match(g.panel.innerHTML,/Battle Replay &amp; Tactical Review/);assert.match(g.panel.innerHTML,/Deployment/);
  assert.match(g.panel.innerHTML,/Battlefield snapshot/);assert.match(g.panel.innerHTML,/&lt;script&gt;synthetic&lt;\/script&gt;/);assert.doesNotMatch(g.panel.innerHTML,/<script>synthetic<\/script>/);g.click('replay-step','1');assert.match(g.panel.innerHTML,/Event 2 of/);
  g.change('replay-event',String(p.battleReplay.frames.length-1));assert.match(g.panel.innerHTML,/Mission outcome/);
  g.click('replay-step','999',true);assert.match(g.panel.innerHTML,/Mission outcome/);
  assert.equal(storage.get(saveKey),original);
  g.click('replay-archive');assert.match(g.panel.innerHTML,/After-Action Archive/);assert.match(g.panel.innerHTML,/Review latest recorded battle/);
  g.click('menu','replay');assert.match(g.panel.innerHTML,/Event 1 of/);
  assert.equal(g.run('readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile})).battleReplay.attempt'),1);
  assert.throws(()=>g.run('const damaged=E.copy(profile);damaged.battleReplay.frames[0].units[0][5]=-1;readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile:damaged}))'));
  assert.equal(storage.get(saveKey),original);
 });
 test(file+' legacy no replay, corrupted optional local record removed, resumed recording preserved',()=>{
  const old=E.newProfile();const storage=new Map([[saveKey,JSON.stringify(old)]]);
  let g=openGame(file,storage);g.click('menu','replay');assert.match(g.panel.innerHTML,/No recorded battle yet/);
  const p=record().p;p.battleReplay.frames[0].units[0][5]=-1;storage.set(saveKey,JSON.stringify(p));
  g=openGame(file,storage);g.click('menu','replay');assert.match(g.panel.innerHTML,/No recorded battle yet/);assert.equal(g.run('profile.runHistory.rescue.length'),1);
  g.run('state=E.start(profile);wireAnimations(state);E.guard(state);render()');
  const checkpoint=JSON.parse(storage.get(saveKey));assert.equal(checkpoint.suspended.battle.replay.frames.length,2);
  g=openGame(file,storage);assert.equal(g.run('suspendedBattle.battle.replay.frames.length'),2);
  g.run('state=E.copy(suspendedBattle.battle);wireAnimations(state);state.phase="failure";render()');
  g.click('results-replay');assert.match(g.panel.innerHTML,/Battle Replay &amp; Tactical Review/);
  assert.equal(g.run('profile.battleReplay.attempt'),2);
 });
}
