const E=require('./engine'),assert=require('node:assert/strict'),test=require('node:test');
function seeded(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function play(profile,id,seed=1){
 const rand=seeded(seed),s=E.startAcademy(profile,id);assert.ok(s,id);let turns=0;
 while(s.phase==='battle'&&turns++<500){
  assert.ok(E.validAcademyState(s),id+' R'+s.round);
  const a=E.active(s);if(a.side==='enemy'){E.enemyTurn(s,rand);continue;}
  const foes=()=>E.live(s).filter(e=>e.side==='enemy');
  const positions=[{x:a.x,y:a.y},...E.reachable(s,a)];
  function move(z){if(z&&(z.x!==a.x||z.y!==a.y))E.move(s,z.x,z.y,rand);}
  if(id==='cover'){
    const target=positions.find(z=>E.tile(z.x,z.y,s.episode)==='C'&&(z.x!==a.x||z.y!==a.y));
    if(target)move(target);
    else{positions.sort((x,y)=>Math.min(E.distance(x,{x:4,y:2}),E.distance(x,{x:6,y:5}))-Math.min(E.distance(y,{x:4,y:2}),E.distance(y,{x:6,y:5})));move(positions[0]);}
    E.guard(s);
  }else if(id==='supplies'&&a.hp<a.maxHP&&a.items.includes('Medkit')){
    assert.ok(E.itemAction(s,a,a.items.indexOf('Medkit')));
  }else if(id==='counters'){
    const enemy=foes().sort((x,y)=>E.distance(a,x)-E.distance(a,y))[0];
    const range=E.stats(a).range;
    const score=z=>Math.max(0,E.distance(z,enemy)-range[1])+3*Number(E.distance(z,enemy)<range[0]);
    positions.sort((x,y)=>score(x)-score(y)||E.distance(x,enemy)-E.distance(y,enemy));move(positions[0]);E.guard(s);
  }else{
    const options=[];
    const candidates=id==='actions'?positions.filter(z=>z.x!==a.x||z.y!==a.y):positions;
    for(const z of candidates){
      // Evaluate real action constraints from each legal reachable tile; no state mutation during evaluation.
      const original={x:a.x,y:a.y};Object.assign(a,z);
      for(const f of foes())for(const k of ['',...a.skills])if(!E.attackBlock(s,f,k)){
        const q=E.forecast(a,f,E.skills[k],s);
        options.push({z,f,k,score:q.damage+Number(q.damage>=f.hp)*8+q.hit/100+Number(E.tile(z.x,z.y,s.episode)==='C')*.2});
      }
      Object.assign(a,original);
    }
    options.sort((x,y)=>y.score-x.score);
    if(id==='capstone'&&a.hp<a.maxHP*.4&&a.items.includes('Medkit'))E.itemAction(s,a,a.items.indexOf('Medkit'));
    if(!s.turn.acted&&options.length){let o=options[0];move(o.z);if(s.phase==='battle'&&a.hp>0&&!s.turn.acted)E.attack(s,o.f,o.k,rand);}
    if(!s.turn.acted&&s.phase==='battle'){let target=foes().sort((x,y)=>E.distance(a,x)-E.distance(a,y))[0];if(target){positions.sort((x,y)=>E.distance(x,target)-E.distance(y,target));move(positions[0]);}E.guard(s);}
  }
  if(s.phase==='battle')E.finishTurn(s);
 }
 assert.ok(turns<500,id);assert.ok(E.validAcademyState(s),id+' '+s.phase+' '+JSON.stringify(E.academyStatus(s)));
 return {s,turns};
}

const clean=p=>{const q=E.copy(p);delete q.academy;return q;};
test('Academy curriculum is fixed, starts with one unlocked lesson, and uses a standard squad even if the campaign squad is unavailable',()=>{
 const p=E.newProfile();for(const u of Object.values(p.units)){u.deployed=false;u.level=12;u.items=['Medkit'];}
 p.credits=999;p.expedition={route:'scout',team:['rook'],remaining:1};
 const before=E.copy(p);
 assert.equal(E.academyCompleted(p),0);assert.ok(E.validAcademy(p));
 for(const id of E.academyOrder.slice(1))assert.equal(E.startAcademy(p,id),null);
 for(const id of [undefined,'__proto__','constructor','invalid'])assert.equal(E.startAcademy(p,id),null);
 const s=E.startAcademy(p,'cover');assert.ok(s);assert.equal(E.battleMission(s).title,'Cover & Guard');
 assert.equal(s.units.filter(u=>u.side==='ally').length,4);
 assert.deepEqual(s.snapshot.units,E.newProfile().units);
 assert.equal(s.snapshot.credits,E.newProfile().credits);
 assert.ok(E.validAcademyState(s));
 assert.deepEqual(p,before);
 assert.equal(E.settleAcademy(p,s),null);assert.equal(E.settleWorkshop(p,s),null);
 assert.equal(E.validTacticalState(s),false);
 assert.equal(E.start(p,'academy'),null);
});

test('All six lessons pass in twelve seeded live-combat curricula; unlock in order and preserve exact campaign and workshop data',()=>{
 for(let seed=1;seed<=12;seed++){
  let p=E.newProfile();p.credits+=9;p.units.rook.items=['Medkit'];p=E.saveWorkshopPreset(p,'A',E.workshopDefault);
  const original=E.copy(p);
  for(const [i,id] of E.academyBasicOrder.entries()){
   assert.equal(E.academyCompleted(p),i);assert.ok(E.academyUnlocked(p,id));
   const {s}=play(p,id,seed);
   assert.equal(s.phase,'victory',id);assert.ok(E.academyStatus(s).met.every(Boolean));
   assert.equal(E.settle(s),null);assert.equal(E.archiveFailure(s),null);assert.equal(E.settleWorkshop(p,s),null);
   const stale=E.copy(s);const next=E.settleAcademy(p,s);
   assert.ok(next,id);assert.ok(E.validCampaignProgression(next));assert.deepEqual(clean(next),original);
   assert.equal(E.academyCompleted(next),i+1);assert.equal(E.settleAcademy(next,s),null);assert.equal(E.settleAcademy(next,stale),null);
   assert.equal(next.academy.lessons[id].attempts,1);assert.equal(next.academy.lessons[id].passes,1);
   p=next;
  }
  assert.equal(E.academyCompleted(p),6);
 }
});

test('No movement or action means cover lesson never passes; failed attempt recorded and retry can unlock next lesson',()=>{
 const p=E.newProfile(),s=E.startAcademy(p,'cover');let turns=0;
 while(s.phase==='battle'&&turns++<200){if(E.active(s).side==='enemy')E.enemyTurn(s,()=>.5);else{E.guard(s);E.finishTurn(s);}}
 assert.equal(s.phase,'failure');assert.ok(E.validAcademyState(s));assert.ok(['time-limit','objective-missed','squad-lost'].includes(s.academyOutcome));
 const q=E.settleAcademy(p,s);assert.ok(q);assert.equal(q.academy.lessons.cover.passes,0);assert.equal(q.academy.lessons.cover.bestRounds,null);
 assert.equal(E.startAcademy(q,'actions'),null);
 const done=play(q,'cover',4).s;const next=E.settleAcademy(q,done);
 assert.equal(next.academy.lessons.cover.attempts,2);assert.equal(next.academy.lessons.cover.passes,1);
 assert.ok(E.academyUnlocked(next,'actions'));assert.deepEqual(clean(next),p);
});

test('Forged flags, wrong config, false victory, malformed record and skipping prerequisites are rejected',()=>{
 const p=E.newProfile(),s=E.startAcademy(p,'cover');
 for(const change of [
  a=>a.academy.coverGuard=true,
  a=>a.academy.lesson='capstone',
  a=>a.workshop.count=4,
  a=>a.academy.extra=true,
  a=>{a.phase='victory';a.academyOutcome='complete';},
  a=>a.combatTelemetry.recruits.rook.strikes=-1
 ]){const bad=E.copy(s);change(bad);assert.equal(E.validAcademyState(bad),false);assert.equal(E.settleAcademy(p,bad),null);}
 const passed=E.settleAcademy(p,play(p,'cover',2).s);
 for(const change of [
  a=>a.version=2, a=>a.lessons.cover.attempts=0, a=>a.lessons.cover.bestRounds=0,
  a=>a.lessons.cover.passes=2, a=>a.lessons.cover.last.met=[false],
  a=>a.lessons.cover.last.outcome='time-limit', a=>a.lessons.actions={...a.lessons.cover,attempts:1000001},
  a=>{a.lessons.capstone=E.copy(a.lessons.cover);delete a.lessons.cover;},a=>a.lessons.unknown=E.copy(a.lessons.cover)
 ]){const bad=E.copy(passed);change(bad.academy);assert.equal(E.validAcademy(bad),false);assert.equal(E.validCampaignProgression(bad),false);assert.equal(E.startAcademy(bad,'cover'),null);}
});

test('Replaying a passed lesson retains unlocked lessons and best rounds; ordinary Workshop remains separate',()=>{
 let p=E.newProfile();
 for(const id of ['cover','actions'])p=E.settleAcademy(p,play(p,id,5).s);
 const best=p.academy.lessons.cover.bestRounds;
 const replay=play(p,'cover',6).s,next=E.settleAcademy(p,replay);
 assert.equal(next.academy.lessons.cover.attempts,2);assert.equal(next.academy.lessons.cover.passes,2);
 assert.ok(next.academy.lessons.cover.bestRounds<=best);assert.deepEqual(next.academy.lessons.actions,p.academy.lessons.actions);
 assert.ok(E.academyUnlocked(next,'supplies'));
 let w=E.startWorkshop(next,{...E.workshopDefault,count:2,rounds:4,objective:'survive',difficulty:'recruit'});
 assert.equal(w.academy,undefined);
 let turns=0;while(w.phase==='battle'&&turns++<100){if(E.active(w).side==='enemy')E.enemyTurn(w,()=>.5);else{E.guard(w);E.finishTurn(w);}}
 const settled=E.settleWorkshop(next,w);assert.ok(settled);assert.deepEqual(settled.academy,next.academy);
 assert.equal(settled.workshop.total,1);assert.equal(E.settleAcademy(next,w),null);
});

test('Clearing all opponents without demonstrating the lesson fails, and Academy defeat cannot settle into campaign history',()=>{
 const p=E.newProfile(),s=E.startAcademy(p,'cover');
 const enemies=s.units.filter(u=>u.side==='enemy');enemies[0].hp=0;
 const foe=enemies[1];Object.assign(foe,{x:8,y:2,hp:1});
 const ally=s.units.find(u=>u.id==='rook');Object.assign(ally,{x:7,y:2});
 s.index=s.order.indexOf(ally.id);s.turn={moved:false,acted:false,reposition:false};
 assert.ok(E.attack(s,foe,'',()=>0));assert.equal(s.phase,'failure');assert.equal(s.academyOutcome,'objective-missed');
 assert.ok(E.validAcademyState(s));assert.equal(E.archiveFailure(s),null);
 const q=E.settleAcademy(p,s);assert.equal(q.academy.lessons.cover.passes,0);
 const lost=E.startAcademy(q,'cover');for(const u of lost.units.filter(u=>u.side==='ally'))u.hp=0;
 E.finishTurn(lost);assert.equal(lost.academyOutcome,'squad-lost');assert.ok(E.validAcademyState(lost));
 assert.equal(E.settle(lost),null);assert.equal(E.archiveFailure(lost),null);assert.equal(E.settleWorkshop(q,lost),null);
 const r=E.settleAcademy(q,lost);assert.equal(r.academy.lessons.cover.attempts,2);assert.deepEqual(clean(r),p);
});
