const assert = require('node:assert/strict');
const test = require('node:test');
const E = require('./engine');

const make = (profile,id='rescue',difficulty='agent',directive='',patrol='') =>
  Object.hasOwn(E.operations,id)?E.startOperation(profile,id,undefined,directive,patrol):
    id===E.relayChallenge.id?E.startChallenge(profile,undefined,difficulty):E.start(profile,id,undefined,difficulty);
function settle(p,id='rescue',won=true,difficulty='agent',directive='',patrol=''){
  const s=make(p,id,difficulty,directive,patrol);assert.ok(s,id);
  s.phase=won?'victory':'failure';
  const next=won?E.settle(s):E.archiveFailure(s);
  assert.ok(next,id);assert.ok(E.validJournal(next),JSON.stringify(next.journal));
  assert.equal(won?E.settle(s):E.archiveFailure(s),null);
  return next;
}
function missionTitles(p){return E.journalDossiers(p).map(d=>d.id);}
function entries(p){return E.fieldCodex(p).map(e=>e.id);}

test('new saves reveal only the opening dossier and reference; no future briefing or debrief',()=>{
  const p=E.newProfile();
  assert.equal(p.journal,undefined);assert.ok(E.validJournal(p));
  assert.deepEqual(missionTitles(p),['rescue']);assert.deepEqual(entries(p),['lower-section']);
  const dossier=E.journalDossiers(p)[0];
  assert.equal(dossier.briefing,E.episodes.rescue.briefing);
  assert.equal(dossier.debrief,undefined);
  assert.deepEqual(E.journalMilestones(p),[{title:'First rescue',done:0,total:1}]);
  const updated=settle(p);
  assert.equal(p.journal,undefined);
  const rescue=E.journalDossiers(updated).find(d=>d.id==='rescue');
  assert.equal(rescue.debrief,E.episodes.rescue.debrief);
  assert.ok(missionTitles(updated).includes('service'));
  assert.ok(!missionTitles(updated).includes('annexcommander'));
  assert.ok(entries(updated).includes('field-command'));
  assert.ok(!entries(updated).includes('authority'));
  assert.equal(E.journalMilestones(updated)[0].done,1);
});

test('chronological journal tracks win, failure, difficulty and first clear across distinct missions exactly once',()=>{
  let p=E.newProfile();
  p=settle(p,'rescue',false);
  p=settle(p,'rescue',true);
  p=settle(p,'service',false,'commander');
  p=settle(p,'field-supply-standard',true);
  assert.deepEqual(p.journal.entries.map(e=>[e.n,e.mission,e.won,e.firstClear,e.difficulty]),[
    [4,'field-supply-standard',true,true,'agent'],[3,'service',false,false,'commander'],
    [2,'rescue',true,true,'agent'],[1,'rescue',false,false,'agent']]);
  assert.deepEqual(p.runHistory.rescue.map(r=>r.journalSequence),[2,1]);
  assert.equal(p.runHistory.service[0].journalSequence,3);
  assert.equal(p.journal.total,4);assert.ok(E.validJournal(E.copy(p)));
  const s=E.startTraining(p,'counter','rook');
  s.phase='victory';assert.equal(E.settle(s),null);
  s.phase='failure';assert.equal(E.archiveFailure(s),null);
  assert.equal(p.journal.total,4);
  const unfinished=E.start(p,'service');
  assert.equal(E.settle(unfinished),null);assert.equal(E.archiveFailure(unfinished),null);
});

test('timeline retention is global and independent of the existing per-mission detail cap',()=>{
  let p=settle(E.newProfile());
  for(let i=0;i<E.journalLimit+3;i++)p=settle(p,i%2?'rescue':'service',false);
  assert.equal(p.journal.total,E.journalLimit+4);
  assert.equal(p.journal.entries.length,E.journalLimit);
  assert.equal(p.journal.entries.at(-1).n,5);
  assert.equal(p.runHistory.rescue.length,E.archiveLimit);
  assert.equal(p.runHistory.service.length,E.archiveLimit);
  assert.ok(!p.journal.entries.slice(20).some(e=>p.runHistory[e.mission].some(r=>r.journalSequence===e.n)));
  assert.ok(E.validJournal(E.copy(p)));
  // A quiet mission's detailed archive can outlive its compact summary.
  p=settle(p,'field-supply-standard',true);
  const sequence=p.journal.total;
  for(let i=0;i<E.journalLimit;i++)p=settle(p,'rescue',false);
  assert.ok(!p.journal.entries.some(e=>e.n===sequence));
  assert.equal(p.runHistory['field-supply-standard'][0].journalSequence,sequence);
  assert.ok(E.validJournal(p));
});

test('legacy saves keep old archives and records unchanged without inferred chronology',()=>{
  let p=settle(E.newProfile());
  delete p.career;delete p.journal;delete p.runHistory.rescue[0].journalSequence;delete p.runHistory.rescue[0].combat;
  p=E.copy(p);
  const snapshot=E.copy(p);
  assert.ok(E.validCampaignProgression(p));
  assert.equal(E.updateRoster(p).journal,undefined);
  assert.deepEqual(p,snapshot);
  assert.ok(E.journalDossiers(p).find(d=>d.id==='rescue').cleared);
  const newer=settle(p,'service',false);
  assert.equal(newer.journal.total,1);
  assert.deepEqual(newer.runHistory.rescue,p.runHistory.rescue);
  assert.equal(newer.records.rescue.rounds,p.records.rescue.rounds);
});

