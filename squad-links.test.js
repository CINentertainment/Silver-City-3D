const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');

function bonded(){
  const p=E.newProfile();
  p.clears={rescue:1,siege:1,blackout:1};
  p.bonds={'iven|rook':3,'nera|rook':3,'iven|nera':2};
  return E.updateRoster(p);
}
function activation(s,id='rook',pos={x:4,y:2}){
  s.index=s.order.indexOf(id);
  s.turn={moved:false,acted:false,reposition:false};
  const unit=E.active(s);Object.assign(unit,pos);return unit;
}
function encounter(){
  const s=E.start(bonded(),'rescue'),a=activation(s),b=s.units.find(u=>u.id==='iven'),c=s.units.find(u=>u.id==='nera'),t=s.units.find(u=>u.id==='watch');
  Object.assign(b,{x:4,y:3});Object.assign(c,{x:2,y:2});Object.assign(t,{x:3,y:2,hp:100,maxHP:100});
  return {s,a,b,c,t};
}

test('Only shared, deployed mature bonds unlock capped deployment links, old checkpoints and practice remain compatible',()=>{
  const p=bonded();
  assert.equal(E.start(p,'rescue').links.capacity,2);
  assert.equal(E.startOperation(p,'field-supply-standard').links.capacity,2);
  assert.equal(E.startTraining(p,'counter','rook').links,undefined);
  assert.equal(E.startChallenge(p).links,undefined);
  assert.equal(E.start(E.newProfile()).links.capacity,0);
  p.bonds['nera|rook']=2;assert.equal(E.start(p).links.capacity,1);
  p.units.iven.deployed=false;assert.equal(E.start(p).links.capacity,0);
  const s=E.start(bonded(),'rescue');delete s.links;
  assert.ok(E.validTacticalState(E.copy(s)));assert.equal(E.linksRemaining(s),0);
});

test('Linked Assault uses normal opening damage, counter, and a single independent half-damage noncritical follow-up',()=>{
  const {s,a,b,t}=encounter();
  assert.equal(E.linkBlock(s,'assault',b,t),'');
  const primary=E.forecast(a,t,null,s),support=E.linkForecast(s,b,t),calls=[];
  assert.ok(primary.counter);
  const hp=a.hp,foe=t.hp;
  const rolls=[0,.999,0,.999,0];let rollsUsed=0;
  s.onStrike=(...args)=>calls.push(args);
  assert.ok(E.linkAssault(s,t,b,()=>rolls[rollsUsed++]));
  assert.equal(rollsUsed,5);
  assert.equal(t.hp,foe-primary.damage-support.damage);
  assert.equal(a.hp,hp-primary.counterDamage);
  assert.equal(calls.length,3);
  assert.equal(calls[2][0],b);assert.equal(calls[2][3],support.damage);assert.equal(calls[2][7],false);
  assert.equal(t.counter,false);assert.equal(b.counter,false);
  assert.equal(s.turn.acted,true);assert.equal(s.turn.moved,false);
  assert.equal(s.links.used[0].outcome,'followup-hit');
  assert.equal(E.linksRemaining(s),1);
  assert.ok(E.validTacticalState(E.copy(s)));
  activation(s,'iven',{x:4,y:3});assert.match(E.linkBlock(s,'exchange',a),/this round/);
  s.round++;b.counter=true;a.counter=true;assert.match(E.linkBlock(s,'exchange',a),/pair has used/);
  assert.equal(E.linkExchange(s,a),false);
});

