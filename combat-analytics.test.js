const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const get=(s,id)=>s.units.find(u=>u.id===id);
const row=(s,id='rook')=>s.combatTelemetry.recruits[id];
function act(s,id,x,y){
  s.index=s.order.indexOf(id);s.turn={moved:false,acted:false,reposition:false};
  const u=E.active(s);if(x!==undefined)Object.assign(u,{x,y});return u;
}
function prepared(){
  const p=E.newProfile();p.clears={rescue:1,siege:1,blackout:1};p.credits=1000;
  assert.ok(E.placeFacility(p,'command',0));p.bonds={'iven|rook':3};
  return E.updateRoster(p);
}
function fight(){
  const s=E.start(prepared()),a=act(s,'rook',4,2),b=get(s,'watch');
  Object.assign(b,{x:3,y:2,hp:100,maxHP:100});return {s,a,b};
}

test('new deployments count only actual combat recruit events, old checkpoints and drills remain unmeasured',()=>{
  const s=E.start(E.newProfile());
  assert.deepEqual(Object.keys(s.combatTelemetry.recruits).sort(),s.units.filter(u=>u.side==='ally'&&!u.civilian).map(u=>u.id).sort());
  assert.ok(Object.values(E.sumCombat(s.combatTelemetry)).every(n=>n===0));
  assert.equal(E.startTraining(prepared(),'counter','rook').combatTelemetry,undefined);
  const legacy=E.copy(s);delete legacy.combatTelemetry;assert.ok(E.validTacticalState(legacy));
  E.guard(legacy);E.finishTurn(legacy);assert.equal(legacy.combatTelemetry,undefined);
  legacy.phase='victory';assert.equal(E.settle(legacy).runHistory.rescue[0].combat,undefined);
  const next=E.startChallenge(prepared());assert.ok(next.combatTelemetry);
});
test('hits, misses, crits, overkill, retaliation and invalid attacks are measured exactly',()=>{
  const {s,a,b}=fight();const oldHP=a.hp,foeHP=b.hp;
  const rolls=[0,.999,0,.999];assert.ok(E.attack(s,b,'',()=>rolls.shift()));
  assert.equal(rolls.length,0);assert.equal(row(s).strikes,1);assert.equal(row(s).hits,1);assert.equal(row(s).damageDealt,foeHP-b.hp);
  assert.equal(row(s).damageTaken,oldHP-a.hp);assert.equal(row(s).criticalHits,0);
  assert.equal(E.attack(s,b),false);assert.equal(row(s).strikes,1);
  act(s,'rook',4,2);a.dex=-40;assert.ok(E.attack(s,b,'',()=>.999999));assert.equal(row(s).strikes,2);assert.equal(row(s).hits,1);
  act(s,'rook',4,2);a.dex=30;b.hp=1;const before=row(s).damageDealt;assert.ok(E.attack(s,b,'',()=>0));
  assert.equal(row(s).damageDealt,before+1);assert.equal(row(s).finishes,1);assert.equal(row(s).criticalHits,1);
  assert.ok(E.validTacticalState(s));
  const q=fight();act(q.s,'watch',3,2);const hp=q.b.hp;q.a.counter=true;
  assert.ok(E.attack(q.s,q.a,'',()=>0));assert.equal(row(q.s).counterStrikes,1);assert.equal(row(q.s).damageDealt,hp-q.b.hp);
});
test('linked follow-up and Overwatch count on the actual striker without double counting',()=>{
  const {s,a,b}=fight(),partner=get(s,'iven');Object.assign(partner,{x:4,y:3});const hp=b.hp;
  const rolls=[0,.999,0,.999,0];assert.ok(E.linkAssault(s,b,partner,()=>rolls.shift()));
  assert.equal(row(s).links,1);assert.equal(row(s).strikes,1);assert.equal(row(s,'iven').strikes,1);
  assert.equal(E.sumCombat(s.combatTelemetry).damageDealt,hp-b.hp);
  const p=E.newProfile();p.units.rook.branch='Gun';const o=E.start(p),rook=act(o,'rook',2,4),enemy=get(o,'watch');
  assert.ok(E.overwatch(o));act(o,'watch');const ehp=enemy.hp;assert.ok(E.move(o,4,4,()=>0));
  assert.equal(row(o).overwatch,1);assert.equal(row(o).strikes,1);assert.equal(row(o).damageDealt,ehp-enemy.hp);assert.equal(rook.overwatch,false);
});
test('movement, guard, actual healing, handoff, supplies and status HP loss survive JSON roundtrip',()=>{
  const {s,a}=fight(),mate=get(s,'iven');
  const target=E.reachable(s,a)[0],steps=E.movementPath(s,target.x,target.y).length-1;
  assert.ok(E.move(s,target.x,target.y));assert.equal(row(s).tilesMoved,steps);
  assert.equal(E.move(s,target.x,target.y),false);assert.equal(row(s).tilesMoved,steps);
  act(s,'rook',4,2);Object.assign(mate,{x:4,y:3});a.items=['Medkit','Dressing'];mate.hp=mate.maxHP-2;
  assert.ok(E.itemAction(s,mate,0));assert.equal(row(s).healing,2);assert.equal(row(s).supplies,1);
  act(s,'rook',4,2);mate.items=[];assert.ok(E.itemAction(s,mate,0,true));assert.equal(row(s).handoffs,1);assert.equal(row(s).supplies,1);
  act(s,'rook',4,2);mate.hp-=3;assert.ok(E.issueOrder(s,'aid',mate));assert.equal(row(s).orders,1);assert.equal(row(s).healing,5);
  act(s,'rook',4,2);assert.ok(E.guard(s));assert.equal(row(s).guards,1);
  a.status.burn=1;const hp=a.hp;E.finishTurn(s);assert.equal(row(s).damageTaken,hp-a.hp);
  const clone=E.copy(s);assert.ok(E.validTacticalState(clone));assert.deepEqual(clone.combatTelemetry,s.combatTelemetry);
  assert.deepEqual(E.combatReport(clone),E.combatReport(s));
});
test('invalid telemetry rejects malformed version, roster, counts, and impossible ratios without modifying rewards',()=>{
  const {s}=fight();
  for(const mutate of [v=>v.version=2,v=>v.recruits.watch=v.recruits.rook,v=>delete v.recruits.rook,
    v=>v.recruits.rook.strikes=-1,v=>v.recruits.rook.hits=2,v=>v.recruits.rook.criticalHits=1,
    v=>v.recruits.rook.supplies=9,v=>v.recruits.rook.damageDealt=1,v=>v.recruits.rook.tilesMoved=1.5,
    v=>v.recruits.rook.extra=true]){
    const t=E.copy(s);mutate(t.combatTelemetry);assert.equal(E.validTacticalState(t),false);
    t.phase='victory';assert.equal(E.settle(t),null);
  }
  s.phase='victory';const old=E.copy(s);delete old.combatTelemetry;
  const a=E.settle(s),b=E.settle(old);
  assert.ok(E.validCombatArchive(a.runHistory.rescue[0]));assert.equal(E.settle(s),null);
  const report=a.runHistory.rescue[0].combat;
  delete a.runHistory.rescue[0].combat;
  // Replay is independent observational data; compare all gameplay/reward fields.
  assert.ok(E.validBattleReplay(a)&&E.validBattleReplay(b));
  delete a.battleReplay;delete b.battleReplay;delete a.career;delete b.career;assert.deepEqual(a,b);
  const bad=E.copy(b.runHistory.rescue[0]);bad.combat=report;bad.combat.recruits.rook.survived=false;
  assert.equal(E.validCombatArchive(bad),false);
});
test('retained comparable wins, losses and legacy outcomes are separate; aggregate hit rate has measured denominator',()=>{
  let p=prepared();const attempts=[];
  for(let i=0;i<6;i++){
    const s=E.start(p,'rescue',undefined,i===4?'veteran':'agent');
    const a=act(s,'rook',4,2),b=get(s,'watch');Object.assign(b,{x:3,y:2,hp:1});
    if(i!==3)assert.ok(E.attack(s,b,'',()=>0));else delete s.combatTelemetry;
    s.phase=i===2?'failure':'victory';s.round=i+1;
    p=s.phase==='victory'?E.settle(s):E.archiveFailure(s);assert.ok(p);attempts.push(s);
  }
  const runs=p.runHistory.rescue;assert.equal(runs.length,5);const context=E.combatContext(runs[0],'rescue');
  const a=E.combatAnalysis(runs,'rescue',context);
  assert.equal(a.attempts,4);assert.equal(a.measured,3);assert.equal(a.wins,3);assert.equal(a.bestRounds,2);
  assert.equal(a.totals.strikes,3);assert.equal(a.totals.hits,3);assert.equal(a.recruits.rook.attempts,3);
  assert.equal(E.combatAnalysis(runs,'rescue',E.combatContext(runs[1],'rescue')).attempts,1);
  const plain=runs[0];for(const changes of [{directive:'surge'},{patrol:'crossed'},{gauntlet:{id:'supplyline',leg:0}},{enemyAI:1}]){
    assert.notEqual(E.combatContext({...plain,...changes},'rescue'),context);
  }
  assert.equal(E.combatAnalysis([],'rescue',context).bestRounds,null);
});