test('directive, specialist patrol, challenge and gauntlet records preserve their exact context',()=>{
  let p=settle(E.newProfile());
  p=settle(p,'field-supply-standard');
  p=settle(p,'field-supply-standard',false,'agent','gridcontrol');
  p=settle(p,'field-supply-standard',false,'agent','','support');
  assert.equal(p.journal.entries[0].patrol,'support');
  assert.equal(p.journal.entries[1].directive,'gridcontrol');
  p=settle(p,'service');p=settle(p,'siege');
  p=settle(p,E.relayChallenge.id,false,'veteran');
  assert.equal(p.journal.entries[0].mission,E.relayChallenge.id);
  assert.equal(p.journal.entries[0].difficulty,'veteran');
  // Complete prerequisites for first linked tour, then register and settle its first leg.
  for(const leg of E.gauntlets.supplyline.legs)if(!p.records?.[leg.operation])p=settle(p,leg.operation);
  assert.ok(E.beginGauntlet(p,'supplyline'));
  const s=E.startGauntletLeg(p);assert.ok(s);s.phase='victory';p=E.settle(s);
  assert.ok(E.validJournal(p));
  assert.deepEqual(p.journal.entries[0].gauntlet,{id:'supplyline',leg:0,status:'advanced'});
  assert.equal(p.journal.entries[0].mission,E.gauntlets.supplyline.legs[0].operation);
});

test('only the chosen aftermath dossier appears; later circuits and lore unlock from established evidence',()=>{
  let p=E.newProfile();
  for(const id of ['rescue','service','siege','missing','blackout','lastlight','secondsignal','transfer','signalorigin','exchange','freightyard','northannex','annexcommander'])p=settle(p,id);
  assert.ok(entries(p).includes('authority'));assert.ok(!entries(p).includes('recovery'));
  assert.ok(!missionTitles(p).includes('civilevac'));assert.ok(!missionTitles(p).includes('ordertrace'));
  for(const [choice,route] of Object.entries(E.aftermathRoutes)){
    let branch=E.chooseAftermath(E.copy(p),choice);
    assert.ok(missionTitles(branch).includes(route.episode));
    assert.ok(!missionTitles(branch).includes(Object.values(E.aftermathRoutes).find(r=>r.episode!==route.episode).episode));
    assert.ok(!entries(branch).includes('recovery'));
    branch=settle(branch,route.episode);
    assert.ok(entries(branch).includes('recovery'));assert.ok(!entries(branch).includes('deepworks'));
    for(const id of E.recoveryEpisodes)branch=settle(branch,id);
    assert.ok(entries(branch).includes('deepworks'));assert.ok(!entries(branch).includes('glassline'));
    // Valid terminal snapshots for the first two trials; Iron Sentinel clear
    // gate is exercised by existing combat tests. Mark an established prior clear
    // on a legacy-like copy to verify milestone/dossier gating independently.
    branch.clears.deepworkssurvey=1;branch.clears.deepworksfoundry=1;branch.clears.deepworkssentinel=1;
    assert.ok(entries(branch).includes('glassline'));
    assert.ok(missionTitles(branch).includes('glasslinecache'));
    assert.ok(!missionTitles(branch).includes('glasslineexit'));
  }
});

test('rejects malformed, spoofed, oversized, mismatched and inaccessible journal records',()=>{
  let p=settle(E.newProfile());p=settle(p,'service',false);
  for(const mutate of [
    q=>q.journal.version=2,q=>q.journal.total=3,q=>q.journal.entries.reverse(),
    q=>q.journal.entries[0].n=1,q=>q.journal.entries[0].mission='glasslineexit',
    q=>q.journal.entries[0].difficulty='anything',q=>q.journal.entries[0].standing=5,
    q=>q.journal.entries[0].rounds=0,q=>q.journal.entries[0].suppliesUsed=-1,
    q=>q.journal.entries[0].firstClear=true,q=>q.journal.entries[0].patrol='support',
    q=>q.journal.entries[0].directive='gridcontrol',q=>q.journal.entries[0].gauntlet={id:'supplyline',leg:0,status:'advanced'},
    q=>q.journal.entries[0].enemyAI=97,q=>q.journal.entries[0].extra='<img onerror=1>',
    q=>q.journal.entries[0].rounds=2,q=>q.runHistory.service[0].journalSequence=1,
    q=>q.runHistory.rescue[0].journalSequence=99,q=>delete q.journal,
    q=>q.journal.entries=Array(61).fill(q.journal.entries[0])
  ]){
    const q=E.copy(p);mutate(q);assert.equal(E.validJournal(q),false,mutate.toString());
    assert.equal(E.validCampaignProgression(q),false,mutate.toString());
  }
  // JSON property ordering is not semantically significant.
  const q=E.copy(p);q.journal.entries[0]=Object.fromEntries(Object.entries(q.journal.entries[0]).reverse());
  assert.ok(E.validJournal(q));
});

test('a corrupted browser-local optional journal is isolated instead of destroying gameplay settlement',()=>{
  let p=settle(E.newProfile());p.journal.version=999;
  const s=E.start(p,'service');s.phase='failure';const next=E.archiveFailure(s);
  assert.ok(next);assert.equal(next.journal.version,999);assert.equal(next.runHistory.service.length,1);
  assert.equal(next.runHistory.service[0].journalSequence,undefined);
  assert.equal(E.validJournal(next),false);
});
