const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');
const {clearedRecord}=require('./field-test-fixtures');
const id='field-sweep-standard';
function profile(ids=Object.keys(E.operations)){
  const p=E.newProfile();p.clears={rescue:1,service:1,siege:1,missing:1,blackout:1};
  p.records=Object.fromEntries(ids.map(id=>[id,clearedRecord(id,{rounds:20,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})]));
  return E.updateRoster(p);
}
function battle(id='field-sweep-standard',directive='gridcontrol'){return E.startOperation(profile(),id,undefined,directive)}
const key=({x,y})=>x+','+y;
function act(s,id='rook',pos){
  s.index=s.order.indexOf(id);
  const u=E.active(s);assert.equal(u.id,id);
  s.turn={moved:false,acted:false,reposition:false};
  if(pos)Object.assign(u,pos);
  return u;
}
const consoleFor=(s,id)=>E.gridControls(s).find(c=>c.id===id);
const invoke=(s,c)=>E.interact(s,c.x,c.y);
const preview=(s,c)=>E.interaction(s,c.x,c.y);

test('32 cleared-variant opt-in grid deployments retain objectives, stats, map and reward, and author legal disjoint layouts',()=>{
  const locked=profile([]),p=profile(),before=JSON.stringify(p);
  assert.equal(Object.keys(E.fieldDirectives).length,4);
  for(const id of Object.keys(E.operations)){
    assert.equal(E.startOperation(locked,id,undefined,'gridcontrol'),null);
    assert.equal(E.startOperation(p,id,undefined,'gridcontrol','crossed'),null);
    const s=E.startOperation(p,id,undefined,'gridcontrol'),old=E.startOperation(p,id);
    assert.ok(E.validTacticalState(s));assert.deepEqual(E.battleMission(s),E.battleMission(old));
    assert.deepEqual(s.units,old.units);assert.equal(E.gridControls(old).length,0);
    assert.equal(old.gridControlsUsed,undefined);
    const a=E.gridControlPattern(id,1),b=E.gridControlPattern(id,2);
    assert.equal(new Set([...a,...b]).size,8);
    assert.equal(a.length,4);assert.equal(b.length,4);
    for(const c of [...a,...b])assert.equal(E.tile(...c.split(',').map(Number),id),'.');
    const controls=E.gridControls(s);
    assert.equal(controls.length,2);assert.equal(new Set(controls.map(key)).size,2);
    for(const c of controls){
      assert.equal(E.tile(c.x,c.y,id),'.');
      assert.ok(![...a,...b].includes(key(c)));
      assert.ok(!s.units.some(u=>key(u)===key(c)));
      assert.equal(c.used,false);
    }
    assert.equal(E.gridControlStatus(s).controls.filter(c=>!c.used).length,2);
  }
  assert.equal(JSON.stringify(p),before);
  assert.equal(E.gridControls(E.start(p,'rescue')).length,0);
  assert.equal(E.gridControls(battle(id,'surge')).length,0);
});

test('Grounding consumes exactly the active recruit action and suppresses current and next round only',()=>{
  const s=battle(),c=consoleFor(s,'ground'),u=act(s,'rook',{x:c.x-1,y:c.y});u.hp-=1;
  const before=JSON.stringify(s),priorHP=u.hp,priorPos=key(u);
  const previewed=preview(s,c);assert.equal(previewed.kind,'grid-control');assert.deepEqual(previewed.marked,[]);
  assert.equal(JSON.stringify(s),before);
  assert.ok(invoke(s,c));assert.equal(s.turn.acted,true);assert.equal(s.turn.moved,false);
  assert.equal(u.hp,priorHP);assert.equal(key(u),priorPos);assert.equal(s.suppliesUsed,0);
  assert.deepEqual(s.gridControlsUsed,[{id:'ground',round:1,actor:'rook'}]);
  assert.ok(E.validTacticalState(s));assert.deepEqual(E.gridHazards(s),[]);
  assert.equal(E.gridControlStatus(s).groundedThrough,2);
  assert.deepEqual(E.gridControlStatus(s).next,[]);
  assert.equal(invoke(s,c),false);
  const phase=consoleFor(s,'phase');
  for(const r of [1,2]){
    s.round=r;act(s,'iven',{x:phase.x-1,y:phase.y});
    assert.match(preview(s,phase).message,/already grounded/);
    assert.equal(invoke(s,phase),false);
    assert.equal(E.gridDamage(s,{x:5,y:3,guard:false}),0);
  }
  s.round=3;act(s,'iven',{x:phase.x-1,y:phase.y});
  assert.deepEqual(E.gridHazards(s),E.gridControlPattern(id,3));
  assert.equal(preview(s,phase).kind,'grid-control');
  assert.ok(invoke(s,phase));assert.ok(E.validTacticalState(s));
  assert.deepEqual(E.gridHazards(s),E.gridControlPattern(id,4));
  assert.equal(E.gridControlStatus(s).controls.filter(c=>c.used).length,2);
  assert.equal(E.gridControlStatus(s).flipped,true);
  assert.deepEqual(E.gridControlStatus(s).next,E.gridControlPattern(id,4));
});

