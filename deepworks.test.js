const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');
const {clearedRecord}=require('./field-test-fixtures');
function profileFor(route='broadcast',through=0){
  const p=E.newProfile();
  p.annexAftermath=route;
  p.clears={rescue:1,annexcommander:1,[E.aftermathRoutes[route].episode]:1,...Object.fromEntries(E.recoveryEpisodes.map(id=>[id,1])),
    ...Object.fromEntries(E.deepworksEpisodes.slice(0,through).map(id=>[id,1]))};
  return E.updateRoster(p);
}
function activate(state,id,x,y){
  const unit=state.units.find(u=>u.id===id);
  if(x!==undefined)Object.assign(unit,{x,y});
  state.index=state.order.indexOf(id);state.turn={moved:false,acted:false,reposition:false};
  return unit;
}
function killPatrol(state){for(const unit of state.units.filter(u=>u.side==='enemy'))unit.hp=0;}
test('Deepworks is gated by both aftermath eligibility and all Recovery clears; each map supports four difficulties',()=>{
  for(const route of Object.keys(E.aftermathRoutes)){
    const p=profileFor(route);
    delete p.clears.recoveryflood;
    assert.equal(E.deepworksUnlocked(p),false);
    assert.equal(E.start(p,'deepworkssurvey'),null);
    p.clears.recoveryflood=1;
    assert.equal(E.deepworksUnlocked(p),true);
    for(let n=0;n<E.deepworksEpisodes.length;n++){
      const id=E.deepworksEpisodes[n];
      assert.equal(E.episodeUnlocked(p,id),true);
      if(n<2)assert.equal(E.episodeUnlocked(p,E.deepworksEpisodes[n+1]),false);
      for(const difficulty of Object.keys(E.difficulties)){
        const state=E.start(p,id,undefined,difficulty);
        const mission=E.battleMission(state);
        assert.equal(mission.map.length,8);assert.ok(mission.map.every(row=>row.length===11));
        assert.equal(new Set(state.units.map(u=>u.x+','+u.y)).size,state.units.length);
        for(const u of state.units)assert.ok(!['#','W'].includes(E.tile(u.x,u.y,id)));
        assert.equal(state.difficulty,difficulty);
      }
      p.clears[id]=1;
    }
  }
});
test('Survey requires three distinct searched bays plus removal of all patrol enemies',()=>{
  const state=E.start(profileFor(),'deepworkssurvey');
  const rook=activate(state,'rook',3,1);assert.equal(E.interact(state,4,1),true);
  assert.equal(E.interact(state,4,1),false);
  activate(state,'rook',3,1);
  assert.match(E.interaction(state,4,1).message,/already|searched/);
  activate(state,'rook',7,3);assert.equal(E.interact(state,7,4),true);
  assert.equal(state.searched.length,2);
  killPatrol(state);
  E.finishTurn(state);assert.equal(state.phase,'battle');
  activate(state,'rook',6,5);assert.equal(E.interact(state,6,6),true);
  assert.equal(state.phase,'victory');
  const saved=E.settle(state);assert.equal(saved.alloy,3);assert.equal(saved.clears.deepworkssurvey,1);
  assert.equal(saved.runHistory.deepworkssurvey[0].alloy,3);
  assert.equal(E.settle(state),null);
  const replay=E.start(saved,'deepworkssurvey',undefined,'veteran');
  replay.phase='victory';const next=E.settle(replay);assert.equal(next.alloy,5);
});
test('Survey does not grant rewards if a patrol member remains or the squad loses',()=>{
  const state=E.start(profileFor(),'deepworkssurvey');
  for(const [x,y,ax,ay] of [[4,1,3,1],[7,4,7,3],[6,6,6,5]]){
    // Clear occupied objective approach, but keep at least one enemy.
    const occupying=E.unitAt(state,ax,ay);if(occupying?.side==='enemy')occupying.hp=0;
    const onBay=E.unitAt(state,x,y);if(onBay?.side==='enemy')onBay.hp=0;
    activate(state,'rook',ax,ay);assert.ok(E.interact(state,x,y));
  }
  assert.equal(state.phase,'battle');assert.equal(E.settle(state),null);
  for(const unit of state.units.filter(u=>u.side==='ally'))unit.hp=0;
  E.finishTurn(state);assert.equal(state.phase,'failure');
  assert.equal(E.archiveFailure(state).alloy,0);
});
test('Foundry requires both distinct panels in either order; holds full rounds at all difficulties',()=>{
  for(const difficulty of Object.keys(E.difficulties))for(const order of ['NT','TN']){
    const state=E.start(profileFor('broadcast',1),'deepworksfoundry',undefined,difficulty);
    const pos={N:[3,1,2,1],T:[3,6,2,6]};
    killPatrol(state);
    let [x,y,ax,ay]=pos[order[0]];
    activate(state,'rook',ax,ay);assert.ok(E.interact(state,x,y));
    assert.deepEqual(state.traceActivated,[order[0]]);
    assert.equal(state.traceStart,undefined);assert.equal(state.relayIntegrity,10);
    activate(state,'rook',ax,ay);assert.equal(E.interact(state,x,y),false);
    for(let n=0;n<30;n++)E.finishTurn(state);
    assert.equal(state.phase,'battle');assert.equal(state.traceStart,undefined);
    [x,y,ax,ay]=pos[order[1]];activate(state,'rook',ax,ay);assert.ok(E.interact(state,x,y));
    assert.deepEqual(state.traceActivated,[...order]);const first=state.traceStart;
    while(state.phase==='battle'&&state.round<first+12)E.finishTurn(state);
    assert.equal(state.phase,'victory');assert.equal(state.round,first+E.battleMission(state).defense.rounds);
    assert.equal(E.settle(state).clears.deepworksfoundry,1);
  }
});
test('Foundry enemies ignore an inactive relay but destroy an active relay normally',()=>{
  const state=E.start(profileFor('broadcast',1),'deepworksfoundry');
  const anchor=activate(state,'foundry-anchor',7,3);
  E.enemyTurn(state,()=>.95);assert.equal(state.relayIntegrity,10);
  // Force panel setup while preserving enemy attack/relay mechanics.
  activate(state,'rook',2,1);assert.ok(E.interact(state,3,1));
  activate(state,'rook',2,6);assert.ok(E.interact(state,3,6));
  state.relayIntegrity=1;activate(state,anchor.id,7,3);E.enemyTurn(state,()=>.95);
  assert.equal(state.phase,'failure');assert.equal(state.failureReason,'Relay destroyed');
  assert.equal(E.settle(state),null);
});
test('Sentinel shield blocks attacks; surge only changes the next announced pulse, guard halves damage',()=>{
  const state=E.start(profileFor('broadcast',2),'deepworkssentinel');
  const boss=state.units.find(u=>u.id==='iron-sentinel');
  // Position the squad and isolate boss mechanics from patrol.
  for(const u of state.units.filter(u=>u.side==='enemy'&&u!==boss))u.hp=0;
  let rook=activate(state,'rook',7,3);
  assert.equal(E.forecast(rook,boss,null,state).shielded,true);
  assert.equal(E.attack(state,boss,'',()=>0),false);
  activate(state,'rook',4,1);assert.ok(E.interact(state,5,1));
  assert.equal(E.forecast(rook,boss,null,state).shielded,true);
  activate(state,'iven',3,6);assert.ok(E.interact(state,4,6));
  activate(state,'rook',7,3);activate(state,boss.id);E.enemyTurn(state);
  assert.equal(state.commander.surge,false);
  assert.ok(state.commander.marked.length<=5);
  const ordinary=rook.hp;
  boss.hp=Math.floor(boss.maxHP/2);
  activate(state,boss.id);E.enemyTurn(state);
  assert.equal(rook.hp,ordinary-7); // already announced ordinary pulse stays ordinary.
  activate(state,'rook',7,3);activate(state,boss.id);E.enemyTurn(state);
  assert.equal(state.commander.surge,true);assert.ok(state.commander.marked.includes('7,5'));
  rook.guard=true;const prior=rook.hp;
  activate(state,boss.id);E.enemyTurn(state);
  assert.equal(rook.hp,prior-Math.ceil((7+2)/2));
  assert.equal(state.commander.recovering,true);
  activate(state,'rook',7,3);
  assert.equal(E.forecast(rook,boss,null,state).counter,false);
  boss.hp=1;assert.ok(E.attack(state,boss,'',()=>0));
  assert.equal(state.phase,'victory');assert.equal(E.settle(state).clears.deepworkssentinel,1);
});
test('Refinement requires owned gear, level 5, Workshop 2 and sufficient resources; changes the actual deployed stats once',()=>{
  const p=profileFor();p.credits=500;p.alloy=4;
  const rook=p.units.rook;rook.level=5;rook.progress.Sword=4;
  assert.ok(E.purchaseGear(p,'rook','reinforced-vest'));
  assert.ok(E.purchaseGear(p,'rook','targeting-lens'));
  assert.equal(E.refineGear(p,'rook','reinforced-vest'),false);
  assert.ok(E.placeFacility(p,'workshop',0));assert.ok(E.upgradeFacility(p,'workshop'));
  const before=E.start(p).units.find(u=>u.id==='rook');
  const initial=E.copy(p);
  assert.equal(E.refineGear(p,'iven','reinforced-vest'),false);assert.deepEqual(p,initial);
  assert.ok(E.refineGear(p,'rook','reinforced-vest'));
  assert.ok(E.refineGear(p,'rook','targeting-lens'));
  assert.equal(p.alloy,0);assert.equal(p.credits,initial.credits-80);
  const after=E.start(p).units.find(u=>u.id==='rook');
  assert.equal(E.stats(after).defense,E.stats(before).defense+1);
  assert.equal(E.stats(after).hit,E.stats(before).hit+4);
  assert.equal(E.refineGear(p,'rook','targeting-lens'),false);
  assert.ok(E.equipGear(p,'rook','armor'));assert.ok(E.equipGear(p,'rook','armor','reinforced-vest'));
  assert.equal(E.gearBonuses(rook).defense,1); // vest +2, lens -1
  for(const refinement of [null,['unknown'],['targeting-lens','targeting-lens'],['fieldweave']])assert.equal(E.validGear({...rook,gearRefined:refinement}),false);
});
test('Specializations unlock only after level and clear milestones; presets respect eligibility and legacy omission',()=>{
  const p=profileFor();const rook=p.units.rook;
  assert.equal(E.setSpecialization(p,'rook','vanguard'),false);
  rook.level=5;rook.progress.Sword=2;rook.progress.Gun=2;
  const before=E.start(p).units.find(u=>u.id==='rook');
  assert.ok(E.setSpecialization(p,'rook','vanguard'));
  let field=E.start(p).units.find(u=>u.id==='rook');
  assert.equal(field.maxHP,before.maxHP+3);assert.equal(E.stats(field).defense,E.stats(before).defense+1);assert.equal(E.stats(field).speed,E.stats(before).speed-1);
  assert.ok(E.setSpecialization(p,'rook','pathfinder'));field=E.start(p).units.find(u=>u.id==='rook');
  assert.equal(E.stats(field).move,E.stats(before).move+1);
  const preset=E.captureSquad(p);
  assert.ok(E.setSpecialization(p,'rook','marksman'));
  field=E.start(p).units.find(u=>u.id==='rook');assert.equal(field.maxHP,before.maxHP-3);
  assert.equal(E.stats(field).hit,E.stats(before).hit+6);
  assert.equal(E.applySquadPreset(p,preset).units.rook.specialization,'pathfinder');
  delete preset.units.rook.specialization;
  assert.equal(E.applySquadPreset(p,preset).units.rook.specialization,'marksman');
  assert.equal(E.setSpecialization(p,'rook','unknown'),false);
  assert.equal(E.validSpecialization({...rook,level:4}),false);
  assert.equal(E.validSpecialization({...rook,specialization:'unknown'}),false);
});
test('Bonds require surviving shared victories, cap at three, and give at most two starting HP only with deployed partners',()=>{
  let p=profileFor();
  const base=E.start(p).units.find(u=>u.id==='rook').maxHP;
  for(let i=0;i<3;i++){
    const state=E.start(p);
    state.units.find(u=>u.id==='tarn').hp=0;
    state.phase='victory';p=E.settle(state);
  }
  assert.equal(E.bondCount(p,'iven','rook'),3);
  assert.equal(E.bondCount(p,'rook','tarn'),0);
  assert.equal(E.bondBonus(p,'rook',['rook','iven','nera','tarn']),2);
  const field=E.start(p).units.find(u=>u.id==='rook');
  assert.equal(field.maxHP,E.maxRecruitHP(E.recruits[0],p.units.rook)+2);
  assert.ok(field.maxHP>base);
  E.setDeployment(p,'iven',false);E.setDeployment(p,'nera',false);
  assert.equal(E.bondBonus(p,'rook',['rook','tarn']),0);
  const practice=E.startTraining(p,'counter','rook');practice.phase='victory';assert.equal(E.settle(practice),null);
  assert.ok(E.validCampaignProgression(p));
  for(const bonds of [{'rook|iven':1},{'iven|rook':4},{'iven|rook':0},{'rook|rook':2},{'none|rook':2},null]){
    assert.equal(E.validCampaignProgression({...p,bonds}),false);
  }
  for(const alloy of [-1,1000,0.5,null])assert.equal(E.validCampaignProgression({...p,alloy}),false);
});

