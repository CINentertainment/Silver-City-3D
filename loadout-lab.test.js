"use strict";
const assert=require('node:assert/strict'),test=require('node:test'),E=require('./engine');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const planOf=(p,episode='rescue',difficulty='agent')=>E.captureLab(p,episode,difficulty);
function mature(){
  const p=E.newProfile();p.clears={rescue:1};p.units.rook.level=5;p.units.rook.progress={Sword:4,Gun:4};
  p.units.rook.gearOwned=['reinforced-vest','targeting-lens','scout-harness'];p.units.rook.gearRefined=['reinforced-vest'];
  p.units.rook.gear={armor:'reinforced-vest'};p.units.rook.unlocked.push('Rescue Bond');
  p.bonds={'iven|rook':3};p.units.rook.items=['Medkit','Antidote','Relay Patch'];p.units.iven.items=['Dressing'];
  return p;
}
test('experimental stats equal neutral actual field stats including support, bond, tiers and refinements',()=>{
  const p=mature(),original=E.copy(p),draft=planOf(p);draft.support='mira';draft.units.rook.branch='Gun';draft.units.rook.tier=3;
  draft.units.rook.specialization='marksman';draft.units.rook.gear.module='targeting-lens';draft.units.rook.traits=['Rescue Bond','Keen Eye'];
  draft.units.rook.skills=['Flare Shot'];delete draft.units.tarn;
  const r=E.labAssessment(p,draft);assert.ok(r.ready);assert.deepEqual(p,original);
  assert.equal(r.before.rows.length,4);assert.equal(r.proposed.rows.length,3);
  const projected=r.proposed.rows.find(row=>row.id==='rook');
  const applied=E.applyLabPlan(p,draft);assert.ok(applied);assert.deepEqual(p,original);
  const state=E.start(applied,'rescue');assert.ok(state);
  const actual=state.units.find(u=>u.id==='rook');
  assert.equal(projected.hp,actual.maxHP);assert.deepEqual(projected.range,E.stats({...actual,x:-1,y:-1}).range);
  for(const key of ['attack','defense','speed','dex','move','hit','avo','crit'])assert.equal(projected[key],E.stats({...actual,x:-1,y:-1})[key],key);
  assert.equal(projected.technique,E.branchTechniques.Gun);assert.equal(projected.bondHP,1);
  assert.equal(projected.supportHP,4);assert.equal(projected.capacity,5);
  assert.deepEqual(projected.skills,['Flare Shot']);assert.equal(r.proposed.totals.medical,1);assert.equal(r.proposed.totals.cleanse,2);
  assert.equal(applied.units.rook.tier,3);assert.equal(applied.units.rook.specialization,'marksman');assert.deepEqual(applied.units.rook.traits,['Rescue Bond','Keen Eye']);
  for(const key of ['stock','credits','styleTokens','alloy','bonds','clears','contracts','honors','supports','cosmeticsOwned','gauntletRecords'])assert.deepEqual(applied[key],p[key]);
  for(const id of Object.keys(p.units))for(const key of ['items','level','promotion','progress','gearOwned','gearRefined','unlocked','cosmetics','looks'])assert.deepEqual(applied.units[id][key],p.units[id][key],id+' '+key);
});
test('malformed, locked, unowned, over-limit and injected fields cannot become a plan or apply',()=>{
  const p=E.newProfile(),initial=planOf(p);
  const invalid=[
    d=>d.version='1',d=>d.extra='__proto__',d=>d.difficulty='bogus',d=>d.episode='constructor',
    d=>d.units.rook.branch='Railgun',d=>d.units.rook.tier=3,d=>d.units.rook.tier='1',
    d=>d.units.rook.gear.armor='reinforced-vest',d=>d.units.rook.gear.module='reinforced-vest',
    d=>d.units.rook.specialization='marksman',d=>d.units.rook.skills=['Cinder Cut','Cinder Cut'],
    d=>d.units.rook.skills=['Field Mend'],d=>d.units.rook.traits=['Rescue Bond'],d=>d.units.rook.traits=['Quick Step','Steady Hand','Keen Eye'],
    d=>d.units.rook.items=['Medkit'],d=>d.units.fake=d.units.rook,d=>d.credits=100000,
    d=>d.units.rook.gear=null,d=>d.units.rook.traits=null,d=>d.units.rook.specialization=null
  ];
  for(const mutate of invalid){const d=E.copy(initial);mutate(d);assert.equal(E.validLabPlan(p,d),false,JSON.stringify(d));assert.equal(E.labAssessment(p,d),null);assert.equal(E.applyLabPlan(p,d),null);assert.equal(E.saveLabPlan(p,'1',d),null);}
  const empty=E.copy(initial);empty.units={};assert.equal(E.validLabPlan(p,empty),false);assert.equal(E.labAssessment(p,empty).ready,false);
  assert.equal(E.saveLabPlan(p,'4',initial),null);
  assert.deepEqual(planOf(p),initial);
});
test('mission availability, difficulty context, expedition, carry limits and gauntlet guard are live checks',()=>{
  const p=mature(),draft=planOf(p);p.units.rook.items=['Medkit','Medkit','Medkit','Dressing','Antidote','Relay Patch'];
  draft.support='mira';
  assert.match(E.labAssessment(p,draft).proposed.blockers.join(' '),/capacity/);assert.equal(E.applyLabPlan(p,draft),null);
  delete draft.units.rook;assert.ok(E.labAssessment(p,draft).ready);assert.match(E.labAssessment(p,draft).proposed.advisories.join(' '),/Reserve over carry limit/);
  const next=E.copy(draft);next.episode=E.glasslineEpisodes[0];assert.match(E.labAssessment(p,next).proposed.blockers.join(' '),/locked/);
  const easy=E.copy(draft);easy.difficulty='recruit';const hard=E.copy(draft);hard.difficulty='commander';
  assert.ok(E.labAssessment(p,hard).proposed.enemyHP>E.labAssessment(p,easy).proposed.enemyHP);
  p.expedition={remaining:1,team:['iven']};assert.match(E.labAssessment(p,draft).proposed.blockers.join(' '),/expedition/);assert.equal(E.applyLabPlan(p,draft),null);
  delete p.expedition;p.gauntletRun={id:'synthetic'};assert.match(E.labAssessment(p,draft).proposed.blockers.join(' '),/Gauntlet/);assert.equal(E.applyLabPlan(p,draft),null);
});
test('three independently saved plans, independent restore, strict optional schema and legacy compatibility',()=>{
  let p=mature();const original=E.copy(p),draft=planOf(p);draft.units.rook.branch='Gun';draft.units.rook.tier=2;
  for(const slot of E.labSlots){const old=E.copy(p);p=E.saveLabPlan(p,slot,draft);assert.ok(p);assert.deepEqual(old.units,p.units);}
  assert.ok(E.validLab(p));assert.ok(E.validCampaignProgression(p));assert.equal(p.loadoutLab.plans['1'].units.rook.branch,'Gun');
  draft.units.rook.branch='Sword';assert.equal(p.loadoutLab.plans['1'].units.rook.branch,'Gun');
  const damaged=E.copy(p);damaged.loadoutLab.plans['4']=draft;assert.equal(E.validLab(damaged),false);
  damaged.loadoutLab=E.copy(p.loadoutLab);damaged.loadoutLab.version=2;assert.equal(E.validLab(damaged),false);
  const deleted=E.deleteLabPlan(p,'2');assert.ok(deleted);assert.equal(Object.keys(deleted.loadoutLab.plans).length,2);
  assert.deepEqual(p.loadoutLab.plans['1'],deleted.loadoutLab.plans['1']);
  delete p.loadoutLab;assert.deepEqual(p,original);assert.ok(E.validLab(p));
});
test('saved plans persist through real battle snapshot and failed settlement without changing legacy state',()=>{
  const p=E.newProfile(),draft=planOf(p);draft.units.rook.branch='Gun';
  const saved=E.saveLabPlan(p,'1',draft),a=E.start(p),b=E.start(saved);
  assert.ok(a&&b);assert.deepEqual(b.snapshot.loadoutLab,saved.loadoutLab);
  for(let n=0;n<400&&a.phase==='battle';n++){
    assert.equal(a.phase,b.phase);
    if(E.active(a).side==='enemy'){E.enemyTurn(a,()=>.5);E.enemyTurn(b,()=>.5);}
    else {E.guard(a);E.guard(b);E.finishTurn(a);E.finishTurn(b);}
    const aa=E.copy(a),bb=E.copy(b);delete bb.snapshot.loadoutLab;assert.deepEqual(bb,aa);
  }
  assert.notEqual(a.phase,'battle');const finish=s=>s.phase==='victory'?E.settle(s):E.archiveFailure(s);
  const old=finish(a),updated=finish(b);assert.deepEqual(updated.loadoutLab,saved.loadoutLab);delete updated.loadoutLab;assert.deepEqual(updated,old);
});

