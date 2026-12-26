const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');
const {clearedRecord}=require('./field-test-fixtures');
const get=(s,id)=>s.units.find(u=>u.id===id);
function activate(s,id,x,y){
  const u=get(s,id);s.index=s.order.indexOf(id);s.turn={moved:false,acted:false,reposition:false};
  if(x!==undefined)Object.assign(u,{x,y});
  return u;
}
function fullProfile(){
  const p=E.newProfile();
  p.clears=Object.fromEntries(Object.keys(E.episodes).map(id=>[id,1]));
  p.annexAftermath='broadcast';
  p.records=Object.fromEntries(Object.keys(E.operations).map(id=>[id,clearedRecord(id,{rounds:8,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})]));
  return E.updateRoster(p);
}
function compareOutgoing(s,intel){
  const actor=E.active(s);
  const actual=[];
  for(const target of E.live(s).filter(u=>u.side==='enemy')){
    const actions=['',...actor.skills.filter(n=>!E.isAid(E.skills[n]))].filter(n=>!E.attackBlock(s,target,n))
      .map(n=>({name:n||'Basic Attack',...E.forecast(actor,target,E.skills[n],s)}));
    if(actions.length)actual.push({id:target.id,name:target.name,hp:target.hp,actions});
  }
  assert.deepEqual(intel.outgoing,actual);
}

test('position intel uses the exact legal move and offensive forecast, does not invoke callbacks or mutate state',()=>{
  const s=E.start(E.newProfile());
  s.onMove=()=>assert.fail('preview invoked movement');
  s.onStrike=()=>assert.fail('preview invoked strike');
  const a=E.active(s);
  const before=JSON.stringify(s);
  const current=E.positionIntel(s);
  assert.equal(current.steps,0);
  compareOutgoing(s,current);
  for(const dest of E.reachable(s,a)){
    const intel=E.positionIntel(s,dest);
    assert.equal(intel.steps,E.movementPath(s,dest.x,dest.y).length-1);
    const actual=E.copy(s);
    assert.ok(E.move(actual,dest.x,dest.y));
    compareOutgoing(actual,intel);
    const hp=intel.endHP;
    E.finishTurn(actual);
    assert.equal(get(actual,a.id).hp,hp);
  }
  assert.equal(JSON.stringify(s),before);
  assert.equal(E.positionIntel(s,{x:0,y:0}),null);
  assert.equal(E.positionIntel(s,{x:2.5,y:2}),null);
  assert.equal(E.positionIntel(s,null),null);
  assert.equal(E.positionIntel(s,{x:get(s,'rook').x,y:get(s,'rook').y}),null);
  assert.equal(E.positionIntel(s,{x:9,y:6}),null);
});

test('spent movement, wounded/status-affected recruits, action constraints and unavailable turns stay truthful',()=>{
  const s=E.start(E.newProfile()),a=E.active(s),dest=E.reachable(s,a)[0];
  a.status.root=1;
  assert.equal(E.positionIntel(s,dest),null);
  assert.ok(E.positionIntel(s));
  delete a.status.root;
  s.turn.moved=true;
  assert.equal(E.positionIntel(s,dest),null);
  s.turn.moved=false;s.turn.acted=true;
  assert.equal(E.positionIntel(s,dest),null);
  assert.equal(E.positionIntel(s).armed,false);
  assert.deepEqual(E.positionIntel(s).outgoing,[]);
  s.turn.reposition=true;
  assert.ok(E.positionIntel(s,dest));assert.equal(E.positionIntel(s,dest).armed,false);
  s.turn.advanceLimit=2; // Coordinated Advance restriction applies to proposed paths.
  for(const p of E.reachable(s,a))assert.ok(E.positionIntel(s,p).steps<=2);
  s.turn.acted=false;
  const ready=a.skills.find(n=>!E.isAid(E.skills[n]));
  a.cooldowns[ready]=10;
  assert.ok(E.positionIntel(s,dest).outgoing.every(t=>t.actions.every(action=>action.name!==ready)));
  a.status.stun=1;assert.equal(E.positionIntel(s),null);delete a.status.stun;
  a.extracted=true;assert.equal(E.positionIntel(s),null);delete a.extracted;
  a.hp=0;assert.equal(E.positionIntel(s),null);a.hp=1;
  activate(s,'watch');assert.equal(E.positionIntel(s),null);
  s.phase='victory';assert.equal(E.positionIntel(s),null);
  assert.equal(E.positionIntel(E.startTraining(E.newProfile(),'counter','rook')),null);
});

