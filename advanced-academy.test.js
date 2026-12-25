const E=require('./engine'),assert=require('node:assert/strict'),test=require('node:test');
const record=id=>({attempts:1,passes:1,bestRounds:1,last:{rounds:1,outcome:'complete',met:E.academyLessons[id].checks.map(()=>true)}});
function qualified(before='advance'){
 const p=E.newProfile();p.academy={version:1,lessons:{}};
 for(const id of E.academyOrder.slice(0,E.academyOrder.indexOf(before)))p.academy.lessons[id]=record(id);
 return p;
}
function seeded(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function play(profile,id,seed){
 const s=E.startAcademy(profile,id),rng=seeded(seed);assert.ok(s);let turns=0,stages=[];
 while(s.phase==='battle'&&turns++<350){
  assert.ok(E.validAcademyState(s),id+' R'+s.round+' '+JSON.stringify({a:s.academy,t:s.tactical,r:s.reserve,l:s.links,order:s.order,index:s.index,turn:s.turn}));
  const a=E.active(s);if(a.side==='enemy'){E.enemyTurn(s,rng);continue;}
  const foes=()=>E.live(s).filter(e=>e.side==='enemy');
  const allies=()=>E.live(s).filter(e=>e.side==='ally');
  const positions=()=>[{x:a.x,y:a.y},...E.reachable(s,a)];
  const move=z=>z&&(z.x!==a.x||z.y!==a.y)?E.move(s,z.x,z.y,rng):false;
  const guard=()=>{if(s.phase==='battle'&&!s.turn.acted)E.guard(s);};
  const stage=E.academyStage(s);if(stage&&!stages.includes(stage))stages.push(stage);
  if(id==='advance'){
   const opts=E.reachable(s,a);if(opts.length){move(opts[0]);if(!E.orderBlock(s,'advance',a)){assert.ok(E.issueOrder(s,'advance',a));assert.ok(move(E.reachable(s,a)[0]));}}guard();
  }else if(id==='support'||(id==='commander'&&stage===1)){
   const orders=id==='support'?['aid','brace']:['brace'];
   outer:for(const order of orders)for(const ally of allies())if(!E.orderBlock(s,order,ally)){assert.ok(E.issueOrder(s,order,ally));break outer;}
   guard();
  }else if(id==='reserve'||(id==='commander'&&stage===2)){
   if(!s.reserve.used.length){const targets=E.reserveTargets(s);if(targets.length){assert.ok(E.reserveActivation(s,targets[0]));continue;}}
   guard();
  }else if(id==='exchange'||(id==='commander'&&stage===3)){
   const partner=E.linkPartners(s,'exchange')[0];if(partner)assert.ok(E.linkExchange(s,partner));else{
    const others=allies().filter(x=>x!==a);
    const opts=positions().sort((x,y)=>Math.min(...others.map(p=>E.distance(x,p)))-Math.min(...others.map(p=>E.distance(y,p))));move(opts[0]);guard();
   }
  }else if(id==='assault'){
   let options=[];
   for(const z of positions()){
    const old={x:a.x,y:a.y};Object.assign(a,z);
    for(const f of foes())for(const partner of E.linkPartners(s,'assault',f))options.push({z,f,partner,score:E.forecast(a,f,null,s).hit});
    Object.assign(a,old);
   }
   options.sort((x,y)=>y.score-x.score);
   if(options.length){const o=options[0];move(o.z);if(s.phase==='battle'&&!s.turn.acted)assert.ok(E.linkAssault(s,o.f,o.partner,rng));}
   else{
    const ordered=positions().sort((x,y)=>Math.min(...foes().map(f=>E.distance(x,f)))-Math.min(...foes().map(f=>E.distance(y,f))));
    move(ordered[0]);guard();
   }
  }else{
   let options=[];
   for(const z of positions()){
    const old={x:a.x,y:a.y};Object.assign(a,z);
    for(const f of foes())for(const k of ['',...a.skills])if(!E.attackBlock(s,f,k)){
      const q=E.forecast(a,f,E.skills[k],s);
      options.push({z,f,k,score:q.damage+Number(q.damage>=f.hp)*8+q.hit/100+Number(E.tile(z.x,z.y,s.episode)==='C')*.2});
    }
    Object.assign(a,old);
   }
   options.sort((x,y)=>y.score-x.score);
   if(a.hp<a.maxHP*.4&&a.items.includes('Medkit'))E.itemAction(s,a,a.items.indexOf('Medkit'));
   if(!s.turn.acted&&options.length){const o=options[0];move(o.z);if(s.phase==='battle'&&a.hp>0&&!s.turn.acted)E.attack(s,o.f,o.k,rng);}
   if(!s.turn.acted&&s.phase==='battle'){const target=foes().sort((x,y)=>E.distance(a,x)-E.distance(a,y))[0];if(target){const opts=positions().sort((x,y)=>E.distance(x,target)-E.distance(y,target));move(opts[0]);}guard();}
  }
  if(s.phase==='battle')E.finishTurn(s);
 }
 assert.ok(turns<350);
 assert.ok(E.validAcademyState(s),id+' terminal '+JSON.stringify(E.academyStatus(s)));
 return {s,turns,stages};
}
const clean=p=>{const q=E.copy(p);delete q.academy;return q;};

test('Six existing foundations unlock the advanced curriculum without changing the old save schema',()=>{
 const p=qualified();assert.equal(E.academyCompleted(p),6);assert.ok(E.validCampaignProgression(p));assert.ok(E.academyUnlocked(p,'advance'));
 for(const id of E.academyAdvancedOrder.slice(1))assert.equal(E.startAcademy(p,id),null);
 const basic=E.startAcademy(p,'cover');assert.equal(basic.tactical,undefined);assert.equal(basic.reserve,undefined);assert.equal(basic.links,undefined);
 const advance=E.startAcademy(p,'advance');assert.equal(advance.tactical.capacity,1);assert.equal(advance.reserve,undefined);assert.equal(advance.links,undefined);
 assert.equal(E.orderCapacity(p,'workshop'),0);assert.equal(E.linkCapacity(p,'workshop',['rook','iven']),0);
 assert.deepEqual(advance.snapshot.bonds,p.bonds);assert.equal(E.validTacticalState(advance),false);
});

test('All advanced lessons use legal game actions in twelve seeded qualification curricula, with no campaign effects',()=>{
 let total=0;
 for(let seed=1;seed<=12;seed++){
  let p=qualified();p.credits=999;p.stock.push('Medkit');p.units.rook.items=['Medkit'];p=E.saveWorkshopPreset(p,'A',E.workshopDefault);
  const original=clean(p);
  for(const id of E.academyAdvancedOrder){
   const {s,stages,turns}=play(p,id,seed);total+=turns;
   assert.equal(s.phase,'victory',id+' '+seed+' '+JSON.stringify(E.academyStatus(s))+' '+s.log.join(' | '));
   if(id==='commander')assert.deepEqual(stages,[1,2,3,4]);
   assert.equal(E.settle(s),null);assert.equal(E.archiveFailure(s),null);assert.equal(E.settleWorkshop(p,s),null);
   const stale=E.copy(s),q=E.settleAcademy(p,s);assert.ok(q);
   assert.ok(E.validCampaignProgression(q));assert.deepEqual(clean(q),original);assert.equal(E.settleAcademy(q,stale),null);
   p=q;
  }
  assert.equal(E.academyCompleted(p),12);assert.equal(p.academy.lessons.commander.passes,1);
 }
 console.log('Advanced seeded curricula: 72 passes, '+total+' activations.');
});

test('Command permissions and order/activation/links telemetry cannot be mixed with ordinary practice or campaign settlement',()=>{
 const p=qualified('commander'),s=E.startAcademy(p,'commander');
 assert.equal(E.academyStage(s),1);
 for(const mutate of [x=>x.tactical.capacity=2,x=>x.reserve.used.push({round:1,actor:'nera',after:'iven'}),x=>x.academy.reserveCompleted=true,
  x=>x.links.used.push({id:'exchange',round:1,actor:'nera',partner:'rook',outcome:'exchanged'}),x=>delete x.snapshot.bonds['iven|rook'],
  x=>x.academy.advanceCompleted=true,x=>x.combatTelemetry.recruits.nera.orders=1,x=>{x.phase='victory';x.academyOutcome='complete';}]){
   const bad=E.copy(s);mutate(bad);assert.equal(E.validAcademyState(bad),false);assert.equal(E.settleAcademy(p,bad),null);
 }
 const workshop=E.startWorkshop(p,E.workshopDefault);assert.equal(workshop.tactical,undefined);assert.equal(workshop.reserve,undefined);assert.equal(workshop.links,undefined);
 assert.equal(E.validAcademyState(workshop),false);
});

test('Advance must actually move twice; a spent charge alone cannot complete or unlock the exercise',()=>{
 const p=qualified(),s=E.startAcademy(p,'advance');
 while(E.active(s).side==='enemy')E.enemyTurn(s,()=>.5);
 const a=E.active(s),z=E.reachable(s,a)[0];assert.ok(E.move(s,z.x,z.y));
 assert.ok(E.issueOrder(s,'advance',a));assert.equal(E.academyStatus(s).met[0],false);assert.equal(s.phase,'battle');
 assert.ok(E.validAcademyState(s));E.finishTurn(s);
 assert.equal(E.academyStatus(s).met[0],false);assert.equal(E.startAcademy(p,'support'),null);
});
