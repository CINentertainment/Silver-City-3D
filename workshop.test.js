const assert=require('node:assert/strict');
const test=require('node:test');
const E=require('./engine');
const config=(patch={})=>({...E.workshopDefault,...patch});
const without=p=>{const clean=E.copy(p);delete clean.workshop;return clean;};
const play=(s,rng=()=>.5)=>{
  let n=0;
  while(s.phase==='battle'&&n++<500){
    if(E.active(s).side==='enemy')E.enemyTurn(s,rng);
    else {E.guard(s);E.finishTurn(s);}
  }
  assert.notEqual(s.phase,'battle');assert.ok(n<500);
  return s;
};

test('closed scenario configuration, real initialized arena, enemy branches and difficulty scaling',()=>{
  assert.ok(E.validWorkshopConfig(E.workshopDefault));
  for(const bad of [null,{},config({count:'3'}),config({count:5}),config({rounds:0}),
    config({formation:'__proto__'}),config({objective:'hack'}),config({extra:true}),config({condition:null})]){
    assert.equal(E.validWorkshopConfig(bad),false);assert.equal(E.startWorkshop(E.newProfile(),bad),null);
  }
  const p=E.newProfile(),old=E.copy(p);
  for(const formation of Object.keys(E.workshopChoices.formation))for(const count of [2,3,4])
  for(const deployment of ['compact','spread'])for(const difficulty of Object.keys(E.difficulties)){
    const c=config({formation,count,deployment,difficulty}),s=E.startWorkshop(p,c);
    assert.ok(s);assert.equal(s.units.filter(u=>u.side==='enemy').length,count);
    assert.equal(s.units.filter(u=>u.side==='ally').length,4);
    assert.equal(s.round,1);assert.equal(s.episode,'workshop');assert.equal(E.battleDifficulty(s),difficulty);
    assert.equal(new Set(s.units.map(u=>u.x+','+u.y)).size,s.units.length);
    for(const u of s.units)assert.notEqual(E.tile(u.x,u.y,s.episode),'#');
    assert.equal(s.tactical,undefined);assert.equal(s.reserve,undefined);assert.equal(s.links,undefined);
    assert.equal(E.validTacticalState(s),false);assert.ok(E.validCombatState(s));
  }
  const easy=E.startWorkshop(p,config({difficulty:'recruit'}));
  const hard=E.startWorkshop(p,config({difficulty:'commander'}));
  assert.ok(hard.units.find(u=>u.side==='enemy').hp>easy.units.find(u=>u.side==='enemy').hp);
  assert.deepEqual(p,old);assert.equal(E.start(p,'workshop'),null);
});

test('practice equipment, squad posture, kit and wounded start use copies only; no away or empty squad',()=>{
  const p=E.newProfile();p.units.rook.items=['Medkit','Smoke Canister'];
  const old=E.copy(p);
  let s=E.startWorkshop(p,config({supplies:'equipped'}));assert.deepEqual(s.units.find(u=>u.id==='rook').items,p.units.rook.items);
  const compact=s.units.filter(u=>u.side==='ally').map(u=>[u.x,u.y]);
  s=E.startWorkshop(p,config({supplies:'kit',condition:'wounded',deployment:'spread'}));
  assert.notDeepEqual(s.units.filter(u=>u.side==='ally').map(u=>[u.x,u.y]),compact);
  for(const u of s.units.filter(u=>u.side==='ally')){
    assert.deepEqual(u.items,['Medkit','Dressing','Antidote']);assert.equal(u.hp,Math.ceil(u.maxHP*.6));
  }
  s.index=s.order.indexOf('rook');
  assert.ok(E.itemAction(s,E.active(s),0));assert.equal(s.suppliesUsed,1);
  assert.equal(s.combatTelemetry.recruits.rook.supplies,1);assert.deepEqual(p,old);
  s=E.startWorkshop(p,config({supplies:'none'}));
  assert.ok(s.units.filter(u=>u.side==='ally').every(u=>u.items.length===0));
  for(const unit of Object.values(p.units))unit.deployed=false;
  assert.equal(E.startWorkshop(p),null);
  p.units.rook.deployed=true;
  p.expedition={route:'scout',team:['rook'],remaining:1};
  assert.equal(E.startWorkshop(p),null);
});

