const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const {clearedRecord}=require('./field-test-fixtures');
const id=g=>'field-'+g+'-standard';
const prepared=()=>{const p=E.newProfile();p.clears={rescue:1,service:1,siege:1,missing:1,blackout:1};return E.updateRoster(p);};
const act=(s,actor,x,y)=>{const u=s.units.find(u=>u.id===actor);s.index=s.order.indexOf(actor);s.turn={moved:false,acted:false,reposition:false};if(x!==undefined)Object.assign(u,{x,y});return u;};
const kill=s=>s.units.filter(u=>u.side==='enemy').forEach(u=>{u.hp=0;});
const pack=Object.values(E.operations).filter(m=>m.fieldPack&&!m.containment&&!m.routing&&!m.medical&&!m.signal&&!m.engineering&&!m.stabilization);
test('Three original maps unlock from their own campaign milestones; no campaign or Gauntlet mutation',()=>{
  assert.equal(pack.length,12);assert.equal(new Set(pack.map(m=>JSON.stringify(m.map))).size,3);
  const p=E.newProfile();
  for(const m of pack)assert.equal(E.startOperation(p,m.id),null);
  p.clears={rescue:1};
  for(const m of pack)assert.equal(E.operationUnlocked(p,m.id),false);
  for(const milestone of ['service','siege','missing','blackout']){
    p.clears[milestone]=1;
    for(const m of pack)assert.equal(E.operationUnlocked(p,m.id),Boolean(p.clears[m.requires]));
  }
  for(const m of pack){
    const s=E.startOperation(p,m.id);assert.ok(E.validTacticalState(s));assert.equal(s.difficulty,m.difficulty);
    assert.ok(E.commandObjective(p,'operation:field-'+m.group+'-standard'));
    assert.ok(!Object.values(E.gauntlets).some(g=>g.legs.some(l=>l.operation===m.id)));
  }
  const solo=prepared();for(const [name,u] of Object.entries(solo.units))u.deployed=name==='rook';
  assert.equal(E.startOperation(solo,id('extraction')),null);
  assert.ok(E.startOperation(solo,id('recon')));
});
test('Conduit Survey rejects incomplete, duplicate and nonexistent sites and surviving patrols',()=>{
  const s=E.startOperation(prepared(),id('recon'));
  const wrong=E.copy(s);wrong.phase='victory';assert.equal(E.settle(wrong),null);
  for(const [x,y,ax,ay] of [[3,1,2,1],[9,1,8,1],[3,6,2,6]]){
    act(s,'rook',ax,ay);assert.ok(E.interact(s,x,y));assert.equal(E.interact(s,x,y),false);
  }
  assert.equal(s.phase,'battle');assert.equal(E.missionSummary(s).sitesSurveyed,3);
  for(const malformed of [['3,1','3,1','3,6'],['3,1','9,1','4,6']]){
    const bad=E.copy(s);bad.searched=malformed;assert.equal(E.validTacticalState(bad),false);
  }
  kill(s);E.finishTurn(s);assert.equal(s.phase,'victory');const next=E.settle(s);assert.ok(next);
  assert.ok(E.validFieldPackProgression(next));assert.equal(next.runHistory[s.episode][0].summary.sitesSurveyed,3);
  const invalid=E.copy(next);invalid.records[s.episode].sitesSurveyed=2;assert.equal(E.validCampaignProgression(invalid),false);
  const broken=E.copy(next);broken.runHistory[s.episode][0].summary.sitesSurveyed=4;assert.equal(E.validCampaignProgression(broken),false);
});
test('Lockbox keys, collection clock, dropped-carrier recovery and expiry cannot be bypassed',()=>{
  const p=prepared(),s=E.startOperation(p,id('recovery'));kill(s);
  act(s,'rook',9,2);assert.match(E.interaction(s,9,3).message,/locked/);assert.equal(E.interact(s,9,3),false);
  act(s,'rook',8,2);assert.ok(E.interact(s,8,1));assert.equal(s.lockdownDeadline,undefined);
  act(s,'rook',3,6);assert.ok(E.interact(s,3,5));
  act(s,'rook',9,2);assert.ok(E.interact(s,9,3));assert.equal(s.stationLog.carrier,'rook');
  const deadline=s.round+E.operations[s.episode].pickupDeadline.agent;assert.equal(s.lockdownDeadline,deadline);
  assert.ok(E.validTacticalState(s));
  const inconsistent=E.copy(s);inconsistent.lockdownDeadline+=100;assert.equal(E.validTacticalState(inconsistent),false);
  const fake=E.copy(s);fake.phase='victory';assert.equal(E.settle(fake),null);
  const drop=E.copy(s);const rook=act(drop,'rook',9,2);rook.hp=0;E.finishTurn(drop);
  assert.equal(drop.stationLog.dropped,true);assert.equal(drop.stationLog.carrier,null);
  act(drop,'iven',8,2);assert.ok(E.interact(drop,9,2));assert.equal(drop.lockdownDeadline,deadline);assert.equal(drop.stationLog.carrier,'iven');
  act(drop,'iven',1,1);E.finishTurn(drop);assert.equal(drop.phase,'victory');assert.ok(E.settle(drop));
  for(let n=0;n<80&&s.phase==='battle';n++)E.finishTurn(s);
  assert.equal(s.phase,'failure');assert.equal(s.round,deadline);
  const after=E.archiveFailure(s);assert.ok(after);assert.equal(after.credits,p.credits);assert.equal(after.records?.[s.episode],undefined);assert.ok(E.validFieldPackProgression(after));
});
test('Breakwater locked exits, partial withdrawal, timer expiry and casualty rejection',()=>{
  const p=prepared(),s=E.startOperation(p,id('extraction'));
  const rook=act(s,'rook',1,1);E.finishTurn(s);assert.ok(!rook.extracted);assert.equal(s.evacStart,undefined);
  kill(s);act(s,'rook',1,1);E.finishTurn(s);assert.ok(rook.extracted);assert.equal(s.evacStart,1);
  assert.equal(E.evacuationDeadline(s),7);assert.ok(E.validTacticalState(s));assert.equal(E.settle(s),null);
  const bad=E.copy(s);bad.evacStart=undefined;assert.equal(E.validTacticalState(bad),false);
  const forfeited=E.copy(s);act(forfeited,'iven',2,1).hp=0;E.finishTurn(forfeited);
  assert.equal(forfeited.phase,'failure');assert.ok(E.archiveFailure(forfeited));
  const complete=E.copy(s);for(const u of complete.units.filter(u=>u.side==='ally'&&!u.extracted)){act(complete,u.id,1,6);E.finishTurn(complete);}
  assert.equal(complete.phase,'victory');assert.ok(E.validTacticalState(complete));const saved=E.settle(complete);assert.ok(saved);assert.equal(saved.runHistory[s.episode][0].summary.squadBoarded,complete.formation.length);
  for(let n=0;n<100&&s.phase==='battle';n++)E.finishTurn(s);
  assert.equal(s.phase,'failure');assert.equal(s.round,7);assert.ok(E.archiveFailure(s));
});
test('Field pack archive requires legitimate campaign prerequisite, difficulty and goal metrics',()=>{
  const p=prepared();
  for(const m of pack){
    const best=clearedRecord(m.id,{rounds:7,standing:3,deployed:3,suppliesUsed:0,crewExtracted:0,squadBoarded:0});
    const copy={...p,records:{[m.id]:best}};
    assert.ok(E.validFieldPackProgression(copy));
    const locked=E.copy(copy);delete locked.clears[m.requires];assert.equal(E.validFieldPackProgression(locked),false);
    const forged=E.copy(copy);forged.runHistory={[m.id]:[{won:true,difficulty:'bogus',summary:best}]};assert.equal(E.validFieldPackProgression(forged),false);
  }
});