const saveKey='silver-city-rescue-v1';
function openGame(file,storage=new Map(),fail={value:false}){
  const handlers={},panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(key,handler)=>handlers[key]=handler};
  const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},
    location:{protocol:'file:'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>{if(fail.value)throw Error('no storage');storage.set(k,v);}},
    setTimeout:()=>1,clearTimeout:()=>{}});
  const run=code=>vm.runInContext(code,ctx);
  for(const [,script] of fs.readFileSync(path.join(__dirname,file),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
  function click(action,value='',unsafe=false){
    if(!unsafe){const tag=[...panel.innerHTML.matchAll(/<button[^>]*>/g)].find(([t])=>t.includes('data-action="'+action+'"')&&t.includes('data-value="'+value+'"'));
      assert.ok(tag&&!tag[0].includes(' disabled'),action+' '+value);}
    handlers.click({target:{closest:()=>({dataset:{action,value}})}});
  }
  function change(operation,value,id,checked){handlers.change({target:{dataset:{change:operation,id},value,checked}});}
  return {panel,run,click,change,storage,fail,checkpoint:()=>JSON.parse(storage.get(saveKey))};
}
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' lab edits ephemeral, save/load separate, reviewed apply and backup round-trip',()=>{
    let g=openGame(file);g.click('menu','lab');assert.match(g.panel.innerHTML,/Tactical Loadout &amp; Squad Readiness Lab/);
    assert.match(g.panel.innerHTML,/Active squad/);assert.match(g.panel.innerHTML,/Experimental squad/);
    g.change('lab-branch','Gun','rook');g.change('lab-trait','Quick Step','rook',true);g.change('lab-support','mira');
    assert.equal(g.run('profile.units.rook.branch'),'Sword');assert.equal(g.run('labDraft.units.rook.branch'),'Gun');
    assert.equal(g.storage.get(saveKey),undefined);
    g.click('lab-store','1');let saved=g.checkpoint();assert.equal(saved.units.rook.branch,'Sword');assert.equal(saved.loadoutLab.plans['1'].units.rook.branch,'Gun');
    g.click('lab-reset');assert.equal(g.run('labDraft.units.rook.branch'),'Sword');g.click('lab-load','1');
    g.click('lab-review');assert.match(g.panel.innerHTML,/Confirm exact experimental loadout/);
    g.change('lab-branch','Daggers','rook');assert.doesNotMatch(g.panel.innerHTML,/Confirm exact experimental loadout/);
    g.click('lab-confirm','',true);assert.equal(g.run('profile.units.rook.branch'),'Sword');
    g.click('lab-load','1');g.click('lab-review');g.click('lab-confirm');
    saved=g.checkpoint();assert.equal(saved.units.rook.branch,'Gun');assert.ok(saved.units.rook.traits.includes('Quick Step'));assert.equal(saved.support,'mira');
    assert.equal(g.run('readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile})).loadoutLab.plans["1"].units.rook.branch'),'Gun');
    g=openGame(file,g.storage);g.click('menu','lab');assert.match(g.panel.innerHTML,/Plan 1/);g.click('lab-load','1');
    assert.equal(g.run('labDraft.units.rook.branch'),'Gun');
    g.click('lab-delete','1');assert.equal(Object.keys(g.checkpoint().loadoutLab.plans).length,0);
  });
  test(file+' invalid choices, storage failure, mission lock and active battle actions cannot mutate campaign',()=>{
    const g=openGame(file);g.click('menu','lab');
    g.change('lab-tier','3','rook');assert.equal(g.run('labDraft.units.rook.tier'),1);
    g.change('lab-gear-armor','reinforced-vest','rook');assert.equal(g.run('labDraft.units.rook.gear.armor'),undefined);
    g.change('lab-branch','Gun','rook');g.click('lab-review');g.fail.value=true;g.click('lab-confirm');
    assert.equal(g.run('profile.units.rook.branch'),'Sword');assert.match(g.panel.innerHTML,/Loadout not applied/);
    g.click('lab-store','1');assert.equal(g.run('profile.loadoutLab'),undefined);g.fail.value=false;
    g.click('menu','campaign');g.click('deploy');g.click('lab-confirm','',true);g.change('lab-branch','Gun','rook');
    assert.equal(g.run('state.snapshot.units.rook.branch'),'Sword');
    assert.throws(()=>g.run('readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile:{...profile,loadoutLab:{version:2,plans:{}}}}))'),/Invalid save data/);
  });
}
