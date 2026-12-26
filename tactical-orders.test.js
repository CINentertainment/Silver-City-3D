const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');

function profileAt(level=2) {
  const p=E.newProfile();
  p.clears={rescue:1,siege:1};
  p.credits=1000;
  if(level){assert.ok(E.placeFacility(p,'command',0));if(level===2)assert.ok(E.upgradeFacility(p,'command'));}
  return E.updateRoster(p);
}
function act(state,id='rook',x,y){
  const unit=state.units.find(u=>u.id===id);
  state.index=state.order.indexOf(id);
  state.turn={moved:false,acted:false,reposition:false};
  if(x!==undefined)Object.assign(unit,{x,y});
  return unit;
}

test('Command Post order capacity is deployment-scoped, with no opening-rescue, training or challenge bonus',()=>{
  let p=profileAt(2);
  assert.equal(E.start(p,'rescue').tactical.capacity,2);
  assert.equal(E.startOperation(p,'field-supply-standard').tactical.capacity,2);
  assert.equal(E.start(profileAt(1),'rescue').tactical.capacity,1);
  assert.equal(E.start(profileAt(0),'rescue').tactical.capacity,0);
  assert.equal(E.start(p,'rescue').tactical.used.length,0);
  assert.equal(E.startTraining(p,'counter','rook').tactical,undefined);
  assert.equal(E.startChallenge(p).tactical,undefined);
  delete p.clears.rescue;
  assert.equal(E.start(p,'rescue').tactical.capacity,0);
});

test('Coordinated Advance spends action and one charge, restores only a two-step route, and never grants an attack',()=>{
  const state=E.start(profileAt(),'rescue');
  const unit=act(state,'rook',2,4);
  const destination=E.reachable(state,unit).find(p=>p.x===3&&p.y===4);
  assert.ok(destination);
  assert.equal(E.issueOrder(state,'advance',unit),false);
  assert.equal(E.move(state,destination.x,destination.y),true);
  assert.equal(E.issueOrder(state,'advance',unit),true);
  assert.equal(E.ordersRemaining(state),1);
  assert.equal(state.turn.acted,true);
  assert.equal(state.turn.moved,false);
  assert.equal(state.turn.advanceLimit,2);
  assert.match(E.attackBlock(state,state.units.find(u=>u.side==='enemy')),/unavailable/);
  const reachable=E.reachable(state,unit);
  assert.ok(reachable.length>0);
  assert.ok(reachable.every(p=>E.movementPath(state,p.x,p.y).length<=3));
  assert.equal(E.movementPath(state,6,4),null);
  const next=reachable[0];assert.ok(E.move(state,next.x,next.y));
  assert.equal(E.move(state,3,4),false);
  assert.equal(E.issueOrder(state,'advance',unit),false);
  assert.equal(E.validTacticalState(E.copy(state)),true);
});

test('Brace uses real Guard and counter, rejects blocked LOS, civilians, enemies and duplicate round use',()=>{
  const state=E.start(profileAt(),'rescue');
  const rook=act(state,'rook',4,1),iven=state.units.find(u=>u.id==='iven');
  Object.assign(iven,{x:6,y:1,counter:false});
  assert.equal(E.issueOrder(state,'brace',iven),false); // wall at (5,1)
  assert.equal(E.ordersRemaining(state),2);
  Object.assign(iven,{x:4,y:2});
  const defense=E.stats(iven).defense;
  assert.equal(E.issueOrder(state,'brace',iven),true);
  assert.equal(E.stats(iven).defense,defense+E.guardBonus(iven));
  assert.equal(iven.counter,true);
  assert.equal(iven.guard,true);
  assert.equal(state.turn.acted,true);
  const nera=act(state,'nera',3,2);
  nera.hp-=6;
  assert.match(E.orderBlock(state,'aid',nera),/One tactical order per round/);
  assert.equal(E.issueOrder(state,'aid',nera),false);
  state.round++;
  const enemy=state.units.find(u=>u.side==='enemy');
  Object.assign(enemy,{x:4,y:2});
  assert.equal(E.issueOrder(state,'brace',enemy),false);
  const faux={...nera};assert.equal(E.issueOrder(state,'brace',faux),false);
  assert.equal(E.issueOrder(state,'aid',nera),true);
  assert.equal(nera.hp,nera.maxHP-1);
  assert.equal(E.ordersRemaining(state),0);
});

test('Emergency Aid heals up to five and clears root and stun but leaves Burn/Poison and cannot revive',()=>{
  const state=E.start(profileAt(),'rescue');
  const rook=act(state,'rook',2,4),target=state.units.find(u=>u.id==='tarn');
  Object.assign(target,{x:3,y:4});
  target.hp-=2;target.status={root:2,stun:1,burn:2,poison:1};
  let event;state.onAid=(a,b,detail)=>event=detail;
  assert.equal(E.issueOrder(state,'aid',target),true);
  assert.equal(target.hp,target.maxHP);
  assert.deepEqual(target.status,{burn:2,poison:1});
  assert.equal(event.healing,2);assert.match(event.aidLabel,/ROOT.*STUN/);
  assert.equal(state.suppliesUsed,0);
  state.round++;act(state,'rook',2,4);
  target.hp=0;assert.equal(E.issueOrder(state,'aid',target),false);
  target.hp=target.maxHP;target.status={};assert.equal(E.issueOrder(state,'aid',target),false);
  target.hp-=4;target.extracted=true;assert.equal(E.issueOrder(state,'aid',target),false);
  target.extracted=false;
  target.civilian=true;assert.equal(E.issueOrder(state,'brace',target),false);
  assert.equal(E.issueOrder(state,'aid',target),true);
});