test('Phase switch telegraphs changed tiles, never damages immediately, and clears at round boundary',()=>{
  const s=battle(),c=consoleFor(s,'phase'),actor=act(s,'rook',{x:c.x-1,y:c.y});
  const [x,y]=E.gridControlPattern(id,2)[0].split(',').map(Number);
  const enemy=s.units.find(u=>u.side==='enemy');Object.assign(enemy,{x,y});
  const hp=enemy.hp,prior=E.gridHazards(s);
  assert.equal(E.gridDamage(s,enemy),0);
  assert.deepEqual(preview(s,c).marked,E.gridControlPattern(id,2));
  assert.ok(invoke(s,c));assert.equal(enemy.hp,hp);
  assert.ok(!prior.includes(key(enemy)));assert.equal(E.gridDamage(s,enemy),4);
  assert.equal(E.gridDamage(s,{...enemy,guard:true}),2);
  const ground=consoleFor(s,'ground');act(s,'iven',{x:ground.x-1,y:ground.y});
  assert.match(preview(s,ground).message,/one grid control/);assert.equal(invoke(s,ground),false);
  // Same ordinary end-of-activation hazard on either side; no second hit on switch.
  act(s,enemy.id);E.finishTurn(s);assert.equal(enemy.hp,hp-4);
  s.round=2;act(s,'rook',{x:ground.x-1,y:ground.y});
  assert.equal(E.gridControlStatus(s).flipped,false);
  assert.deepEqual(E.gridHazards(s),E.gridControlPattern(id,2));
  assert.ok(invoke(s,ground));assert.deepEqual(s.gridControlsUsed.map(e=>e.round),[1,2]);
  assert.ok(E.validTacticalState(s));assert.equal(actor.id,'rook');
});

test('Controls reject distance, enemy occupancy, spent action, wrong side and used console; previews are pure',()=>{
  const s=battle(),c=consoleFor(s,'ground');act(s,'rook',{x:1,y:5});
  assert.match(preview(s,c).message,/adjacent/);
  const before=JSON.stringify(s);assert.equal(invoke(s,c),false);assert.equal(JSON.stringify(s),before);
  act(s,'rook',{x:c.x-1,y:c.y});
  const enemy=s.units.find(u=>u.side==='enemy');Object.assign(enemy,{x:c.x,y:c.y});
  assert.match(preview(s,c).message,/hostile/);assert.equal(invoke(s,c),false);
  Object.assign(enemy,{x:8,y:3});s.turn.acted=true;assert.equal(invoke(s,c),false);
  act(s,enemy.id,{x:c.x,y:c.y});assert.equal(invoke(s,c),false);
  const u=act(s,'rook',{x:c.x,y:c.y});Object.assign(enemy,{x:8,y:3});
  u.status.stun=1;assert.equal(invoke(s,c),false);delete u.status.stun;
  assert.ok(invoke(s,c));s.round=3;act(s,'rook',{x:c.x,y:c.y});
  assert.match(preview(s,c).message,/already spent/);assert.equal(invoke(s,c),false);
});

