const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');
const {clearedRecord}=require('./field-test-fixtures');
const supply='field-supply-standard',sweep='field-sweep-standard';
const record={rounds:9,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0};
function profile(){
  const p=E.newProfile();
  p.clears={rescue:1,service:1,siege:1,missing:1,blackout:1};
  p.records=Object.fromEntries(Object.keys(E.operations).map(id=>[id,clearedRecord(id,{...record})]));
  return E.updateRoster(p);
}
const get=(s,id)=>s.units.find(u=>u.id===id);
function activate(s,id){
  s.index=s.order.indexOf(id);assert.ok(s.index>=0);
  s.turn={moved:false,acted:false,reposition:false};
  const u=E.active(s);u.guard=false;return u;
}
const pos=u=>({x:u.x,y:u.y});
const put=(u,x,y)=>Object.assign(u,{x,y});
const aliveOnly=(s,ids)=>{for(const u of s.units)if(!ids.includes(u.id))u.hp=0;};
const rng=()=>.5;

test('Adaptive rules are versioned for new eligible deployments; classic opening, Recruit, challenge, drills and gauntlet legs retain their rules',()=>{
  const p=profile();
  for(const id of ['service','siege','blackout'])for(const diff of Object.keys(E.difficulties)){
    const s=E.start(p,id,undefined,diff);
    assert.equal(s.enemyAI,diff==='recruit'?undefined:2);
    assert.ok(E.validTacticalState(s));
  }
  assert.equal(E.start(p,'rescue',undefined,'commander').enemyAI,undefined);
  assert.equal(E.startTraining(p,'counter','rook').enemyAI,undefined);
  assert.equal(E.startChallenge(p,undefined,'commander').enemyAI,undefined);
  assert.equal(E.startOperation(p,'field-supply-recruit').enemyAI,undefined);
  assert.equal(E.startOperation(p,supply,undefined,'surge').enemyAI,2);
  assert.ok(E.beginGauntlet(p,'supplyline'));
  const leg=E.startGauntletLeg(p);
  assert.equal(leg.enemyAI,undefined);
  assert.equal(leg.patrol,undefined);
  assert.ok(E.validTacticalState(leg));
  leg.enemyAI=1;assert.equal(E.validTacticalState(leg),false);
  const legacy=E.startOperation(p,supply);delete legacy.enemyAI;
  assert.ok(E.validTacticalState(E.copy(legacy)));
  assert.equal(E.adaptiveEnemyPlan(legacy),null);
});

test('All weapon branches map to one of four documented behaviors',()=>{
  const groups={vanguard:['Sword','Axe','Hammer','Greatsword'],watch:['Gun','Carbine','Crossbow','Railgun','Staff'],
    skirmisher:['Daggers'],sentinel:['Shield','Lance']};
  for(const [role,branches] of Object.entries(groups))for(const branch of branches){
    assert.equal(E.enemyRole({branch}),role);
    assert.ok(E.enemyRoles[role].title&&E.enemyRoles[role].detail);
  }
  assert.deepEqual(Object.keys(E.weapons).sort(),Object.values(groups).flat().sort());
});

test('All 64 authored formation variants have unique legal starts and unchanged opponent roster, statistics, map and rewards',()=>{
  const p=profile();
  const original=JSON.stringify(E.operations);
  for(const [id,normal] of Object.entries(E.operations)){
    const layouts=new Set([JSON.stringify(normal.enemies.map(pos))]);
    for(const patrol of ['crossed','staggered']){
      const mission=E.patrolMission(id,patrol);
      assert.deepEqual(mission.map,normal.map);
      assert.deepEqual(mission.rewards,normal.rewards);
      assert.deepEqual(mission.enemies.map(({x,y,...rest})=>rest),normal.enemies.map(({x,y,...rest})=>rest));
      layouts.add(JSON.stringify(mission.enemies.map(pos)));
      const s=E.startOperation(p,id,undefined,'',patrol);
      assert.ok(s&&E.validTacticalState(s),id+patrol);
      assert.equal(s.patrol,patrol);
      assert.deepEqual(E.battleMission(s).enemies,mission.enemies);
      assert.deepEqual(s.units.filter(u=>u.side==='enemy').map(pos),mission.enemies.map(pos));
      assert.equal(new Set(s.units.map(u=>u.x+','+u.y)).size,s.units.length);
      for(const u of s.units.filter(u=>u.side==='enemy'))assert.ok(['.','C'].includes(E.tile(u.x,u.y,id)),id+patrol+u.id);
      assert.equal(s.relayIntegrity,normal.defense?.integrity);
    }
    assert.equal(layouts.size,3,id);
  }
  assert.equal(JSON.stringify(E.operations),original);
});