test('checkpoint validator rejects fabricated capacity, duplicate rounds, foreign actors, and fake extra movement',()=>{
  const state=E.start(profileAt(),'rescue');
  assert.equal(E.validTacticalState(state),true);
  for(const mutate of [
    s=>s.tactical.capacity=9,
    s=>s.tactical.used=[{id:'brace',round:1,actor:'rook',target:'iven'},{id:'aid',round:1,actor:'nera',target:'rook'}],
    s=>s.tactical.used=[{id:'brace',round:1,actor:'watch',target:'iven'}],
    s=>s.tactical.used=[{id:'advance',round:1,actor:'rook',target:'iven'}],
    s=>s.turn.advanceLimit=2,
    s=>s.tactical.used=[{id:'unknown',round:1,actor:'rook',target:'rook'}]
  ]){const copy=E.copy(state);mutate(copy);assert.equal(E.validTacticalState(copy),false);}
  const legacy=E.copy(state);delete legacy.tactical;
  assert.equal(E.validTacticalState(legacy),true);
});

function settleWin(p,id,difficulty='agent',edit=()=>{}) {
  const battle=E.operations[id]?E.startOperation(p,id):E.start(p,id,undefined,difficulty);
  assert.ok(battle);edit(battle);battle.phase='victory';
  const result=E.settle(battle);
  assert.ok(result);assert.equal(E.settle(battle),null);
  return {p:result,battle};
}

test('Mission Honors award once per operation, separate difficulties, and distinguish orders, supplies and casualties',()=>{
  let p=profileAt();
  const first=settleWin(p,'rescue','agent');p=first.p;
  assert.deepEqual(p.honors.rescue,['squad','discipline']);
  assert.deepEqual(first.battle.newHonors,['squad','discipline']);
  const second=settleWin(p,'rescue','agent');p=second.p;
  assert.deepEqual(second.battle.newHonors,[]);
  const third=settleWin(p,'rescue','veteran',s=>{
    const actor=act(s,'rook',2,4);E.issueOrder(s,'brace',actor);
  });p=third.p;
  assert.deepEqual(third.battle.earnedHonors,['squad','elite']);
  assert.deepEqual(third.battle.newHonors,['elite']);
  assert.deepEqual(p.honors.rescue,['squad','discipline','elite']);
  const variant=settleWin(p,'field-supply-veteran','agent',s=>{s.suppliesUsed=1;s.units.find(u=>u.id==='rook').hp=0;});
  assert.deepEqual(variant.p.honors['field-supply-veteran'],['elite']);
  assert.equal(E.honorCount(variant.p),4);
  assert.equal(E.validCampaignProgression(variant.p),true);
  assert.deepEqual(third.p.runHistory.rescue[0].orders,[{id:'brace',round:1,actor:'rook',target:'rook'}]);
  assert.equal(third.p.runHistory.rescue[0].summary.ordersUsed,1);
});

test('Everyone Home checks objective rescue/boarding, and loss, practice, challenge and old checkpoints never award new honors',()=>{
  const p=profileAt();
  p.clears.service=1;p.clears.missing=1;
  const partially=settleWin(p,'missing');
  assert.ok(!partially.battle.earnedHonors.includes('squad')); // no rescued crew
  let state=E.start(p,'rescue');state.phase='failure';
  assert.equal(E.honorCount(E.archiveFailure(state)),0);
  state=E.startChallenge(p);state.phase='victory';assert.equal(E.honorCount(E.settle(state)),0);
  state=E.startTraining(p,'counter','rook');state.phase='victory';assert.equal(E.settle(state),null);
  state=E.start(p,'rescue');delete state.tactical;state.phase='victory';
  assert.equal(E.honorCount(E.settle(state)),0);
});

test('Honor milestones unlock the two cosmetics exactly once; cannot purchase or import unearned honors',()=>{
  let p=profileAt();
  assert.equal(E.unlockCosmetic(p,'commandweave'),false);
  assert.equal(E.unlockCosmetic(p,'distinction'),false);
  assert.equal(E.equipCosmetic(p,'rook','outfit','commandweave'),false);
  for(const id of Object.keys(E.operations).filter(id=>!E.operations[id].requires)){
    const won=settleWin(p,id);p=won.p;
    if(E.honorCount(p)>=12)break;
  }
  assert.ok(E.honorCount(p)>=12);
  assert.ok(p.cosmeticsOwned.includes('commandweave'));
  assert.ok(!p.cosmeticsOwned.includes('distinction'));
  assert.equal(E.equipCosmetic(p,'rook','outfit','commandweave'),true);
  for(const id of Object.keys(E.operations).filter(id=>!E.operations[id].requires&&!p.honors[id])){
    p=settleWin(p,id).p;
  }
  for(const id of Object.keys(E.operations).filter(id=>E.operations[id].requires==='siege'&&!E.operations[id].fieldPack&&!E.operations[id].logisticsPack)){
    p=settleWin(p,id).p;
  }
  assert.ok(E.honorCount(p)>=30);assert.ok(p.cosmeticsOwned.includes('distinction'));
  assert.equal(p.cosmeticsOwned.filter(id=>id==='commandweave').length,1);
  assert.equal(E.validHonors(p),true);
  for(const mutate of [
    s=>s.honors.rescue=['squad','squad'],
    s=>s.honors['invalid']=['squad'],
    s=>s.honors['field-supply-standard']=['elite'],
    s=>s.honors.service=['squad'],
    s=>s.honors={},
    s=>{s.cosmeticsOwned=[];s.units.rook.cosmetics={outfit:'commandweave'};}
  ]){const c=E.copy(p);mutate(c);assert.equal(E.validHonors(c),false);}
});
