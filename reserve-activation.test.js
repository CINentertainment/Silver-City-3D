const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');

function prepared(level=2) {
  const p=E.newProfile();
  p.clears={rescue:1,siege:1,blackout:1};
  p.credits=1000;
  if(level){assert.ok(E.placeFacility(p,'command',0));if(level===2)assert.ok(E.upgradeFacility(p,'command'));}
  return E.updateRoster(p);
}
const get=(s,id)=>s.units.find(u=>u.id===id);
const roundState=(p=prepared())=>E.start(p,'rescue');

test('Reserve capacity follows Command Post level and rescue progression; practice, challenge and old checkpoints exclude it',()=>{
  for(let level=0;level<=2;level++){
    const p=prepared(level);
    for(const s of [E.start(p),E.startOperation(p,'field-supply-standard')]){
      assert.equal(s.reserve.capacity,level);
      assert.equal(E.reservesRemaining(s),level);
      assert.equal(E.validReserveState(s),true);
    }
    assert.equal(E.startTraining(p,'counter','rook').reserve,undefined);
    assert.equal(E.startChallenge(p).reserve,undefined);
  }
  assert.equal(E.start(E.newProfile()).reserve.capacity,0);
  const old=roundState();delete old.reserve;
  assert.ok(E.validTacticalState(old));assert.equal(E.reservesRemaining(old),0);
  assert.equal(E.reserveActivation(old,get(old,'iven')),false);
});

test('Reserve shifts only a fresh recruit, keeps round and resources, resolves precisely one activation per living unit',()=>{
  const s=roundState(),a=E.active(s),original=s.order.slice(),target=get(s,'shot');
  assert.equal(a.id,'nera');
  a.counter=false;a.status={burn:2,root:2,smoke:{expires:1}};a.cooldowns[a.skills[0]]=2;
  const startingHP=a.hp,ready=E.ready(a,a.skills[0]);
  assert.ok(E.reserveTargets(s).includes(target));
  assert.ok(E.reserveActivation(s,target));
  assert.deepEqual(s.order,['iven','shot','nera','rook','watch','jail','tarn']);
  assert.deepEqual(s.order.filter(id=>id!==a.id),original.filter(id=>id!==a.id));
  assert.equal(s.round,1);assert.equal(s.index,0);assert.equal(E.active(s).id,'iven');
  assert.equal(a.activations,0);assert.equal(a.hp,startingHP);assert.equal(a.status.burn,2);
  assert.equal(a.counter,false);assert.equal(E.ready(a,a.skills[0]),ready+1);
  assert.equal(E.ordersRemaining(s),2);assert.equal(E.reservesRemaining(s),1);
  assert.equal(s.suppliesUsed,0);assert.equal(s.links.used.length,0);
  assert.match(E.reserveBlock(s,target),/used this round/);
  assert.ok(E.validTacticalState(E.copy(s)));
  const ran=[];
  while(s.round===1&&s.phase==='battle'){
    const unit=E.active(s);ran.push(unit.id);
    if(unit===a){
      assert.equal(unit.activations,1);assert.equal(E.ready(a,a.skills[0]),ready);
      assert.equal(unit.counter,false);assert.equal(unit.status.root,2);
      assert.deepEqual(s.turn,{moved:false,acted:false,reposition:false});
    }
    E.finishTurn(s);
  }
  assert.deepEqual(ran,['iven','shot','nera','rook','watch','jail','tarn']);
  assert.equal(a.hp,startingHP-3);assert.equal(a.status.burn,1);assert.equal(a.status.root,1);
  assert.equal(a.status.smoke,undefined);assert.equal(s.round,2);assert.deepEqual(s.order,original);
  assert.equal(E.reservesRemaining(s),1);assert.equal(a.counter,true);
  assert.ok(E.validReserveState(s));
  const second=E.active(s);assert.ok(E.reserveActivation(s,E.reserveTargets(s).at(-1)));
  assert.equal(E.reservesRemaining(s),0);assert.notEqual(E.active(s),second);
  assert.ok(E.validTacticalState(s));assert.equal(E.reserveActivation(s,E.reserveTargets(s)[0]),false);
});

