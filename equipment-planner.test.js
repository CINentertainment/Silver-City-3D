'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const key='silver-city-rescue-v1';
function prepared(){
  const p=E.newProfile();p.credits=2000;p.alloy=12;p.clears={rescue:1,service:1,siege:1};p.wins=1;E.updateRoster(p);
  for(const u of Object.values(p.units)){u.level=5;u.progress={[u.branch]:4};}
  assert.ok(E.placeFacility(p,'workshop',0));assert.ok(E.upgradeFacility(p,'workshop'));
  p.units.iven.deployed=false;return p;
}
function planFor(p){
  const d=E.equipmentDraft(p);d.targets.rook.armor={gear:'reinforced-vest',refine:true};d.targets.rook.module={gear:'targeting-lens',refine:true};
  d.targets.iven.armor={gear:'scout-harness',refine:false};return d;
}
function apply(p,d){
  const r=E.equipmentPreview(p,d);assert.ok(r?.ready,JSON.stringify(r?.blockers));const n=E.applyEquipmentPlan(p,d,r.signature);assert.ok(n);return n;
}
test('exact multi-recruit costs, actual ordinary transactions and field stat parity; source remains untouched',()=>{
  let p=prepared();p=E.editCommandObjective(p,'gear:rook:reinforced-vest','short');
  const before=E.copy(p),d=planFor(p),r=E.equipmentPreview(p,d);
  assert.equal(r.credits,215);assert.equal(r.alloy,4);assert.equal(r.purchases,3);assert.equal(r.refinements,2);assert.equal(r.swaps,3);assert.deepEqual(p,before);
  const manual=E.copy(p);
  assert.ok(E.purchaseGear(manual,'rook','reinforced-vest'));assert.ok(E.refineGear(manual,'rook','reinforced-vest'));
  assert.ok(E.purchaseGear(manual,'rook','targeting-lens'));assert.ok(E.refineGear(manual,'rook','targeting-lens'));
  assert.ok(E.purchaseGear(manual,'iven','scout-harness'));
  const next=apply(p,d);assert.deepEqual(next,manual);assert.deepEqual(p,before);assert.equal(next.units.iven.deployed,false);
  const actual=E.start(next,'rescue').units.find(u=>u.id==='rook'),s=E.stats({...actual,x:-1,y:-1}),row=r.rows.find(x=>x.id==='rook');
  assert.equal(row.after.hp,actual.maxHP);
  for(const k of ['attack','defense','speed','move','hit','avo'])assert.equal(row.after[k],s[k],k);
  assert.ok(E.validCampaignProgression(next));assert.deepEqual(next.commandObjectives,p.commandObjectives);
});
test('free owned swaps and removing gear retain inventory and refinements; ownership stays personal',()=>{
  const p=prepared();assert.ok(E.purchaseGear(p,'rook','reinforced-vest'));assert.ok(E.refineGear(p,'rook','reinforced-vest'));assert.ok(E.purchaseGear(p,'rook','scout-harness'));
  const d=E.equipmentDraft(p);d.targets.rook.armor={gear:'reinforced-vest',refine:false};let r=E.equipmentPreview(p,d);assert.equal(r.credits,0);assert.equal(r.alloy,0);
  const next=apply(p,d);assert.deepEqual(next.units.rook.gearOwned,p.units.rook.gearOwned);assert.deepEqual(next.units.rook.gearRefined,p.units.rook.gearRefined);
  const empty=E.equipmentDraft(next);empty.targets.rook.armor.gear='';const removed=apply(next,empty);
  assert.deepEqual(removed.units.rook.gear,{});assert.deepEqual(removed.units.rook.gearRefined,['reinforced-vest']);
  const other=E.equipmentDraft(removed);other.targets.iven.armor.gear='reinforced-vest';assert.equal(E.equipmentPreview(removed,other).credits,45);
});
test('locked recruit level, workshop, repeated refinement, expedition and active gauntlet block entire transaction',()=>{
  const p=E.newProfile(),d=planFor(p),before=E.copy(p);let r=E.equipmentPreview(p,d);
  assert.equal(r.ready,false);assert.match(r.blockers.join(),/recruit level 2/);assert.match(r.blockers.join(),/Workshop level 2/);assert.equal(r.rows[0].after,null);
  assert.equal(E.applyEquipmentPlan(p,d,r.signature),null);assert.deepEqual(p,before);
  const n=prepared();assert.ok(E.purchaseGear(n,'rook','reinforced-vest'));assert.ok(E.refineGear(n,'rook','reinforced-vest'));
  r=E.equipmentPreview(n,planFor(n));assert.match(r.blockers.join(),/already refined/);
  const away=prepared();assert.ok(E.sendExpedition(away,'freight',['iven'],()=>.9));
  r=E.equipmentPreview(away,planFor(away));assert.match(r.blockers.join(),/away on an expedition/);assert.equal(E.applyEquipmentPlan(away,planFor(away),r.signature),null);
  const ready=prepared(),plan=planFor(ready);ready.gauntletRun={id:'supplyline'};r=E.equipmentPreview(ready,plan);assert.match(r.blockers.join(),/registered Gauntlet/);
  delete ready.gauntletRun;ready.suspended={battle:{}};r=E.equipmentPreview(ready,plan);assert.match(r.blockers.join(),/suspended battle/);
});
test('resource caps, exact affordability, no-op and stale review are atomic',()=>{
  const p=prepared(),d=planFor(p);d.creditsBudget=214;d.alloyBudget=3;let r=E.equipmentPreview(p,d);
  assert.match(r.blockers.join(),/Credit budget exceeded by 1/);assert.match(r.blockers.join(),/Field Alloy budget exceeded by 1/);
  d.creditsBudget=215;d.alloyBudget=4;p.credits=214;p.alloy=3;r=E.equipmentPreview(p,d);
  assert.match(r.blockers.join(),/Insufficient Credits/);assert.match(r.blockers.join(),/Insufficient Field Alloy/);
  p.credits=215;p.alloy=4;r=E.equipmentPreview(p,d);assert.equal(r.ready,true);
  assert.equal(E.applyEquipmentPlan(p,d,null),null);const next=apply(p,d);assert.equal(next.credits,0);assert.equal(next.alloy,0);
  assert.equal(E.applyEquipmentPlan(next,d,r.signature),null);
  const noop=E.equipmentDraft(next);assert.equal(E.equipmentPreview(next,noop).ready,false);
  for(const mutate of [n=>n.credits++,n=>n.alloy++,n=>n.units.rook.level--,n=>n.camp.facilities.workshop.level=1,n=>n.units.iven.deployed=true,n=>n.units.rook.gearOwned=['scout-harness']]){
    const n=E.copy(p);mutate(n);const before=E.copy(n);assert.equal(E.applyEquipmentPlan(n,d,r.signature),null);assert.deepEqual(n,before);
  }
  const changed=E.copy(d);changed.targets.rook.module.refine=false;assert.equal(E.applyEquipmentPlan(p,changed,r.signature),null);
});
test('strict draft and slot whitelist reject malformed and injected requests',()=>{
  const p=prepared(),d=planFor(p);
  for(const mutate of [x=>x.extra=true,x=>x.creditsBudget='200',x=>x.alloyBudget=-1,x=>x.creditsBudget=Infinity,x=>delete x.targets.rook,x=>x.targets.fake=x.targets.rook,
    x=>x.targets.rook.armor.gear='targeting-lens',x=>x.targets.rook.module.gear='__proto__',x=>x.targets.rook.module.gear='constructor',
    x=>x.targets.rook.armor.refine=1,x=>x.targets.rook.armor={gear:'',refine:true},x=>x.targets.rook.armor.extra=123,x=>x.targets.rook.extra={}]) {
    const n=E.copy(d);mutate(n);assert.equal(E.equipmentPreview(p,n),null);assert.equal(E.applyEquipmentPlan(p,n,'fake'),null);
  }
  const corrupt=E.copy(p);corrupt.units.rook.gearOwned=['not-real'];assert.equal(E.equipmentPreview(corrupt,d),null);
});
test('200 seeded valid roster plans match individual APIs and preserve all unrelated state',()=>{
  let seed=58065;const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let i=0;i<200;i++){
    const p=prepared();p.credits=50000;p.alloy=100;const roster=E.roster(p);
    for(const u of roster)for(const slot of E.gearSlots){
      const ids=Object.keys(E.gearCatalog).filter(id=>E.gearCatalog[id].slot===slot);
      if(rnd(2))assert.ok(E.purchaseGear(p,u.id,ids[rnd(ids.length)]));
    }
    const d=E.equipmentDraft(p);for(const u of roster)for(const slot of E.gearSlots){
      const ids=Object.keys(E.gearCatalog).filter(id=>E.gearCatalog[id].slot===slot),gear=['',...ids][rnd(ids.length+1)];
      d.targets[u.id][slot]={gear,refine:!!gear&&rnd(3)===0};
    }
    const before=E.copy(p),r=E.equipmentPreview(p,d);if(!r.operations.length){assert.equal(r.ready,false);continue;}
    assert.ok(r.ready,JSON.stringify(r.blockers));const manual=E.copy(p);
    for(const op of r.operations){if(op.buy)assert.ok(E.purchaseGear(manual,op.id,op.gear));else if(op.swap)assert.ok(E.equipGear(manual,op.id,op.slot,op.gear));if(op.refine)assert.ok(E.refineGear(manual,op.id,op.gear));}
    const next=apply(p,d);assert.deepEqual(next,manual);assert.deepEqual(before,p);
    assert.equal(p.credits-next.credits,r.credits);assert.equal(p.alloy-next.alloy,r.alloy);assert.ok(E.validCampaignProgression(next));
  }
});
function open(file,storage=new Map(),cloud=false){
 const hooks={},panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};let fail=false,cloudHooks;
 const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},location:{protocol:'file:'},
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>{if(fail)throw Error('disk unavailable');storage.set(k,v);}},setTimeout:()=>1,clearTimeout:()=>{}});
 const run=code=>vm.runInContext(code,ctx);
 for(const [,script] of fs.readFileSync(path.join(__dirname,file),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
  if(cloud&&script.includes('const buildNumber ='))ctx.SilverCloud={read:()=>storage.get(key),save:v=>{if(fail)throw Error('disk unavailable');storage.set(key,v);},start:h=>cloudHooks=h};
  run(script);
 }
 function click(action,value='',unsafe=false){
  if(!unsafe){const tag=[...panel.innerHTML.matchAll(/<button[^>]*>/g)].find(([t])=>t.includes('data-action="'+action+'"')&&t.includes('data-value="'+value+'"'));assert.ok(tag&&!tag[0].includes(' disabled'),action+' '+value);}
  hooks.click({target:{closest:()=>({dataset:{action,value}})}});
 }
 const change=(operation,value,attrs={},checked=false)=>hooks.change({target:{dataset:{change:operation,...attrs},value,checked}});
 return {panel,run,click,change,storage,fail:v=>fail=v,cloudHooks};
}
function edit(g){
  g.change('equipment-target','reinforced-vest',{id:'rook',slot:'armor'});
  g.change('equipment-refine','',{id:'rook',slot:'armor'},true);
  g.change('equipment-target','targeting-lens',{id:'rook',slot:'module'});
  g.change('equipment-refine','',{id:'rook',slot:'module'},true);
  g.change('equipment-target','scout-harness',{id:'iven',slot:'armor'});
}
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' contextual planner, review/cancel, exact single application, failed save rollback and conventional backup',()=>{
    const p=prepared(),storage=new Map([[key,JSON.stringify(p)]]),g=open(file,storage);
    g.click('menu','campaign');g.click('equipment-open');assert.match(g.panel.innerHTML,/Return to Campaign/);assert.match(g.panel.innerHTML,/Neutral individual stats/);assert.match(g.panel.innerHTML,/Reserve/);
    edit(g);assert.deepEqual(JSON.parse(storage.get(key)),p);g.click('equipment-review');assert.match(g.panel.innerHTML,/Spend exactly <strong>215 Credits and 4 Field Alloy/);
    g.click('equipment-cancel');assert.deepEqual(JSON.parse(storage.get(key)),p);
    g.click('equipment-review');g.fail(true);g.click('equipment-confirm');assert.match(g.panel.innerHTML,/No equipment transaction was applied/);assert.deepEqual(JSON.parse(storage.get(key)),p);
    assert.equal(g.run('profile.credits'),p.credits);g.fail(false);g.click('equipment-confirm');
    const n=JSON.parse(storage.get(key));assert.equal(n.credits,p.credits-215);assert.equal(n.alloy,p.alloy-4);assert.deepEqual(n.units.rook.gearRefined,['reinforced-vest','targeting-lens']);
    assert.equal(n.units.iven.gear.armor,'scout-harness');assert.equal(g.run('state'),null);g.click('equipment-confirm','',true);assert.deepEqual(JSON.parse(storage.get(key)),n);
    g.click('equipment-back');assert.match(g.panel.innerHTML,/Campaign readiness/);
    const h=open(file,storage);h.click('menu','equipment');assert.match(h.panel.innerHTML,/Already refined/);
    h.run('globalThis.backupText='+JSON.stringify(JSON.stringify({format:'silver-city-3d-save',version:1,profile:n})));assert.deepEqual(JSON.parse(h.run('JSON.stringify(readBackup(backupText))')),n);
  });
  test(file+' stale review, malformed controls, navigation reset and suspension protection',()=>{
    const p=prepared(),storage=new Map([[key,JSON.stringify(p)]]),g=open(file,storage);
    g.click('menu','equipment');edit(g);g.click('equipment-review');g.run('profile.alloy--;render()');assert.match(g.panel.innerHTML,/Equipment, resources or draft changed/);
    g.click('equipment-confirm','',true);assert.deepEqual(JSON.parse(storage.get(key)),p);
    g.change('equipment-credits','bad');assert.match(g.panel.innerHTML,/whole, nonnegative/);
    g.change('equipment-target','constructor',{id:'rook',slot:'armor'});assert.equal(g.run('equipmentPlan.targets.rook.armor.gear'),'reinforced-vest');
    g.click('menu','home');g.click('menu','equipment');assert.equal(g.run('equipmentPlan.targets.rook.armor.gear'),'');
    g.click('menu','campaign');g.click('deploy');g.click('suspend-battle');assert.match(g.panel.innerHTML,/Suspended battle/);const before=storage.get(key);
    g.click('equipment-open','',true);g.click('equipment-confirm','',true);assert.equal(storage.get(key),before);
  });
}
test('web account adapter accepts ordinary gear save and subsequent suspended checkpoint',()=>{
  const p=prepared(),storage=new Map([[key,JSON.stringify(p)]]),g=open('web/silver-city/play/index.html',storage,true);
  g.click('menu','equipment');edit(g);g.click('equipment-review');g.click('equipment-confirm');
  g.cloudHooks.validate(storage.get(key));g.click('menu','campaign');g.click('deploy');g.click('suspend-battle');g.cloudHooks.validate(storage.get(key));
  assert.deepEqual(JSON.parse(storage.get(key)).suspended.battle.snapshot.units.rook.gearRefined,['reinforced-vest','targeting-lens']);
});
test('untouched expedition and custom-tour records survive feasible equipment changes to other recruits',()=>{
  let p=prepared();assert.ok(E.sendExpedition(p,'freight',['iven'],()=>.9));
  p=E.registerFieldTour(p,['field-supply-standard','field-sweep-standard']);assert.ok(p);
  const d=E.equipmentDraft(p);d.targets.rook.armor={gear:'reinforced-vest',refine:true};
  const n=apply(p,d);assert.deepEqual(n.units.iven,p.units.iven);assert.deepEqual(n.expedition,p.expedition);assert.deepEqual(n.fieldTour,p.fieldTour);
  assert.ok(E.validCampaignProgression(n));const battle=E.startFieldTourLeg(n);assert.ok(battle);assert.ok(E.validTacticalState(battle));
  assert.equal(battle.snapshot.units.rook.gear.armor,'reinforced-vest');assert.deepEqual(battle.snapshot.units.rook.gearRefined,['reinforced-vest']);
});