test('Linked Assault spends its commitment on miss or primary kill; no extra hit on a fallen initiator or target',()=>{
  for(const scenario of ['primary-miss','target-down','initiator-down','followup-miss']){
    const {s,a,b,t}=encounter();
    if(scenario==='target-down')t.hp=1;
    if(scenario==='initiator-down')a.hp=1;
    let n=0;
    const rolls=scenario==='primary-miss'?[.999999]:scenario==='target-down'?[0,.999]:
      scenario==='initiator-down'?[0,.999,0,.999]:[0,.999,0,.999,.999999];
    // Ensure the deterministic miss branch has a non-guaranteed hit.
    if(scenario==='primary-miss')a.dex=-40;
    if(scenario==='followup-miss')b.dex=-40;
    assert.ok(E.linkAssault(s,t,b,()=>{assert.ok(n<rolls.length,scenario+' extra roll');return rolls[n++];}));
    assert.equal(n,rolls.length);assert.equal(s.links.used[0].outcome,scenario);
    assert.equal(b.counter,false);assert.equal(E.linksRemaining(s),1);
  }
});

test('Link gates reject absent, unbonded, stunned, down, spent, distant, blocked and foreign participants',()=>{
  const {s,a,b,c,t}=encounter();
  assert.equal(E.linkAssault(s,t,undefined,()=>0),false);
  assert.equal(E.linkAssault(s,{...t},b,()=>0),false);
  assert.equal(E.linkAssault(s,t,{...b},()=>0),false);
  b.counter=false;assert.match(E.linkBlock(s,'assault',b,t),/counter/);b.counter=true;
  b.status.stun=1;assert.match(E.linkBlock(s,'assault',b,t),/unstunned/);delete b.status.stun;
  b.hp=0;assert.equal(E.linkAssault(s,t,b),false);b.hp=5;
  b.extracted=true;assert.equal(E.linkAssault(s,t,b),false);delete b.extracted;
  Object.assign(b,{x:6,y:2});assert.match(E.linkBlock(s,'assault',b,t),/line of sight/);
  Object.assign(b,{x:1,y:2});assert.match(E.linkBlock(s,'assault',b,{...t}),/hostile/);
  Object.assign(b,{x:4,y:3});Object.assign(t,{x:6,y:3});assert.ok(E.linkBlock(s,'assault',b,t));
  assert.ok(E.linkBlock(s,'exchange',s.units.find(u=>u.id==='tarn')));
  assert.ok(E.linkBlock(s,'assault',c,t));
  assert.equal(E.linksRemaining(s),2);assert.equal(s.turn.acted,false);
});

test('Cover Exchange swaps safe adjacent tiles, spends action and move, preserves partner activation and never bypasses root or fire',()=>{
  const {s,a,b}=encounter(),paths=[];
  b.status.root=1;assert.equal(E.linkExchange(s,b),false);delete b.status.root;
  a.status.root=1;assert.equal(E.linkExchange(s,b),false);delete a.status.root;
  s.turn.moved=true;assert.equal(E.linkExchange(s,b),false);s.turn.moved=false;
  Object.assign(b,{x:3,y:3});Object.assign(a,{x:4,y:3});
  assert.equal(E.linkExchange(s,b),false);
  Object.assign(a,{x:4,y:2});Object.assign(b,{x:4,y:3});
  const activations=b.activations,items=[...b.items],hp=b.hp;
  s.onMove=(u,path)=>paths.push([u.id,path]);
  assert.ok(E.linkExchange(s,b));assert.equal(paths.length,2);
  assert.deepEqual([a.x,a.y,b.x,b.y],[4,3,4,2]);
  assert.deepEqual(s.turn,{acted:true,moved:true,reposition:false});
  assert.equal(b.counter,false);assert.equal(b.activations,activations);assert.deepEqual(b.items,items);assert.equal(b.hp,hp);
  assert.equal(E.move(s,4,4),false);assert.equal(E.attack(s,s.units.find(u=>u.side==='enemy')),false);
  assert.ok(E.validTacticalState(E.copy(s)));
});