test('Patrol layouts require a cleared exact variant, reject invalid combinations and malformed checkpoint metadata',()=>{
  const p=profile();delete p.records[supply];
  const before=JSON.stringify(p);
  assert.equal(E.startOperation(p,supply,undefined,'','crossed'),null);
  assert.equal(JSON.stringify(p),before);
  p.records[supply]={...record};
  assert.equal(E.startOperation(p,supply,undefined,'reinforced','crossed'),null);
  assert.equal(E.startOperation(p,supply,undefined,'','constructor'),null);
  assert.equal(E.startOperation(p,supply,undefined,'','unknown'),null);
  const s=E.startOperation(p,supply,undefined,'','staggered');
  for(const mutate of [
    q=>q.patrol='unknown',q=>q.enemyAI=3,q=>delete q.enemyAI,
    q=>q.directive='sealed',q=>q.gauntlet={id:'supplyline',leg:0},
    q=>delete q.snapshot.records[supply],q=>get(q,'depot-guard').branch='Gun',
    q=>q.units.splice(q.units.findIndex(u=>u.id==='depot-lookout'),1)
  ]){const q=E.copy(s);mutate(q);assert.equal(E.validTacticalState(q),false);}
  const classic=E.startOperation(p,'field-supply-recruit',undefined,'','crossed');
  assert.ok(E.validTacticalState(classic));classic.enemyAI=1;assert.equal(E.validTacticalState(classic),false);
});

test('Adaptive planner is deterministic, read-only and emits a legal attack or Guard destination',()=>{
  const s=E.startOperation(profile(),supply);
  const a=activate(s,'depot-lookout');
  put(a,6,3);put(get(s,'rook'),3,3);put(get(s,'nera'),5,5);
  s.onMove=()=>assert.fail('planner moved');s.onStrike=()=>assert.fail('planner attacked');
  const before=JSON.stringify(s);
  const oldRandom=Math.random;
  let result;
  try{Math.random=()=>assert.fail('planner consumed RNG');result=E.adaptiveEnemyPlan(s);assert.deepEqual(E.adaptiveEnemyPlan(s),result);}
  finally{Math.random=oldRandom;}
  assert.equal(JSON.stringify(s),before);
  assert.equal(result.kind,'attack');
  assert.equal(result.role,'watch');
  if(result.position.x!==a.x||result.position.y!==a.y)assert.ok(E.movementPath(s,result.position.x,result.position.y));
  const projection=E.copy(s);Object.assign(E.active(projection),result.position);
  assert.equal(E.attackBlock(projection,get(projection,result.target),result.name),'');
  assert.deepEqual(E.adaptiveEnemyPlan(E.copy(s)),result);
});

