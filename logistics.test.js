'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const key='silver-city-rescue-v1';
const count=(list,item)=>list.filter(i=>i===item).length;
const total=(p,item)=>count(p.stock,item)+Object.values(p.units).reduce((n,u)=>n+count(u.items,item),0);
const prepared=()=>{const p=E.newProfile();p.clears={rescue:1,service:1,siege:1};p.wins=1;return E.updateRoster(p);};
const purchase=(p,plan)=>{const v=E.logisticsPreview(p,plan);assert.ok(v?.ready,JSON.stringify(v?.blockers));const n=E.applyLogisticsPlan(p,plan,v.signature);assert.ok(n);return n;};
function storePlan(p){
 const d=E.logisticsDraft(p,'empty');d.targets.rook=['Medkit','Medkit','Medkit','Medkit'];d.reserve.Medkit=1;d.procure=true;d.saveTargets=true;return d;
}
test('exact shared stock returns and competing duplicate targets precede procurement; preview is pure',()=>{
 const p=prepared();p.stock=['Medkit','Dressing','Relay Patch'];p.units.rook.items=['Medkit','Medkit','Dressing'];p.units.iven.items=['Medkit'];p.credits=100;
 const before=E.copy(p),d=E.logisticsDraft(p,'empty');d.targets.rook=['Dressing'];d.targets.iven=['Medkit','Medkit'];d.targets.nera=['Medkit','Medkit','Medkit'];d.reserve.Medkit=1;d.procure=true;
 const v=E.logisticsPreview(p,d),m=v.ledger.find(r=>r.item==='Medkit');assert.deepEqual(m,{item:'Medkit',price:20,stock:1,returns:2,pack:4,reserve:1,deficit:2,cost:40,after:1});
 assert.deepEqual(p,before);assert.equal(v.remaining,60);assert.equal(v.purchases,2);assert.equal(v.ready,true);
 const n=E.applyLogisticsPlan(p,d,v.signature);assert.deepEqual(p,before);assert.equal(n.credits,60);assert.equal(n.stock.filter(i=>i==='Medkit').length,1);
 for(const r of v.ledger)assert.equal(total(n,r.item)-total(p,r.item),r.deficit);
 assert.deepEqual(n.units.rook.items,['Dressing']);assert.deepEqual(n.units.iven.items,['Medkit','Medkit']);assert.deepEqual(n.units.nera.items,Array(3).fill('Medkit'));
 assert.deepEqual(n.stock.filter(i=>i==='Relay Patch'),['Relay Patch']);assert.deepEqual(n.supplyPlan,p.supplyPlan);
});
test('budget, procurement authorization, insufficient funds, reserve minimum and exact capacity',()=>{
 const p=prepared(),d=storePlan(p);let v=E.logisticsPreview(p,d);assert.equal(v.cost,40);assert.equal(v.ready,true);
 d.procure=false;v=E.logisticsPreview(p,d);assert.equal(v.ready,false);assert.match(v.blockers.join(),/Enable procurement/);assert.equal(E.applyLogisticsPlan(p,d,v.signature),null);
 d.procure=true;d.budget=39;v=E.logisticsPreview(p,d);assert.match(v.blockers.join(),/budget by 1/);
 d.budget=40;p.credits=39;v=E.logisticsPreview(p,d);assert.match(v.blockers.join(),/Insufficient Credits/);
 p.credits=40;const n=purchase(p,d);assert.equal(n.credits,0);
 d.targets.iven=Array(6).fill('Dressing');v=E.logisticsPreview(p,d);assert.match(v.blockers.join(),/5 carry slots/);
 const base=prepared();base.stock.push(...Array(3).fill('Medkit'));const m=E.logisticsDraft(base,'empty');m.reserve.Medkit=1;
 const r=E.logisticsPreview(base,m);assert.equal(r.cost,0);assert.equal(r.ledger.find(x=>x.item==='Medkit').after,6);
 assert.deepEqual(purchase(base,m).stock,base.stock);
});
test('saved quantities, Vale capacity and optional saved targets; away and reserve packs untouched',()=>{
 const p=prepared();p.units.iven.deployed=false;p.units.iven.items=['Smoke Canister'];assert.ok(E.sendExpedition(p,'freight',['iven'],()=>.9));
 p.units.rook.items=['Medkit'];p.supplyPlan={rook:Array(6).fill('Dressing'),iven:['Antidote']};
 const d=E.logisticsDraft(p,'saved');assert.equal(Object.hasOwn(d.targets,'iven'),false);assert.deepEqual(d.targets.rook,Array(6).fill('Dressing'));
 assert.equal(E.logisticsPreview(p,d).rows[0].capacity,6);d.procure=true;d.saveTargets=true;p.credits=200;d.budget=200;
 const n=purchase(p,d);assert.deepEqual(n.units.iven,p.units.iven);assert.deepEqual(n.expedition,p.expedition);assert.deepEqual(n.supplyPlan.iven,['Antidote']);assert.deepEqual(n.supplyPlan.rook,Array(6).fill('Dressing'));
 p.support='mira';assert.match(E.logisticsPreview(p,d).blockers.join(),/5 carry slots/);
 p.units.iven.deployed=true;const invalid=E.logisticsDraft(p);assert.match(E.logisticsPreview(p,invalid).blockers.join(),/away on an expedition/);
});
test('invalid plan shapes, foreign recruit, unsafe quantities, item identifiers and malformed values rejected',()=>{
 const p=prepared();
 const changes=[d=>delete d.targets.iven,d=>d.targets.unknown=[],d=>d.targets.rook=['constructor'],d=>d.targets.rook=Array(7).fill('Medkit'),d=>d.targets.rook=Array(3),
  d=>d.reserve.Medkit=13,d=>d.reserve.Medkit=-1,d=>d.reserve.Medkit=1.2,d=>delete d.reserve.Medkit,d=>d.reserve.extra=0,d=>d.budget=-1,d=>d.budget=NaN,
  d=>d.procure='true',d=>d.saveTargets=1,d=>d.extra=true,d=>Object.defineProperty(d.targets,'__proto__',{enumerable:true,value:[]})];
 for(const change of changes){const d=E.logisticsDraft(p);change(d);assert.equal(E.logisticsPreview(p,d),null);assert.equal(E.applyLogisticsPlan(p,d,'anything'),null);}
 for(const u of Object.values(p.units))u.deployed=false;
 const d=E.logisticsDraft(p);assert.match(E.logisticsPreview(p,d).blockers.join(),/Deploy one/);
});
test('exact reviewed inputs prevent stale apply after stock, balance, pack, support, squad or target changes',()=>{
 const p=prepared(),d=storePlan(p),v=E.logisticsPreview(p,d);assert.equal(E.applyLogisticsPlan(p,d,null),null);
 for(const mutate of [n=>n.stock.push('Dressing'),n=>n.credits++,n=>n.units.rook.items.push('Medkit'),n=>n.support='mira',n=>n.units.iven.deployed=false,n=>n.supplyPlan={rook:['Medkit']}]) {
   const n=E.copy(p);mutate(n);const before=E.copy(n);assert.equal(E.applyLogisticsPlan(n,d,v.signature),null);assert.deepEqual(n,before);
 }
 const changed=E.copy(d);changed.saveTargets=false;assert.equal(E.applyLogisticsPlan(p,changed,v.signature),null);
 const next=E.applyLogisticsPlan(p,d,v.signature);assert.equal(E.applyLogisticsPlan(next,d,v.signature),null);
});
test('ordinary purchase/transfer equivalence, unchanged tour, archived progression and next deployment',()=>{
 let p=E.registerFieldTour(prepared(),['field-supply-standard','field-sweep-standard']);assert.ok(p);
 const d=storePlan(p),v=E.logisticsPreview(p,d);const manual=E.copy(p);
 for(const row of v.rows)for(const i of row.returns)assert.ok(E.transfer(manual,row.id,i,true));
 for(const row of v.ledger)for(let i=0;i<row.deficit;i++)assert.ok(E.buySupply(manual,row.item));
 for(const row of v.rows)for(const i of row.pack)assert.ok(E.transfer(manual,row.id,i));
 manual.supplyPlan={...manual.supplyPlan,...E.captureSupplyPlan(manual)};
 const next=purchase(p,d);assert.deepEqual(next,manual);assert.deepEqual(next.fieldTour,p.fieldTour);
 assert.ok(E.validCampaignProgression(next));const battle=E.startFieldTourLeg(next);assert.ok(E.validTacticalState(battle));assert.deepEqual(battle.units.find(u=>u.id==='rook').items,manual.units.rook.items);
 assert.deepEqual(battle.snapshot.stock,next.stock);assert.equal(battle.snapshot.credits,next.credits);
});
test('200 seeded inventory allocations conserve every item and do not touch other campaign state',()=>{
 let seed=60256;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 const items=E.logisticsItems,make=n=>Array.from({length:n},()=>items[rand(items.length)]);
 for(let i=0;i<200;i++){
   const p=prepared();p.credits=10000;p.stock=make(rand(26));p.support=i%2?'vale':'mira';p.extra='rook';
   const team=E.roster(p).filter(u=>p.units[u.id].deployed);
   for(const r of team)p.units[r.id].items=make(rand(7));
   const d=E.logisticsDraft(p,'empty');for(const r of team)d.targets[r.id]=make(rand(E.capacity(p,r.id)+1));
   for(const item of items)d.reserve[item]=rand(5);
   d.procure=true;d.saveTargets=Boolean(i%2);
   const before=E.copy(p),v=E.logisticsPreview(p,d),next=purchase(p,d);
   assert.deepEqual(p,before);assert.equal(p.credits-next.credits,v.cost);
   for(const item of items){const ledger=v.ledger.find(r=>r.item===item);assert.equal(total(next,item),total(p,item)+ledger.deficit);assert.ok(count(next.stock,item)>=d.reserve[item]);}
   for(const r of team){assert.equal(next.units[r.id].items.length,d.targets[r.id].length);for(const item of items)assert.equal(count(next.units[r.id].items,item),count(d.targets[r.id],item));}
   const strip=x=>{x=E.copy(x);delete x.credits;delete x.stock;delete x.supplyPlan;for(const u of Object.values(x.units))delete u.items;return x;};
   assert.deepEqual(strip(next),strip(p));assert.ok(E.validCampaignProgression(next));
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
function edit(g){g.change('logistics-pack','4',{id:'rook',item:'Medkit'});g.change('logistics-reserve','1',{item:'Medkit'});g.change('logistics-procure','',{},true);g.change('logistics-save','',{},true);}
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' exact review, cancels, storage failure rollback, reapply once, saves and contextual return',()=>{
   const p=prepared(),storage=new Map([[key,JSON.stringify(p)]]),g=open(file,storage);
   g.click('menu','campaign');g.click('logistics-open');assert.match(g.panel.innerHTML,/Return to Campaign/);assert.match(g.panel.innerHTML,/Equipment: None equipped/);assert.match(g.panel.innerHTML,/Review equipment in Loadout Lab/);
   g.click('logistics-template','empty');edit(g);
   assert.deepEqual(JSON.parse(storage.get(key)),p);g.click('logistics-review');assert.match(g.panel.innerHTML,/Spend exactly <strong>40 Credits/);
   g.click('logistics-cancel');assert.deepEqual(JSON.parse(storage.get(key)),p);g.click('logistics-review');
   g.fail(true);g.click('logistics-confirm');assert.match(g.panel.innerHTML,/No logistics transaction was applied/);assert.deepEqual(JSON.parse(storage.get(key)),p);
   assert.equal(g.run('profile.credits'),p.credits);g.fail(false);g.click('logistics-confirm');
   const n=JSON.parse(storage.get(key));assert.equal(n.credits,p.credits-40);assert.deepEqual(n.supplyPlan.rook,Array(4).fill('Medkit'));
   assert.deepEqual(n.units.rook.items,Array(4).fill('Medkit'));assert.equal(count(n.stock,'Medkit'),1);assert.equal(g.run('state'),null);
   g.click('logistics-confirm','',true);assert.deepEqual(JSON.parse(storage.get(key)),n);
   g.click('logistics-back');assert.match(g.panel.innerHTML,/Campaign readiness/);
   const r=open(file,storage);r.click('menu','logistics');assert.match(r.panel.innerHTML,/4 \/ 6 slots planned/);
   r.run('globalThis.backupText='+JSON.stringify(JSON.stringify({format:'silver-city-3d-save',version:1,profile:n})));assert.deepEqual(JSON.parse(r.run('JSON.stringify(readBackup(backupText))')),n);
 });
 test(file+' stale review, invalid control values, navigation discards draft and cannot apply during suspension',()=>{
   const p=prepared(),storage=new Map([[key,JSON.stringify(p)]]),g=open(file,storage);
   g.click('menu','logistics');g.click('logistics-template','empty');edit(g);g.click('logistics-review');
   g.run('profile.credits--;render()');assert.match(g.panel.innerHTML,/Inventory, balance or draft changed/);
   g.click('logistics-confirm','',true);assert.equal(g.run('profile.credits'),p.credits-1);assert.deepEqual(JSON.parse(storage.get(key)),p);
   g.change('logistics-budget','not a number');assert.match(g.panel.innerHTML,/whole, nonnegative/);
   g.change('logistics-pack','6',{id:'rook',item:'__proto__'});assert.equal(g.run('logisticsPlan.targets.rook.length'),4);
   g.click('menu','home');g.click('menu','logistics');assert.equal(g.run('logisticsPlan.targets.rook.length'),0);
   g.click('menu','campaign');g.click('deploy');g.click('suspend-battle');assert.match(g.panel.innerHTML,/Suspended battle/);
   const suspended=storage.get(key);g.click('logistics-open','',true);g.click('logistics-confirm','',true);assert.equal(storage.get(key),suspended);
 });
}
test('mock authenticated web adapter accepts resulting conventional saved supply targets and suspended game state',()=>{
 const p=prepared(),storage=new Map([[key,JSON.stringify(p)]]),g=open('web/silver-city/play/index.html',storage,true);
 g.click('menu','logistics');edit(g);g.click('logistics-review');g.click('logistics-confirm');const n=JSON.parse(storage.get(key));
 g.cloudHooks.validate(JSON.stringify(n));g.click('menu','campaign');g.click('deploy');g.click('suspend-battle');g.cloudHooks.validate(storage.get(key));
 assert.ok(JSON.parse(storage.get(key)).suspended.battle.snapshot.units.rook.items.length===4);
});