test('Real round transitions, position forecast, and guard reduction respect suppression and reactivation',()=>{
  const s=battle(),c=consoleFor(s,'ground');
  // Legal movement and action by actual initiative; stop on the first valid opportunity.
  let used=false;
  for(let i=0;i<22&&s.phase==='battle'&&!used;i++){
    const u=E.active(s);
    if(u.side==='enemy'){E.enemyTurn(s,()=>.5);continue;}
    const target=[{x:u.x,y:u.y},...E.reachable(s,u)].find(p=>E.distance(p,c)<=1&&E.unitAt(s,c.x,c.y)?.side!=='enemy');
    if(target){
      if(E.distance(u,target))assert.ok(E.move(s,target.x,target.y,()=>.5));
      if(preview(s,c).kind){assert.ok(invoke(s,c));used=true;break;}
    }
    E.guard(s);E.finishTurn(s);
  }
  assert.ok(used);const round=s.round;
  assert.ok(E.validTacticalState(s));const checkpoint=E.copy(s);assert.ok(E.validTacticalState(checkpoint));
  // Finish activations through the actual round transitions (no direct round edits).
  for(let i=0;i<80&&s.phase==='battle'&&s.round<round+2;i++){
    assert.equal(E.gridHazards(s).length,0);
    const u=E.active(s);if(u.side==='enemy')E.enemyTurn(s,()=>.5);else {if(!s.turn.acted)E.guard(s);E.finishTurn(s);}
  }
  assert.equal(s.round,round+2);assert.equal(E.gridHazards(s).length,4);
  assert.ok(E.validTacticalState(s));
});

test('Checkpoint validator rejects fabricated grid history and non-grid attachments; archived uses validated',()=>{
  const s=battle(),c=consoleFor(s,'ground');act(s,'rook',{x:c.x-1,y:c.y});assert.ok(invoke(s,c));
  const actual=E.copy(s);assert.ok(E.validTacticalState(actual));
  for(const change of [
    b=>delete b.gridControlsUsed,b=>b.gridControlsUsed=null,b=>b.gridControlsUsed[0].id='bad',
    b=>b.gridControlsUsed[0].round=2,b=>b.gridControlsUsed[0].actor='bay-guard',
    b=>b.gridControlsUsed[0].extra=true,b=>b.gridControlsUsed.push({...b.gridControlsUsed[0]}),
    b=>b.turn.acted=false,b=>b.formation=b.formation.filter(id=>id!=='rook'),b=>b.gridControlsUsed.push({id:'phase',round:1,actor:'iven'}),
    b=>b.directive='surge',b=>delete b.directive
  ]){const b=E.copy(s);change(b);assert.equal(E.validTacticalState(b),false,change.toString());}
  s.phase='victory';let p=E.settle(s);assert.ok(p);const run=p.runHistory[id][0];
  assert.equal(s.directiveReward,20);assert.ok(E.directivesFor(p,id).includes('gridcontrol'));
  assert.equal(run.summary.gridControlsUsed,1);assert.deepEqual(run.gridControlsUsed,s.gridControlsUsed);
  assert.ok(E.validGridArchive(run,id));assert.ok(E.validDirectives(p));
  for(const change of [r=>delete r.gridControlsUsed,r=>r.summary.gridControlsUsed=2,r=>r.gridControlsUsed[0].actor='bay-guard',r=>r.gridControlsUsed[0].round=0,r=>r.firstClear=true,r=>r.summary.deployed=0,r=>r.directive='surge']){
    const bad=E.copy(run);change(bad);assert.equal(E.validGridArchive(bad,id),false);
  }
  const retry=E.startOperation(p,id,undefined,'gridcontrol');assert.deepEqual(retry.gridControlsUsed,[]);
  retry.phase='victory';p=E.settle(retry);assert.equal(retry.directiveReward,0);assert.equal(p.runHistory[id][0].summary.gridControlsUsed,0);
  const failed=E.startOperation(p,id,undefined,'gridcontrol');failed.phase='failure';
  const after=E.archiveFailure(failed);assert.ok(after);assert.equal(after.runHistory[id][0].directiveReward,0);assert.ok(E.validGridArchive(after.runHistory[id][0],id));
});

test('Position Planner forecasts active grid damage and suppresses it after grounding',()=>{
  const s=battle();const [x,y]=E.gridControlPattern(id,1)[0].split(',').map(Number);
  const actor=act(s,'rook',{x,y});actor.guard=false;
  assert.ok(E.positionIntel(s).hazards.some(h=>h.name==='Grid surge'&&h.damage===4));
  actor.guard=true;assert.ok(E.positionIntel(s).hazards.some(h=>h.name==='Grid surge'&&h.damage===2));
  const c=consoleFor(s,'ground');act(s,'rook',{x:c.x-1,y:c.y});assert.ok(invoke(s,c));
  assert.ok(!E.positionIntel(s).hazards.some(h=>h.name==='Grid surge'));
});