// End-to-end seeded playthrough using only legal engine actions after setting up a
// synthetic late-campaign profile. No teleportation, HP edits, or forced victories.
function seeded(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function trialProfile(){
  const p=profileFor('command');
  p.credits=1000;p.support='mira';p.supports.mira.level=8;
  E.placeFacility(p,'clinic',0);E.upgradeFacility(p,'clinic');
  E.placeFacility(p,'workshop',1);E.upgradeFacility(p,'workshop');
  for(const [id,unit] of Object.entries(p.units)){
    if(!unit.deployed)continue;
    unit.level=12;unit.progress[unit.branch]=8;unit.tier=3;
    E.setSpecialization(p,id,id==='nera'?'marksman':id==='iven'?'pathfinder':'vanguard');
    E.purchaseGear(p,id,'reinforced-vest');E.purchaseGear(p,id,'targeting-lens');
    unit.items=['Medkit','Medkit','Dressing','Antidote'];
  }
  return p;
}
function goalTiles(state){
  const mission=E.battleMission(state);
  if(mission.routing)return E.routingStatus(state).nodes.filter(n=>n.status==='ready'&&E.unitAt(state,n.x,n.y)?.side!=='enemy');
  const symbols=mission.commander?state.commander.relays:mission.tracePanels?
    Object.keys(mission.tracePanels).filter(s=>!state.traceActivated.includes(s)):mission.logisticsPack==='escort'?['S']:['Q'];
  const goals=[];
  for(let y=0;y<mission.map.length;y++)for(let x=0;x<mission.map[y].length;x++){
    const symbol=mission.map[y][x],key=x+','+y;
    if(symbols.includes(symbol)&&!state.searched.includes(key)&&E.unitAt(state,x,y)?.side!=='enemy')goals.push({x,y});
  }
  return goals;
}
function nextPosition(state,actor,positions,goals,range=1){
  if(!goals.length)return actor;
  // Breadth-first distance to any in-range goal through actual walkable terrain.
  const mission=E.battleMission(state),cost=new Map(),queue=[];
  for(let y=0;y<mission.map.length;y++)for(let x=0;x<mission.map[y].length;x++){
    if(['#','W'].includes(E.tile(x,y,state.episode)))continue;
    const here={x,y};
    if(goals.some(goal=>E.distance(here,goal)<=range)){
      cost.set(x+','+y,0);queue.push(here);
    }
  }
  for(const node of queue)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=node.x+dx,y=node.y+dy,key=x+','+y;
    if(cost.has(key)||['#','W'].includes(E.tile(x,y,state.episode)))continue;
    cost.set(key,cost.get(node.x+','+node.y)+1);queue.push({x,y});
  }
  return positions.slice().sort((a,b)=>(cost.get(a.x+','+a.y)??1e5)-(cost.get(b.x+','+b.y)??1e5)||
    E.distance(actor,b)-E.distance(actor,a))[0];
}
function playTrial(profile,id,difficulty,seed,withOrders=false,directive='',gauntlet=false,withLinks=false,withReserve=false,patrol='',withGrid=false,customTour=false){
  const rng=seeded(seed),state=customTour?E.startFieldTourLeg(profile):gauntlet?E.startGauntletLeg(profile):E.operations[id]?E.startOperation(profile,id,undefined,directive,patrol):E.start(profile,id,undefined,difficulty);
  assert.ok(state);
  let moves=0,attacks=0,interactions=0;
  for(let turn=0;turn<500&&state.phase==='battle'&&state.round<=55;turn++){
    const actor=E.active(state),mission=E.battleMission(state);
    if(mission.fieldPack||mission.logisticsPack)assert.ok(E.validTacticalState(state),id+' active checkpoint R'+state.round+' '+actor.id);
    if(actor.side==='enemy'){E.enemyTurn(state,rng);continue;}
    if(withReserve){
      const target=E.reserveTargets(state).find(u=>u.side==='enemy')??E.reserveTargets(state)[0];
      if(target){
        assert.ok(E.reserveActivation(state,target));
        assert.ok(E.validReserveState(E.copy(state)));
        continue;
      }
    }
    let positions=[{x:actor.x,y:actor.y},...E.reachable(state,actor)];
    if(withGrid){
      const available=E.gridControls(state).filter(c=>!c.used&&E.unitAt(state,c.x,c.y)?.side!=='enemy'&&
        !E.gridControlStatus(state).grounded&&!state.gridControlsUsed.some(e=>e.round===state.round));
      const options=available.flatMap(c=>positions.filter(pos=>E.distance(pos,c)<=1).map(pos=>({c,pos})));
      const chosen=options.find(o=>o.c.id==='ground')??options.find(o=>o.c.id==='phase'&&E.distance(actor,o.pos)===0);
      if(chosen){
        if(E.distance(actor,chosen.pos)){assert.ok(E.move(state,chosen.pos.x,chosen.pos.y,rng));moves++;}
        if(state.phase==='battle'&&E.interaction(state,chosen.c.x,chosen.c.y).kind==='grid-control'){
          assert.ok(E.interact(state,chosen.c.x,chosen.c.y));assert.ok(E.validTacticalState(state));
          E.finishTurn(state);continue;
        }
      }
      if(state.phase!=='battle')continue;
      positions=[{x:actor.x,y:actor.y},...E.reachable(state,actor)];
    }
    const stabilization=E.stabilizationStatus(state);
    const safe=positions.filter(pos=>!stabilization?.hazards.includes(pos.x+','+pos.y)&&!state.commander?.marked.includes(pos.x+','+pos.y)&&!E.gridHazards(state).includes(pos.x+','+pos.y)&&!E.routingHazards(state).includes(pos.x+','+pos.y));
    if(safe.length)positions=safe;
    const foes=E.live(state).filter(u=>u.side==='enemy'&&!(state.commander?.relays.length&&u.id===mission.commander?.id));
    if(stabilization&&!foes.length){
      const xy=key=>{const [x,y]=key.split(',').map(Number);return {x,y};};
      const goals=stabilization.ready?[xy(stabilization.console)]:
        stabilization.sites.filter(z=>!z.stabilized&&!z.locked).map(z=>xy(z.key));
      const target=nextPosition(state,actor,positions,goals);
      if(target&&E.distance(actor,target)>0&&E.move(state,target.x,target.y,rng))moves++;
      if(state.phase!=='battle')continue;
      const g=goals.find(g=>E.interaction(state,g.x,g.y).kind);
      if(g&&E.interact(state,g.x,g.y))interactions++;
      if(state.phase==='battle'&&!state.turn.acted)E.guard(state);
      if(state.phase==='battle')E.finishTurn(state);
      continue;
    }
    if(mission.engineering&&!foes.length){
      const d=E.engineeringStatus(state);
      const xy=key=>{const [x,y]=key.split(',').map(Number);return {x,y};};
      const incomplete=d.sites.filter(z=>z.integrity<3);
      const goals=!d.cacheCollected?[xy(d.cache)]:incomplete.length?incomplete.map(z=>xy(z.key)):[xy(d.console)];
      const target=nextPosition(state,actor,positions,goals,1);
      if(target&&E.distance(actor,target)>0&&E.move(state,target.x,target.y,rng))moves++;
      if(state.phase!=='battle')continue;
      const g=goals.find(g=>E.distance(actor,g)<=1&&E.interaction(state,g.x,g.y).kind);
      if(g&&E.interact(state,g.x,g.y))interactions++;
      if(state.phase==='battle'&&!state.turn.acted)E.guard(state);
      if(state.phase==='battle')E.finishTurn(state);continue;
    }
    if(mission.signal&&!foes.length){
      const d=E.signalStatus(state),carrying=d.carrier===actor.id;
      const xy=key=>{const [x,y]=key.split(',').map(Number);return {x,y};};
      const goals=carrying?d.exits.map(xy).filter(p=>!E.unitAt(state,p.x,p.y)||E.unitAt(state,p.x,p.y)===actor):
        d.carrier?[]:d.decoded.length===d.nodes.length?[xy(d.archive.key)]:d.nodes.filter(n=>!d.decoded.includes(n.key)).map(n=>xy(n.key));
      const range=carrying?0:1;
      if(goals.length){
        const eligible=positions.filter(p=>carrying||!d.exits.includes(p.x+','+p.y));
        const target=nextPosition(state,actor,eligible.length?eligible:positions,goals,range);
        if(target&&E.distance(actor,target)>0&&E.move(state,target.x,target.y,rng))moves++;
        if(state.phase!=='battle')continue;
        const g=goals.find(g=>E.distance(actor,g)<=range&&E.interaction(state,g.x,g.y).kind);
        if(g&&E.interact(state,g.x,g.y))interactions++;
      }else if(!carrying&&d.exits.includes(actor.x+','+actor.y)){
        const target=positions.find(p=>!d.exits.includes(p.x+','+p.y));if(target&&E.move(state,target.x,target.y,rng))moves++;
      }
      if(state.phase==='battle'&&!state.turn.acted)E.guard(state);
      if(state.phase==='battle')E.finishTurn(state);continue;
    }
    if(mission.medical&&!foes.length){
      const d=E.medicalStatus(state),carrying=d.patients.some(p=>p.carrier===actor.id);
      const xy=key=>{const [x,y]=key.split(',').map(Number);return {x,y};};
      const goals=carrying?d.exits.map(xy).filter(p=>!E.unitAt(state,p.x,p.y)||E.unitAt(state,p.x,p.y)===actor):
        d.patients.filter(p=>p.status==='stable').length?d.patients.filter(p=>p.status==='stable'):
        d.kits?d.patients.filter(p=>p.status==='injured'):!d.cacheCollected?[xy(d.cache.key)]:[];
      const range=carrying?0:1;
      if(goals.length){
        const eligible=positions.filter(p=>carrying||!d.exits.includes(p.x+','+p.y));
        const target=nextPosition(state,actor,eligible.length?eligible:positions,goals,range);
        if(target&&E.distance(actor,target)>0&&E.move(state,target.x,target.y,rng))moves++;
        if(state.phase!=='battle')continue;
        const g=goals.find(g=>E.distance(actor,g)<=range&&E.interaction(state,g.x,g.y).kind);
        if(g&&E.interact(state,g.x,g.y))interactions++;
      }else if(!carrying&&d.exits.includes(actor.x+','+actor.y)){
        const target=positions.find(p=>!d.exits.includes(p.x+','+p.y));if(target&&E.move(state,target.x,target.y,rng))moves++;
      }
      if(state.phase==='battle'&&!state.turn.acted)E.guard(state);
      if(state.phase==='battle')E.finishTurn(state);continue;
    }
    if(mission.logisticsPack==='escort' &&(actor.civilian||(!foes.length&&state.searched.length))){
      // Unarmed workers aim for the west upper exit while recruits stage off that tile.
      const goals=actor.civilian?[{x:1,y:1}]:[{x:2,y:1}];
      const range=actor.civilian?0:1;
      const target=nextPosition(state,actor,positions.filter(p=>actor.civilian||!(p.x===1&&p.y===1)),goals,range);
      if(target&&E.distance(actor,target)>0&&E.move(state,target.x,target.y,rng))moves++;
      if(!actor.civilian&&!state.turn.acted)E.guard(state);
      if(state.phase==='battle')E.finishTurn(state);continue;
    }
    // Glassline uses legal actions only, with objectives pursued after the patrol.
    if((mission.glassline||mission.stationLog||mission.evacuation||mission.containment)&&!foes.length){
      let goals=[],range=0;
      if(mission.stationLog){
        if(state.stationLog.carrier===actor.id)goals=[{x:1,y:1}];
        else if(state.stationLog.carrier){E.guard(state);E.finishTurn(state);continue;}
        else {
          goals=goalTiles(state);range=1;
          if(!goals.length)goals=[{x:state.stationLog.x,y:state.stationLog.y}];
        }
      }else if(mission.controlZones){
        if(E.controlStatus(state).some(z=>z.held&&z.x===actor.x&&z.y===actor.y)){
          E.guard(state);E.finishTurn(state);continue;
        }
        goals=E.controlStatus(state).filter(z=>!z.held);
      }else if(mission.evacuation)goals=mission.map.flatMap((r,y)=>[...r].flatMap((c,x)=>c==='X'?[{x,y}]:[]));
      if(goals.length){
        const target=nextPosition(state,actor,positions,goals,range);
        if(target&&E.distance(actor,target)>0&&E.move(state,target.x,target.y,rng))moves++;
        if(state.phase!=='battle')continue;
        if(mission.stationLog&&!state.stationLog.carrier){
          const g=goals.find(g=>E.distance(actor,g)<=1&&E.interaction(state,g.x,g.y).kind);
          if(g&&E.interact(state,g.x,g.y))interactions++;
        }
      }
      if(!state.turn.acted)E.guard(state);
      if(state.phase==='battle')E.finishTurn(state);
      continue;
    }
    const goals=goalTiles(state),needsObjective=goals.length&&!foes.length;
    const choices=[];
    if(!needsObjective){
      for(const pos of positions)for(const target of foes)for(const name of ['',...actor.skills.filter(n=>!E.isAid(E.skills[n])&&!E.ready(actor,n))]){
        const source={...actor,...pos},skill=E.skills[name];
        if(!E.inRange(source,target,skill?.range??E.stats(actor).range,state))continue;
        const f=E.forecast(source,target,skill,state);
        const chance=f.hit/100;
        let score=(f.damage+(skill?.effect?.[0]==='burn'?4:skill?.effect?.[0]==='poison'?3:skill?.effect?.[0]==='stun'?4:0))*chance+
          (f.damage>=target.hp?12*chance:0)-(f.counter?f.counterDamage*f.counterHit/100*chance:0);
        if(withLinks&&!name&&E.linksRemaining(state)&&f.damage<target.hp){
          const original={x:actor.x,y:actor.y};
          Object.assign(actor,pos);
          const partner=E.linkPartners(state,'assault',target)[0];
          Object.assign(actor,original);
          if(partner)score+=20;
        }
        choices.push({pos,target,name,score});
      }
    }
    choices.sort((a,b)=>b.score-a.score);
    let destination=choices[0]?.pos??nextPosition(state,actor,positions,needsObjective?goals:foes,E.stats(actor).range[0]);
    if(needsObjective)destination=nextPosition(state,actor,positions,goals,1);
    if(destination&&E.distance(actor,destination)>0){if(E.move(state,destination.x,destination.y,rng))moves++;}
    if(state.phase!=='battle'||actor.hp<=0){if(state.phase==='battle')E.finishTurn(state);continue;}
    const kit=actor.items.indexOf('Medkit');
    if(kit>=0&&actor.hp<actor.maxHP*.48){E.itemAction(state,actor,kit);}
    if(!state.turn.acted&&needsObjective){
      const target=goals.find(g=>E.distance(actor,g)<=1&&E.interaction(state,g.x,g.y).kind);
      if(target&&E.interact(state,target.x,target.y))interactions++;
    }
    if(withLinks&&!state.turn.acted&&E.linksRemaining(state)){
      const target=foes.find(t=>E.linkPartners(state,'assault',t).length&&E.forecast(actor,t,null,state).damage<t.hp);
      if(target){assert.ok(E.linkAssault(state,target,E.linkPartners(state,'assault',target)[0],rng));attacks++;}
    }
    if(!state.turn.acted&&choices[0]&&E.attack(state,choices[0].target,choices[0].name,rng))attacks++;
    if(!state.turn.acted){
      const reachable=foes.find(u=>!E.attackBlock(state,u,''));
      if(reachable&&E.attack(state,reachable,'',rng))attacks++;
    }
    if(withOrders&&!state.turn.acted&&E.ordersRemaining(state)){
      if(needsObjective&&!E.orderBlock(state,'advance',actor)){
        assert.ok(E.issueOrder(state,'advance',actor));
        const extra=nextPosition(state,actor,E.reachable(state,actor),goals,1);
        if(extra){assert.ok(E.movementPath(state,extra.x,extra.y).length<=3);if(E.move(state,extra.x,extra.y,rng))moves++;}
      }else if(!E.orderBlock(state,'aid',actor))assert.ok(E.issueOrder(state,'aid',actor));
      else if(!E.orderBlock(state,'brace',actor))assert.ok(E.issueOrder(state,'brace',actor));
    }
    if(!state.turn.acted)E.guard(state);
    if(state.phase==='battle')E.finishTurn(state);
  }
  return {state,moves,attacks,interactions};
}
test('Seeded Agent Deepworks trial completes all missions using legal moves, attacks and interactions',()=>{
  let p=trialProfile();
  for(const [index,id] of E.deepworksEpisodes.entries()){
    const {state,moves,attacks,interactions}=playTrial(p,id,'agent',20261223+index);
    assert.equal(state.phase,'victory',JSON.stringify({id,round:state.round,log:state.log.slice(0,15)}));
    assert.ok(moves>0);assert.ok(attacks>0);assert.equal(interactions,index===0?3:2);
    p=E.settle(state);
    assert.equal(p.clears[id],1);
    console.log('Deepworks legal-action Agent run:',id,'rounds',state.round,'standing',E.missionSummary(state).standing,'moves',moves,'attacks',attacks);
  }
  assert.equal(p.alloy,9);
});