test('Link records validate checkpoint, victory and failure archive, rejecting inflated, duplicate and fabricated events',()=>{
  const {s,a,b,t}=encounter();assert.ok(E.linkAssault(s,t,b,()=>0));
  for(const change of [
    c=>c.links.capacity=3,c=>c.links.used[0].round=99,c=>c.links.used[0].actor='watch',
    c=>c.links.used[0].partner='tarn',c=>c.links.used[0].target='rook',c=>c.links.used[0].outcome='invented',
    c=>c.links.used.push({...c.links.used[0],round:1}),
    c=>c.links.used.push({...c.links.used[0],actor:'iven',partner:'rook',round:2})]){
    const bad=E.copy(s);bad.round=2;change(bad);assert.equal(E.validTacticalState(bad),false);
    bad.phase='failure';assert.equal(E.archiveFailure(bad),null);
    bad.phase='victory';assert.equal(E.settle(bad),null);
  }
  const fail=E.copy(s);fail.phase='failure';const failed=E.archiveFailure(fail),run=failed.runHistory.rescue[0];
  assert.equal(run.summary.linksUsed,1);assert.equal(run.links[0].id,'assault');
  assert.ok(E.validLinkArchive(failed,run,'rescue'));
  assert.equal(E.archiveFailure(fail),null);
  const win=E.copy(s);win.phase='victory';const won=E.settle(win),result=won.runHistory.rescue[0];
  assert.ok(E.validLinkArchive(won,result,'rescue'));
  for(const change of [r=>r.summary.linksUsed=2,r=>delete r.links,r=>r.links[0].target='invented',r=>r.links[0].partner='tarn']){
    const bad=E.copy(result);change(bad);assert.equal(E.validLinkArchive(won,bad,'rescue'),false);
  }
  const old=E.copy(result);delete old.links;delete old.summary.linksUsed;
  assert.ok(E.validLinkArchive(won,old,'rescue'));
});

test('Gauntlet legs reset link allowance independently; sealed supplies do not block links; links do not spend the tour budget',()=>{
  let p=bonded();
  p.records=Object.fromEntries(E.gauntlets.supplyline.legs.map(l=>[l.operation,{rounds:6,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0}]));
  assert.ok(E.beginGauntlet(p,'supplyline'));
  let state=E.startGauntletLeg(p);
  assert.equal(state.links.capacity,2);
  const actor=activation(state,'rook',{x:1,y:2}),partner=state.units.find(u=>u.id==='iven');
  assert.ok(E.linkExchange(state,partner));
  assert.equal(E.gauntletBudget(state),6);assert.equal(state.suppliesUsed,0);
  assert.ok(E.validTacticalState(state));
  state.phase='victory';p=E.settle(state);assert.ok(p);
  assert.equal(p.runHistory['field-supply-standard'][0].links.length,1);
  state=E.startGauntletLeg(p);assert.equal(state.directive,'reinforced');
  assert.equal(state.links.capacity,2);assert.deepEqual(state.links.used,[]);
  const sealed=E.startOperation(p,'field-supply-standard',undefined,'sealed');
  activation(sealed,'rook',{x:1,y:2});
  assert.ok(E.supplySealed(sealed));assert.ok(E.linkExchange(sealed,sealed.units.find(u=>u.id==='iven')));
  assert.equal(sealed.suppliesUsed,0);assert.ok(E.validTacticalState(sealed));
});

test('Linked Assault respects commander shield protection before any charge is spent',()=>{
  const p=bonded();p.clears.northannex=1;
  const s=E.start(p,'annexcommander'),a=activation(s,'rook',{x:4,y:3}),
    b=s.units.find(u=>u.id==='iven'),boss=s.units.find(u=>u.id===E.missionFor('annexcommander').commander.id);
  Object.assign(b,{x:4,y:4});Object.assign(boss,{x:3,y:3,hp:100});
  assert.match(E.linkBlock(s,'assault',b,boss),/Shield active/);
  assert.equal(E.linkAssault(s,boss,b,()=>0),false);assert.equal(E.linksRemaining(s),2);
  assert.equal(b.counter,true);assert.equal(s.turn.acted,false);
  s.commander.relays=[];assert.ok(E.linkAssault(s,boss,b,()=>0));assert.equal(E.linksRemaining(s),1);
});
