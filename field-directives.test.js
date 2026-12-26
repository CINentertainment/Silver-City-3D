const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');
const {clearedRecord}=require('./field-test-fixtures');
const supply='field-supply-standard',relay='field-relay-standard',sweep='field-sweep-standard';
function profileAt(ids=Object.keys(E.operations)){
  const p=E.newProfile();
  p.clears=Object.fromEntries(['rescue',...Object.values(E.operations).map(op=>op.requires).filter(Boolean)].map(id=>[id,1]));
  p.records=Object.fromEntries(ids.map(id=>[id,clearedRecord(id,{rounds:8,standing:3,deployed:3,suppliesUsed:0,crewExtracted:0,squadBoarded:0})]));
  return E.updateRoster(p);
}
function act(state,id,x,y){
  const unit=state.units.find(u=>u.id===id);
  state.index=state.order.indexOf(id);
  state.turn={moved:false,acted:false,reposition:false};
  if(x!==undefined)Object.assign(unit,{x,y});
  return unit;
}
function victory(p,id,directive){
  const s=E.startOperation(p,id,undefined,directive);
  assert.ok(s);s.phase='victory';return [E.settle(s),s];
}

test('All 272 directive deployments gate on the exact cleared variant and retain the normal mission',()=>{
  const p=profileAt([]);
  for(const id of Object.keys(E.operations)){
    assert.ok(E.startOperation(p,id));
    for(const d of Object.keys(E.fieldDirectives))assert.equal(E.startOperation(p,id,undefined,d),null);
    p.records[id]=clearedRecord(id,{rounds:8,standing:3,deployed:3,suppliesUsed:0,crewExtracted:0,squadBoarded:0});
    const normal=E.startOperation(p,id);
    assert.equal(normal.directive,undefined);
    for(const d of Object.keys(E.fieldDirectives)){
      const state=E.startOperation(p,id,undefined,d);
      assert.ok(state,id+' / '+d);
      assert.ok(E.validTacticalState(state));
      assert.deepEqual(E.battleMission(state).map,E.battleMission(normal).map);
      assert.equal(E.battleMission(state).objective,E.battleMission(normal).objective);
      assert.equal(state.units.length,normal.units.length+(d==='reinforced'?1:0));
      assert.equal(new Set(state.units.map(u=>u.x+','+u.y)).size,state.units.length);
      if(d==='reinforced'){
        const sentry=state.units.find(u=>u.id==='directive-sentry');
        assert.equal(sentry.side,'enemy');assert.equal(sentry.branch,'Shield');
        assert.equal(E.tile(sentry.x,sentry.y,id),'.');
      }
      if(d==='surge'){
        const odd=E.gridHazards(state);
        assert.equal(odd.length,3);
        assert.ok(odd.every(key=>!state.units.some(u=>u.x+','+u.y===key)));
        state.round=2;const even=E.gridHazards(state);
        assert.equal(even.length,3);assert.ok(even.every(key=>!odd.includes(key)));
        for(const key of [...odd,...even])assert.equal(E.tile(...key.split(',').map(Number),id),'.');
        state.round=3;assert.deepEqual(E.gridHazards(state),odd);
      }
    }
    assert.equal(E.startOperation(p,id,undefined,'bogus'),null);
    assert.equal(E.startOperation(p,id,undefined,['surge','sealed']),null);
  }
  assert.equal(E.directiveCount(p),0);
  assert.equal(E.start(p,'rescue').directive,undefined);
  assert.equal(E.startTraining(p,'counter','rook').directive,undefined);
});

test('Sealed supply kits block personal and relay consumables without disabling handoffs and Guard',()=>{
  const p=profileAt();p.units.rook.items=['Medkit','Relay Patch'];p.units.tarn.items=[];
  const normal=E.startOperation(p,relay),sealed=E.startOperation(p,relay,undefined,'sealed');
  const {x,y}=E.battleMission(sealed).defense;
  for(const s of [normal,sealed]){
    const u=act(s,'rook',x-1,y);
    u.hp-=5;s.relayIntegrity--;
    assert.equal(E.itemTargetAvailable(s,u,0),s===normal);
    assert.equal(E.relayPatchAvailable(s,x,y,1),s===normal);
  }
  const u=E.active(sealed),before=u.hp;
  assert.equal(E.itemAction(sealed,u,0),false);
  assert.equal(u.hp,before);assert.deepEqual(u.items,['Medkit','Relay Patch']);
  const ally=sealed.units.find(u=>u.id==='tarn');
  Object.assign(ally,{x:x-2,y});
  assert.ok(E.itemAction(sealed,ally,0,true));assert.deepEqual(ally.items,['Medkit']);
  assert.equal(sealed.suppliesUsed,0);
  act(sealed,'rook');assert.ok(E.guard(sealed));assert.ok(u.guard);
  assert.ok(E.validTacticalState(sealed));
});

