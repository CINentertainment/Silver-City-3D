const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const {clearedRecord}=require('./field-test-fixtures');
function profile(){
  const p=E.newProfile();p.clears=Object.fromEntries(Object.keys(E.episodes).map(id=>[id,1]));p.annexAftermath='broadcast';p.cosmeticsOwned.push('glasslinecoat');
  p.records=Object.fromEntries(Object.keys(E.operations).map(id=>[id,clearedRecord(id,{rounds:9,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})]));
  return E.updateRoster(p);
}
const get=(s,id)=>s.units.find(u=>u.id===id);
const put=(u,x,y)=>Object.assign(u,{x,y});
const point=u=>({x:u.x,y:u.y});
function fixture(id,ids,moved=false){
  const s=E.operations[id]?E.startOperation(profile(),id):E.start(profile(),id,undefined,'commander');
  for(const u of s.units)if(!ids.includes(u.id))u.hp=0;
  s.order=ids.slice();s.index=0;s.turn={moved,acted:false,reposition:false};return s;
}
function assertLegal(s,plan){
  assert.ok(plan);const actor=E.active(s);
  if(E.distance(plan.position,actor)>0)assert.ok(E.movementPath(s,plan.position.x,plan.position.y));
  if(plan.kind==='attack'||plan.kind==='aid'){
    const q=E.copy(s);Object.assign(E.active(q),plan.position);
    assert.equal(E.attackBlock(q,get(q,plan.target),plan.name),'');
  }
}
test('Both AI generations validate; new eligible operations use coordination, classic and fixed tours do not',()=>{
  const p=profile();
  for(const [id,op] of Object.entries(E.operations)){
    const s=E.startOperation(p,id);assert.equal(s.enemyAI,op.difficulty==='recruit'?undefined:2);assert.ok(E.validTacticalState(s));
    if(s.enemyAI){
      const legacy=E.copy(s);legacy.enemyAI=1;assert.ok(E.validTacticalState(legacy));
      for(const bad of [0,3,-1,'2',null,true]){ const q=E.copy(s);q.enemyAI=bad;assert.equal(E.validTacticalState(q),false); }
    }
  }
  for(const id of ['service','siege','deepworkssentinel','glasslineexit'])for(const difficulty of Object.keys(E.difficulties)){
    const s=E.start(p,id,undefined,difficulty);assert.ok(s);assert.equal(s.enemyAI,difficulty==='recruit'?undefined:2);
  }
  assert.equal(E.start(p,'rescue',undefined,'commander').enemyAI,undefined);
  assert.equal(E.startChallenge(p,undefined,'commander').enemyAI,undefined);
  assert.equal(E.startTraining(p,'counter','rook').enemyAI,undefined);
  assert.ok(E.beginGauntlet(p,'supplyline'));assert.equal(E.startGauntletLeg(p).enemyAI,undefined);
});
test('A living eligible peer before target activation can change the chosen target; no focus through its spent or stunned turn',()=>{
  const s=fixture('field-supply-commander',['depot-guard','depot-lookout','rook','iven'],true);
  const a=E.active(s),b=get(s,'depot-lookout'),r=get(s,'rook'),i=get(s,'iven');
  put(a,4,1);put(b,2,1);put(r,4,2);put(i,3,1);b.status.root=1;
  Object.assign(i,{branch:r.branch,attack:r.attack,level:r.level,dex:r.dex,traits:r.traits,hp:r.hp,maxHP:r.maxHP,counter:false});r.counter=false;
  let plan=E.adaptiveEnemyPlan(s);assert.equal(plan.target,r.id);assert.equal(plan.tactic,'Coordinated follow-up');assertLegal(s,plan);
  s.order=[a.id,r.id,i.id,b.id];
  plan=E.adaptiveEnemyPlan(s);assert.equal(plan.target,i.id);assert.equal(plan.tactic,'Direct engagement');
  s.order=[a.id,b.id,r.id,i.id];b.status.stun=1;
  assert.equal(E.adaptiveEnemyPlan(s).target,i.id);
  delete b.status.stun;b.hp=0;assert.notEqual(E.adaptiveEnemyPlan(s).tactic,'Coordinated follow-up');
});
test('Skirmisher selects a different legal cross-angle with peer support, without changing combat damage or hit rules',()=>{
  const s=fixture('field-sweep-commander',['bay-patrol','bay-guard','rook']);
  const a=E.active(s),b=get(s,'bay-guard'),r=get(s,'rook');put(a,1,1);put(b,4,1);put(r,3,1);r.counter=false;b.status.root=1;
  s.enemyAI=1;const prior=E.adaptiveEnemyPlan(s);assert.deepEqual(prior.position,{x:3,y:2});s.enemyAI=2;
  const before=JSON.stringify(s);
  s.onMove=()=>assert.fail('planner moved');s.onStrike=()=>assert.fail('planner attacked');
  const originalRandom=Math.random;let plan;
  try { Math.random=()=>assert.fail('planner used RNG');plan=E.adaptiveEnemyPlan(s);assert.deepEqual(plan,E.adaptiveEnemyPlan(s)); }
  finally { Math.random=originalRandom; }
  assert.equal(JSON.stringify(s),before);assert.equal(plan.role,'skirmisher');assert.equal(plan.tactic,'Cross-angle pressure');
  assert.deepEqual(plan.position,{x:2,y:1});assertLegal(s,plan);
  const shot=E.forecast({...a,...plan.position},r,E.skills[plan.name],s);
  const legacy=E.copy(s);legacy.enemyAI=1;
  assert.deepEqual(E.forecast({...a,...plan.position},r,E.skills[plan.name],legacy),shot);
  let moves=0,hits=0;s.onMove=()=>moves++;s.onStrike=(actor)=>{if(actor===a)hits++;};
  E.enemyTurn(s,()=>.5);assert.equal(moves,1);assert.equal(hits,1);assert.ok(s.log.some(l=>l.includes('Cross-angle pressure')));
});
test('Directional cover flank uses actual terrain forecast and does not introduce a damage modifier',()=>{
  const s=fixture('freightyard',['yard-gunner','rook']);const a=E.active(s),r=get(s,'rook');put(a,2,1);put(r,3,4);r.counter=false;
  const plan=E.adaptiveEnemyPlan(s);assert.equal(plan.tactic,'Cover flank');assertLegal(s,plan);
  const shot=E.forecast({...a,...plan.position},r,E.skills[plan.name],s);assert.equal(shot.terrain.flanked,true);assert.equal(shot.terrain.coverAvo,0);
  const covered=E.forecast({...a,x:4,y:4},r,null,s);assert.equal(covered.terrain.coverAvo,12);assert.equal(covered.damage,shot.damage);
});
test('Wounded Veteran sentinel can spend its single action on a defensive hold rather than a poor attack',()=>{
  const s=fixture('field-supply-veteran',['depot-reserve','rook','iven'],true),a=E.active(s),r=get(s,'rook'),i=get(s,'iven');
  put(a,5,3);put(r,4,3);put(i,6,3);a.hp=2;a.attack=0;Object.assign(r,{branch:'Sword',attack:0,counter:true});Object.assign(i,{branch:'Sword',attack:0,counter:true});
  s.enemyAI=1;assert.equal(E.adaptiveEnemyPlan(s).kind,'attack');s.enemyAI=2;
  const plan=E.adaptiveEnemyPlan(s);assert.equal(plan.tactic,'Defensive hold');assert.equal(plan.kind,'guard');assert.deepEqual(plan.position,point(a));assertLegal(s,plan);
  let strikes=0;s.onStrike=()=>strikes++;E.enemyTurn(s,()=>.5);assert.equal(strikes,0);assert.ok(a.guard);assert.notEqual(E.active(s),a);
  assert.ok(s.log.some(l=>l.includes('Defensive hold')));
});
test('Difficulty profiles are distinct and the new planner obeys spent actions, immobilization and cooldowns',()=>{
  assert.equal(E.coordinationRules.agent.guard,false);assert.equal(E.coordinationRules.veteran.guard,true);assert.equal(E.coordinationRules.commander.guard,true);
  assert.ok(E.coordinationRules.commander.focus>E.coordinationRules.veteran.focus&&E.coordinationRules.veteran.focus>E.coordinationRules.agent.focus);
  assert.ok(E.coordinationRules.veteran.defense>E.coordinationRules.commander.defense);
  const s=E.startOperation(profile(),'field-supply-veteran',undefined,'','specialists');
  const a=get(s,'depot-lookout');s.index=s.order.indexOf(a.id);s.turn={moved:false,acted:false,reposition:false};
  a.status.root=1;a.cooldowns[a.aiSkill]=(a.activations??0)+2;
  const plan=E.adaptiveEnemyPlan(s);assert.deepEqual(plan.position,point(a));assert.notEqual(plan.name,a.aiSkill);assertLegal(s,plan);
  delete a.status.root;s.turn.moved=true;assert.deepEqual(E.adaptiveEnemyPlan(s).position,point(a));
  s.turn.acted=true;assert.equal(E.adaptiveEnemyPlan(s),null);s.turn.acted=false;a.status.stun=1;assert.equal(E.adaptiveEnemyPlan(s),null);
});
test('V2 victory/defeat archives preserve exact AI generation, old completed entries and unchanged rewards',()=>{
  const p=profile(),id='field-supply-standard',old=E.startOperation(p,id,undefined,'','crossed'),now=E.copy(old);
  old.enemyAI=1;old.phase=now.phase='victory';
  const a=E.settle(old),b=E.settle(now);assert.ok(a&&b);
  assert.equal(a.runHistory[id][0].enemyAI,1);assert.equal(b.runHistory[id][0].enemyAI,2);
  for(const field of ['credits','styleTokens','stock','units','records','directiveClears','honors'])assert.deepEqual(a[field],b[field],field);
  for(const [profile,version] of [[a,1],[b,2]])assert.ok(E.validEncounterArchive(profile,profile.runHistory[id][0],id));
  const loss=E.startOperation(b,id);loss.phase='failure';const c=E.archiveFailure(loss);assert.equal(c.runHistory[id][0].enemyAI,2);
});