test('Deepworks seeded Recruit, Veteran and Commander playthroughs remain winnable using legal actions',()=>{
  for(const difficulty of ['recruit','veteran','commander']){
    let p=trialProfile();
    for(const [index,id] of E.deepworksEpisodes.entries()){
      const {state}=playTrial(p,id,difficulty,3611+index);
      assert.equal(state.phase,'victory',JSON.stringify({difficulty,id,round:state.round,log:state.log.slice(0,12)}));
      p=E.settle(state);
    }
    assert.equal(p.alloy,['veteran','commander'].includes(difficulty)?12:9);
  }
});

test('Legal-action Deepworks campaign with Command Post orders earns persistent honors and records',()=>{
  let p=trialProfile();
  p.credits+=300;
  assert.ok(E.placeFacility(p,'command',2));
  assert.ok(E.upgradeFacility(p,'command'));
  let total=0;
  for(const [index,id] of E.deepworksEpisodes.entries()){
    const {state,moves,attacks,interactions}=playTrial(p,id,'agent',20261223+index,true);
    assert.equal(state.phase,'victory',JSON.stringify({id,round:state.round,log:state.log.slice(0,12)}));
    assert.ok(moves>0&&attacks>0);assert.equal(interactions,index===0?3:2);
    assert.ok(state.tactical.used.length<=2);
    total+=state.tactical.used.length;
    p=E.settle(state);
    assert.equal(p.runHistory[id][0].summary.ordersUsed,state.tactical.used.length);
    if(state.tactical.used.length)assert.ok(!E.honorsFor(p,id).includes('discipline'));
    assert.ok(E.validHonors(p));
    console.log('Command Post legal-action run:',id,'rounds',state.round,'orders',state.tactical.used.map(o=>o.id),'honors',E.honorsFor(p,id));
  }
  assert.ok(total>0);
  assert.ok(E.honorCount(p)>0);
  assert.equal(p.alloy,9);
});


