'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),E=require('./engine');
const {controlledStabilization,clearedRecord}=require('./field-test-fixtures');
const missions=Object.values(E.operations).filter(m=>m.stabilization);
const id='field-fumegate-standard',key='silver-city-rescue-v1';
const xy=k=>k.split(',').map(Number);
function prepared(){
  const p=E.newProfile();
  p.clears={rescue:1,service:1,missing:1,siege:1,blackout:1};
  p.wins=1;return E.updateRoster(p);
}
function clearEnemies(s){
  for(const u of s.units)if(u.side==='enemy')u.hp=0;
}
function advance(s,id){
  let n=0;
  while(s.phase==='battle'&&(E.active(s)?.id!==id||s.turn.acted)&&n++<100)E.finishTurn(s);
  assert.equal(s.phase,'battle');assert.equal(E.active(s).id,id);return E.active(s);
}
function place(s,actor,target){
  const u=advance(s,actor),[x,y]=xy(target);
  Object.assign(u,{x,y});return [x,y];
}
test('Environmental stabilization has three gated maps, twelve variants and distinct, legal plume paths',()=>{
  assert.equal(missions.length,12);assert.equal(new Set(missions.map(m=>m.map.join(''))).size,3);
  for(const m of missions){
    const p=prepared(),cfg=m.stabilization;
    const locked=prepared();delete locked.clears[m.requires];
    assert.equal(E.startOperation(locked,m.id),null);
    const s=E.startOperation(p,m.id),d=E.stabilizationStatus(s);
    assert.ok(E.validTacticalState(s)&&E.validReplayState(s));
    assert.equal(d.deadline,cfg.deadline[m.difficulty]);assert.equal(d.ready,false);
    const objectives=[...cfg.sites.map(z=>z.key),cfg.console];
    assert.equal(new Set(objectives).size,objectives.length);
    for(const t of objectives)assert.equal(E.tile(...xy(t),m.id),'P');
    const tracks=cfg.sites.flatMap(z=>z.track);
    const other=[...E.gridControlPattern(m.id,1),...E.gridControlPattern(m.id,2)];
    assert.equal(new Set(tracks).size,tracks.length);
    for(const t of tracks){
      assert.equal(E.tile(...xy(t),m.id),'.');assert.ok(!other.includes(t));
      assert.ok(!E.unitAt(s,...xy(t)));
    }
    for(const [k,u] of Object.entries(p.units))u.deployed=k==='rook';
    assert.equal(E.startOperation(p,m.id),null);
  }
});
test('Gun isolation at distance two is a real action, weakens this plume immediately and allows a teammate seal',()=>{
  const s=E.startOperation(prepared(),id),a=E.active(s);
  assert.equal(a.branch,'Gun');assert.equal(E.distance(a,{x:3,y:2}),2);
  const before=JSON.stringify(s);
  assert.equal(E.interaction(s,3,2).kind,'stabilization-remote');
  const intel=E.positionIntel(s,{x:3,y:3});
  assert.deepEqual(intel.hazards,[{name:'Moving plume',damage:4}]);assert.equal(intel.endHP,a.hp-4);
  assert.equal(JSON.stringify(s),before);
  assert.ok(E.interact(s,3,2));assert.equal(E.interact(s,3,2),false);
  assert.equal(E.gridDamage(s,{x:3,y:3}),2);assert.equal(E.gridDamage(s,{x:3,y:3,guard:true}),1);
  assert.equal(E.gridDamage(s,{x:7,y:4}),4);
  assert.ok(E.validTacticalState(s)&&E.validReplayState(s));
  const resumed=JSON.parse(JSON.stringify(s));
  E.finishTurn(resumed);
  const mate=E.active(resumed);
  assert.equal(mate.side,'ally');assert.notEqual(mate.id,a.id);
  assert.ok(E.move(resumed,3,3));
  assert.equal(E.interaction(resumed,3,2).kind,'stabilization-seal');
  assert.ok(E.interact(resumed,3,2));assert.equal(E.gridDamage(resumed,mate),0);
  const hp=mate.hp;E.finishTurn(resumed);assert.equal(mate.hp,hp);
  assert.deepEqual(E.stabilizationStatus(resumed).hazards,['7,4']);
  assert.equal(E.missionSummary(resumed).remoteIsolations,1);
  assert.ok(E.validTacticalState(resumed)&&E.validReplayState(resumed));
});
test('Active plumes follow forecasts, hit either side once at activation end and stay active under grid grounding',()=>{
  const p=prepared();p.records={[id]:clearedRecord(id,{rounds:8,standing:4,deployed:4,suppliesUsed:0,squadBoarded:0,crewExtracted:0})};
  const s=E.startOperation(p,id,undefined,'gridcontrol'),d=E.stabilizationStatus(s);
  assert.ok(E.move(s,2,2));assert.ok(E.interact(s,2,1));
  assert.deepEqual(E.gridHazards(s),[]);assert.equal(E.gridDamage(s,{x:3,y:3}),4);
  E.finishTurn(s);
  const ally=E.active(s),hp=ally.hp;
  assert.ok(E.move(s,3,3));assert.equal(ally.hp,hp);
  assert.ok(E.guard(s));E.finishTurn(s);assert.equal(ally.hp,hp-2);
  const foe=advance(s,'fumegate-watch');Object.assign(foe,{x:7,y:4});
  const foeHP=foe.hp;E.finishTurn(s);assert.equal(foe.hp,foeHP-4);
  assert.ok(s.log.some(v=>v.includes('Moving plume hits')));
  while(s.round===1)E.finishTurn(s);
  assert.deepEqual(E.stabilizationStatus(s).hazards,d.nextHazards);
  assert.equal(E.gridDamage(s,{x:3,y:3}),0);assert.ok(E.validTacticalState(s));
});
test('Vey bypasses isolation on an open source, while interlocks, occupied tiles and a locked console still block action',()=>{
  for(const variant of ['field-coolantloop-standard','field-vaporsump-standard']){
    const p=prepared();assert.ok(E.setDeployment(p,'tarn',false));assert.ok(E.setDeployment(p,'vey',true));
    const s=E.startOperation(p,variant),cfg=E.operations[variant].stabilization;
    const target=cfg.sites.at(-1).key;
    assert.equal(E.interact(s,...place(s,'vey',target)),false);
    assert.match(E.interaction(s,...xy(target)).message,/First seal/);
    assert.equal(E.interact(s,...place(s,'vey',cfg.console)),false);
    const [x,y]=place(s,'vey',cfg.sites[0].key),foe=s.units.find(u=>u.side==='enemy');
    Object.assign(foe,{x,y});E.active(s).x=x-1;
    assert.match(E.interaction(s,x,y).message,/hostile/);assert.equal(E.interact(s,x,y),false);
    foe.hp=0;
    for(const [i,z] of cfg.sites.entries()){
      assert.ok(E.interact(s,...place(s,'vey',z.key)));
      const d=E.stabilizationStatus(s);
      assert.equal(d.overrides,i+1);assert.equal(d.hazards.length,cfg.sites.length-i-1);
      assert.equal(d.sites.at(-1).locked,i<cfg.sites.length-2);
      assert.ok(E.validTacticalState(s));
    }
    assert.equal(s.phase,'battle');assert.ok(E.stabilizationStatus(s).ready);
    assert.ok(E.interact(s,...place(s,'vey',cfg.console)));assert.ok(E.validTacticalState(s));
    const q=E.settle(s);assert.ok(q&&E.validCampaignProgression(q)&&E.validBattleReplay(q));
    assert.equal(q.runHistory[variant][0].summary.technicianSeals,cfg.sites.length);
  }
});
test('No ranged seal, remote isolation from a non-Gun user or action through a wall',()=>{
  const s=E.startOperation(prepared(),id);clearEnemies(s);
  const gun=E.active(s);assert.ok(E.interact(s,3,2));advance(s,gun.id);
  assert.equal(E.interact(s,3,2),false);
  place(s,'rook','5,5');assert.equal(E.interact(s,7,5),false);
  const t=E.startOperation(prepared(),'field-coolantloop-standard');clearEnemies(t);
  place(t,'nera','4,3');assert.equal(E.interaction(t,4,5).kind,'stabilization-remote');
  place(t,'nera','6,5');
  assert.equal(E.distance(E.active(t),{x:4,y:5}),2);assert.equal(E.tile(5,5,t.episode),'#');
  assert.equal(E.interact(t,4,5),false);
  const v=E.startOperation(prepared(),'field-vaporsump-standard');clearEnemies(v);
  place(v,'nera','3,4');E.active(v).status.stun=1;
  assert.equal(E.interact(v,3,2),false);
});
test('Partial and full seals, explicit purge and receipts survive round trips, with one settlement per variant',()=>{
  for(const m of missions){
    const s=controlledStabilization(E.startOperation(prepared(),m.id));
    assert.equal(s.phase,'victory');assert.ok(E.validTacticalState(s));
    const q=E.settle(s);assert.equal(E.settle(s),null);
    assert.ok(q&&E.validCampaignProgression(q)&&E.validBattleReplay(q));
    const run=q.runHistory[m.id][0];
    assert.equal(run.stabilizationEvents.length,2*m.stabilization.sites.length+1);
    assert.ok(E.validStabilizationArchive(run,m.id));
    assert.equal(run.summary.sourcesSealed,m.stabilization.sites.length);
    const frames=q.battleReplay.frames.map(f=>E.stabilizationFrame(m,f.metrics,run));
    assert.equal(frames[0].hazards.length,m.stabilization.sites.length);
    assert.ok(frames.some(d=>d.sites.some(z=>z.damage===2)));
    assert.equal(frames.at(-1).purged,true);assert.deepEqual(frames.at(-1).hazards,[]);
    assert.ok(E.validCampaignProgression(JSON.parse(JSON.stringify(q))));
  }
});
test('Deadline and squad loss archive failures without granting a clear',()=>{
  const expired=E.startOperation(prepared(),id);clearEnemies(expired);
  while(expired.phase==='battle')E.finishTurn(expired);
  assert.equal(expired.round,E.operations[id].stabilization.deadline.agent);
  assert.equal(expired.failureReason,'Stabilization window expired');
  const defeated=E.startOperation(prepared(),id);
  for(const u of defeated.units)if(u.side==='ally')u.hp=0;
  E.finishTurn(defeated);assert.equal(defeated.failureReason,'Squad defeated');
  for(const s of [expired,defeated]){
    assert.ok(E.validTacticalState(s));const q=E.archiveFailure(s);
    assert.ok(q&&E.validCampaignProgression(q)&&E.validBattleReplay(q));
    assert.equal(q.credits,s.snapshot.credits);assert.equal(q.records?.[id],undefined);
    assert.equal(q.runHistory[id][0].summary.purgeConfirmed,0);
  }
});
test('Reject malformed objective events, impossible specialist actions, forged progress, foreign data and invalid replay counters',()=>{
  const s=controlledStabilization(E.startOperation(prepared(),id)),p=E.settle(E.copy(s));
  for(const change of [e=>e.pop(),e=>e[0].actor='invented',e=>e[0].kind='override',e=>e[0].kind='remote',
    e=>e[0].x=0,e=>e[1].round=e[0].round,e=>e[0].round=0,e=>e[0].target='1,1',e=>e[2].extra=1,e=>e.reverse()]){
    const t=E.copy(s);change(t.stabilizationEvents);assert.equal(E.validTacticalState(t),false);
    const q=E.copy(p);change(q.runHistory[id][0].stabilizationEvents);assert.equal(E.validCampaignProgression(q),false);
  }
  const wrong=E.copy(s);wrong.turn.acted=false;assert.equal(E.validTacticalState(wrong),false);
  const old=E.startOperation(prepared(),'field-supply-standard');old.stabilizationEvents=[];
  assert.equal(E.validTacticalState(old),false);
  const q=E.copy(p);q.records[id].purgeConfirmed=0;assert.equal(E.validCampaignProgression(q),false);
  const r=E.copy(p);r.battleReplay.frames.at(-1).metrics.sourcesSealed=0;assert.equal(E.validBattleReplay(r),false);
  const forged=E.copy(p);forged.runHistory[id][0].summary.technicianSeals=1;
  assert.equal(E.validCampaignProgression(forged),false);
});
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' shows stabilization orders, accessible live and forecast markers, checkpoint and backup behavior',()=>{
    const settled=E.settle(controlledStabilization(E.startOperation(prepared(),id)));
    const storage=new Map([[key,JSON.stringify(prepared())]]),hooks={};
    const panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};
    const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},
      location:{protocol:'file:'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>1,clearTimeout:()=>{}});
    const run=code=>vm.runInContext(code,ctx);
    for(const [,script] of fs.readFileSync(file,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
    const click=(action,value)=>hooks.click({target:{closest:()=>({dataset:{action,value}})}});
    click('menu','operations');
    for(const title of ['Fume Gate Purge','Coolant Loop Balance','Vapor Sump Seal','Environmental stabilization'])assert.ok(panel.innerHTML.includes(title));
    click('operation-deploy',id);
    assert.match(panel.innerHTML,/Environmental stabilization · Deadline R21/);
    assert.match(panel.innerHTML,/Intake vent · Moving plume · 4 HP/);
    assert.match(panel.innerHTML,/Intake vent · Plume next round/);assert.match(panel.innerHTML,/Purge console · Locked/);
    assert.equal(run('drawnTiles.filter(t=>t.stabilizationHazard).length'),2);
    assert.equal(run('drawnTiles.filter(t=>t.stabilizationNext).length'),2);
    assert.equal(run('drawnTiles.filter(t=>t.stabilizationSite).length'),2);
    assert.ok(run('E.interact(state,3,2)'));
    const checkpoint=run('JSON.stringify(state)');click('suspend-battle','');click('resume-battle','');
    assert.equal(run('JSON.stringify(state)'),checkpoint);assert.match(panel.innerHTML,/Intake vent · Isolated/);
    const backup=p=>JSON.stringify({format:'silver-city-3d-save',version:1,profile:p});
    const read=p=>run('readBackup('+JSON.stringify(backup(p))+')');
    assert.ok(read(settled));settled.runHistory[id][0].stabilizationEvents.pop();
    assert.throws(()=>read(settled),/Invalid save/);
  });
}