test('objective preview is read-only, grid interactions and hazard losses are counted without false direct damage',()=>{
  const p=prepared();const id='field-supply-standard';
  p.records={[id]:{rounds:9,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0}};
  const s=E.startOperation(p,id,undefined,'gridcontrol');
  const target=E.gridControls(s).find(c=>c.id==='phase');
  const a=act(s,'rook',target.x-1,target.y);
  const snapshot=JSON.stringify(s.combatTelemetry);
  assert.equal(E.interaction(s,target.x,target.y).kind,'grid-control');assert.equal(JSON.stringify(s.combatTelemetry),snapshot);
  assert.ok(E.interact(s,target.x,target.y));assert.equal(row(s).interactions,1);
  assert.equal(E.interact(s,target.x,target.y),false);assert.equal(row(s).interactions,1);
  const [x,y]=E.gridHazards(s)[0].split(',').map(Number);
  Object.assign(a,{x,y});const hp=a.hp,damage=E.gridDamage(s,a);assert.ok(damage>0);
  E.finishTurn(s);assert.equal(row(s).damageTaken,hp-a.hp);assert.equal(row(s).damageDealt,0);
  assert.equal(row(s).strikes,0);assert.equal(row(s).finishes,0);
});
test('reserve waits do not count extra movement or attacks; consumed relay patch and clear snapshot persist',()=>{
  const s=E.start(prepared());const actor=E.active(s),after=E.reserveTargets(s)[0];
  assert.ok(E.reserveActivation(s,after));assert.equal(row(s,actor.id).reserves,1);assert.equal(row(s,actor.id).strikes,0);
  const ready=prepared();ready.clears.service=1;const q=E.start(ready,'siege');assert.ok(q);
  const relay=E.missionFor('siege').defense,rook=act(q,'rook',relay.x-1,relay.y);
  rook.items=['Relay Patch'];q.relayIntegrity=relay.integrity-1;
  assert.ok(E.useRelayPatch(q,relay.x,relay.y,0));assert.equal(row(q).supplies,1);
  assert.equal(q.suppliesUsed,1);assert.equal(row(q).healing,0);
  q.phase='victory';const p=E.settle(q);assert.ok(p);assert.equal(p.runHistory.siege[0].combat.recruits.rook.supplies,1);
});
