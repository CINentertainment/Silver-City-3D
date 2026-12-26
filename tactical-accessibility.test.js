'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const SAVE='silver-city-rescue-v1',PREF='silver-city-tactical-controls-v1';
const files=['Play-Silver-City.html','web/silver-city/play/index.html'];
// A DOM-contract harness: parses rendered button attributes, tracks focus/roving tabindex,
// and simulates native button activation only when the document handler does not consume it.
function open(file,storage=new Map()){
 const handlers={},docHandlers={},timers=new Map();let timerID=0,html='',controls=[],readout,feedback,flat=false;
 const doc={documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}},activeElement:null,addEventListener:(k,f)=>docHandlers[k]=f};
 const body={dataset:{},tagName:'BODY',closest:()=>null};doc.activeElement=body;
 const attr=(tag,k)=>tag.match(new RegExp('(?:^|\\s)'+k+'="([^"]*)"'))?.[1];
 const panel={
  get innerHTML(){return html;},
  set innerHTML(v){html=v;doc.activeElement=body;flat=/<div class="grid-view(?: |")/.test(v);controls=[...v.matchAll(/<button\b[^>]*>/g)].map(([tag])=>new Control(tag));
   readout={textContent:v.match(/id="tactical-cursor-readout"[^>]*>(.*?)<\/p>/)?.[1]||''};
   feedback={textContent:v.match(/id="tactical-feedback"[^>]*>(.*?)<\/p>/)?.[1]||''};},
  addEventListener:(k,f)=>handlers[k]=f,
  contains:n=>n?.owner===panel,
  querySelectorAll(selector){
   if(selector==='details'||selector==='details[open]'||selector==='details[data-key]')return [];
   if(selector==='.fallback-board .cell')return controls.filter(n=>n.classList.contains('cell'));
   if(selector==='.scene .tile-hit')return controls.filter(n=>n.classList.contains('tile-hit'));
   if(selector==='[data-action], [data-change]')return controls;
   return [];
  },
  querySelector(selector){
   if(selector==='#tactical-cursor-readout')return readout;if(selector==='#tactical-feedback')return feedback;
   if(selector==='h2')return null;
   const action=selector.match(/\[data-action="([^"]+)"\]/)?.[1],value=selector.match(/\[data-value="([^"]*)"\]/)?.[1];
   const cls=selector.includes('.tile-hit')?'tile-hit':selector.includes('.cell')?'cell':null;
   return controls.find(n=>(!action||n.dataset.action===action)&&(!cls||n.classList.contains(cls))&&(value===undefined||n.dataset.value===value)&&(action||cls))||null;
  }
 };
 class Control{
  constructor(tag){this.owner=panel;this.tagName='BUTTON';this.dataset={action:attr(tag,'data-action'),value:attr(tag,'data-value')};
   this.tabIndex=Number(attr(tag,'tabindex')??0);this.disabled=/\sdisabled(?:\s|>)/.test(tag);this.label=attr(tag,'aria-label');this.key=attr(tag,'aria-keyshortcuts');
   this.classes=new Set((attr(tag,'class')||'').split(' ').filter(Boolean));this.classList={contains:k=>this.classes.has(k),toggle:(k,b)=>b?this.classes.add(k):this.classes.delete(k)};
  }
  getClientRects(){return this.classes.has('cell')&&!flat||this.classes.has('tile-hit')&&flat||this.classes.has('unit-hit')&&flat?[]:[{}];}
  closest(selector){if(selector==='button[data-action]')return this;if(selector.includes('input, select'))return null;if(selector==='.battle, .battle-heading'&&html.includes('class="battle"'))return panel;return null;}
  focus(){if(this.disabled||!this.getClientRects().length)return;doc.activeElement=this;handlers.focusin?.({target:this});}
  click(){if(!this.disabled){this.focus();handlers.click({target:this});}}
 }
 doc.querySelector=()=>panel;
 const sandbox=vm.createContext({document:doc,location:{protocol:'file:'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:f=>{timers.set(++timerID,f);return timerID;},clearTimeout:id=>timers.delete(id)});
 const run=s=>vm.runInContext(s,sandbox);
 for(const [,script] of fs.readFileSync(path.join(__dirname,file),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
 const button=(action,value='')=>controls.find(n=>n.dataset.action===action&&n.dataset.value===value&&n.getClientRects().length&&!n.classList.contains('unit-hit'));
 const click=(action,value='')=>{const b=button(action,value);assert.ok(b&&!b.disabled,action+' '+value);b.click();};
 function key(key,props={}){
  let prevented=false;const target=props.target||doc.activeElement;
  docHandlers.keydown({key,target,preventDefault:()=>{prevented=true;},...props});
  if(!prevented&&(key==='Enter'||key===' ')&&target instanceof Control)target.click();
  return prevented;
 }
 function change(operation,value,checked){handlers.change({target:{dataset:{change:operation},value,checked}});}
 return {run,click,key,change,button,doc,body,panel,storage,readout:()=>readout.textContent,feedback:()=>feedback.textContent,
  visible:()=>controls.filter(n=>n.dataset.action==='tile'&&n.getClientRects().length&&!n.disabled&&!n.classList.contains('unit-hit')),
  hidden:()=>controls.filter(n=>n.dataset.action==='tile'&&!n.getClientRects().length),
  snapshot:()=>run('JSON.stringify(state)'),cursor:()=>JSON.parse(run('JSON.stringify(tacticalCursor)')),
  deploy(){click('continue-campaign');click('deploy');},drain(){while(timers.size){const [id,f]=timers.entries().next().value;timers.delete(id);f();}}
 };
}
function xy(v){return v.x+','+v.y;}
for(const file of files){
 test(file+' roving map, coordinates, wall exclusion, native keyboard activation and exact move parity',()=>{
  const g=open(file),p=open(file);g.deploy();p.deploy();
  assert.equal(g.visible().filter(n=>n.tabIndex===0).length,1);assert.ok(g.hidden().every(n=>n.tabIndex===-1));
  assert.equal(g.doc.activeElement.dataset.action,'tile');assert.match(g.readout(),/Active unit/);
  const before=g.snapshot(),stored=g.storage.get(SAVE);
  const targets=JSON.parse(g.run('JSON.stringify(tacticalTargets())'));assert.ok(targets.length>2);
  g.key('PageDown');assert.equal(xy(g.cursor()),xy(targets[0]));assert.match(g.feedback(),/Selectable tile 1 of/);
  assert.equal(g.snapshot(),before);assert.equal(g.storage.get(SAVE),stored);assert.equal(g.run('selected'),null);
  g.key('PageUp');assert.equal(xy(g.cursor()),xy(targets.at(-1)));g.key('PageDown');assert.equal(xy(g.cursor()),xy(targets[0]));
  assert.equal(g.key('Tab'),false);assert.equal(g.key('Enter'),false);assert.equal(g.run('JSON.stringify(selected)'),JSON.stringify(targets[0]));
  assert.equal(g.snapshot(),before);assert.ok(g.button('confirm-move'));
  g.button('confirm-move').focus();g.key('Enter');p.click('tile',xy(targets[0]));p.click('confirm-move');
  assert.equal(g.snapshot(),p.snapshot());assert.equal(g.storage.get(SAVE),p.storage.get(SAVE));assert.equal(g.doc.activeElement.dataset.action,'tile');
  g.click('view');assert.equal(g.visible().filter(n=>n.tabIndex===0).length,1);assert.ok(g.hidden().every(n=>n.tabIndex===-1));
  g.click('cursor','home');assert.equal(xy(g.cursor()),g.run('coordinate(E.active(state).x,E.active(state).y)'));
  const c=g.cursor();const s=g.snapshot();g.key('ArrowRight',{repeat:true});
  assert.equal(g.snapshot(),s);assert.ok(g.run('tacticalTileExists(tacticalCursor.x,tacticalCursor.y)'));
  assert.ok(g.cursor().x>=c.x);assert.equal(g.visible().filter(n=>n.tabIndex===0).length,1);
 });

 test(file+' targeting uses engine eligibility; navigation and selection never commit combat',()=>{
  const g=open(file);g.deploy();
  g.run("Object.assign(E.active(state),{x:4,y:2}); Object.assign(E.live(state).find(u=>u.side==='enemy'),{x:2,y:2}); render()");
  g.click('cursor','home');assert.equal(g.key('a'),true);assert.equal(g.run('mode'),'basic');
  const eligible=g.run("JSON.stringify(E.live(state).filter(t=>!E.attackBlock(state,t)).map(t=>({x:t.x,y:t.y})).sort((a,b)=>a.y-b.y||a.x-b.x))");
  assert.equal(g.run('JSON.stringify(tacticalTargets())'),eligible);assert.ok(JSON.parse(eligible).length);
  const before=g.snapshot();g.key('PageDown');assert.equal(g.snapshot(),before);
  assert.match(g.readout(),/Valid attack target/);g.key(' ');assert.equal(g.snapshot(),before);
  assert.ok(g.button('commit'));assert.equal(g.run('state.turn.acted'),false);
  g.key('i');assert.equal(g.run('mode'),'interact');assert.equal(g.run("tacticalTargets().every(p=>Boolean(E.interaction(state,p.x,p.y).kind))"),true);
  g.run("mode='overwatch'; render()");assert.equal(g.run('tacticalTargets().length'),0);
  g.run("mode='order-advance'; render()");assert.equal(g.run('tacticalTargets().length'),0);
 });
 test(file+' preferences, modifier/input safeguards, explicit end confirmation and focus preservation',()=>{
  const g=open(file);g.deploy();g.click('cursor','home');
  assert.equal(g.key('a',{ctrlKey:true}),false);assert.equal(g.key('a',{shiftKey:true}),false);
  assert.equal(g.key('a',{target:g.body}),false);
  assert.equal(g.key('a',{target:{owner:g.panel,closest:()=>({})}}),false);
  assert.equal(g.key('a',{repeat:true}),false);assert.equal(g.run('mode'),'move');
  if(g.run('E.active(state).skills.length>0&&!E.ready(E.active(state),E.active(state).skills[0])')){
   assert.equal(g.key('1'),true);assert.equal(g.run('mode'),'skill-'+g.run('indexOfSkill(E.active(state).skills[0])'));
  }
  g.key('m');assert.equal(g.key('e'),true);assert.equal(g.run('endConfirmation'),true);assert.equal(g.doc.activeElement.dataset.action,'end-cancel');
  assert.equal(g.key('e'),false);assert.equal(g.key('a'),false);assert.equal(g.run('endConfirmation'),true);
  g.change('tactical-shortcuts','',false);g.change('tactical-visibility','standard');
  assert.deepEqual(JSON.parse(g.storage.get(PREF)),{shortcuts:false,visibility:'standard'});
  assert.equal(g.key('Escape'),true);assert.equal(g.run('endConfirmation'),false);assert.equal(g.doc.activeElement.dataset.action,'end');
  g.click('cursor','home');assert.equal(g.key('a'),false);assert.equal(g.run('mode'),'move');
  assert.equal(g.key('PageDown'),true);assert.equal(g.visible().filter(n=>n.tabIndex===0).length,1);
  assert.equal(JSON.parse(g.storage.get(SAVE)).tacticalPreferences,undefined);
  const reload=open(file,g.storage);reload.click('resume-battle');assert.equal(reload.run('tacticalPreferences.shortcuts'),false);assert.equal(reload.run('tacticalPreferences.visibility'),'standard');
  assert.equal(reload.key('a'),false);assert.equal(reload.key('PageDown'),true);
 });
 test(file+' legal support and interaction cycling respects items, Assist, statuses and enemy turns',()=>{
  const g=open(file);g.deploy();
  g.run("Object.assign(E.active(state),{x:4,y:2,items:['Medkit']});Object.assign(E.live(state).find(u=>u.id==='rook'),{x:3,y:2,hp:12});render()");
  g.click('cursor','home');assert.equal(g.key('u'),true);assert.equal(g.run('mode'),'use');
  assert.ok(g.run('tacticalTargets().length>0'));assert.ok(g.run('tacticalTargets().every(p=>E.itemTargetAvailable(state,E.unitAt(state,p.x,p.y),0,false))'));
  const before=g.snapshot();g.key('PageDown');assert.equal(g.snapshot(),before);g.key('Enter');assert.equal(g.snapshot(),before);assert.ok(g.button('commit'));
  assert.equal(g.key('h'),true);assert.equal(g.run('mode'),'handoff');assert.ok(g.run('tacticalTargets().length>0'));assert.ok(g.run('tacticalTargets().every(p=>E.itemTargetAvailable(state,E.unitAt(state,p.x,p.y),0,true))'));
  g.run("E.active(state).technician=true; mode='assist';selected=null;render()");
  assert.ok(g.run('tacticalTargets().length>0'));assert.ok(g.run('tacticalTargets().every(p=>E.assistDestinations(state,E.unitAt(state,p.x,p.y)).length>0)'));
  g.click('cursor','next');g.key('Enter');const selected=g.run('JSON.stringify(selected)');assert.ok(selected!=='null');
  const destinations=g.run('JSON.stringify(E.assistDestinations(state,E.unitAt(state,selected.x,selected.y)).sort((a,b)=>a.y-b.y||a.x-b.x))');
  assert.equal(g.run('JSON.stringify(tacticalTargets())'),destinations);
  const beforeAssist=g.snapshot();g.click('cursor','next');assert.equal(g.snapshot(),beforeAssist);
  g.key('Enter');assert.equal(g.run('state.turn.acted'),true);assert.notEqual(g.snapshot(),beforeAssist);
  g.run("state.turn.acted=false;state.turn.moved=false;mode='move';E.active(state).status.root=1;render()");
  assert.equal(g.run('tacticalTargets().length'),0);g.click('cursor','home');assert.equal(g.key('m'),false);
  g.run("state.index=state.order.findIndex(id=>E.live(state).some(u=>u.id===id&&u.side==='enemy'));resetControls();render()");
  assert.equal(g.run('tacticalTargets().length'),0);assert.equal(g.key('a'),false);assert.equal(g.key('PageDown'),true);assert.match(g.feedback(),/No selectable/);
 });
 test(file+' coordinate navigation skips wall/water and cycling exposes legal interaction or skill only',()=>{
  const g=open(file);g.deploy();
  g.run("tacticalCursor={x:4,y:2};render()");g.click('cursor','focus');g.key('ArrowRight');assert.equal(xy(g.cursor()),'6,2');
  g.run("tacticalCursor={x:9,y:2};render()");g.click('cursor','focus');const before=g.snapshot();g.key('ArrowRight');assert.equal(xy(g.cursor()),'9,2');assert.match(g.feedback(),/No navigable/);assert.equal(g.snapshot(),before);
  g.run("Object.assign(E.active(state),{x:9,y:1});mode='interact';render()");
  assert.ok(g.run('tacticalTargets().some(p=>p.x===9&&p.y===1)'));
  assert.ok(g.run('tacticalTargets().every(p=>Boolean(E.interaction(state,p.x,p.y).kind))'));
  g.click('cursor','home');g.key('PageDown');assert.equal(xy(g.cursor()),'9,1');const snap=g.snapshot();assert.equal(g.key('Enter'),false);assert.equal(g.snapshot(),snap);
  assert.ok(g.button('commit'));
 });
 test(file+' focus recovery across map views and camera clipping; no tile focus becomes a campaign save field',()=>{
  const g=open(file);g.deploy();g.click('cursor','next');const c=g.cursor(),before=g.snapshot();
  g.click('view');assert.equal(xy(g.cursor()),xy(c));g.click('cursor','focus');assert.equal(g.doc.activeElement.dataset.value,xy(c));
  g.click('view');g.run('cameraView=normalizeBattleView({zoom:1.8,panX:900,panY:900});render()');
  g.click('cursor','focus');assert.equal(g.doc.activeElement.dataset.value,xy(c));assert.ok(g.run('const q=Scene.camera(cameraAngle,false,cameraView)(tacticalCursor.x+.5,tacticalCursor.y+.5);q[0]>=55&&q[0]<=Scene.width-55&&q[1]>=40&&q[1]<=Scene.height-40'));
  assert.equal(g.snapshot(),before);assert.equal(JSON.parse(g.storage.get(SAVE)).suspended.battle.tacticalCursor,undefined);
  const prefs=open(file,new Map([[PREF,'malformed']]));assert.equal(prefs.run('tacticalPreferences.shortcuts'),true);assert.equal(prefs.run('tacticalPreferences.visibility'),'high');
 });
}

for(const file of files)test(file+' all unlocked synthetic mission configurations and command scans are read-only',()=>{
 const g=open(file);
 const result=JSON.parse(g.run(`(()=>{
  const p=E.newProfile();
  p.clears=Object.fromEntries(Object.keys(E.episodes).map(id=>[id,1]));
  p.expeditionClears=Object.fromEntries(Object.keys(E.expeditions).map(id=>[id,1]));
  p.annexAftermath='broadcast';E.updateRoster(p);
  let cases=0,scans=0,candidates=0;
  const verify=s=>{
   if(!s)return;
   state=s;resetControls();const unit=E.active(state),before=JSON.stringify(state);
   const modes=['move','basic','interact','use','handoff','assist','overwatch','order-advance','order-aid','order-brace','link-assault','link-exchange',...unit.skills.map(n=>'skill-'+indexOfSkill(n))];
   for(const m of modes){
    mode=m;const points=tacticalTargets(unit);scans++;candidates+=points.length;
    if(points.some(q=>!tacticalTileExists(q.x,q.y))||new Set(points.map(q=>coordinate(q.x,q.y))).size!==points.length)throw Error('Invalid candidates '+state.episode+' '+m);
    if(JSON.stringify(state)!==before)throw Error('Navigation scan mutated battle '+state.episode+' '+m);
   }
   cases++;
  };
  for(const path of ['broadcast','command']){
   p.annexAftermath=path;
   for(const id of Object.keys(E.episodes).filter(id=>E.episodeUnlocked(p,id)))
    for(const d of Object.keys(E.difficulties))verify(E.start(p,id,undefined,d));
  }
  for(const id of Object.keys(E.operations).filter(id=>E.operationUnlocked(p,id)))verify(E.startOperation(p,id));
  verify(E.startWorkshop(p));
  return JSON.stringify({cases,scans,candidates});
 })()`));
 assert.ok(result.cases>=100,result);assert.ok(result.scans>1000,result);assert.ok(result.candidates>0,result);
 console.log(file+' scope '+JSON.stringify(result));
});