test('Surge damage occurs once at activation end on either side, after status and with Guard reduction',()=>{
  for(const [id,guard,expected] of [['rook',false,4],['rook',true,2],['rook',false,4]]){
    const s=E.startOperation(profileAt(),supply,undefined,'surge');
    const [x,y]=E.gridHazards(s)[0].split(',').map(Number);
    const actor=act(s,id,x,y);const before=actor.hp;
    actor.guard=guard;
    if(guard)actor.status.burn=1;
    E.finishTurn(s);
    assert.equal(actor.hp,before-expected-(guard?3:0));
    assert.ok(s.log.some(line=>line.includes('Grid surge hits')));
  }
  const s=E.startOperation(profileAt(),supply,undefined,'surge');
  const enemy=s.units.find(u=>u.side==='enemy');
  const [x,y]=E.gridHazards(s)[1].split(',').map(Number);
  act(s,enemy.id,x,y);const hp=enemy.hp;E.finishTurn(s);
  assert.equal(enemy.hp,hp-4);
  const safe=E.startOperation(profileAt(),supply,undefined,'surge');
  const actor=act(safe,'rook',2,2),hp2=actor.hp;E.finishTurn(safe);
  assert.equal(actor.hp,hp2);
});

test('A lethal surge drops carried cargo and defeating the last Sweep patrol still counts',()=>{
  const s=E.startOperation(profileAt(),'field-cache-standard',undefined,'surge');
  const [x,y]=E.gridHazards(s)[0].split(',').map(Number);
  const carrier=act(s,'rook',x,y);s.stationLog.carrier='rook';carrier.hp=1;
  E.finishTurn(s);assert.equal(carrier.hp,0);assert.equal(s.stationLog.carrier,null);assert.equal(s.stationLog.dropped,true);
  const battle=E.startOperation(profileAt(),sweep,undefined,'surge');
  const foes=battle.units.filter(u=>u.side==='enemy');for(const u of foes)u.hp=0;
  const last=foes[0];last.hp=1;battle.searched=['3,1','4,1'];
  act(battle,last.id,...E.gridHazards(battle)[0].split(',').map(Number));E.finishTurn(battle);
  assert.equal(battle.phase,'victory');
});

test('First clearance rewards are independent, never repeated and never awarded on defeat',()=>{
  let p=profileAt(),initial=p.styleTokens;
  let s;[p,s]=victory(p,supply,'reinforced');
  assert.equal(p.styleTokens,initial+20);assert.equal(E.settle(s),null);
  assert.deepEqual(p.directiveClears[supply],['reinforced']);
  assert.equal(p.runHistory[supply][0].directiveReward,20);
  [p,s]=victory(p,supply,'reinforced');assert.equal(s.directiveReward,0);assert.equal(p.styleTokens,initial+20);
  const failure=E.startOperation(p,supply,undefined,'sealed');failure.phase='failure';p=E.archiveFailure(failure);
  assert.deepEqual(p.directiveClears[supply],['reinforced']);assert.equal(p.runHistory[supply][0].directiveReward,0);
  assert.equal(E.archiveFailure(failure),null);
  [p,s]=victory(p,supply,'surge');assert.equal(p.styleTokens,initial+40);
  [p,s]=victory(p,'field-supply-recruit','surge');assert.equal(p.styleTokens,initial+60);
  assert.equal(E.directiveCount(p),3);assert.ok(E.validDirectives(p));
});

test('Malformed directive records and checkpoints are rejected; ordinary legacy checkpoints remain valid',()=>{
  const p=profileAt([supply]);
  for(const invalid of [{[supply]:['surge','surge']},{[supply]:['bogus']},{[relay]:['surge']},{rescue:['surge']},{[supply]:[]},null]){
    assert.equal(E.validDirectives({...p,directiveClears:invalid}),false);
  }
  const normal=E.startOperation(p,supply);delete normal.tactical;delete normal.enemyAI;assert.ok(E.validTacticalState(normal));
  const state=E.startOperation(p,supply,undefined,'reinforced');
  assert.ok(E.validTacticalState(state));
  const forged=E.copy(state);forged.units=forged.units.filter(u=>u.id!=='directive-sentry');
  assert.equal(E.validTacticalState(forged),false);
  forged.phase='victory';assert.equal(E.settle(forged),null);
  const unset=E.copy(state);delete unset.directive;assert.equal(E.validTacticalState(unset),false);
  const sealed=E.startOperation(p,supply,undefined,'sealed');sealed.suppliesUsed=1;
  assert.equal(E.validTacticalState(sealed),false);
  sealed.suppliesUsed=0;sealed.fieldKitUses=[{name:'Medkit',detail:'forged'}];
  assert.equal(E.validTacticalState(sealed),false);
  const missing=E.copy(state);delete missing.snapshot.records[supply];assert.equal(E.validTacticalState(missing),false);
});