test('incoming estimates honor live initiative, readiness, walls/Root, and snapshot without expired smoke',()=>{
  const s=E.start(E.newProfile()),a=E.active(s),enemy=get(s,'shot');
  Object.assign(enemy,{x:4,y:2});
  for(const u of s.units.filter(u=>u.side==='enemy'&&u!==enemy))u.hp=0;
  enemy.status.root=1;enemy.guard=true;enemy.cooldowns['Flare Shot']=8;
  a.status.smoke={expires:a.activations};
  s.order=[a.id,enemy.id,'iven','rook','watch','jail','tarn'];
  const i=E.positionIntel(s);assert.equal(i.incoming.length,1);
  const attack=i.incoming[0];
  assert.equal(attack.beforeNextAlly,true);
  assert.equal(attack.action,'Basic Attack');
  assert.deepEqual(attack.from,{x:4,y:2});
  const next={...enemy,guard:false,activations:(enemy.activations??0)+1};
  assert.deepEqual(attack.shot,E.forecast(next,{...a,status:{}},undefined,s));
  assert.equal(a.status.smoke.expires,a.activations);
  enemy.cooldowns['Flare Shot']=1;
  assert.ok(E.positionIntel(s).incoming.length);
  s.order=[a.id,'iven',enemy.id,'rook','watch','jail','tarn'];
  assert.equal(E.positionIntel(s).incoming[0].beforeNextAlly,false);
  s.order=[enemy.id,a.id,'iven','rook','watch','jail','tarn'];s.index=1;
  assert.deepEqual(E.positionIntel(s).incoming,[]);
  s.order=[a.id,enemy.id,'iven','rook','watch','jail','tarn'];s.index=0;
  enemy.status.stun=1;assert.deepEqual(E.positionIntel(s).incoming,[]);
  delete enemy.status.stun;Object.assign(enemy,{x:6,y:2}); // wall intervenes, no movement
  assert.deepEqual(E.positionIntel(s).incoming,[]);
  Object.assign(a,{x:1,y:3});Object.assign(enemy,{x:5,y:3});
  enemy.cooldowns['Flare Shot']=1;
  assert.equal(E.positionIntel(s).incoming[0].action,'Flare Shot');
  enemy.cooldowns['Flare Shot']=5;assert.equal(E.positionIntel(s).incoming[0].action,'Basic Attack');
  enemy.hp=0;assert.deepEqual(E.positionIntel(s).incoming,[]);
});

test('fire, existing Burn/Poison, grid surge and guard estimates equal actual local HP ticks',()=>{
  const s=E.start(E.newProfile()),a=E.active(s);
  a.status.poison=2;
  const dest={x:3,y:3},report=E.positionIntel(s,dest);
  assert.equal(report.fire,true);
  assert.deepEqual(report.hazards,[{name:'Burn',damage:3},{name:'Poison',damage:Math.ceil(a.maxHP*.15)}]);
  assert.equal(a.status.burn,undefined);
  assert.ok(E.move(s,dest.x,dest.y));E.finishTurn(s);
  assert.equal(a.hp,report.endHP);
  for(const guard of [false,true]){
    const t=E.startOperation(fullProfile(),'field-supply-standard',undefined,'surge');
    const [x,y]=E.gridHazards(t)[0].split(',').map(Number);
    const actor=activate(t,'rook',x,y);actor.guard=guard;actor.status.burn=2;
    const intel=E.positionIntel(t);assert.deepEqual(intel.hazards,[{name:'Burn',damage:3},{name:'Grid surge',damage:guard?2:4}]);
    E.finishTurn(t);assert.equal(actor.hp,intel.endHP);
  }
  const t=E.startOperation(fullProfile(),'field-supply-standard',undefined,'surge');
  const [x,y]=E.gridHazards(t)[0].split(',').map(Number);
  const actor=activate(t,'rook',x,y);actor.hp=1;actor.status.burn=1;
  const intel=E.positionIntel(t);assert.equal(intel.endHP,0);assert.deepEqual(intel.incoming,[]);
  assert.deepEqual(intel.hazards,[{name:'Burn',damage:3}]);E.finishTurn(t);assert.equal(actor.hp,0);
});