test('Field Directives: standard Sweep followed by each replay condition using legal actions',()=>{
  let p=trialProfile();
  const id='field-sweep-standard';
  for(const [index,directive] of ['',...Object.keys(E.fieldDirectives)].entries()){
    const {state,moves,attacks,interactions}=playTrial(p,id,'agent',6204+index,false,directive);
    assert.equal(state.phase,'victory',JSON.stringify({directive,round:state.round,log:state.log.slice(0,15)}));
    assert.ok(moves>0&&attacks>0);assert.equal(interactions,2);
    if(directive==='sealed')assert.equal(state.suppliesUsed,0);
    const before=p.styleTokens;
    p=E.settle(state);
    assert.ok(p);
    if(directive){assert.ok(E.directivesFor(p,id).includes(directive));assert.equal(state.directiveReward,20);assert.equal(p.styleTokens-before,20);}
    console.log('Field Directive legal-action run:',directive||'standard','rounds',state.round,'moves',moves,'attacks',attacks);
  }
  assert.equal(E.directiveCount(p),Object.keys(E.fieldDirectives).length);
});


test('Seeded full Glassline circuit is winnable on all four difficulties with legal actions',()=>{
  for(const difficulty of Object.keys(E.difficulties)){
    let p=trialProfile();
    for(const id of E.deepworksEpisodes)p.clears[id]=1;
    for(const [index,id] of E.glasslineEpisodes.entries()){
      const {state,moves,attacks,interactions}=playTrial(p,id,difficulty,20261223+index);
      assert.equal(state.phase,'victory',JSON.stringify({difficulty,id,round:state.round,log:state.log.slice(0,15)}));
      assert.ok(moves>0&&attacks>0);assert.equal(interactions,index===0?3:0);
      assert.ok(E.validTacticalState(state));p=E.settle(state);assert.ok(p);
      assert.equal(p.clears[id],1);
      console.log('Glassline legal-action run:',difficulty,id,'rounds',state.round,'standing',E.missionSummary(state).standing,'moves',moves,'attacks',attacks);
    }
    assert.ok(p.cosmeticsOwned.includes('glasslinecoat'));
  }
});