test('Ranged Watch chooses an outer-range legal tile; Vanguard favors a recruit with a spent counter',()=>{
  const s=E.startOperation(profile(),supply);
  const a=activate(s,'depot-lookout'),rook=get(s,'rook');
  aliveOnly(s,[a.id,'rook']);put(a,6,3);put(rook,4,3);rook.counter=false;
  const choice=E.adaptiveEnemyPlan(s);
  assert.equal(choice.kind,'attack');
  assert.equal(E.distance(choice.position,rook),4);
  assert.ok(E.movementPath(s,choice.position.x,choice.position.y));
  const b=E.startOperation(profile(),supply);
  const enemy=activate(b,'depot-guard'),r=get(b,'rook'),i=get(b,'iven'),peer=get(b,'depot-lookout');
  aliveOnly(b,[enemy.id,r.id,i.id,peer.id]);
  put(enemy,6,3);put(r,5,3);put(i,7,3);put(peer,6,2);
  // Equal target stat profile, one counter available. Only counter state differs.
  Object.assign(i,{branch:r.branch,attack:r.attack,level:r.level,dex:r.dex,traits:r.traits,hp:r.hp,maxHP:r.maxHP,counter:false});
  r.counter=true;
  assert.equal(E.adaptiveEnemyPlan(b).target,i.id);
  i.counter=true;r.counter=false;
  assert.equal(E.adaptiveEnemyPlan(b).target,r.id);
});

test('Root, spent movement, no action and stun obey existing activation constraints',()=>{
  const s=E.startOperation(profile(),supply);
  const u=activate(s,'depot-lookout');
  s.turn.moved=true;const a=E.adaptiveEnemyPlan(s);assert.deepEqual(a.position,pos(u));
  s.turn.moved=false;u.status.root=1;
  assert.deepEqual(E.adaptiveEnemyPlan(s).position,pos(u));
  delete u.status.root;s.turn.acted=true;
  assert.equal(E.adaptiveEnemyPlan(s),null);
  s.turn.acted=false;u.status.stun=1;
  assert.equal(E.adaptiveEnemyPlan(s),null);
  const defense=E.startOperation(profile(),'field-relay-standard');
  const striker=activate(defense,'striker');put(striker,4,3);
  defense.turn.acted=true;const integrity=defense.relayIntegrity;
  E.enemyTurn(defense,rng);assert.equal(defense.relayIntegrity,integrity);
});

test('Cooldowns, Overwatch and finite hazards are honored without bonus attacks or movement',()=>{
  const s=E.startOperation(profile(),'field-sweep-standard',undefined,'surge');
  const a=activate(s,'bay-guard'),rook=get(s,'rook'),nera=get(s,'nera');
  aliveOnly(s,[a.id,rook.id,nera.id]);put(a,6,3);put(rook,3,3);put(nera,8,3);
  nera.overwatch=true; a.aiSkill='Frost Pin';a.cooldowns['Frost Pin']=(a.activations??0)+4;
  const plan=E.adaptiveEnemyPlan(s);
  assert.notEqual(plan.name,'Frost Pin');
  const path=plan.position.x===a.x&&plan.position.y===a.y?null:E.movementPath(s,plan.position.x,plan.position.y);
  let moves=0,attacks=0;
  s.onMove=(unit,p)=>{assert.equal(unit.id,a.id);assert.deepEqual(p,path);moves++;};
  s.onStrike=(unit)=>{if(unit===a)attacks++;};
  E.enemyTurn(s,rng);
  assert.ok(moves<=1&&attacks<=1);
  assert.ok(s.phase!=='battle'||E.active(s)!==a);
  assert.equal(s.enemyAI,2);
});

test('Adaptive relay and sabotage priorities are still resolved by the ordinary objective mechanics',()=>{
  const s=E.startOperation(profile(),'field-relay-standard');
  const a=activate(s,'striker');put(a,3,4);
  const old=s.relayIntegrity;
  E.enemyTurn(s,()=>.99);
  assert.equal(s.relayIntegrity,old-1);
  assert.ok(s.log.some(l=>l.includes('damages the relay')));
  const junction=E.start(profile(),'blackout');
  const saboteur=activate(junction,'junction-sapper');
  put(saboteur,6,2);junction.gates.A='open';
  E.enemyTurn(junction,()=>.99);
  assert.equal(junction.gates.A,'damaged');
  // The designated boss does not use an ordinary role plan.
  const p=profile();
  p.clears=Object.fromEntries(Object.keys(E.episodes).map(id=>[id,1]));
  p.annexAftermath='broadcast';p.cosmeticsOwned.push('glasslinecoat');
  const boss=E.start(p,'deepworkssentinel');
  const id=E.missionFor(boss.episode).commander.id;
  activate(boss,id);assert.equal(E.adaptiveEnemyPlan(boss),null);
  E.enemyTurn(boss,()=>.99);
  assert.ok(boss.phase==='battle');
});

