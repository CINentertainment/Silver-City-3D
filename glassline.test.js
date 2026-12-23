const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');
function profileFor(route='command',through=0){
  const p=E.newProfile();p.annexAftermath=route;
  p.clears={rescue:1,annexcommander:1,[E.aftermathRoutes[route].episode]:1,
    ...Object.fromEntries([...E.recoveryEpisodes,...E.deepworksEpisodes,...E.glasslineEpisodes.slice(0,through)].map(id=>[id,1]))};
  return E.updateRoster(p);
}
function activate(state,id,x,y){
  const u=state.units.find(unit=>unit.id===id);
  if(x!==undefined)Object.assign(u,{x,y});
  state.index=state.order.indexOf(id);state.turn={moved:false,acted:false,reposition:false};return u;
}
function endRound(state){
  state.index=state.order.length-1;state.turn={moved:false,acted:false,reposition:false};E.finishTurn(state);
}
function killPatrol(state){for(const u of state.units.filter(u=>u.side==='enemy'))u.hp=0;}
function keys(state){
  activate(state,'rook',2,1);assert.ok(E.interact(state,3,1));
  activate(state,'rook',6,5);assert.ok(E.interact(state,7,5));
}
function extractCache(state){
  keys(state);activate(state,'rook',8,2);assert.ok(E.interact(state,9,2));activate(state,'rook',1,1);E.finishTurn(state);
}
test('Glassline gate requires all three Deepworks clears on either route and unlocks sequential maps on four difficulties',()=>{
  for(const route of Object.keys(E.aftermathRoutes)){
    const p=profileFor(route);delete p.clears.deepworksfoundry;assert.equal(E.glasslineUnlocked(p),false);
    assert.equal(E.start(p,'glasslinecache'),null);p.clears.deepworksfoundry=1;
    for(const [n,id] of E.glasslineEpisodes.entries()){
      assert.ok(E.episodeUnlocked(p,id));
      if(n<2)assert.equal(E.episodeUnlocked(p,E.glasslineEpisodes[n+1]),false);
      for(const difficulty of Object.keys(E.difficulties)){
        const s=E.start(p,id,undefined,difficulty),m=E.battleMission(s);
        assert.ok(E.validTacticalState(s));assert.equal(m.map.length,8);assert.ok(m.map.every(row=>row.length===11));
        assert.equal(new Set(s.units.map(u=>[u.x,u.y].join(','))).size,s.units.length);
        assert.ok(s.units.every(u=>!['#','W'].includes(E.tile(u.x,u.y,id))));
      }
      p.clears[id]=1;
    }
  }
  const p=profileFor('command',1);
  for(const id of Object.keys(p.units).filter(id=>id!=='rook'))E.setDeployment(p,id,false);
  assert.equal(E.start(p,'glasslinewatch'),null);
  const invalid=profileFor();invalid.clears.glasslineexit=1;
  assert.equal(E.validCampaignProgression(invalid),false);
});
test('Keyline locks cargo until both distinct keys, preserves deadline through a dropped key tile and awards only on extraction',()=>{
  const s=E.start(profileFor(),'glasslinecache',undefined,'commander');
  activate(s,'rook',8,2);assert.equal(E.interact(s,9,2),false);assert.match(E.interaction(s,9,2).message,/locked/);
  activate(s,'rook',2,1);assert.ok(E.interact(s,3,1));
  activate(s,'rook',2,1);assert.equal(E.interact(s,3,1),false);
  activate(s,'rook',8,2);assert.equal(E.interact(s,9,2),false);
  activate(s,'rook',6,5);assert.ok(E.interact(s,7,5));assert.equal(s.lockdownDeadline,undefined);
  activate(s,'rook',8,2);assert.ok(E.interact(s,9,2));
  assert.equal(s.lockdownDeadline,s.round+6);assert.ok(E.validTacticalState(s));
  const first=s.lockdownDeadline;
  const carrier=activate(s,'rook',3,1);carrier.hp=1;carrier.status.burn=1;E.finishTurn(s);
  assert.equal(s.stationLog.carrier,null);assert.equal(s.stationLog.dropped,true);assert.equal(s.lockdownDeadline,first);
  activate(s,'iven',2,1);assert.ok(E.interact(s,3,1));assert.equal(s.lockdownDeadline,first);
  assert.ok(E.validTacticalState(E.copy(s)));
  activate(s,'iven',1,1);E.finishTurn(s);assert.equal(s.phase,'victory');
  const p=E.settle(s);assert.ok(p);assert.equal(p.clears.glasslinecache,1);
  assert.equal(p.runHistory.glasslinecache[0].summary.keysCollected,2);assert.equal(E.settle(s),null);
  assert.ok(E.episodeUnlocked(p,'glasslinewatch'));
});
test('Keyline and evacuation deadlines fail without rewards; fabricated objective states reject',()=>{
  const s=E.start(profileFor(),'glasslinecache');
  const bad=E.copy(s);bad.stationLog.carrier='rook';assert.equal(E.validTacticalState(bad),false);
  bad.phase='victory';assert.equal(E.settle(bad),null);
  keys(s);activate(s,'rook',8,2);assert.ok(E.interact(s,9,2));
  s.round=s.lockdownDeadline;endRound(s);assert.equal(s.phase,'failure');assert.equal(s.failureReason,'Signal vault sealed');
  const p=E.archiveFailure(s);assert.ok(p);assert.equal(E.episodeClears(p,'glasslinecache'),0);
  const e=E.start(profileFor('command',2),'glasslineexit');
  const forged=E.copy(e);forged.evacStart=1;assert.equal(E.validTacticalState(forged),false);
  e.units.find(u=>u.id==='aperture-warden').hp=0;
  activate(e,'rook',1,1);E.finishTurn(e);assert.ok(E.validTacticalState(e));
  e.round=E.evacuationDeadline(e);endRound(e);assert.equal(e.phase,'failure');assert.equal(e.failureReason,'Evacuation window expired');
  assert.equal(E.archiveFailure(e).cosmeticsOwned.includes('glasslinecoat'),false);
});
test('Crossline round-end holds reset on vacancy and require enough living recruits on every difficulty',()=>{
  for(const difficulty of Object.keys(E.difficulties)){
    const s=E.start(profileFor('broadcast',1),'glasslinewatch',undefined,difficulty);
    const r=activate(s,'rook',4,1),i=activate(s,'iven',6,5);
    killPatrol(s);assert.equal(s.controlHeld,0);
    endRound(s);assert.equal(s.controlHeld,1);assert.equal(s.phase,'battle');
    i.y=6;endRound(s);assert.equal(s.controlHeld,0);
    i.y=5;assert.ok(E.controlStatus(s).every(z=>z.held));
    for(let n=0;n<E.controlRequired(s);n++)endRound(s);
    assert.equal(s.phase,'victory');assert.ok(E.settle(s).clears.glasslinewatch);
  }
  const s=E.start(profileFor('command',1),'glasslinewatch');
  const illegal=E.copy(s);illegal.controlHeld=1;assert.equal(E.validTacticalState(illegal),false);
  for(const u of s.units.filter(u=>u.side==='ally'&&u.id!=='rook'))u.hp=0;
  activate(s,'rook',4,1);E.finishTurn(s);assert.equal(s.phase,'failure');assert.match(s.failureReason,/Too few/);
});
test('Last Aperture gates exits on Warden defeat, tracks every recruit, honors and earned-only coat; casualty fails',()=>{
  for(const difficulty of Object.keys(E.difficulties)){
    const s=E.start(profileFor('command',2),'glasslineexit',undefined,difficulty);
    activate(s,'rook',1,1);E.finishTurn(s);assert.ok(!s.units.find(u=>u.id==='rook').extracted);
    s.units.find(u=>u.id==='aperture-warden').hp=0;
    const allies=s.units.filter(u=>u.side==='ally');
    for(const [n,u] of allies.entries()){
      activate(s,u.id,1,n%2+1);E.finishTurn(s);
      assert.equal(u.extracted,true);
      assert.equal(s.phase,n===allies.length-1?'victory':'battle');
      assert.ok(E.validTacticalState(E.copy(s)));
    }
    assert.ok(E.live(s).some(u=>u.side==='enemy'));assert.equal(E.evacuationDeadline(s),s.evacStart+E.battleMission(s).evacuation.windows[difficulty]);
    const p=E.settle(s);assert.ok(p);assert.equal(p.clears.glasslineexit,1);
    assert.ok(p.cosmeticsOwned.includes('glasslinecoat'));assert.ok(E.validCampaignProgression(p));
    assert.equal(p.runHistory.glasslineexit[0].summary.squadBoarded,allies.length);
    assert.equal(E.settle(s),null);
  }
  const p=profileFor('command',2);p.styleTokens=999;
  assert.equal(E.unlockCosmetic(p,'glasslinecoat'),false);
  const s=E.start(p,'glasslineexit');const u=activate(s,'rook',1,1);u.hp=1;u.status.burn=1;
  s.units.find(u=>u.id==='aperture-warden').hp=0;E.finishTurn(s);
  assert.equal(s.phase,'failure');assert.ok(!u.extracted);
  p.cosmeticsOwned.push('glasslinecoat');assert.equal(E.validCampaignProgression(p),false);
});

