const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine');
const {clearedRecord}=require('./field-test-fixtures');
function prepared(){
  const p=E.newProfile();
  p.clears=Object.fromEntries(Object.keys(E.episodes).filter(id=>!E.episodes[id].expedition&&!E.episodes[id].aftermath).map(id=>[id,1]));
  p.annexAftermath='command';p.clears.ordertrace=1;p.cosmeticsOwned.push('glasslinecoat');
  p.records=Object.fromEntries(Object.keys(E.operations).map(id=>[id,clearedRecord(id,{rounds:8,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0})]));
  return E.updateRoster(p);
}
function victory(p,{hurt=0,uses=0,casualty=false}={}){
  const s=E.startGauntletLeg(p);assert.ok(s);
  const rook=s.units.find(u=>u.id==='rook');rook.hp=casualty?0:Math.max(1,rook.maxHP-hurt);
  s.suppliesUsed=uses;s.phase='victory';s.round=4;
  assert.ok(E.validTacticalState(s));
  const result=E.settle(s);assert.ok(result);assert.equal(E.settle(s),null);
  assert.ok(E.validGauntlets(result));assert.ok(E.validGauntletArchive(result,result.runHistory[s.episode][0],s.episode));
  return {p:result,s};
}
test('Gauntlet prerequisite variants, sequential tours, final campaign gate and four-recruit registration',()=>{
  const p=prepared();assert.ok(E.validCampaignProgression(p));
  assert.equal(E.gauntletUnlocked(E.newProfile(),'supplyline'),false);
  assert.equal(E.gauntletUnlocked(p,'crossline'),false);assert.equal(E.gauntletUnlocked(p,'glassline'),false);
  delete p.records['field-sweep-standard'];assert.equal(E.beginGauntlet(p,'supplyline'),false);
  p.records['field-sweep-standard']={rounds:4};p.units.rook.deployed=false;
  assert.equal(E.beginGauntlet(p,'supplyline'),false);p.units.rook.deployed=true;
  assert.ok(E.beginGauntlet(p,'supplyline'));assert.equal(E.beginGauntlet(p,'supplyline'),false);
  assert.equal(E.startGauntletLeg(p).episode,'field-supply-standard');
  p.gauntletRecords.supplyline={clears:1,rounds:12,supplies:0};
  p.gauntletRecords.crossline={clears:1,rounds:12,supplies:0};
  assert.ok(E.gauntletUnlocked(p,'glassline'));delete p.clears.glasslineexit;
  assert.equal(E.gauntletUnlocked(p,'glassline'),false);
});
test('Injuries persist across reload and ordinary wins; squad swaps block deployment; shared uses cannot be exceeded',()=>{
  let p=prepared();assert.ok(E.beginGauntlet(p,'supplyline'));
  let {p:next,s}=victory(p,{hurt:9,uses:6});p=JSON.parse(JSON.stringify(next));
  assert.equal(s.gauntletResult.status,'advanced');assert.equal(E.gauntletRemaining(p),0);
  const prior=E.copy(p.gauntletRun),normal=E.startOperation(p,'field-supply-standard');
  normal.phase='victory';p=E.settle(normal);assert.deepEqual(p.gauntletRun,prior);
  p.units.rook.deployed=false;assert.equal(E.startGauntletLeg(p),null);p.units.rook.deployed=true;
  s=E.startGauntletLeg(p);assert.ok(s);assert.equal(s.directive,'reinforced');
  const rook=s.units.find(u=>u.id==='rook');assert.equal(rook.maxHP-rook.hp,4);
  assert.equal(E.gauntletBudget(s),0);assert.ok(E.gauntletSupplyBlocked(s));
  s.index=s.order.indexOf('rook');s.turn.acted=false;rook.items=['Medkit'];assert.equal(E.itemAction(s,rook,0),false);
  const bad=E.copy(s);bad.suppliesUsed=1;assert.equal(E.validTacticalState(bad),false);
  const altered=E.copy(s);altered.gauntlet.leg=2;assert.equal(E.validTacticalState(altered),false);
  const relayP=victory(p).p,relay=E.startGauntletLeg(relayP),actor=relay.units.find(u=>u.id==='rook');
  relay.index=relay.order.indexOf('rook');relay.turn.acted=false;actor.items=['Relay Patch'];relay.relayIntegrity--;
  const def=E.battleMission(relay).defense;Object.assign(actor,{x:def.x-1,y:def.y});
  assert.equal(E.useRelayPatch(relay,def.x,def.y,0),false);
});
test('All routes pay first tour bonuses once, grant exclusive cosmetic, preserve ordinary rewards and record replays',()=>{
  let p=prepared();assert.equal(E.unlockCosmetic(p,'gauntletcoat'),false);
  for(const [id,route] of Object.entries(E.gauntlets)){
    assert.ok(E.beginGauntlet(p,id));
    for(let leg=0;leg<3;leg++){
      const {p:next,s}=victory(p,{uses:leg===0?1:0});
      assert.equal(s.gauntletResult.status,leg<2?'advanced':'completed');
      assert.equal(s.gauntletResult.credits,leg===2?route.credits:0);
      assert.equal(s.gauntletResult.style,leg===2?route.style:0);
      assert.equal(next.credits-p.credits,s.creditReward);
      assert.equal(next.styleTokens-p.styleTokens,s.styleReward);
      p=next;
    }
    assert.equal(p.gauntletRun,undefined);assert.deepEqual(p.gauntletRecords[id],{clears:1,rounds:12,supplies:1});
  }
  assert.ok(p.cosmeticsOwned.includes('gauntletcoat'));assert.ok(E.equipCosmetic(p,'rook','outfit','gauntletcoat'));
  assert.ok(E.beginGauntlet(p,'supplyline'));
  for(let i=0;i<3;i++){const next=victory(p);assert.equal(next.s.gauntletResult.credits,0);p=next.p;}
  assert.deepEqual(p.gauntletRecords.supplyline,{clears:2,rounds:12,supplies:0});
  assert.equal(p.cosmeticsOwned.filter(id=>id==='gauntletcoat').length,1);
  const bad=E.copy(p);delete bad.gauntletRecords.crossline;assert.equal(E.validGauntlets(bad),false);
  const archive=p.runHistory['field-relay-standard'][0];archive.gauntlet.credits=999;assert.equal(E.validGauntletArchive(p,archive,'field-relay-standard'),false);
});
test('Casualty victory, defeat and abandonment end a tour without its completion reward',()=>{
  let p=prepared();assert.ok(E.beginGauntlet(p,'supplyline'));
  let result=victory(p,{casualty:true});assert.equal(result.s.gauntletResult.status,'failed');
  assert.equal(result.p.gauntletRun,undefined);assert.equal(result.p.gauntletRecords.supplyline,undefined);
  assert.ok(result.p.credits>p.credits);
  p=result.p;assert.ok(E.beginGauntlet(p,'supplyline'));p=victory(p).p;
  const s=E.startGauntletLeg(p);s.phase='failure';s.units.find(u=>u.id==='rook').hp=0;
  const failed=E.archiveFailure(s);assert.equal(failed.gauntletRun,undefined);assert.equal(failed.credits,p.credits);assert.equal(s.gauntletResult.status,'failed');assert.ok(E.validGauntletArchive(failed,failed.runHistory[s.episode][0],s.episode));
  assert.ok(E.beginGauntlet(failed,'supplyline'));assert.ok(E.abandonGauntlet(failed));assert.equal(failed.gauntletRun,undefined);assert.equal(E.abandonGauntlet(failed),false);
});
test('Reject forged injury, budget, progression and exclusive cosmetic data while accepting older saves',()=>{
  const old=prepared();delete old.gauntletRecords;assert.ok(E.validGauntlets(old));
  let p=prepared();assert.ok(E.beginGauntlet(p,'supplyline'));p=victory(p,{uses:1}).p;
  for(const mutate of [
    p=>p.gauntletRun.team[0]=p.gauntletRun.team[1],
    p=>p.gauntletRun.legs[0].injuries.rook.hp=0,
    p=>p.gauntletRun.legs[0].injuries.rook.hp=999,
    p=>p.gauntletRun.legs[0].supplies=7,
    p=>p.gauntletRun.legs[0].operation='field-relay-standard',
    p=>p.gauntletRecords.glassline={clears:1,rounds:3,supplies:0},
    p=>p.cosmeticsOwned.push('gauntletcoat'),
    p=>p.units.rook.cosmetics={outfit:'gauntletcoat'}
  ]){const bad=E.copy(p);mutate(bad);assert.equal(E.validGauntlets(bad),false);}
});