test('Seeded legal-action Gauntlet run completes all three tours with one prepared squad',()=>{
  let p=trialProfile();
  p.clears={...p.clears,service:1,siege:1,blackout:1,...Object.fromEntries([...E.deepworksEpisodes,...E.glasslineEpisodes].map(id=>[id,1]))};
  p.cosmeticsOwned.push('glasslinecoat');
  p.records=Object.fromEntries(Object.keys(E.operations).map(id=>[id,clearedRecord(id,{rounds:9,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})]));
  assert.ok(E.validCampaignProgression(p));
  let index=0;
  for(const [key,route] of Object.entries(E.gauntlets)){
    assert.ok(E.beginGauntlet(p,key));
    for(const leg of route.legs){
      const {state,moves,attacks,interactions}=playTrial(p,leg.operation,'agent',3611+index++,false,leg.directive,true);
      const summary=E.missionSummary(state);
      console.log('Gauntlet legal-action',key,leg.operation,leg.directive||'normal',state.phase,'rounds',state.round,'standing',summary.standing,'uses',summary.suppliesUsed,'moves',moves,'attacks',attacks);
      assert.equal(state.phase,'victory',JSON.stringify({id:leg.operation,round:state.round,log:state.log.slice(0,15)}));
      assert.equal(summary.standing,4);
      p=E.settle(state);assert.ok(E.validGauntlets(p));assert.ok(moves+attacks+interactions>0);
    }
    assert.equal(p.gauntletRecords[key].clears,1);assert.equal(p.gauntletRun,undefined);
  }
  assert.ok(p.cosmeticsOwned.includes('gauntletcoat'));
});


test('Prepared bonded squad uses legal linked assaults in seeded Field Operations and archives the results',()=>{
  const p=trialProfile(),ids=E.roster(p).filter(u=>p.units[u.id].deployed).map(u=>u.id);
  p.bonds={};
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)p.bonds[[ids[i],ids[j]].sort().join('|')]=3;
  const id='field-sweep-commander';
  const {state,moves,attacks}=playTrial(p,id,'commander',20261223,false,'',false,true);
  assert.equal(state.phase,'victory',JSON.stringify(state.log));
  assert.ok(moves>0&&attacks>0);
  assert.ok(state.links.used.some(l=>l.outcome==='followup-hit'),JSON.stringify(state.links));
  assert.ok(state.links.used.length<=2);
  assert.ok(E.validLinkState(state));
  const updated=E.settle(state),run=updated.runHistory[id][0];
  assert.equal(run.summary.linksUsed,state.links.used.length);
  assert.ok(E.validLinkArchive(updated,run,id));
});


test('Seeded Commander Sweep uses both Reserve Activations with actual legal actions and archives the clear',()=>{
  const p=trialProfile();
  assert.ok(E.placeFacility(p,'command',2));assert.ok(E.upgradeFacility(p,'command'));
  const id='field-sweep-commander';
  const {state,moves,attacks,interactions}=playTrial(p,id,'commander',20261224,false,'',false,false,true);
  assert.equal(state.phase,'victory',JSON.stringify({round:state.round,log:state.log}));
  assert.ok(moves>0&&attacks>0);assert.equal(interactions,2);
  assert.equal(state.reserve.used.length,2);
  assert.notEqual(state.reserve.used[0].round,state.reserve.used[1].round);
  const summary=E.missionSummary(state);
  const result=E.settle(state);assert.ok(result);
  const run=result.runHistory[id][0];assert.equal(run.summary.reservesUsed,2);
  assert.ok(E.validReserveArchive(result,run,id));
  console.log('Reserve legal-action Commander Sweep:',summary.rounds,'rounds,',summary.standing,'standing,',moves,'moves,',attacks,'attacks,',summary.reservesUsed,'reserves');
});

test('Seeded legal-action alternate patrol replays across all difficulty settings earn only ordinary replay rewards',()=>{
  let seed=22200;
  for(const family of [['crossed','staggered'],['specialists','support']])for(const operation of Object.values(E.operations)){
    for(const patrol of family){
      if(E.specialistEncounter(patrol)&&operation.difficulty==='recruit')continue;
      const p=trialProfile();
      p.clears={...p.clears,service:1,siege:1,missing:1,blackout:1};
      p.records={[operation.id]:clearedRecord(operation.id,{rounds:20,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})};
      const {state,moves,attacks,interactions}=playTrial(p,operation.id,operation.difficulty,seed++,false,'',false,false,false,patrol);
      assert.equal(state.phase,'victory',JSON.stringify({operation:operation.id,patrol,round:state.round,log:state.log.slice(0,15)}));
      assert.ok(moves+attacks>0);
      if(operation.sweep||operation.stationLog)assert.ok(interactions>0);
      assert.ok(E.validTacticalState(state));const result=E.settle(state);assert.ok(result);
      const run=result.runHistory[operation.id][0];
      assert.equal(run.patrol,patrol);assert.equal(run.firstClear,false);
      assert.equal(run.credits,operation.rewards.credits);
      assert.equal(run.styleTokens,0);
      console.log('Alternate patrol legal-action:',operation.id,patrol,'rounds',state.round,'standing',E.missionSummary(state).standing,'moves',moves,'attacks',attacks);
    }
  }
});