test('route into dispatch is previewed without starting the clock; nonempty boss pulse is separate from ordinary threats',()=>{
  const s=E.start(fullProfile(),'exchange',undefined,'commander');
  activate(s,'iven',5,3);Object.assign(get(s,'lane-warden'),{x:4,y:2});
  const dest={x:7,y:3},intel=E.positionIntel(s,dest);
  assert.equal(intel.dispatchDeadline,s.round+4);assert.equal(s.lockdownDeadline,undefined);
  assert.ok(E.move(s,dest.x,dest.y));assert.equal(s.lockdownDeadline,intel.dispatchDeadline);
  assert.equal(E.positionIntel(s).dispatchDeadline,null);
  const t=E.start(fullProfile(),'deepworkssentinel',undefined,'commander');
  const u=activate(t,'rook',7,3);const boss=get(t,'iron-sentinel');
  assert.ok(!E.positionIntel(t).outgoing.some(target=>target.id===boss.id));
  t.commander.relays=[];t.commander.marked=['7,3'];t.commander.surge=true;u.guard=true;
  const report=E.positionIntel(t);
  assert.equal(report.pulse.damage,7);
  assert.equal(report.pulse.name,boss.name);
  assert.ok(report.outgoing.some(target=>target.id===boss.id));
  assert.ok(!report.incoming.some(enemy=>enemy.id===boss.id));
  u.guard=false;assert.equal(E.positionIntel(t).pulse.damage,13);
});

test('planner survives serialized reserve-reordered state and covers ordinary, directive and challenge deployments',()=>{
  const p=fullProfile();
  p.credits=1000;assert.ok(E.placeFacility(p,'command',0));
  const s=E.start(p);
  const target=E.reserveTargets(s).find(u=>u.side==='enemy');
  assert.ok(E.reserveActivation(s,target));
  assert.deepEqual(E.positionIntel(E.copy(s)),E.positionIntel(s));
  for(const id of Object.keys(E.operations)){
    for(const directive of ['',...Object.keys(E.fieldDirectives)]){
      const t=E.startOperation(p,id,undefined,directive);
      assert.ok(t);while(E.active(t).side==='enemy')E.finishTurn(t);
      assert.ok(E.positionIntel(t),id+'/'+directive);
    }
  }
  const challenge=E.startChallenge(p);while(E.active(challenge).side==='enemy')E.finishTurn(challenge);
  assert.ok(E.positionIntel(challenge));
});

test('campaign difficulties, gauntlet leg and legacy checkpoints share the same read-only planner',()=>{
  for(const route of ['broadcast','command']){
    const p=fullProfile();p.annexAftermath=route;
    for(const id of Object.keys(E.episodes).filter(id=>E.episodeUnlocked(p,id))){
      for(const difficulty of Object.keys(E.difficulties)){
        const s=E.start(p,id,undefined,difficulty);
        while(E.active(s).side==='enemy')E.finishTurn(s);
        const before=JSON.stringify(s);
        const intel=E.positionIntel(s);
        assert.ok(intel,id+'/'+difficulty);
        assert.equal(JSON.stringify(s),before);
        const first=E.reachable(s,E.active(s))[0];
        if(first)assert.ok(E.positionIntel(s,first));
      }
    }
  }
  const p=fullProfile();assert.ok(E.beginGauntlet(p,'supplyline'));
  const s=E.startGauntletLeg(p);
  while(E.active(s).side==='enemy')E.finishTurn(s);
  const before=JSON.stringify(s);assert.ok(E.positionIntel(s));assert.equal(JSON.stringify(s),before);
  const old=E.start(E.newProfile());delete old.reserve;delete old.links;delete old.tactical;
  assert.ok(E.positionIntel(old));assert.ok(E.validTacticalState(old));
});

test('escorted civilians can compare legal positions but never show offensive attacks',()=>{
  const s=E.start(fullProfile(),'freightyard');
  activate(s,'rook',8,1);assert.ok(E.interact(s,8,2));
  while(s.round<2)E.finishTurn(s);
  const worker=s.units.find(u=>u.civilian);
  activate(s,worker.id);
  const dest=E.reachable(s,worker)[0],before=JSON.stringify(s);
  assert.ok(dest);
  const intel=E.positionIntel(s,dest);
  assert.ok(intel);assert.equal(intel.armed,false);assert.deepEqual(intel.outgoing,[]);
  assert.equal(JSON.stringify(s),before);
});
