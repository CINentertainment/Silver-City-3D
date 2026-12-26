const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');
const {clearedRecord}=require('./field-test-fixtures');
const record={rounds:9,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0};
const supply='field-supply-standard',sweep='field-sweep-standard';
function profile(){
  const p=E.newProfile();
  p.clears={rescue:1,service:1,siege:1,missing:1,blackout:1};
  p.records=Object.fromEntries(Object.keys(E.operations).map(id=>[id,clearedRecord(id,{...record})]));
  return E.updateRoster(p);
}
const get=(s,id)=>s.units.find(u=>u.id===id);
const put=(s,id,x,y)=>Object.assign(get(s,id),{x,y});
function act(s,id){
  s.index=s.order.indexOf(id);assert.ok(s.index>=0);
  s.turn={moved:false,acted:false,reposition:false};
  return E.active(s);
}
function isolate(s,ids){for(const u of s.units)if(!ids.includes(u.id))u.hp=0;}
const pos=u=>({x:u.x,y:u.y});
const skills=E.specialistAbilities;

test('138 optional specialist variants preserve enemy identities, stats, maps, deployment legality and base rewards; Recruit locks both',()=>{
  const p=profile(),before=JSON.stringify(p),old=JSON.stringify(E.operations);
  let count=0;
  const seen=new Set();
  for(const [id,normal] of Object.entries(E.operations))for(const patrol of ['specialists','support']){
    const mission=E.patrolMission(id,patrol);
    if(normal.difficulty==='recruit'){
      assert.equal(mission,normal);assert.equal(E.patrolUnlocked(p,id,patrol),false);
      assert.equal(E.startOperation(p,id,undefined,'',patrol),null);continue;
    }
    assert.equal(E.patrolUnlocked(p,id,patrol),true);
    const s=E.startOperation(p,id,undefined,'',patrol);count++;
    assert.ok(E.validTacticalState(s),id+patrol);
    assert.deepEqual(mission.map,normal.map);assert.deepEqual(mission.rewards,normal.rewards);
    assert.deepEqual(mission.defense,normal.defense);
    const expected=mission.enemies,actual=s.units.filter(u=>u.side==='enemy');
    const baseline=E.startOperation(p,id).units.filter(u=>u.side==='enemy');
    assert.equal(actual.length,baseline.length);
    assert.deepEqual(actual.map((u,i)=>[u.id,u.branch,u.maxHP,E.stats({...u,...pos(baseline[i])})]),baseline.map(u=>[u.id,u.branch,u.maxHP,E.stats(u)]));
    assert.deepEqual(actual.map(pos),expected.map(pos));
    assert.deepEqual(actual.map(pos),patrol==='support'?E.patrolMission(id,'staggered').enemies.map(pos):normal.enemies.map(pos));
    assert.equal(new Set(s.units.map(u=>u.x+','+u.y)).size,s.units.length);
    for(const [i,u] of actual.entries()){
      assert.ok(['.','C'].includes(E.tile(u.x,u.y,id)));
      assert.equal(u.aiSkill,patrol==='support'&&i===actual.length-1?skills.medic:skills[E.enemyRole(baseline[i])]);
      assert.ok(E.skills[u.aiSkill].enemyOnly);seen.add(u.aiSkill);
    }
    assert.equal(actual.filter(u=>E.enemyRole(u)==='medic').length,patrol==='support'?1:0);
    assert.equal(s.enemyAI,2);assert.equal(s.patrol,patrol);
    assert.deepEqual(E.battleMission(s).enemies,expected);
  }
  assert.equal(count,138);assert.deepEqual([...seen].sort(),Object.values(skills).sort());
  assert.equal(JSON.stringify(p),before);assert.equal(JSON.stringify(E.operations),old);
});
test('Exact clear gate, exclusive directives and unchanged legacy encounters',()=>{
  const p=profile();delete p.records[supply];
  for(const kind of ['specialists','support']){
    assert.equal(E.startOperation(p,supply,undefined,'',kind),null);
    assert.equal(E.startOperation(profile(),supply,undefined,'surge',kind),null);
  }
  const ready=profile();
  for(const variant of ['', 'crossed','staggered']) {
    const s=E.startOperation(ready,supply,undefined,'',variant);
    assert.ok(E.validTacticalState(s));assert.ok(s.units.every(u=>!E.skills[u.aiSkill]?.enemyOnly));
  }
  assert.ok(E.beginGauntlet(ready,'supplyline'));
  const leg=E.startGauntletLeg(ready);assert.ok(!leg.patrol&&!leg.enemyAI&&E.validTacticalState(leg));
});
test('Specialist checkpoint validates exact abilities, ownership, cooldowns, and no incompatible modes',()=>{
  const s=E.startOperation(profile(),supply,undefined,'','support');
  assert.ok(E.validTacticalState(E.copy(s)));
  for(const mutate of [
    q=>get(q,'depot-lookout').aiSkill=skills.watch,
    q=>delete get(q,'depot-lookout').aiSkill,
    q=>get(q,'rook').aiSkill=skills.medic,
    q=>get(q,'rook').skills.push(skills.vanguard),
    q=>get(q,'depot-lookout').cooldowns[skills.vanguard]=2,
    q=>get(q,'depot-lookout').cooldowns[skills.medic]=99,
    q=>get(q,'depot-lookout').cooldowns[skills.medic]=-1,
    q=>delete get(q,'depot-lookout').cooldowns,
    q=>get(q,'depot-lookout').activations=-1,
    q=>q.patrol='staggered',
    q=>delete q.patrol,
    q=>delete q.enemyAI,
    q=>q.directive='sealed',
    q=>delete q.snapshot.records[supply]
  ]){const q=E.copy(s);mutate(q);assert.equal(E.validTacticalState(q),false,mutate.toString());}
});
test('Breach, Trip, Suppressor, and Bash use normal hit/counter/status/push/cooldown rules',()=>{
  for(const [skill,id,mission,source,dest] of [
    [skills.vanguard,'depot-guard',supply,[5,3],[4,3]],
    [skills.skirmisher,'bay-patrol',sweep,[6,3],[5,3]],
    [skills.watch,'depot-lookout',supply,[6,3],[4,3]],
    [skills.sentinel,'bay-guard',sweep,[6,3],[5,3]]
  ]){
    const s=E.startOperation(profile(),mission,undefined,'','specialists');
    const actor=act(s,id),target=get(s,'rook');
    isolate(s,[actor.id,target.id]);put(s,actor.id,...source);put(s,target.id,...dest);
    actor.activations=1;target.hp=target.maxHP=100;target.counter=true;
    s.turn.moved=true;assert.equal(E.adaptiveEnemyPlan(s)?.name,skill);
    assert.equal(E.attackBlock(s,target,skill),'');
    const forecast=E.forecast(actor,target,E.skills[skill],s),oldHP=target.hp,counter=target.counter;
    const rolls=[0,.999,.999];assert.equal(E.attack(s,target,skill,()=>rolls.shift()??.999),true);
    assert.equal(target.hp,oldHP-forecast.damage);assert.equal(s.turn.acted,true);
    assert.equal(actor.cooldowns[skill],1+E.skills[skill].cd+1);assert.ok(E.ready(actor,skill));
    assert.ok(s.log.some(l=>l.includes('uses '+skill)));
    if(skill===skills.vanguard)assert.equal(forecast.damage,E.forecast(actor,target,null,s).damage+2);
    if(skill===skills.skirmisher){assert.equal(target.status.root,1);assert.equal(target.counter,counter);}
    if(skill===skills.watch)assert.equal(target.status.pendingSlow,1);
    if(skill===skills.sentinel){assert.deepEqual(pos(target),{x:4,y:3});assert.equal(target.counter,counter);}
    s.turn.acted=false;assert.match(E.attackBlock(s,target,skill),/cooldown/);assert.notEqual(E.adaptiveEnemyPlan(s)?.name,skill);
    actor.activations+=E.skills[skill].cd+1;assert.equal(E.ready(actor,skill),0);
  }
});
test('Miss spends action and cooldown without applying status or displacement; player cannot equip hostile-only ability',()=>{
  const s=E.startOperation(profile(),sweep,undefined,'','specialists'),actor=act(s,'bay-patrol'),target=get(s,'rook');
  isolate(s,[actor.id,target.id]);put(s,actor.id,6,3);put(s,target.id,5,3);actor.activations=1;
  const old=target.hp;
  assert.equal(E.attack(s,target,skills.skirmisher,()=>.99999),true);
  assert.equal(target.hp,old);assert.equal(target.status.root,undefined);
  assert.equal(s.turn.acted,true);assert.ok(E.ready(actor,skills.skirmisher));
  act(s,target.id);target.skills.push(skills.skirmisher);
  assert.match(E.attackBlock(s,actor,skills.skirmisher),/Hostile ability only/);
});
test('Medic plan is read-only, heals a wounded afflicted peer, spends normal action and cooldown, and cannot heal itself',()=>{
  const s=E.startOperation(profile(),supply,undefined,'','support');
  const medic=act(s,'depot-lookout'),peer=get(s,'depot-guard'),rook=get(s,'rook');
  isolate(s,[medic.id,peer.id,rook.id]);
  put(s,medic.id,7,3);put(s,peer.id,8,3);put(s,rook.id,1,3);
  medic.activations=1;peer.hp=1;peer.status={burn:2,poison:2};s.turn.moved=true;
  assert.equal(E.enemyRole(medic),'medic');assert.match(E.attackBlock(s,medic,skills.medic),/another living hostile/);
  const frozen=JSON.stringify(s);const plan=E.adaptiveEnemyPlan(s);
  assert.equal(JSON.stringify(s),frozen);assert.deepEqual(E.adaptiveEnemyPlan(s),plan);
  assert.deepEqual({kind:plan.kind,target:plan.target,name:plan.name,position:plan.position},{kind:'aid',target:peer.id,name:skills.medic,position:pos(medic)});
  let healed=0,shots=0;s.onAid=(a,b,d)=>{assert.equal(a.id,medic.id);assert.equal(b.id,peer.id);healed+=d.healing;};s.onStrike=()=>shots++;
  E.enemyTurn(s,()=>.5);
  assert.equal(healed,5);assert.equal(shots,0);assert.equal(peer.hp,6);assert.equal(peer.status.burn,undefined);assert.equal(peer.status.poison,undefined);
  assert.ok(E.ready(medic,skills.medic));assert.ok(E.validTacticalState(E.copy(s)));
  act(s,medic.id);s.turn.moved=true;
  assert.notEqual(E.adaptiveEnemyPlan(s)?.kind,'aid');
});
test('Medic never heals healthy, dead, or unreachable peers; Root, stun, cooldown and objective priority remain intact',()=>{
  const s=E.startOperation(profile(),supply,undefined,'','support');
  const medic=act(s,'depot-lookout'),peer=get(s,'depot-guard'),rook=get(s,'rook');
  isolate(s,[medic.id,peer.id,rook.id]);put(s,medic.id,7,3);put(s,peer.id,8,3);put(s,rook.id,1,3);medic.activations=1;s.turn.moved=true;
  assert.notEqual(E.adaptiveEnemyPlan(s)?.kind,'aid');
  peer.hp=0;assert.notEqual(E.adaptiveEnemyPlan(s)?.kind,'aid');
  peer.hp=1;put(s,peer.id,9,6);medic.status.root=1;s.turn.moved=false;assert.notEqual(E.adaptiveEnemyPlan(s)?.kind,'aid');
  medic.status.stun=1;assert.equal(E.adaptiveEnemyPlan(s),null);
  const relay=E.startOperation(profile(),'field-relay-standard',undefined,'','support');
  const fieldMedic=act(relay,'gunner');put(relay,fieldMedic.id,4,3);put(relay,'striker',5,3);get(relay,'striker').hp=1;
  const hp=relay.relayIntegrity;E.enemyTurn(relay,()=>.5);
  assert.equal(relay.relayIntegrity,hp-1);assert.equal(get(relay,'striker').hp,1);
});
test('Medic attack threat excludes support range and specialist archives preserve rewards, eligibility and failure condition',()=>{
  const s=E.startOperation(profile(),supply,undefined,'','support');
  const medic=get(s,'depot-lookout'),rook=act(s,'rook');
  isolate(s,[medic.id,rook.id]);put(s,medic.id,7,3);put(s,rook.id,6,3);
  medic.status.root=1;medic.status.pendingSlow=0;
  // Gun has a two-tile minimum range; adjacent support reach must not become an attack threat.
  assert.ok(!(E.enemyThreats(s).get('6,3')??[]).some(u=>u.id===medic.id));
  s.order=[rook.id,medic.id];s.index=0;
  const intel=E.positionIntel(s);
  assert.ok(!intel.incoming.some(i=>i.id===medic.id));
  for(const patrol of ['specialists','support']){
    const p=profile(),ordinary=E.startOperation(p,supply),special=E.startOperation(p,supply,undefined,'',patrol);
    ordinary.phase=special.phase='victory';const a=E.settle(ordinary),b=E.settle(special);
    for(const key of ['credits','styleTokens','stock','units','records','directiveClears','honors'])assert.deepEqual(a[key],b[key],key);
    const run=b.runHistory[supply][0];assert.equal(run.patrol,patrol);assert.equal(run.firstClear,false);assert.ok(E.validEncounterArchive(b,run,supply));
    assert.equal(E.validEncounterArchive(b,{...run,enemyAI:undefined},supply),false);
    const fail=E.startOperation(p,supply,undefined,'',patrol);fail.phase='failure';
    const loss=E.archiveFailure(fail);assert.equal(loss.runHistory[supply][0].patrol,patrol);
  }
});