test('All 116 Grid Control difficulties are completable with legal moves, attacks, objectives and control actions',()=>{
  let seed=26000, uses=0,phaseUses=0;
  for(const op of Object.values(E.operations)){
    const p=trialProfile();p.clears={...p.clears,service:1,siege:1,missing:1,blackout:1};
    p.records={[op.id]:clearedRecord(op.id,{rounds:20,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})};
    const {state,moves,attacks,interactions}=playTrial(p,op.id,op.difficulty,seed++,false,'gridcontrol',false,false,false,'',true);
    assert.equal(state.phase,'victory',JSON.stringify({id:op.id,round:state.round,log:state.log.slice(0,15)}));
    assert.ok(moves+attacks>0);assert.ok(E.validTacticalState(state));
    if(op.sweep||op.stationLog)assert.ok(interactions>0);
    const result=E.settle(state);assert.ok(result);
    const run=result.runHistory[op.id][0];
    assert.ok(E.validGridArchive(run,op.id));assert.equal(run.directiveReward,20);assert.equal(run.firstClear,false);
    uses+=run.gridControlsUsed.length;phaseUses+=run.gridControlsUsed.filter(e=>e.id==='phase').length;
    console.log('Grid Control legal-action:',op.id,'rounds',state.round,'standing',run.summary.standing,'controls',run.gridControlsUsed.map(e=>e.id).join(',')||'none');
  }
  assert.ok(uses>=20);assert.ok(phaseUses>0);
});

test('Recon & Recovery pack: all 12 first clears and three mastery awards using real tactical actions',()=>{
  for(const group of ['recon','recovery','extraction']){
    let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
    const key='operation:field-'+group+'-standard';
    p=E.editCommandObjective(p,key,'long');
    const ops=Object.values(E.operations).filter(m=>m.group===group);
    assert.equal(ops.length,4);assert.ok(p);
    let index=0;
    for(const op of ops){
      const {state,moves,attacks,interactions}=playTrial(p,op.id,op.difficulty,52900+index++);
      assert.equal(state.phase,'victory',JSON.stringify({id:op.id,round:state.round,log:state.log}));
      assert.ok(moves>0&&attacks>0);assert.ok(E.validTacticalState(state));assert.ok(E.validReplayState(state));
      if(group==='recon')assert.equal(interactions,3);
      if(group==='recovery')assert.equal(interactions,3);
      const before=p.credits;
      p=E.settle(state);assert.ok(p);assert.equal(E.settle(state),null);
      const run=p.runHistory[op.id][0];
      assert.equal(run.firstClear,true);assert.ok(E.validFieldPackSummary(run.summary,op,true));
      assert.equal(run.summary.sitesSurveyed,group==='recon'?3:undefined);
      assert.equal(run.summary.keysCollected,group==='recovery'?2:undefined);
      assert.equal(run.summary.squadBoarded,group==='extraction'?run.summary.deployed:0);
      assert.equal(p.credits-before,op.rewards.credits+E.operationFirstClear.credits+(index===4?E.operationMastery.credits:0));
      assert.equal(E.operationProgress(p,op.id).cleared,index);
      assert.ok(E.validCampaignProgression(p));assert.ok(E.validBattleReplay(p));assert.ok(E.validCareer(p));assert.ok(E.validJournal(p));
      assert.deepEqual(p.commandObjectives.pins,[{key,priority:'long'}]);
      console.log('Recon & Recovery new base legal-action:',op.id,'rounds',state.round,'standing',run.summary.standing,'moves',moves,'attacks',attacks,'interactions',interactions);
    }
    assert.ok(E.operationProgress(p,ops[0].id).mastered);assert.ok(E.commandObjective(p,key).complete);
    const reload=E.copy(p);assert.ok(E.validCampaignProgression(reload));assert.ok(E.validBattleReplay(reload));
    const op=ops[0],{state}=playTrial(reload,op.id,op.difficulty,52987);
    assert.equal(state.phase,'victory');const prior=p.credits;p=E.settle(state);
    assert.equal(p.credits-prior,op.rewards.credits);
    assert.equal(p.runHistory[op.id][0].firstClear,false);
  }
});
test('Recon & Recovery pack: other three directives clear each new difficulty after exact unlock',()=>{
  let seed=53000;
  for(const op of Object.values(E.operations).filter(m=>m.fieldPack&&!m.containment&&!m.routing&&!m.medical&&!m.signal&&!m.engineering&&!m.stabilization)){
    let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
    p.records={[op.id]:clearedRecord(op.id,{rounds:20,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})};
    for(const directive of ['reinforced','sealed','surge']){
      const {state,moves,attacks}=playTrial(p,op.id,op.difficulty,seed++,false,directive);
      assert.equal(state.phase,'victory',JSON.stringify({id:op.id,directive,round:state.round,log:state.log}));
      assert.ok(moves>0&&attacks>0);assert.ok(E.validTacticalState(state));
      const before=p.styleTokens;p=E.settle(state);assert.ok(p);assert.ok(E.validCampaignProgression(p));
      assert.equal(p.styleTokens-before,E.directiveReward);assert.ok(E.directivesFor(p,op.id).includes(directive));
      console.log('Recon & Recovery new directive legal-action:',op.id,directive,'rounds',state.round);
    }
  }
});

test('Seeded custom tour deploys four chosen operation variants, including the new mission pack, with ordinary rewards',()=>{
  let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
  const route=['field-recon-recruit','field-recovery-standard','field-extraction-veteran','field-sweep-commander'];
  p=E.registerFieldTour(p,route);assert.ok(p);
  const clean=profile=>{const c=E.copy(profile);delete c.fieldTour;for(const runs of Object.values(c.runHistory??{}))for(const run of runs)delete run.fieldTour;return c;};
  for(const [i,id] of route.entries()){
    const seed=[52900,52901,52902,6204][i];
    const {state,moves,attacks,interactions}=playTrial(p,id,E.operations[id].difficulty,seed,false,'',false,false,false,'',false,true);
    const ordinary=playTrial(clean(p),id,E.operations[id].difficulty,seed).state;
    assert.equal(state.phase,'victory',JSON.stringify({id,round:state.round,log:state.log}));
    assert.equal(ordinary.phase,'victory');assert.ok(moves+attacks+interactions>0);
    assert.ok(E.validTacticalState(state));assert.equal(state.fieldTour.leg,i);
    p=E.settle(state);const normal=E.settle(ordinary);assert.ok(p);assert.ok(normal);
    assert.deepEqual(clean(p),E.copy(normal));assert.ok(E.validFieldTour(p));assert.ok(E.validBattleReplay(p));
    assert.equal(p.fieldTour.results[i].last.won,true);
    console.log('Custom tour legal-action leg',i+1,id,'rounds',state.round,'moves',moves,'attacks',attacks,'interactions',interactions);
    p=E.copy(p); // suspended/reloaded representation between each deployment.
  }
  assert.equal(E.fieldTourNext(p.fieldTour),-1);
});