test('Formation replay victory and defeat archive the condition and retain ordinary reward rules',()=>{
  const p=profile();
  const ordinary=E.startOperation(p,supply),variant=E.startOperation(p,supply,undefined,'','crossed');
  for(const s of [ordinary,variant])s.phase='victory';
  const a=E.settle(ordinary),b=E.settle(variant);
  assert.ok(a&&b);
  for(const field of ['credits','styleTokens','stock','units','records','directiveClears','gauntletRecords','honors'])
    assert.deepEqual(b[field],a[field],field);
  const run=b.runHistory[supply][0];assert.equal(run.patrol,'crossed');assert.equal(run.enemyAI,2);
  assert.equal(run.firstClear,false);assert.ok(E.validEncounterArchive(b,run,supply));
  const loss=E.startOperation(b,supply,undefined,'','staggered');loss.phase='failure';
  const failed=E.archiveFailure(loss);assert.equal(failed.credits,b.credits);
  assert.equal(failed.runHistory[supply][0].patrol,'staggered');assert.equal(failed.runHistory[supply][0].won,false);
  for(const change of [r=>r.patrol='unknown',r=>r.firstClear=true,r=>r.directive='sealed',r=>r.enemyAI=3,r=>delete r.enemyAI]){
    const forged=E.copy(run);change(forged);assert.equal(E.validEncounterArchive(b,forged,supply),false);
  }
  const legacy=E.copy(run);delete legacy.patrol;delete legacy.enemyAI;assert.ok(E.validEncounterArchive(b,legacy,supply));
});

test('Path-aware approaches route around walls even when the next legal tile is farther in Manhattan distance',()=>{
  const s=E.startOperation(profile(),supply);
  const a=activate(s,'depot-guard'),rook=get(s,'rook');
  aliveOnly(s,[a.id,rook.id]);put(a,5,5);put(rook,5,3);rook.counter=false;
  const plan=E.adaptiveEnemyPlan(s);
  assert.equal(plan.kind,'guard');
  assert.ok(E.distance(plan.position,rook)>E.distance(a,rook));
  const path=E.movementPath(s,plan.position.x,plan.position.y);assert.ok(path&&path.length<=4);
  E.enemyTurn(s,()=>.99);assert.deepEqual(pos(a),plan.position);
  assert.ok(a.guard);
});

test('Sentinel uses available cover and Skirmisher prefers a low-retaliation exchange',()=>{
  const s=E.startOperation(profile(),'field-supply-veteran');
  const a=activate(s,'depot-reserve'),rook=get(s,'rook');
  aliveOnly(s,[a.id,rook.id]);put(a,5,3);put(rook,4,3);rook.counter=false;
  const plan=E.adaptiveEnemyPlan(s);
  assert.equal(plan.role,'sentinel');assert.equal(plan.kind,'attack');
  assert.equal(E.tile(plan.position.x,plan.position.y,s.episode),'C');
  const b=E.startOperation(profile(),sweep);
  const scout=activate(b,'bay-patrol'),r=get(b,'rook'),i=get(b,'iven');
  aliveOnly(b,[scout.id,r.id,i.id]);put(scout,6,3);put(r,5,3);put(i,7,3);
  Object.assign(i,{branch:r.branch,attack:r.attack,level:r.level,dex:r.dex,traits:r.traits,hp:r.hp,maxHP:r.maxHP,counter:false});
  r.counter=true;
  const bplan=E.adaptiveEnemyPlan(b);
  assert.equal(bplan.role,'skirmisher');assert.equal(bplan.kind,'attack');
  assert.equal(bplan.target,i.id);
});