test('No reserve after movement, action, reposition, enemy/civilian turn, or behind an invalid or passed target',()=>{
  const s=roundState(),a=E.active(s),b=get(s,'iven');
  for(const flag of ['moved','acted','reposition']){
    s.turn[flag]=true;assert.equal(E.reserveActivation(s,b),false);s.turn[flag]=false;
  }
  for(const flag of ['stun','extracted']){
    if(flag==='stun')a.status.stun=1;else a.extracted=true;
    assert.equal(E.reserveActivation(s,b),false);delete a.status.stun;delete a.extracted;
  }
  assert.equal(E.reserveActivation(s,{...b}),false);
  assert.equal(E.reserveActivation(s,a),false);
  b.hp=0;assert.equal(E.reserveActivation(s,b),false);b.hp=1;
  b.extracted=true;assert.equal(E.reserveActivation(s,b),false);delete b.extracted;
  b.civilian=true;assert.equal(E.reserveActivation(s,b),false);delete b.civilian;
  b.status.stun=1;assert.equal(E.reserveActivation(s,b),false);delete b.status.stun;
  E.finishTurn(s);assert.equal(E.active(s),b);
  assert.equal(E.reserveActivation(s,a),false);
  b.civilian=true;assert.equal(E.reserveActivation(s,get(s,'rook')),false);delete b.civilian;
  E.finishTurn(s);assert.equal(E.active(s).side,'enemy');
  assert.equal(E.reserveActivation(s,get(s,'rook')),false);
  assert.equal(s.reserve.used.length,0);
});

test('Reserve does not restore guard or overwatch, and an intervening stun skips the deferred activation normally',()=>{
  const s=roundState(),a=E.active(s);
  // First complete a full round to ensure the normal activation boundary
  // clears any prior Guard/Overwatch before the next Reserve opportunity.
  a.guard=true;a.overwatch=true;
  while(s.round===1)E.finishTurn(s);
  assert.equal(E.active(s),a);assert.equal(a.guard,false);assert.equal(a.overwatch,false);
  const hp=a.hp;a.status.burn=2;const before=a.activations;
  assert.ok(E.reserveActivation(s,get(s,'iven')));
  assert.equal(a.activations,before-1);assert.equal(a.guard,false);assert.equal(a.overwatch,false);
  E.applyStatus(a,'stun',1);
  E.finishTurn(s); // Iven finishes, Nera is stunned, so Shot is next.
  assert.equal(E.active(s).id,'shot');assert.equal(a.activations,before);
  assert.equal(a.hp,hp-3);assert.equal(a.status.burn,1);assert.equal(a.resistant,true);
  assert.ok(E.validTacticalState(s));
});

test('Directive hazard is not applied at reserve time; its end-of-activation tick still occurs once',()=>{
  const p=prepared(),id='field-supply-standard';p.records={[id]:{rounds:8}};
  const s=E.startOperation(p,id,undefined,'surge'),a=E.active(s);
  const [x,y]=E.gridHazards(s)[0].split(',').map(Number);
  Object.assign(a,{x,y});const hp=a.hp,mark=E.gridHazards(s);
  assert.ok(E.reserveActivation(s,E.reserveTargets(s)[0]));
  assert.equal(a.hp,hp);assert.equal(s.round,1);assert.deepEqual(E.gridHazards(s),mark);
  E.finishTurn(s);assert.equal(E.active(s),a);
  E.finishTurn(s);assert.equal(a.hp,hp-4);
  assert.ok(E.validTacticalState(s));
});

test('State validation rejects invented or duplicate events, inflated capacity and altered round-start order',()=>{
  const s=roundState();assert.ok(E.reserveActivation(s,get(s,'shot')));
  for(const edit of [
    b=>b.reserve.capacity=3,b=>b.reserve.used.push({...b.reserve.used[0]}),
    b=>b.reserve.used[0].actor='shot',b=>b.reserve.used[0].after='missing',
    b=>b.reserve.used[0].round=2,b=>b.reserve.used[0].extra=true,
    b=>b.order.push('tarn'),b=>[b.order[3],b.order[4]]=[b.order[4],b.order[3]],
    b=>b.order.splice(b.order.indexOf('nera'),1),b=>b.reserve.used[0].after='tarn'
  ]){
    const bad=E.copy(s);edit(bad);assert.equal(E.validTacticalState(bad),false,edit.toString());
  }
  const reload=E.copy(s);assert.ok(E.validTacticalState(reload));assert.deepEqual(reload.reserve,s.reserve);
  assert.deepEqual(reload.order,s.order);assert.equal(E.active(reload).id,E.active(s).id);
});