test('Logistics pack: all twelve base variants, repeated progression and three-operation custom tour using legal actions',()=>{
  let p=trialProfile();p.clears={...p.clears,service:1,siege:1,missing:1,blackout:1};
  let seed=62200;
  for(const group of ['convoy','stores','conduit']){
    const ops=Object.values(E.operations).filter(m=>m.group===group);
    for(const [i,op] of ops.entries()){
      const {state,moves,attacks,interactions}=playTrial(p,op.id,op.difficulty,seed++);
      assert.equal(state.phase,'victory',JSON.stringify({id:op.id,round:state.round,log:state.log}));
      assert.ok(moves+attacks>0);assert.ok(E.validTacticalState(state));assert.ok(E.validReplayState(state));
      if(op.escort)assert.equal(E.missionSummary(state).crewExtracted,2);
      if(op.stationLog)assert.equal(interactions,3);
      if(op.defense)assert.equal(state.round,op.defense.rounds);
      const before=p.credits;p=E.settle(state);assert.ok(p);assert.equal(E.settle(state),null);
      assert.equal(p.credits-before,op.rewards.credits+E.operationFirstClear.credits+(i===3?E.operationMastery.credits:0));
      assert.ok(E.validCampaignProgression(p));assert.ok(E.validBattleReplay(p));
      console.log('Logistics base legal-action:',op.id,'rounds',state.round,'moves',moves,'attacks',attacks,'interactions',interactions);
    }
    assert.ok(E.operationProgress(p,ops[0].id).mastered);
  }
  const route=['field-convoy-standard','field-stores-veteran','field-conduit-commander'];
  p=E.registerFieldTour(p,route);assert.ok(p);
  for(const id of route){
    const {state}=playTrial(p,id,E.operations[id].difficulty,seed++,false,'',false,false,false,'',false,true);
    assert.equal(state.phase,'victory');p=E.settle(state);assert.ok(p);assert.ok(E.validFieldTour(p));
    assert.ok(E.validCampaignProgression(p));assert.ok(E.validBattleReplay(p));
  }
  assert.ok(p.fieldTour.results.every(r=>r.last.won));
});
test('Logistics pack: reinforced, sealed and surge complete all twelve variants through legal actions',()=>{
  let seed=62300;
  for(const op of Object.values(E.operations).filter(m=>m.logisticsPack)){
    let p=trialProfile();p.clears={...p.clears,service:1,siege:1,missing:1,blackout:1};
    p.records={[op.id]:clearedRecord(op.id,{rounds:20,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})};
    for(const directive of ['reinforced','sealed','surge']){
      const {state,moves,attacks}=playTrial(p,op.id,op.difficulty,seed++,false,directive);
      assert.equal(state.phase,'victory',JSON.stringify({id:op.id,directive,round:state.round,log:state.log}));
      assert.ok(moves+attacks>0&&E.validTacticalState(state));
      const before=p.styleTokens;p=E.settle(state);assert.ok(p);assert.ok(E.validCampaignProgression(p));
      assert.equal(p.styleTokens-before,E.directiveReward);assert.ok(E.validBattleReplay(p));
      console.log('Logistics directive legal-action:',op.id,directive,'rounds',state.round);
    }
  }
});

test('Containment pack: twelve base difficulties and four-difficulty mastery per family through legal actions',()=>{
  let p=trialProfile();p.clears={...p.clears,service:1,siege:1,missing:1,blackout:1};let seed=64000;
  for(const group of ['bulwark','junctionhold','lockstation']){
    for(const [i,op] of Object.values(E.operations).filter(m=>m.group===group).entries()){
      const {state,moves,attacks}=playTrial(p,op.id,op.difficulty,seed++);
      assert.equal(state.phase,'victory',JSON.stringify({id:op.id,round:state.round,log:state.log}));
      assert.ok(moves+attacks>0&&E.validTacticalState(state)&&E.validReplayState(state));
      const start=p.credits;p=E.settle(state);assert.ok(p);assert.equal(p.credits-start,op.rewards.credits+E.operationFirstClear.credits+(i===3?E.operationMastery.credits:0));
      assert.ok(E.validCampaignProgression(p)&&E.validBattleReplay(p));
      const run=p.runHistory[op.id][0];assert.ok(E.validEscalationArchive(run,op.id));assert.equal(run.summary.controlHeld,op.controlRounds[op.difficulty]);
      console.log('Containment base legal-action:',op.id,'rounds',state.round,'waves',run.summary.wavesArrived);
    }
    assert.ok(E.operationProgress(p,'field-'+group+'-standard').mastered);
  }
  p=E.registerFieldTour(p,['field-bulwark-standard','field-junctionhold-standard','field-lockstation-standard']);assert.ok(p);
  for(const id of ['field-bulwark-standard','field-junctionhold-standard','field-lockstation-standard']){
    const {state}=playTrial(p,id,'agent',seed++,false,'',false,false,false,'',false,true);
    assert.equal(state.phase,'victory');p=E.settle(state);assert.ok(p&&E.validFieldTour(p)&&E.validCampaignProgression(p)&&E.validBattleReplay(p));
  }
  assert.ok(p.fieldTour.results.every(r=>r.last.won));
});
test('Containment pack: seeded legal actions across non-grid directives and all eligible patrol formations',()=>{
  let seed=64100;
  for(const op of Object.values(E.operations).filter(m=>m.containment)){
    let p=trialProfile();p.clears={...p.clears,service:1,siege:1,missing:1,blackout:1};
    p.records={[op.id]:clearedRecord(op.id,{rounds:20,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})};
    for(const directive of ['reinforced','sealed','surge']){
      const {state,moves,attacks}=playTrial(p,op.id,op.difficulty,seed++,false,directive);
      assert.equal(state.phase,'victory',JSON.stringify({id:op.id,directive,round:state.round,log:state.log}));
      assert.ok(moves+attacks>0&&E.validTacticalState(state)&&E.validReplayState(state));
      const before=p.styleTokens;p=E.settle(state);assert.ok(p&&E.validCampaignProgression(p)&&E.validBattleReplay(p));
      assert.equal(p.styleTokens-before,E.directiveReward);console.log('Containment directive legal-action:',op.id,directive,state.round);
    }
    for(const patrol of Object.keys(E.patrolFormations).filter(x=>E.patrolUnlocked(p,op.id,x))){
      const {state,moves,attacks}=playTrial(p,op.id,op.difficulty,seed++,false,'',false,false,false,patrol);
      assert.equal(state.phase,'victory',JSON.stringify({id:op.id,patrol,round:state.round,log:state.log}));
      assert.ok(moves+attacks>0&&E.validTacticalState(state)&&E.validReplayState(state));
      p=E.settle(state);assert.ok(p&&E.validCampaignProgression(p)&&E.validBattleReplay(p));
      console.log('Containment patrol legal-action:',op.id,patrol,state.round);
    }
  }
});

test('Infrastructure restoration: all 12 base variants and all 36 non-grid directives using legal moves and actions',()=>{
  let seed=66000;
  for(const m of Object.values(E.operations).filter(o=>o.routing)){
    let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
    for(const directive of ['', 'reinforced','sealed','surge']){
      const {state,moves,interactions}=playTrial(p,m.id,m.difficulty,seed++,false,directive);
      assert.equal(state.phase,'victory',JSON.stringify({id:m.id,directive,round:state.round,log:state.log.slice(0,12)}));
      assert.ok(moves>0&&interactions===m.routing.stages.length);assert.ok(E.validTacticalState(state));
      p=E.settle(state);assert.ok(p);assert.ok(E.validCampaignProgression(p));assert.ok(E.validBattleReplay(p));assert.ok(p.battleReplay?.mission===m.id);assert.ok(E.validRoutingArchive(p.runHistory[m.id][0],m.id));
      console.log('Restoration legal-action:',m.id,directive||'base','rounds',state.round,'branch',E.missionSummary(state).routeBranch);
    }
  }
});

test('Infrastructure three-leg custom tour preserves exact route receipts, replay and ordinary rewards across save/reload',()=>{
 let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
 const route=['field-restartgrid-standard','field-flowworks-veteran','field-beaconline-commander'];
 p=E.registerFieldTour(p,route);assert.ok(p);
 for(const [i,id] of route.entries()){
   const {state,interactions}=playTrial(p,id,E.operations[id].difficulty,66800+i,false,'',false,false,false,'',false,true);
   assert.equal(state.phase,'victory');assert.equal(interactions,E.operations[id].routing.stages.length);
   p=E.settle(state);assert.ok(p);assert.ok(E.validCampaignProgression(p)&&E.validFieldTour(p)&&E.validBattleReplay(p));
   assert.equal(p.fieldTour.results[i].last.won,true);
   assert.ok(E.validRoutingArchive(p.runHistory[id][0],id));
   p=JSON.parse(JSON.stringify(p));
 }
 assert.equal(E.fieldTourNext(p.fieldTour),-1);
});

