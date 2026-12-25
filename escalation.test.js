const assert=require('node:assert/strict'),test=require('node:test'),E=require('./engine');
const ids=E.escalationEpisodes;
const profile=(id=ids[0])=>{const p=E.newProfile();p.clears={rescue:1};for(const prior of ids.slice(0,ids.indexOf(id)))p.clears[prior]=1;return E.updateRoster(p);};
const enemy=s=>s.units.filter(u=>u.side==='enemy');
function activate(s,id,x,y){
 const u=s.units.find(u=>u.id===id);assert.ok(u&&u.hp>0);s.index=s.order.indexOf(id);assert.ok(s.index>=0);
 s.turn={moved:false,acted:false,reposition:false};if(x!==undefined){u.x=x;u.y=y;}return u;
}
function endRound(s){
 // Controlled state fixture: end the last surviving squad activation in the round.
 const id=s.order.slice().reverse().find(id=>s.units.some(u=>u.id===id&&u.hp>0&&u.side==='ally'));
 activate(s,id);s.index=s.order.length-1;
 // Last index must refer to a unit; a defeated actor can also end a fixture round.
 E.finishTurn(s);
}
function clear(s){for(const u of enemy(s))u.hp=0;}
function advance(s,round){
 while(s.phase==='battle'&&s.round<round){clear(s);endRound(s);}
}
function finishGate(s){advance(s,E.escalationPlan(s.episode,s.difficulty).waves.at(-1).round);clear(s);activate(s,'rook');E.finishTurn(s);}
test('optional circuit requires rescue, sequential clearance, two deployable recruits; all 12 maps/difficulties validate',()=>{
 const p=E.newProfile();assert.equal(E.start(p,ids[0]),null);assert.equal(E.episodeUnlocked(profile(),ids[1]),false);
 for(const id of ids)for(const difficulty of Object.keys(E.difficulties)){
  const p=profile(id),before=E.copy(p),s=E.start(p,id,undefined,difficulty),plan=E.escalationPlan(id,difficulty),m=E.missionFor(id);
  assert.ok(s&&E.validTacticalState(s));assert.equal(s.round,1);assert.equal(s.escalationEvents.length,0);
  assert.equal(plan.waves.length,m.waveRounds.length);assert.equal(plan.waves[0].units.length,difficulty==='recruit'?1:2);
  assert.ok(plan.entries.every(({x,y})=>E.tile(x,y,id)==='.'));assert.equal(new Set(s.units.map(u=>u.x+','+u.y)).size,s.units.length);
  assert.deepEqual(p,before);assert.ok(E.validTacticalState(E.copy(s)));
 }
 for(const id of Object.keys(p.units).filter(k=>k!=='rook'))E.setDeployment(p,id,false);
 p.clears={rescue:1};assert.equal(E.start(p,ids[0]),null);
});
test('opening patrol elimination never clears pending waves; each new enemy enters round-start initiative once',()=>{
 const s=E.start(profile(),ids[0]);clear(s);activate(s,'rook');E.finishTurn(s);assert.equal(s.phase,'battle');
 advance(s,2);assert.equal(s.escalationEvents.length,2);assert.equal(E.escalationStatus(s).wavesArrived,1);
 assert.ok(s.escalationEvents.every(e=>s.order.includes(e.id)));assert.equal(new Set(s.order).size,s.order.length);
 assert.ok(E.validTacticalState(s));
 advance(s,4);assert.equal(s.escalationEvents.length,4);assert.equal(E.escalationStatus(s).complete,true);
 assert.ok(E.validTacticalState(E.copy(s)));
 clear(s);activate(s,'rook');E.finishTurn(s);assert.equal(s.phase,'victory');
 const p=E.settle(s);assert.ok(p);assert.equal(p.clears[ids[0]],1);assert.equal(E.settle(s),null);
 assert.ok(E.episodeUnlocked(p,ids[1]));assert.equal(p.runHistory[ids[0]][0].summary.reinforcementsArrived,4);
 assert.ok(E.validCampaignProgression(p));assert.equal(p.journal.entries[0].mission,ids[0]);
});
test('blocked entry spots delay instead of overwriting occupants; arrivals resume deterministically',()=>{
 const s=E.start(profile(),ids[0]);const plan=E.escalationPlan(s.episode,s.difficulty);
 clear(s);s.units.filter(u=>u.side==='ally').forEach((u,i)=>Object.assign(u,plan.entries[i]));
 endRound(s);assert.equal(s.round,2);assert.equal(s.escalationEvents.length,0);assert.ok(E.escalationStatus(s).waiting);
 const rook=s.units.find(u=>u.id==='rook');rook.x=2;rook.y=2;endRound(s);
 assert.equal(s.round,3);assert.equal(s.escalationEvents.length,1);assert.deepEqual(s.escalationEvents[0],{id:plan.waves[0].units[0].id,round:3,...plan.entries[0]});
 assert.equal(new Set(E.live(s).map(u=>u.x+','+u.y)).size,E.live(s).length);assert.ok(E.validTacticalState(s));
});
test('terminals lock until the final arrivals; both distinct records plus hostile clearance required',()=>{
 const s=E.start(profile(ids[1]),ids[1]);activate(s,'rook',3,1);assert.equal(E.interact(s,4,1),false);assert.match(E.interaction(s,4,1).message,/unlock/);
 advance(s,5);clear(s);activate(s,'rook',3,1);assert.ok(E.interact(s,4,1));assert.equal(s.phase,'battle');assert.ok(E.validEscalationState(s));
 activate(s,'rook',3,1);assert.equal(E.interact(s,4,1),false);
 activate(s,'iven',3,6);assert.ok(E.interact(s,4,6));assert.equal(s.phase,'victory');
 const p=E.settle(s);assert.ok(p);assert.equal(p.runHistory[ids[1]][0].summary.terminalsSecured,2);assert.ok(E.episodeUnlocked(p,ids[2]));
});
test('relay integrity remains required through three waves; deadline failure archives without rewards',()=>{
 const p=profile(ids[2]),s=E.start(p,ids[2]);advance(s,6);assert.equal(E.escalationStatus(s).wavesArrived,3);
 const broken=E.copy(s);broken.relayIntegrity=0;activate(broken,'rook');E.finishTurn(broken);assert.equal(broken.phase,'failure');
 const failed=E.archiveFailure(broken);assert.ok(failed);assert.equal(failed.credits,p.credits);assert.equal(E.episodeClears(failed,ids[2]),0);
 assert.ok(E.validCampaignProgression(failed));assert.equal(E.settle(broken),null);
 clear(s);activate(s,'rook');E.finishTurn(s);assert.equal(s.phase,'victory');assert.ok(E.settle(s));
 const timeout=E.start(profile(ids[1]),ids[1]);while(timeout.phase==='battle'){clear(timeout);endRound(timeout);}
 assert.equal(timeout.round,E.escalationPlan(ids[1],'agent').deadline);assert.match(timeout.failureReason,/deadline/);
 assert.ok(E.archiveFailure(timeout));assert.equal(E.settle(timeout),null);
});
test('checkpoint and archive reject invalid wave identities, timing, duplicate events, premature victory and objective tampering',()=>{
 const s=E.start(profile(),ids[0]);advance(s,2);assert.ok(E.validEscalationState(s));
 for(const mutate of [b=>b.escalationEvents.pop(),b=>b.escalationEvents[0].id='unknown',b=>b.escalationEvents[0].round=1,
  b=>b.escalationEvents[0].x=3,b=>b.escalationEvents.push(b.escalationEvents[0]),b=>b.units.find(u=>u.id===b.escalationEvents[0].id).maxHP++,
  b=>b.phase='victory',b=>b.searched=['4,1'],b=>delete b.escalationEvents]){
   const bad=E.copy(s);mutate(bad);assert.equal(E.validTacticalState(bad),false);assert.equal(E.settle(bad),null);
 }
 finishGate(s);const p=E.settle(s),run=p.runHistory[ids[0]][0];assert.ok(E.validEscalationArchive(run,ids[0]));
 for(const mutate of [r=>r.summary.wavesArrived=0,r=>r.escalationEvents.pop(),r=>r.escalationEvents[0].round=99,r=>r.summary.terminalsSecured=1]){
  const bad=E.copy(p);mutate(bad.runHistory[ids[0]][0]);assert.equal(E.validCampaignProgression(bad),false);
 }
});
test('real opposing AI and completed rounds remain valid at all difficulty settings',()=>{
 for(const id of ids) for(const difficulty of Object.keys(E.difficulties)){
  const p=profile(id),s=E.start(p,id,undefined,difficulty);let turns=0,enemyTurns=0;
  while(s.phase==='battle'&&turns++<500){
   assert.ok(E.validEscalationState(s),id+' '+difficulty+' round '+s.round);
   if(E.active(s).side==='enemy'){enemyTurns++;E.enemyTurn(s,()=>.5);}else{E.guard(s);E.finishTurn(s);}
  }
  assert.ok(enemyTurns>0&&turns<500);assert.ok(E.validEscalationState(s),id+' '+difficulty+' '+s.phase);
  assert.ok(s.phase==='victory'?E.settle(s):E.archiveFailure(s));
 }
});