test('Reserve history records one use on clear or failure, no extra rewards, and validates old history',()=>{
  for(const phase of ['victory','failure']){
    const p=prepared(),s=E.startOperation(p,'field-supply-standard'),a=E.active(s),b=E.reserveTargets(s)[0];
    assert.ok(E.reserveActivation(s,b));s.phase=phase;
    const plain=E.startOperation(p,'field-supply-standard');plain.phase=phase;
    const settle=phase==='victory'?E.settle:E.archiveFailure;
    const out=settle(s),baseline=settle(plain);
    assert.ok(out);assert.equal(settle(s),null);assert.equal(out.credits,baseline.credits);assert.equal(out.styleTokens,baseline.styleTokens);
    const run=out.runHistory[s.episode][0];assert.deepEqual(run.reserves,[{round:1,actor:a.id,after:b.id}]);
    assert.equal(run.summary.reservesUsed,1);assert.ok(E.validReserveArchive(out,run,s.episode));
    for(const edit of [
      r=>r.summary.reservesUsed=2,r=>delete r.reserves,r=>r.reserves[0].actor='depot-guard',
      r=>r.reserves[0].after='imaginary',r=>r.reserves[0].round=0
    ]){
      const bad=E.copy(run);edit(bad);assert.equal(E.validReserveArchive(out,bad,s.episode),false,edit.toString());
    }
    const old=E.copy(run);delete old.reserves;delete old.summary.reservesUsed;
    assert.ok(E.validReserveArchive(out,old,s.episode));
    assert.equal(E.startOperation(out,s.episode).reserve.used.length,0);
  }
});

test('A last-slot reserve in a timed defense permits round-end settlement with no extra round',()=>{
  const s=E.startOperation(prepared(),'field-relay-standard');
  while(s.round<E.battleMission(s).defense.rounds)E.finishTurn(s);
  assert.ok(E.reserveActivation(s,E.reserveTargets(s).at(-1)));
  const round=s.round;
  while(s.phase==='battle')E.finishTurn(s);
  assert.equal(s.phase,'victory');assert.equal(s.round,round);
  assert.equal(s.index,s.order.length);
  assert.ok(E.validReserveState(s));
  const out=E.settle(s);assert.ok(out);assert.equal(out.runHistory[s.episode][0].summary.reservesUsed,1);
});

test('Gauntlet leg reserve uses no shared consumables, preserves checkpoint, and resets next leg',()=>{
  const p=prepared();p.records={};
  for(const leg of E.gauntlets.supplyline.legs)p.records[leg.operation]={rounds:8};
  assert.ok(E.beginGauntlet(p,'supplyline'));
  const s=E.startGauntletLeg(p),budget=E.gauntletBudget(s);
  assert.ok(E.reserveActivation(s,E.reserveTargets(s)[0]));
  assert.equal(E.gauntletBudget(s),budget);assert.equal(s.suppliesUsed,0);
  assert.ok(E.validTacticalState(E.copy(s)));
  s.phase='victory';const out=E.settle(s);
  assert.ok(out);assert.equal(out.gauntletRun.legs.length,1);
  assert.equal(out.gauntletRun.legs[0].supplies,0);
  const next=E.startGauntletLeg(out);assert.ok(next);assert.equal(next.directive,'reinforced');
  assert.equal(E.reservesRemaining(next),2);assert.equal(E.gauntletBudget(next),budget);
});

test('A combatant removed after reserving does not grant the reserve recruit an extra activation',()=>{
  const s=roundState(),a=E.active(s),b=get(s,'iven'),after=get(s,'shot');
  assert.ok(E.reserveActivation(s,after));
  // After Iven's turn, the selected hostile is down; ordinary queue skipping
  // must immediately lead to Nera instead of restarting or losing her turn.
  after.hp=0;assert.equal(E.active(s),b);
  E.finishTurn(s);
  assert.equal(E.active(s),a);assert.equal(a.activations,1);assert.equal(s.round,1);
  E.finishTurn(s);assert.notEqual(E.active(s),a);
  assert.ok(E.validReserveState(s));
});