test('Emergency response: all 12 base variants and 36 non-grid directives clear with legal moves and casualty interactions',()=>{
 let seed=68000;
 for(const m of Object.values(E.operations).filter(o=>o.medical)){
  let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
  for(const directive of ['', 'reinforced','sealed','surge']){
   const {state,moves,interactions}=playTrial(p,m.id,m.difficulty,seed++,false,directive);
   assert.equal(state.phase,'victory',JSON.stringify({id:m.id,directive,round:state.round,log:state.log.slice(0,12)}));
   assert.ok(moves>0&&interactions===1+3*m.medical.patients.length);assert.ok(E.validTacticalState(state));
   p=E.settle(state);assert.ok(p&&E.validCampaignProgression(p)&&E.validBattleReplay(p));
   assert.ok(E.validMedicalArchive(p.runHistory[m.id][0],m.id));assert.equal(p.battleReplay?.mission,m.id);
   console.log('Emergency response legal-action:',m.id,directive||'base','rounds',state.round);
  }
 }
});
test('Emergency response custom tour preserves receipts, replay, and exact variant rewards across reload',()=>{
 let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
 const route=['field-triageline-standard','field-tramrescue-veteran','field-sheltermed-commander'];
 p=E.registerFieldTour(p,route);assert.ok(p);
 for(const [i,id] of route.entries()){
  const {state,interactions}=playTrial(p,id,E.operations[id].difficulty,68600+i,false,'',false,false,false,'',false,true);
  assert.equal(state.phase,'victory');assert.equal(interactions,1+3*E.operations[id].medical.patients.length);
  p=E.settle(state);assert.ok(p&&E.validCampaignProgression(p)&&E.validFieldTour(p)&&E.validBattleReplay(p));
  assert.ok(E.validMedicalArchive(p.runHistory[id][0],id));assert.equal(p.fieldTour.results[i].last.won,true);
  p=JSON.parse(JSON.stringify(p));
 }
 assert.equal(E.fieldTourNext(p.fieldTour),-1);
});

test('Signal interception: all 12 base variants and 36 non-grid directives clear with legal moves and signal interactions',()=>{
 let seed=70000;
 for(const m of Object.values(E.operations).filter(o=>o.signal)){
  let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
  for(const directive of ['', 'reinforced','sealed','surge']){
   const {state,moves,interactions}=playTrial(p,m.id,m.difficulty,seed++,false,directive);
   assert.equal(state.phase,'victory',JSON.stringify({id:m.id,directive,round:state.round,log:state.log.slice(0,12)}));
   assert.ok(moves>0&&interactions===2+m.signal.nodes.length);assert.ok(E.validTacticalState(state));
   p=E.settle(state);assert.ok(p&&E.validCampaignProgression(p)&&E.validBattleReplay(p));
   assert.ok(E.validSignalArchive(p.runHistory[m.id][0],m.id));assert.equal(p.battleReplay?.mission,m.id);
   console.log('Signal interception legal-action:',m.id,directive||'base','rounds',state.round);
  }
 }
});
test('Signal interception custom tour preserves receipts, replay, and exact variant rewards across reload',()=>{
 let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
 const route=['field-signalvault-standard','field-echowatch-veteran','field-ghostarchive-commander'];
 p=E.registerFieldTour(p,route);assert.ok(p);
 for(const [i,id] of route.entries()){
  const {state,interactions}=playTrial(p,id,E.operations[id].difficulty,70600+i,false,'',false,false,false,'',false,true);
  assert.equal(state.phase,'victory');assert.equal(interactions,2+E.operations[id].signal.nodes.length);
  p=E.settle(state);assert.ok(p&&E.validCampaignProgression(p)&&E.validFieldTour(p)&&E.validBattleReplay(p));
  assert.ok(E.validSignalArchive(p.runHistory[id][0],id));assert.equal(p.fieldTour.results[i].last.won,true);
  p=JSON.parse(JSON.stringify(p));
 }
 assert.equal(E.fieldTourNext(p.fieldTour),-1);
});

test('Field engineering: all 12 base variants and 36 non-grid directives clear with legal moves and engineering interactions',()=>{
 let seed=72000;
 for(const m of Object.values(E.operations).filter(o=>o.engineering)){
  let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
  for(const directive of ['', 'reinforced','sealed','surge']){
   const {state,moves,interactions}=playTrial(p,m.id,m.difficulty,seed++,false,directive);
   assert.equal(state.phase,'victory',JSON.stringify({id:m.id,directive,round:state.round,log:state.log.slice(0,12)}));
   assert.ok(moves>0&&interactions===state.engineeringEvents.length&&interactions>=2+m.engineering.sites.length);assert.ok(E.validTacticalState(state));
   p=E.settle(state);assert.ok(p&&E.validCampaignProgression(p)&&E.validBattleReplay(p));
   assert.ok(E.validEngineeringArchive(p.runHistory[m.id][0],m.id));assert.equal(p.battleReplay?.mission,m.id);
   console.log('Field engineering legal-action:',m.id,directive||'base','rounds',state.round);
  }
 }
});
test('Field engineering custom tour preserves receipts, replay, and exact variant rewards across reload',()=>{
 let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
 const route=['field-braceway-standard','field-pumpworks-veteran','field-refugeworks-commander'];
 p=E.registerFieldTour(p,route);assert.ok(p);
 for(const [i,id] of route.entries()){
  const {state,interactions}=playTrial(p,id,E.operations[id].difficulty,72600+i,false,'',false,false,false,'',false,true);
  assert.equal(state.phase,'victory');assert.equal(interactions,state.engineeringEvents.length);assert.ok(interactions>=2+E.operations[id].engineering.sites.length);
  p=E.settle(state);assert.ok(p&&E.validCampaignProgression(p)&&E.validFieldTour(p)&&E.validBattleReplay(p));
  assert.ok(E.validEngineeringArchive(p.runHistory[id][0],id));assert.equal(p.fieldTour.results[i].last.won,true);
  p=JSON.parse(JSON.stringify(p));
 }
 assert.equal(E.fieldTourNext(p.fieldTour),-1);
});

test('Environmental stabilization clears every base variant and non-grid directive by legal actions',()=>{
  let seed=74000;
  for(const m of Object.values(E.operations).filter(o=>o.stabilization)){
    let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
    for(const directive of ['','reinforced','sealed','surge']){
      const {state,moves,interactions}=playTrial(p,m.id,m.difficulty,seed++,false,directive);
      assert.equal(state.phase,'victory',JSON.stringify({id:m.id,directive,round:state.round,log:state.log.slice(0,12)}));
      assert.ok(moves>0&&interactions===state.stabilizationEvents.length&&interactions>=1+m.stabilization.sites.length);
      assert.ok(E.validTacticalState(state));
      p=E.settle(state);
      assert.ok(p&&E.validCampaignProgression(p)&&E.validBattleReplay(p));
      assert.ok(E.validStabilizationArchive(p.runHistory[m.id][0],m.id));assert.equal(p.battleReplay?.mission,m.id);
      console.log('Environmental stabilization legal-action:',m.id,directive||'base','rounds',state.round);
    }
  }
});
test('Environmental stabilization custom tour preserves partial progress and objective receipts across saves',()=>{
  let p=trialProfile();p.clears={...p.clears,service:1,siege:1,blackout:1};
  const route=['field-fumegate-standard','field-coolantloop-veteran','field-vaporsump-commander'];
  p=E.registerFieldTour(p,route);assert.ok(p);
  for(const [i,id] of route.entries()){
    const {state,interactions}=playTrial(p,id,E.operations[id].difficulty,74600+i,false,'',false,false,false,'',false,true);
    assert.equal(state.phase,'victory');assert.equal(interactions,state.stabilizationEvents.length);
    p=E.settle(state);
    assert.ok(p&&E.validCampaignProgression(p)&&E.validFieldTour(p)&&E.validBattleReplay(p));
    assert.ok(E.validStabilizationArchive(p.runHistory[id][0],id));assert.equal(p.fieldTour.results[i].last.won,true);
    p=JSON.parse(JSON.stringify(p));
  }
  assert.equal(E.fieldTourNext(p.fieldTour),-1);
});