test('Replay repeats only ordinary rewards, not Fieldcoat ownership; the cosmetic has no stats',()=>{
  function finish(p){
    const s=E.start(p,'glasslineexit',undefined,'agent');
    s.units.find(u=>u.id==='aperture-warden').hp=0;
    for(const u of s.units.filter(u=>u.side==='ally')){activate(s,u.id,1,1);E.finishTurn(s);}
    assert.equal(s.phase,'victory');return {s,p:E.settle(s)};
  }
  const first=finish(profileFor('command',2));
  assert.equal(first.s.missionCosmetic,'glasslinecoat');
  const second=finish(first.p);
  assert.equal(second.s.missionCosmetic,undefined);
  assert.equal(second.p.cosmeticsOwned.filter(id=>id==='glasslinecoat').length,1);
  assert.equal(second.p.clears.glasslineexit,2);
  assert.equal(second.s.styleReward,5);
  const before=E.start(second.p,'glasslineexit').units.find(u=>u.id==='rook');
  assert.ok(E.equipCosmetic(second.p,'rook','outfit','glasslinecoat'));
  const after=E.start(second.p,'glasslineexit').units.find(u=>u.id==='rook');
  assert.deepEqual(E.stats(after),E.stats(before));assert.equal(after.maxHP,before.maxHP);
});
