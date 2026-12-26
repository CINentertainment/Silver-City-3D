'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),vm=require('node:vm');
const {clearedRecord}=require('./field-test-fixtures');
const missions=Object.values(E.operations).filter(m=>m.routing);
const op=(g='restartgrid',d='standard')=>'field-'+g+'-'+d;
const profile=()=>{const p=E.newProfile();p.clears={rescue:1,service:1,siege:1,blackout:1};p.wins=1;return E.updateRoster(p);};
function allies(s){return s.units.filter(u=>u.side==='ally');}
function enemies(s){return s.units.filter(u=>u.side==='enemy');}
function kill(s){enemies(s).forEach(u=>u.hp=0);}
function round(s){const r=s.round;let n=0;while(s.phase==='battle'&&s.round===r&&n++<60)E.finishTurn(s);assert.ok(n<60);assert.ok(E.validTacticalState(s),s.phase+' R'+s.round);}
function actAt(s,option,actor){const [x,y]=option.key.split(',').map(Number);const a=actor??E.active(s);Object.assign(a,{x,y});s.index=s.order.indexOf(a.id);s.turn={moved:false,acted:false,reposition:false};return [x,y];}
function controlledClear(id=op(),branch=0,base=profile(),directive=''){
 const s=E.startOperation(base,id,undefined,directive);kill(s);const m=E.operations[id];
 // Distinct actors in their initiative order; position changes are isolated objective fixtures.
 const actors=s.order.map(id=>allies(s).find(u=>u.id===id)).filter(Boolean);
 for(const [i,stage] of m.routing.stages.entries()){
  assert.ok(E.interact(s,...actAt(s,stage[i===1?branch:0],actors[i])));
  assert.ok(E.validTacticalState(s),id+' '+i);
 }
 assert.equal(s.phase,'victory');return s;
}
test('Three distinct original routing maps, valid nodes and overlays, 12 independent campaign-gated variants',()=>{
 assert.equal(missions.length,12);assert.equal(new Set(missions.map(m=>m.map.join('\n'))).size,3);
 const p=E.newProfile();for(const m of missions)assert.equal(E.startOperation(p,m.id),null);
 p.clears={rescue:1};for(const m of missions)assert.equal(E.operationUnlocked(p,m.id),false);
 for(const req of ['service','blackout','siege']){
  p.clears[req]=1;for(const m of missions)assert.equal(E.operationUnlocked(p,m.id),Boolean(p.clears[m.requires]));
 }
 const full=profile();
 for(const m of missions){
  const s=E.startOperation(full,m.id);assert.ok(E.validTacticalState(s));
  const status=E.routingStatus(s),nodes=m.routing.stages.flat();
  assert.equal(new Set(nodes.map(n=>n.key)).size,nodes.length);
  assert.ok(nodes.every(n=>E.tile(...n.key.split(',').map(Number),m.id)==='P'));
  assert.equal(status.nodes.filter(n=>n.status==='ready').length,1);
  assert.ok([...m.routing.initial,...m.routing.branches.flat()].every(k=>!['#','W','P'].includes(E.tile(...k.split(',').map(Number),m.id))));
  assert.equal(E.missionSummary(s).nodesRouted,0);assert.equal(E.missionSummary(s).routeBranch,0);
  full.records??={};full.records[m.id]=clearedRecord(m.id,{rounds:8,standing:4,deployed:4,suppliesUsed:0,squadBoarded:0,crewExtracted:0});
  assert.ok(E.startOperation(full,m.id,undefined,'gridcontrol'));
  assert.ok(E.startOperation(full,m.id,undefined,undefined,'crossed'));
 }
 for(const [id,u] of Object.entries(full.units))u.deployed=id==='rook';
 for(const m of missions)assert.equal(E.startOperation(full,m.id),null);
});
test('Nodes are ordered, one branch is irreversible for the deployment, each route changes hazards and final stage alone wins',()=>{
 for(const m of missions)for(const branch of [0,1]){
  const s=E.startOperation(profile(),m.id),r=m.routing,actors=s.order.map(id=>allies(s).find(u=>u.id===id)).filter(Boolean);
  const final=r.stages.at(-1)[0],actor=actors[0];actAt(s,final,actor);
  assert.match(E.interaction(s,...final.key.split(',').map(Number)).message,/locked/);assert.equal(E.interact(s,...final.key.split(',').map(Number)),false);
  kill(s);assert.equal(s.phase,'battle');
  const first=r.stages[0][0];assert.ok(E.interact(s,...actAt(s,first,actor)));
  assert.equal(E.interact(s,...first.key.split(',').map(Number)),false);
  const select=r.stages[1][branch];assert.ok(E.interact(s,...actAt(s,select,actors[1])));
  assert.deepEqual(E.routingHazards(s),r.branches[branch]);
  assert.deepEqual(E.routingStatus(s).nodes.filter(n=>n.stage===2).map(n=>n.status),branch===0?['online','bypassed']:['bypassed','online']);
  const other=r.stages[1][1-branch];actAt(s,other,actors[2]);assert.equal(E.interact(s,...other.key.split(',').map(Number)),false);
  for(let i=2;i<r.stages.length;i++)assert.ok(E.interact(s,...actAt(s,r.stages[i][0],actors[i])));
  assert.equal(s.phase,'victory');assert.equal(E.routingHazards(s).length,0);
  assert.ok(E.validTacticalState(s));const q=E.settle(s);assert.ok(q);assert.ok(E.validCampaignProgression(q));
  const run=q.runHistory[m.id][0];assert.ok(E.validRoutingArchive(run,m.id));assert.equal(run.summary.routeBranch,branch+1);
  assert.equal(run.summary.nodesRouted,r.stages.length);assert.equal(E.settle(s),null);
 }
});
test('Native arcs deal damage at activation end, Guard halves it, overlap does not stack and grounding leaves native arcs active',()=>{
 const p=profile(),id=op();p.records={[id]:clearedRecord(id,{rounds:8,standing:4,deployed:4,suppliesUsed:0,squadBoarded:0,crewExtracted:0})};
 for(const guard of [false,true]){
  const s=E.startOperation(p,id);const a=E.active(s);assert.equal(a.side,'ally');
  const [x,y]=E.routingHazards(s)[0].split(',').map(Number);Object.assign(a,{x,y});const hp=a.hp;if(guard)assert.ok(E.guard(s));
  E.finishTurn(s);assert.equal(a.hp,hp-(guard?2:4));
 }
 const s=E.startOperation(p,id,undefined,'gridcontrol'),actor=allies(s).find(a=>s.order.indexOf(a.id)>=0);
 const ground=E.gridControls(s).find(c=>c.id==='ground');Object.assign(actor,{x:ground.x,y:ground.y});s.index=s.order.indexOf(actor.id);s.turn={moved:false,acted:false,reposition:false};
 assert.ok(E.interact(s,ground.x,ground.y));assert.deepEqual(E.gridHazards(s),[]);assert.equal(E.routingHazards(s).length,2);
 const [x,y]=E.routingHazards(s)[0].split(',').map(Number);Object.assign(actor,{x,y});assert.equal(E.gridDamage(s,actor),4);
 // A stage-2 corridor and the surge overlay intersect on some rounds; no additive damage.
 const overlap=controlledClear(id,0,p,'surge');overlap.phase='battle';overlap.routingEvents.pop();
 const set=new Set(E.routingHazards(overlap));for(let r=1;r<=2;r++){overlap.round=r;const k=E.gridHazards(overlap).find(k=>set.has(k));if(k){const [x,y]=k.split(',').map(Number);assert.equal(E.gridDamage(overlap,{x,y,guard:false}),4);return;}}
 // Explicit constructed overlap uses the other branch, whose tiles overlap the phase pattern.
 const alt=E.startOperation(p,id,undefined,'gridcontrol');alt.routingEvents=[{node:'3,2'},{node:'5,5'}];const k=E.gridHazards(alt).find(k=>E.routingHazards(alt).includes(k));assert.ok(k);const [xx,yy]=k.split(',').map(Number);assert.equal(E.gridDamage(alt,{x:xx,y:yy,guard:true}),2);
});
test('Deadline is inclusive; incomplete route and total squad defeat fail without clear reward',()=>{
 const s=E.startOperation(profile(),op());kill(s);
 while(s.phase==='battle')round(s);
 assert.equal(s.phase,'failure');assert.equal(s.round,E.operations[s.episode].routing.deadline[s.difficulty]);assert.equal(s.failureReason,'Restoration window expired');assert.equal(E.settle(s),null);
 const p=E.archiveFailure(s);assert.ok(p&&E.validCampaignProgression(p));assert.equal(p.credits,s.snapshot.credits);assert.equal(p.records?.[s.episode],undefined);
 const t=E.startOperation(profile(),op());kill(t);const m=E.operations[t.episode],deadline=m.routing.deadline[t.difficulty];
 while(t.round<deadline)round(t);
 const actors=t.order.map(id=>allies(t).find(u=>u.id===id)).filter(Boolean);
 for(const [i,stage] of m.routing.stages.entries())assert.ok(E.interact(t,...actAt(t,stage[0],actors[i])));
 assert.equal(t.phase,'victory');assert.ok(E.settle(t));
 const d=E.startOperation(profile(),op());allies(d).forEach(u=>u.hp=0);E.finishTurn(d);assert.equal(d.phase,'failure');assert.ok(E.archiveFailure(d));
});
test('Tampered node, branch, actor, coordinate, ordering, repeat action, terminal and imported receipts are rejected',()=>{
 const s=controlledClear();
 for(const change of [t=>t.routingEvents.pop(),t=>t.routingEvents[0].node=t.routingEvents[1].node,t=>t.routingEvents[0].x=9,
  t=>t.routingEvents[0].actor='invented',t=>t.routingEvents[1].actor=t.routingEvents[0].actor,
  t=>t.routingEvents[0].round=2,t=>t.routingEvents.at(-1).x--,t=>t.turn.acted=false,t=>t.routingEvents.push(t.routingEvents[0])]){
   const t=E.copy(s);change(t);assert.equal(E.validTacticalState(t),false);assert.equal(E.settle(t),null);
 }
 const p=E.settle(s),id=s.episode;
 for(const change of [t=>t.records[id].nodesRouted=2,t=>t.records[id].routeBranch=0,
  t=>t.runHistory[id][0].routingEvents[1].node='9,1',t=>t.runHistory[id][0].summary.routeBranch=2,t=>t.runHistory[id][0].routingEvents.pop()]){
   const t=E.copy(p);change(t);assert.equal(E.validCampaignProgression(t),false);
 }
 const old=E.startOperation(profile(),'field-supply-standard');old.routingEvents=[];assert.equal(E.validTacticalState(old),false);
});
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' routing brief, live states, suspend and backup verification',()=>{
  const s=controlledClear(),settled=E.settle(s),p=profile();
  const storage=new Map([['silver-city-rescue-v1',JSON.stringify(p)]]),hooks={};
  const panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};
  const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},location:{protocol:'file:'},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>1,clearTimeout:()=>{}});
  const run=code=>vm.runInContext(code,ctx);for(const [,script] of fs.readFileSync(file,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
  const click=(action,value)=>hooks.click({target:{closest:()=>({dataset:{action,value}})}});
  click('menu','operations');assert.match(panel.innerHTML,/Lumen Grid Restart/);assert.match(panel.innerHTML,/Flowworks Service Restart/);assert.match(panel.innerHTML,/Beaconline Reroute/);assert.match(panel.innerHTML,/Restoration sequence/);
  click('operation-deploy',op());assert.equal(run('state.episode'),op());assert.match(panel.innerHTML,/Restoration network · 0\/3 stages/);assert.match(panel.innerHTML,/Native arc tiles/);
  const checkpoint=run('JSON.stringify(state)');click('suspend-battle','');assert.match(panel.innerHTML,/Resume battle/);click('resume-battle','');assert.equal(run('JSON.stringify(state)'),checkpoint);
  const backup=JSON.stringify({format:'silver-city-3d-save',version:1,profile:settled});assert.ok(run('readBackup('+JSON.stringify(backup)+')'));
  const bad=E.copy(settled);bad.runHistory[s.episode][0].routingEvents.pop();assert.throws(()=>run('readBackup('+JSON.stringify(JSON.stringify({format:'silver-city-3d-save',version:1,profile:bad}))+')'),/Invalid save/);
 });
}
