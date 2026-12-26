'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const key='silver-city-rescue-v1';
const goal=(p,k)=>E.commandObjective(p,k);
const pin=(p,k,priority='short')=>{const n=E.editCommandObjective(p,k,priority);assert.ok(n);return n;};
const clear=(p,id='rescue',difficulty='agent')=>{const b=E.start(p,id,undefined,difficulty);assert.ok(b);b.phase='victory';const n=E.settle(b);assert.ok(n);return n;};
const pack=(p)=>JSON.stringify({version:1,format:'silver-city-3d-save',profile:p});
const stripped=p=>{const n=E.copy(p);delete n.commandObjectives;return n;};

test('optional bounded, unique stable pins, upgrade/downgrade priority, no campaign mutation',()=>{
 const initial=E.newProfile();let p=initial;
 assert.ok(E.validCommandObjectives(p));assert.ok(E.validCampaignProgression(p));assert.equal(p.commandObjectives,undefined);
 const keys=E.objectiveKeys(p);
 for(const k of keys.slice(0,E.objectiveLimit))p=pin(p,k);
 assert.equal(p.commandObjectives.pins.length,12);
 assert.deepEqual(stripped(p),initial);assert.equal(initial.commandObjectives,undefined);
 assert.equal(E.editCommandObjective(p,keys[12],'long'),null);
 assert.equal(E.editCommandObjective(p,keys[0],'short'),p);
 const changed=pin(p,keys[0],'long');assert.equal(p.commandObjectives.pins[0].priority,'short');
 assert.equal(changed.commandObjectives.pins[0].priority,'long');
 const removed=pin(changed,keys[0],null);assert.equal(removed.commandObjectives.pins.length,11);
 assert.deepEqual(stripped(removed),initial);assert.ok(E.validCampaignProgression(removed));
 assert.equal(E.editCommandObjective(removed,'__proto__','short'),null);
 assert.equal(E.editCommandObjective(removed,keys[0],'bad'),null);
});
test('reject malformed, forged, duplicate, hidden branch and unrelated recruit pin metadata',()=>{
 const p=E.newProfile(),good={version:1,pins:[{key:'clear:rescue',priority:'short'}]};
 for(const bad of [null,{},[],{...good,version:2},{...good,extra:1},{...good,pins:null},
   {...good,pins:[...good.pins,...good.pins]},{...good,pins:Array(13).fill(good.pins[0])},
   ...['clear:civilevac','clear:ordertrace','clear:echoes','clear:glasslineexit','level:vey:5','mastery:rook:Hammer','gear:rook:missing','level:rook:99','__proto__','clear:rescue:extra'].map(key=>({...good,pins:[{key,priority:'short'}]})),
   {...good,pins:[{key:'clear:rescue',priority:'urgent'}]},{...good,pins:[{...good.pins[0],progress:1}]}]){
   const n={...p,commandObjectives:bad};assert.equal(E.validCommandObjectives(n),false,JSON.stringify(bad));assert.equal(E.validCampaignProgression(n),false);
 }
 assert.ok(E.validCommandObjectives({...p,commandObjectives:good}));
 assert.equal(goal(p,'clear:ordertrace'),null);
 assert.ok(E.objectiveKeys(p).includes('aftermath'));
});
test('campaign and Field Operation prerequisites, real settlements, distinct difficulty mastery and no additional rewards',()=>{
 let p=pin(E.newProfile(),'clear:rescue');p=pin(p,'master:rescue','long');p=pin(p,'clear:service');p=pin(p,'operation:field-crossing-standard');
 assert.equal(goal(p,'clear:service').status,'blocked');assert.equal(goal(p,'clear:service').target.id,'rescue');
 assert.equal(goal(p,'operation:field-crossing-standard').target.id,'rescue');
 let ordinary=E.newProfile();
 for(const difficulty of ['agent','agent','recruit','veteran','commander']){
  p=clear(p,'rescue',difficulty);ordinary=clear(ordinary,'rescue',difficulty);
  assert.deepEqual(stripped(p),E.copy(ordinary));
 }
 assert.equal(goal(p,'clear:rescue').complete,true);assert.equal(goal(p,'master:rescue').complete,true);
 assert.equal(goal(p,'clear:service').status,'ready');assert.equal(goal(p,'clear:service').target.id,'service');
 assert.equal(goal(p,'operation:field-crossing-standard').target.id,'service');
 p=clear(p,'service');p=clear(p,'siege');
 assert.equal(goal(p,'operation:field-crossing-standard').target.menu,'operations');
 const variants=Object.values(E.operations).filter(o=>o.group==='crossing');
 for(const o of variants){const b=E.startOperation(p,o.id);b.phase='victory';p=E.settle(b);assert.ok(p);}
 assert.equal(goal(p,'operation:field-crossing-standard').complete,true);assert.ok(E.validCommandObjectives(p));
});
test('aftermath and gated arc objectives do not expose the unchosen branch',()=>{
 let p=E.newProfile();p.clears={};for(const id of ['rescue','service','siege','missing','blackout','lastlight','secondsignal','transfer','signalorigin','exchange','freightyard','northannex','annexcommander'])p.clears[id]=1;
 p=E.updateRoster(p);
 assert.equal(goal(p,'aftermath').target.menu,'yard');assert.equal(goal(p,'clear:civilevac'),null);
 p=E.chooseAftermath(p,'command');assert.equal(goal(p,'aftermath').target.id,'ordertrace');
 assert.ok(goal(p,'clear:ordertrace'));assert.equal(goal(p,'clear:civilevac'),null);
 p.clears.ordertrace=1;assert.equal(goal(p,'aftermath').complete,true);
 assert.equal(goal(p,'clear:recoveryflood').target.id,'recoveryroute');
 assert.equal(goal(p,'clear:deepworkssurvey'),null);
});
test('recruit level, branch-specific mastery, specialization and away status use live state',()=>{
 const p=E.newProfile(),u=p.units.rook;
 assert.equal(goal(p,'level:rook:5').complete,false);u.level=5;
 assert.equal(goal(p,'level:rook:5').complete,true);u.progress.Sword=3;u.progress.Gun=1;
 assert.equal(goal(p,'mastery:rook:Sword').complete,false);
 assert.equal(goal(p,'specialize:rook').status,'ready');assert.ok(E.setSpecialization(p,'rook','vanguard'));
 assert.equal(goal(p,'specialize:rook').complete,true);
 u.progress.Sword=4;assert.equal(goal(p,'mastery:rook:Sword').complete,true);assert.equal(u.tier,1);
 p.expedition={remaining:1,team:['rook'],route:'gallery'};
 assert.equal(goal(p,'level:rook:7').target.menu,'expeditions');
 assert.equal(goal(p,'gear:rook:reinforced-vest').status,'blocked');
});
test('equipment readiness reflects real cost, ownership, workshop and refinement without spending',()=>{
 const p=E.newProfile(),u=p.units.rook,k='gear:rook:reinforced-vest',r='refine:rook:reinforced-vest';
 u.level=5;p.credits=44;assert.equal(goal(p,k).status,'blocked');
 p.credits=45;const before=E.copy(p);assert.equal(goal(p,k).status,'ready');assert.equal(goal(p,k).complete,false);assert.deepEqual(p,before);
 assert.ok(E.purchaseGear(p,'rook','reinforced-vest'));assert.equal(goal(p,k).complete,true);assert.equal(p.credits,0);
 assert.equal(goal(p,r).status,'blocked');p.credits=1000;
 assert.ok(E.placeFacility(p,'workshop',0));assert.ok(E.upgradeFacility(p,'workshop'));p.credits=40;p.alloy=2;
 assert.equal(goal(p,r).status,'ready');assert.ok(E.refineGear(p,'rook','reinforced-vest'));
 assert.equal(goal(p,r).complete,true);assert.equal(p.alloy,0);assert.equal(p.credits,0);
});
test('supply readiness handles empty plans, shared stock, duplicate demand, capacity and changing coverage',()=>{
 const p=E.newProfile();assert.equal(goal(p,'supplies').complete,false);
 p.supplyPlan=E.captureSupplyPlan(p);assert.equal(goal(p,'supplies').complete,false);
 p.supplyPlan.rook=['Medkit','Medkit'];p.supplyPlan.iven=['Medkit','Medkit'];p.stock=['Medkit','Medkit','Medkit'];
 let before=E.copy(p),g=goal(p,'supplies');assert.equal(g.status,'blocked');assert.match(g.detail,/1 cannot be restocked/);assert.deepEqual(p,before);
 p.stock.push('Medkit');assert.equal(goal(p,'supplies').status,'ready');assert.equal(goal(p,'supplies').complete,false);
 E.restockSquad(p);assert.equal(goal(p,'supplies').complete,true);
 assert.ok(E.transfer(p,'rook','Medkit',true));assert.equal(goal(p,'supplies').complete,false);
 p.units.rook.items=['Dressing','Dressing','Dressing','Dressing','Dressing','Dressing'];assert.match(goal(p,'supplies').detail,/no free slots/);
});
test('all available objectives project finite, stable, read-only checks for early and expanded roster',()=>{
 let p=E.newProfile();
 for(const id of ['rescue','service','siege','missing'])p=clear(p,id);
 const original=structuredClone(p),keys=E.objectiveKeys(p);
 assert.equal(new Set(keys).size,keys.length);assert.ok(keys.includes('level:vey:5'));
 for(const k of keys){const g=goal(p,k);assert.ok(g.title&&g.detail&&g.target.menu,k);assert.ok(g.checks.every(c=>Number.isFinite(c.current)&&Number.isFinite(c.required)&&typeof c.met==='boolean'),k);}
 assert.deepEqual(p,original);
});
function openGame(file,storage=new Map(),cloud=false){
 const hooks={},panel={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,h)=>hooks[k]=h};
 let fail=false,cloudHooks;
 const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},
  location:{protocol:'file:'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>{if(fail)throw Error('disk unavailable');storage.set(k,v);}},setTimeout:()=>1,clearTimeout:()=>{}});
 const run=code=>vm.runInContext(code,ctx);
 for(const [,script] of fs.readFileSync(path.join(__dirname,file),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
  if(cloud&&script.includes('const buildNumber ='))ctx.SilverCloud={read:()=>storage.get(key),save:v=>{if(fail)throw Error('disk unavailable');storage.set(key,v);},start:h=>cloudHooks=h};
  run(script);
 }
 function click(action,value='',unsafe=false){
  if(!unsafe){const tag=[...panel.innerHTML.matchAll(/<button[^>]*>/g)].find(([t])=>t.includes('data-action="'+action+'"')&&t.includes('data-value="'+value+'"'));assert.ok(tag&&!tag[0].includes(' disabled'),action+' '+value);}
  hooks.click({target:{closest:()=>({dataset:{action,value}})}});
 }
 const change=(operation,value)=>hooks.change({target:{dataset:{change:operation},value}});
 return {panel,run,click,change,storage,fail:v=>fail=v,cloudHooks};
}
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' board filters, pagination, persistent pins, priority move and exact backup round trip',()=>{
  const p=E.newProfile(),storage=new Map([[key,JSON.stringify(p)]]),g=openGame(file,storage);
  assert.match(g.panel.innerHTML,/Command objectives/);
  g.click('menu','objectives');assert.match(g.panel.innerHTML,/Campaign Command Objectives/);
  g.click('objective-short','clear:rescue');let saved=JSON.parse(storage.get(key));assert.deepEqual(stripped(saved),p);
  assert.deepEqual(saved.commandObjectives.pins,[{key:'clear:rescue',priority:'short'}]);
  g.click('objective-priority','clear:rescue');assert.match(g.panel.innerHTML,/Long-term objectives/);
  g.change('objective-category','equipment');g.change('objective-recruit','iven');assert.match(g.panel.innerHTML,/Iven · Acquire Reinforced Vest/);
  g.click('objective-long','gear:iven:reinforced-vest');
  g.change('objective-category','campaign');g.click('objective-page','next');assert.match(g.panel.innerHTML,/Page 2 of/);
  g.change('objective-filter','complete');assert.match(g.panel.innerHTML,/No matching untracked objectives/);
  saved=JSON.parse(storage.get(key));
  const reloaded=openGame(file,storage);reloaded.click('menu','objectives');assert.match(reloaded.panel.innerHTML,/Iven · Acquire Reinforced Vest/);
  reloaded.run('globalThis.backupText='+JSON.stringify(pack(saved)));
  assert.deepEqual(JSON.parse(reloaded.run('JSON.stringify(readBackup(backupText))')),saved);
  reloaded.click('objective-remove','gear:iven:reinforced-vest');assert.equal(JSON.parse(storage.get(key)).commandObjectives.pins.length,1);
 });
 test(file+' exact navigation, confirmation and save failure isolation; disallow edits during battles',()=>{
  const p=E.newProfile(),g=openGame(file,new Map([[key,JSON.stringify(p)]]));
  g.click('menu','objectives');g.fail(true);g.click('objective-short','clear:rescue');
  assert.match(g.panel.innerHTML,/Could not save/);assert.equal(g.run('profile.commandObjectives'),undefined);
  g.fail(false);g.click('objective-short','clear:rescue');g.click('objective-open','clear:service');
  assert.equal(g.run('menu'),'campaign');assert.equal(g.run('episode'),'rescue');
  g.click('menu','objectives');g.change('objective-category','equipment');g.click('objective-open','gear:rook:reinforced-vest');
  assert.equal(g.run('menu'),'squad');assert.equal(g.run('profile.credits'),p.credits);
  g.click('objective-short','clear:service',true);assert.equal(g.run('profile.commandObjectives.pins.length'),1);
  g.run('state=E.start(profile); menu="objectives";render()');
  g.click('objective-short','clear:service',true);assert.equal(g.run('profile.commandObjectives.pins.length'),1);
  g.run('suspendBattle();render()');assert.match(g.panel.innerHTML,/Suspended battle/);
  g.click('objective-remove','clear:rescue',true);assert.equal(g.run('profile.commandObjectives.pins.length'),1);
  const reloaded=openGame(file,g.storage);assert.match(reloaded.panel.innerHTML,/Suspended battle/);
  assert.equal(reloaded.run('suspendedBattle.battle.snapshot.commandObjectives.pins[0].key'),'clear:rescue');
 });
 test(file+' invalid portable metadata rejected; invalid local board reset is explicit and transactional',()=>{
  const p=E.newProfile(),bad={...p,commandObjectives:{version:1,pins:[{key:'clear:__proto__',priority:'long'}]}},g=openGame(file,new Map([[key,JSON.stringify(bad)]]));
  g.click('menu','objectives');assert.match(g.panel.innerHTML,/Saved objective metadata is invalid/);
  g.run('globalThis.backupText='+JSON.stringify(pack(bad)));assert.throws(()=>g.run('readBackup(backupText)'),/Invalid save data/);
  g.click('objective-reset');g.click('objective-reset-cancel');assert.equal(g.run('profile.commandObjectives.pins.length'),1);
  g.click('objective-reset');g.fail(true);g.click('objective-reset-confirm');assert.match(g.panel.innerHTML,/Could not save/);
  g.fail(false);g.click('objective-reset');g.click('objective-reset-confirm');assert.deepEqual(JSON.parse(g.storage.get(key)),p);
 });
}
test('web cloud validation preserves valid pins and rejects mismatched suspended pin metadata',()=>{
 const p=pin(E.newProfile(),'clear:rescue'),g=openGame('web/silver-city/play/index.html',new Map([[key,JSON.stringify(p)]]),true);
 assert.ok(g.cloudHooks);assert.doesNotThrow(()=>g.cloudHooks.validate(JSON.stringify(p)));
 const battle=E.start(p);const suspended={version:1,battle};assert.doesNotThrow(()=>g.cloudHooks.validate(JSON.stringify({...p,suspended})));
 battle.snapshot.commandObjectives.pins[0].priority='long';assert.throws(()=>g.cloudHooks.validate(JSON.stringify({...p,suspended})),/checkpoint is invalid/);
});
