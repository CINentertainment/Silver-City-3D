'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('./engine');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {clearedRecord,controlledMedical,controlledSignal,controlledEngineering,controlledStabilization}=require('./field-test-fixtures');
const id='field-supply-standard',key='silver-city-rescue-v1';
const prepared=()=>{const p=E.newProfile();p.clears={rescue:1,service:1,siege:1,missing:1,blackout:1};p.wins=1;return E.updateRoster(p);};
const mark=(p,id)=>{p.records??={};p.records[id]=clearedRecord(id,{rounds:8,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0});};
const forecast=(p,id,d='')=>E.operationRewardForecast(p,id,d);
function settleClear(p,id,d=''){
  const s=E.startOperation(p,id,undefined,d);assert.ok(s,id);const m=E.operations[id],allies=s.units.filter(u=>u.side==='ally'),enemies=s.units.filter(u=>u.side==='enemy');
  // Controlled terminal fixtures, not human-play/balance qualification.
  if(m.fieldPack||m.logisticsPack){
    for(const u of enemies)u.hp=0;
    s.searched=[...(m.surveySites??m.cargoKeys??[])];
    if(m.fieldPack==='recovery'||m.logisticsPack==='cargo'){
      const carrier=allies[0];Object.assign(carrier,{x:1,y:1});
      s.stationLog.carrier=carrier.id;if(m.logisticsPack)s.index=s.order.indexOf(carrier.id);s.lockdownDeadline=s.round+m.pickupDeadline[m.difficulty];
    }
    if(m.logisticsPack==='escort'){
      s.searched=[];const a=allies[0];
      Object.assign(a,{x:7,y:5});s.index=s.order.indexOf(a.id);s.turn={moved:false,acted:false,reposition:false};
      assert.ok(E.interact(s,8,5));
      s.round=2;
      const crew=s.units.filter(u=>u.civilian);
      // Controlled terminal fixture: the actual escorted activations are tested separately.
      Object.assign(a,{x:2,y:1});
      for(const [i,u] of crew.entries()){
        Object.assign(u,{x:1,y:1,extracted:true});
        s.escortDepartures.push({crew:u.id,escort:a.id,round:s.round,x:a.x,y:a.y});
        s.order.push(u.id);
      }
      s.index=s.order.length-1;
    }
    if(m.logisticsPack==='defense'){s.round=m.defense.rounds;s.index=s.order.length;}
    if(m.stabilization)controlledStabilization(s);
    if(m.engineering)controlledEngineering(s);
    if(m.signal)controlledSignal(s);
    if(m.medical)controlledMedical(s);
    if(m.routing){
      // Controlled reward fixture: actual legal-action routing tested separately.
      const actors=s.order.map(id=>allies.find(u=>u.id===id)).filter(Boolean);
      for(const [i,stage] of m.routing.stages.entries()){
        const a=actors[i];
        const [x,y]=stage[0].key.split(',').map(Number);
        Object.assign(a,{x,y});s.index=s.order.indexOf(a.id);s.turn={moved:false,acted:false,reposition:false};
        assert.ok(E.interact(s,x,y)); 
      }
    }
    if(m.containment){
      const zones=m.controlZones;
      for(const [i,z] of zones.entries())Object.assign(allies[i],{x:z.x,y:z.y});
      let steps=0;while(s.phase==='battle'&&steps++<500){
        // Controlled fixture; new arrivals, round checks and settlement still run through engine.
        for(const u of s.units.filter(u=>u.side==='enemy'))u.hp=0;
        E.finishTurn(s);
      }
      assert.equal(s.phase,'victory',id);
    }
    if(m.fieldPack==='extraction'){
      for(const u of allies)Object.assign(u,{x:1,y:1,extracted:true});
      s.evacStart=s.round;
    }
  }
  s.phase='victory';assert.ok(E.validTacticalState(s),id+'/'+d);
  const n=E.settle(s);assert.ok(n,id+'/'+d);assert.equal(E.settle(s),null);return {n,s};
}
function verify(p,id,d=''){
  const before=structuredClone(p),r=forecast(p,id,d);assert.ok(r?.next,id+'/'+d);
  const {n,s}=settleClear(p,id,d);assert.equal(n.credits-p.credits,r.next.credits,id);
  assert.equal(n.styleTokens-p.styleTokens,r.next.styleTokens,id);
  assert.deepEqual(s.supplyRewards,r.next.supplies,id);
  assert.deepEqual(n.stock.slice(p.stock.length),r.next.supplies,id);
  for(const u of s.units.filter(u=>u.side==='ally'&&!u.civilian))assert.equal(n.units[u.id].level-p.units[u.id].level,r.next.levels);
  assert.equal(s.masteryEarned,r.masteryNext);assert.deepEqual(p,before);return n;
}
test('116 exact difficulty identities, twenty-nine families, campaign dependencies, no forecasts for locked variants',()=>{
 const p=E.newProfile(),b=E.operationMasteryBoard(p);assert.equal(b.rows.length,116);assert.equal(b.families.length,29);
 assert.equal(b.counts.available,0);assert.equal(b.counts.ready,0);assert.deepEqual(b.recommendations,[]);
 for(const r of b.rows){assert.equal(r.next,null);assert.equal(r.repeat,null);assert.equal(r.nextCampaign,'rescue');}
 p.clears={rescue:1};const after=E.operationMasteryBoard(p);assert.equal(after.counts.available,12);assert.equal(after.rows.find(r=>r.id==='field-crossing-standard').nextCampaign,'service');
 assert.equal(forecast(p,id).difficulty,'agent');assert.equal(forecast(p,'field-supply-agent'),null);
 assert.equal(forecast(p,'__proto__'),null);assert.equal(forecast(p,id,'constructor'),null);assert.equal(E.operationMasteryBoard(p,'constructor'),null);
});
test('all 116 ordinary first clears and repeat payouts match actual settlement, one mastery per family',()=>{
 let p=prepared();p.credits=5000;assert.ok(E.placeFacility(p,'command',0));assert.ok(E.upgradeFacility(p,'command'));
 for(const family of E.operationMasteryBoard(p).families){
   const start=p.credits,style=p.styleTokens;assert.equal(family.remainingStyleTokens,15);
   for(const op of Object.values(E.operations).filter(o=>o.group===family.group))p=verify(p,op.id);
   assert.equal(p.credits-start,family.remainingCredits);assert.equal(p.styleTokens-style,15);
   const mastery=E.operationMasteryBoard(p).families.find(f=>f.group===family.group);assert.ok(mastery.progress.mastered);assert.equal(mastery.remainingCredits,null);
 }
 assert.equal(E.operationMasteryBoard(p).counts.mastered,29);
 for(const op of Object.values(E.operations)){const r=forecast(p,op.id);assert.deepEqual(r.next,r.repeat);p=verify(p,op.id);}
});
test('optional directives require the exact clear; preview first directive and subsequent replay without duplicate mastery',()=>{
 let p=prepared();for(const d of Object.keys(E.fieldDirectives))assert.equal(forecast(p,id,d).next,null);
 p=verify(p,id);for(const d of Object.keys(E.fieldDirectives)){
   assert.equal(forecast(p,id,d).next.styleTokens,E.directiveReward);p=verify(p,id,d);
   assert.equal(forecast(p,id,d).next.styleTokens,0);p=verify(p,id,d);
 }
 assert.equal(forecast(p,id).completedDirectives.length,4);
 assert.equal(forecast(p,'field-supply-veteran','reinforced').directiveReady,false);
});
test('all 464 first directive and 464 repeat directive forecasts match controlled settlement across the catalog',()=>{
  for(const op of Object.values(E.operations))for(const d of Object.keys(E.fieldDirectives)){
    let p=prepared();mark(p,op.id);p=verify(p,op.id,d);assert.equal(forecast(p,op.id,d).next.styleTokens,0);verify(p,op.id,d);
  }
});
test('remaining route sums add one mastery only; ranking prioritizes eligible final clears, credits, supplies, levels and directives',()=>{
 const p=prepared();for(const op of Object.values(E.operations).filter(o=>o.group==='supply'&&o.id!==id))mark(p,op.id);
 const before=JSON.stringify(p);let b=E.operationMasteryBoard(p);assert.equal(b.recommendations[0],id);
 assert.equal(forecast(p,id).masteryCredits,80);assert.equal(forecast(p,id).next.styleTokens,15);
 assert.equal(b.families.find(f=>f.group==='supply').remainingCredits,forecast(p,id).next.credits);
 for(const [focus,metric] of [['credits','credits'],['levels','levels'],['supplies','supplies']]){
   b=E.operationMasteryBoard(p,focus);const best=b.rows.filter(r=>r.ready).map(r=>metric==='supplies'?r.next.supplies.length:r.next[metric]);
   const selected=b.rows.find(r=>r.id===b.recommendations[0]);assert.equal(metric==='supplies'?selected.next.supplies.length:selected.next[metric],Math.max(...best));
 }
 b=E.operationMasteryBoard(p,'directives','sealed');assert.equal(b.recommendations.length,3);
 assert.ok(b.recommendations.every(id=>b.rows.find(r=>r.id===id).directiveFirst));assert.equal(JSON.stringify(p),before);
});
test('readiness is advisory, exact minimum, capacity and away status exclude suggestions; reward data remains available',()=>{
 const p=prepared();for(const u of Object.values(p.units))u.deployed=false;p.units.rook.deployed=true;
 const r=forecast(p,'field-extraction-standard');assert.equal(r.ready,false);assert.ok(r.next);assert.match(r.blockers.join(),/at least 2/);
 assert.ok(forecast(p,id).ready);p.units.rook.items=Array(10).fill('Medkit');assert.equal(E.operationMasteryBoard(p).counts.ready,0);
 p.units.rook.items=[];p.expedition={remaining:1,team:['rook']};assert.equal(forecast(p,id).ready,false);
});
test('failure grants no previewed clear rewards and leaves first-clear eligibility unchanged',()=>{
 const p=prepared(),r=forecast(p,id),s=E.startOperation(p,id);s.phase='failure';
 const n=E.archiveFailure(s);assert.ok(n);assert.equal(n.credits,p.credits);assert.equal(n.styleTokens,p.styleTokens);
 assert.deepEqual(n.stock,p.stock);assert.deepEqual(forecast(n,id).next,r.next);assert.equal(forecast(n,id).cleared,false);
});
function open(file,p){
 const storage=new Map([[key,JSON.stringify(p)]]),hooks={},focused=[];
 const panel={innerHTML:'',querySelector:()=>null,querySelectorAll(sel){
   if(sel==='[data-reward-operation]')return [...this.innerHTML.matchAll(/data-reward-operation="([^"]+)"/g)].map(m=>({dataset:{rewardOperation:m[1]},focus:()=>focused.push(m[1])}));return [];
 },addEventListener:(k,h)=>hooks[k]=h};
 const ctx=vm.createContext({document:{querySelector:()=>panel,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}}},location:{protocol:'file:'},
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>1,clearTimeout:()=>{}});
 const run=code=>vm.runInContext(code,ctx);
 for(const [,script] of fs.readFileSync(path.join(__dirname,file),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
 const click=(action,value='',unsafe=false)=>{if(!unsafe){const tag=[...panel.innerHTML.matchAll(/<button[^>]*>/g)].find(([t])=>t.includes('data-action="'+action+'"')&&t.includes('data-value="'+value+'"'));assert.ok(tag&&!tag[0].includes(' disabled'),action+' '+value);}hooks.click({target:{closest:()=>({dataset:{action,value}})}})};
 return {panel,run,click,change:(operation,value)=>hooks.change({target:{dataset:{change:operation},value}}),focused,storage};
}
for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' filtered exact forecast, pagination, directive and ordinary navigation, no state or save changes',()=>{
  const p=prepared();mark(p,id);const g=open(file,p),before=g.storage.get(key);
  g.click('menu','operations');g.click('menu','mastery');assert.match(g.panel.innerHTML,/Field Operations Mastery &amp; Reward Planning/);
  assert.match(g.panel.innerHTML,/116 matching variants · Page 1 of 15/);g.click('reward-page','next');assert.match(g.panel.innerHTML,/Page 2 of 15/);
  g.click('reward-family','supply');assert.match(g.panel.innerHTML,/4 matching variants/);
  g.change('reward-difficulty','agent');assert.match(g.panel.innerHTML,/1 matching variants/);
  g.change('reward-directive','sealed');assert.match(g.panel.innerHTML,/First directive \+20 Style Tokens/);
  g.click('reward-open',id);assert.equal(g.run('menu'),'operations');assert.equal(g.run('fieldDifficulty'),'agent');assert.equal(g.run('fieldDirective'),'sealed');assert.equal(g.run('fieldPatrol'),'');assert.deepEqual(g.focused,[id]);
  assert.equal(g.run('state'),null);assert.equal(g.storage.get(key),before);
  g.click('menu','mastery');g.change('reward-difficulty','veteran');assert.match(g.panel.innerHTML,/Directive locked/);
  g.click('reward-open','field-supply-veteran');assert.equal(g.run('fieldDirective'),'');assert.equal(g.focused.at(-1),'field-supply-veteran');assert.equal(g.storage.get(key),before);
 });
 test(file+' a live or suspended operation cannot navigate or apply a reward forecast',()=>{
  const g=open(file,prepared());g.click('menu','mastery');g.click('reward-family','supply');g.click('reward-open',id);
  g.click('operation-deploy',id);assert.equal(g.run('state.episode'),id);const live=g.storage.get(key);
  g.click('reward-open','field-supply-recruit',true);assert.equal(g.run('state.episode'),id);assert.equal(g.storage.get(key),live);
  g.click('suspend-battle');assert.match(g.panel.innerHTML,/Suspended battle/);const suspended=g.storage.get(key);
  g.click('menu','mastery',true);assert.match(g.panel.innerHTML,/Suspended battle/);
  g.click('reward-open','field-supply-recruit',true);assert.equal(g.storage.get(key),suspended);
 });
 test(file+' locked campaign link, invalid action and filter do not deploy or mutate save',()=>{
  const g=open(file,E.newProfile()),before=g.storage.get(key);g.click('menu','mastery');
  assert.match(g.panel.innerHTML,/No currently ready operation/);g.change('reward-family-filter','crossing');g.change('reward-status','locked');
  assert.match(g.panel.innerHTML,/4 matching variants/);g.change('reward-status','__proto__');assert.equal(g.run('rewardStatus'),'locked');
  g.click('reward-open','field-crossing-standard',true);assert.equal(g.run('menu'),'mastery');
  g.click('reward-prerequisite','field-crossing-standard');assert.equal(g.run('menu'),'campaign');assert.equal(g.run('episode'),'rescue');assert.equal(g.run('state'),null);
  assert.equal(g.storage.get(key),before);
 });
}