test('active enemies actually move and attack; clear timeout and survival use complete rounds',()=>{
  const p=E.newProfile();
  let s=E.startWorkshop(p,config({formation:'pressure',count:3,difficulty:'recruit',objective:'survive',rounds:4}));
  const original=E.copy(s.units.filter(u=>u.side==='enemy'));
  play(s);assert.equal(s.phase,'victory');assert.equal(s.workshopOutcome,'survived');assert.equal(s.round,4);
  assert.notDeepEqual(s.units.filter(u=>u.side==='enemy').map(u=>[u.x,u.y]),original.map(u=>[u.x,u.y]));
  assert.ok(E.sumCombat(s.combatTelemetry).damageTaken>0);
  s=E.startWorkshop(p,config({formation:'pressure',count:3,difficulty:'recruit',objective:'clear',rounds:4}));
  play(s);assert.equal(s.phase,'failure');assert.equal(s.workshopOutcome,'time-limit');assert.equal(s.round,4);
  assert.equal(E.archiveFailure(s),null);assert.equal(E.settle(s),null);
});

test('last simulated foe defeated through combat gives early objective victory and practice-only settlement',()=>{
  const p=E.newProfile(),old=E.copy(p);
  const s=E.startWorkshop(p,config({count:2,objective:'survive',rounds:8}));
  const foes=s.units.filter(u=>u.side==='enemy');
  // Controlled final-strike fixture, exercising the actual attack and outcome logic.
  for(const [i,foe] of foes.entries()){
    const attacker=s.units.find(u=>u.id===['rook','iven'][i]);
    Object.assign(attacker,{x:7,y:2+i});Object.assign(foe,{x:8,y:2+i,hp:1});
    s.index=s.order.indexOf(attacker.id);s.turn={moved:false,acted:false,reposition:false};
    assert.ok(E.attack(s,foe,'',()=>0));assert.equal(foe.hp,0);
  }
  assert.equal(s.phase,'victory');assert.equal(s.workshopOutcome,'cleared');assert.equal(s.round,1);
  assert.equal(E.settle(s),null);assert.equal(E.archiveFailure(s),null);
  const next=E.settleWorkshop(p,s);assert.ok(next);assert.ok(E.validWorkshop(next));
  assert.deepEqual(without(next),old);assert.deepEqual(p,old);assert.equal(E.settleWorkshop(next,s),null);
  assert.equal(next.workshop.recent[0].enemiesDown,2);assert.equal(next.workshop.recent[0].metrics.finishes,2);
  assert.equal(next.workshop.total,1);assert.equal(next.workshop.wins,1);
});

test('squad loss wins no objective even if remaining round count is reached',()=>{
  const p=E.newProfile();
  const s=E.startWorkshop(p,config({count:2,objective:'survive',rounds:4}));
  for(const u of s.units.filter(u=>u.side==='ally'))u.hp=0;
  s.index=s.order.indexOf(s.units.find(u=>u.side==='enemy').id);
  // End the current enemy activation to invoke actual loss check.
  E.finishTurn(s);
  assert.equal(s.phase,'failure');assert.equal(s.workshopOutcome,'squad-lost');
  const next=E.settleWorkshop(p,s);assert.ok(next);assert.equal(next.workshop.wins,0);
  assert.equal(next.workshop.recent[0].standing,0);assert.deepEqual(without(next),p);
});

test('presets deep-copy configuration, replace and delete exact bounded slots, never touch campaign',()=>{
  let p=E.newProfile();const old=E.copy(p),c=config({count:4,formation:'ranged'});
  assert.equal(E.saveWorkshopPreset(p,'D',c),null);
  assert.equal(E.saveWorkshopPreset(p,'A',config({rounds:9})),null);
  let next=E.saveWorkshopPreset(p,'A',c);assert.ok(next);
  c.count=2;assert.equal(next.workshop.presets.A.count,4);assert.equal(p.workshop,undefined);
  p=E.saveWorkshopPreset(next,'A',c);assert.equal(p.workshop.presets.A.count,2);
  assert.equal(next.workshop.presets.A.count,4);
  p=E.saveWorkshopPreset(p,'B',config());p=E.deleteWorkshopPreset(p,'A');
  assert.ok(!p.workshop.presets.A);assert.ok(p.workshop.presets.B);
  assert.equal(E.deleteWorkshopPreset(p,'A'),null);
  assert.deepEqual(without(p),old);assert.ok(E.validCampaignProgression(p));
});

test('bounded recent records, lifetime counters, stale settlement and invalid modified records rejected',()=>{
  let p=E.newProfile();const base=E.copy(p);
  function finish(p,objective='survive'){
    const s=E.startWorkshop(p,config({objective,count:2,rounds:4,difficulty:'recruit'}));
    play(s);return [s,E.settleWorkshop(p,s)];
  }
  const first=E.startWorkshop(p,config({objective:'survive',count:2,rounds:4,difficulty:'recruit'}));
  play(first);
  const modified=E.saveWorkshopPreset(p,'A',config());assert.equal(E.settleWorkshop(modified,first),null);
  for(let i=0;i<E.workshopLimit+3;i++){
    const [s,next]=finish(p,i%2?'survive':'clear');assert.ok(next,JSON.stringify(s));p=next;
  }
  assert.equal(p.workshop.total,E.workshopLimit+3);assert.equal(p.workshop.recent.length,E.workshopLimit);
  assert.equal(p.workshop.recent.at(-1).n,4);assert.equal(p.workshop.recent[0].n,p.workshop.total);
  assert.deepEqual(without(p),base);assert.ok(E.validCampaignProgression(E.copy(p)));
  for(const mutate of [
    w=>w.total++,w=>w.wins=w.total+1,w=>w.recent[0].n=0,w=>w.recent[0].rounds=999,
    w=>w.recent[0].metrics.hits=w.recent[0].metrics.strikes+1,w=>w.recent[0].metrics.supplies++,
    w=>w.recent[0].outcome='other',w=>w.presets.D=config(),w=>w.recent[0].config.count=9,
    w=>w.recent[0].enemiesDown=5,w=>w.recent.pop()
  ]){const bad=E.copy(p);mutate(bad.workshop);assert.equal(E.validWorkshop(bad),false);assert.equal(E.validCampaignProgression(bad),false);}
  const battle=E.startWorkshop(p);assert.equal(E.settleWorkshop(p,battle),null);assert.equal(E.settle(battle),null);
});

test('completed practice cannot tick campaign jobs, expedition, stock, bonds, records, honors, or journal',()=>{
  let p=E.newProfile();
  const rescue=E.start(p,'rescue');rescue.phase='victory';p=E.settle(rescue);
  const failed=E.start(p,'service');failed.phase='failure';p=E.archiveFailure(failed);
  p.units.rook.items=['Medkit'];
  const old=E.copy(p);
  const s=E.startWorkshop(p,config({objective:'survive',rounds:4,difficulty:'recruit',supplies:'kit',condition:'wounded'}));
  // A real item action and active enemy turns; all consumed items exist only in sim.
  s.index=s.order.indexOf('rook');assert.ok(E.itemAction(s,E.active(s),0));
  E.finishTurn(s);play(s);const next=E.settleWorkshop(p,s);assert.ok(next);
  assert.equal(next.workshop.recent[0].suppliesUsed,1);
  assert.deepEqual(without(next),old);assert.deepEqual(E.copy(p),old);
  const normal=E.start(next,'service');assert.ok(normal);assert.equal(normal.workshop,undefined);
  normal.phase='failure';const result=E.archiveFailure(normal);assert.ok(result);
  assert.deepEqual(result.workshop,next.workshop);
});
