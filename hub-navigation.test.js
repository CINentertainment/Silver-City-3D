'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=require('./engine');
const SAVE='silver-city-rescue-v1';
const EDITIONS=['Play-Silver-City.html','web/silver-city/play/index.html'];
const attr=(tag,key)=>tag.match(new RegExp('(?:^|\\s)'+key+'="([^"]*)"'))?.[1];
// A DOM-contract harness for native disclosures and visible-button activation.
// Real layout, assistive technology and keyboard-native summary behavior still
// require browser/device acceptance; no DOM behavior is asserted from a screenshot.
function openGame(file,storage=new Map(),extra={}){
 const handlers={},writes=[];let html='',details=[],buttons=[],heading=null;
 const body={tagName:'BODY',dataset:{},closest:()=>null};
 const doc={activeElement:body,documentElement:{dataset:{edition:file.startsWith('web/')?'web':''}},querySelector:()=>panel};
 const makeFocus=(node)=>Object.assign(node,{focus(){doc.activeElement=this;}});
 const makeDetails=(tag)=>{
  const d={dataset:{key:attr(tag,'data-key')},open:/\sopen(?:\s|>)/.test(tag)};
  d.summary=makeFocus({tagName:'SUMMARY',dataset:{},closest:sel=>sel==='details[data-key]'?d:null});
  d.querySelector=sel=>sel==='summary'?d.summary:null;return d;
 };
 const panel={
  get innerHTML(){return html;},
  set innerHTML(v){
   html=v;details=[];buttons=[];doc.activeElement=body;
   heading=v.includes('class="panel briefing"')?makeFocus({tagName:'H2',dataset:{},setAttribute(k,val){this[k]=val;},closest:()=>null}):null;
   const stack=[];
   for(const [tag] of v.matchAll(/<details\b[^>]*>|<\/details>|<button\b[^>]*>/g)){
    if(tag.startsWith('<details')){const d=makeDetails(tag);details.push(d);stack.push(d);}
    else if(tag==='</details>')stack.pop();
    else{
     const parents=[...stack];
     const n=makeFocus({tagName:'BUTTON',dataset:{action:attr(tag,'data-action'),value:attr(tag,'data-value')},disabled:/\sdisabled(?:\s|>)/.test(tag),pressed:attr(tag,'aria-pressed'),
      closest(sel){return sel==='button[data-action]'?this:null;},getClientRects:()=>parents.every(d=>d.open)?[{}]:[]});
     buttons.push(n);
    }
   }
  },
  querySelectorAll(sel){if(sel==='details'||sel==='details[data-key]')return details;if(sel==='details[open]')return details.filter(d=>d.open);if(sel==='[data-action], [data-change]')return buttons;return [];},
  querySelector(sel){if(sel==='.briefing h2')return heading;const key=sel.match(/^\[data-key="([^"]+)"\]$/)?.[1];return key?details.find(d=>d.dataset.key===key):null;},
  contains(n){return n!==body;},addEventListener(k,fn){handlers[k]=fn;}
 };
 const context=vm.createContext({document:doc,location:{protocol:'file:'},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>{writes.push(k);storage.set(k,v);}},setTimeout:()=>1,clearTimeout:()=>{},...extra});
 const run=code=>vm.runInContext(code,context);
 for(const [,script]of fs.readFileSync(path.join(__dirname,file),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(script);
 const detail=key=>details.find(d=>d.dataset.key===key);
 const toggle=(key,open)=>{const d=detail(key);assert.ok(d,key);d.open=open;d.summary.focus();};
 const click=(action,value='')=>{const n=buttons.find(b=>b.dataset.action===action&&b.dataset.value===value&&b.getClientRects().length&&!b.disabled);assert.ok(n,action+' '+value+' visible and enabled');n.focus();handlers.click({target:n});};
 const nav=()=>html.match(/<nav class="hub-navigation"[\s\S]*?<\/nav>/)?.[0]||'';
 return {run,doc,storage,writes,click,detail,toggle,nav,panel,buttons:()=>buttons,heading:()=>heading};
}
for(const file of EDITIONS){
 test(file+' primary routes and four groups cover the complete existing hub exactly once',()=>{
  const g=openGame(file),nav=g.nav(),ids=[...nav.matchAll(/data-action="menu" data-value="([^"]+)"/g)].map(m=>m[1]);
  const originals=JSON.parse(g.run('JSON.stringify(Object.keys(hubMenus))'));
  assert.equal(ids.length,27);assert.equal(new Set(ids).size,27);assert.deepEqual([...ids].sort(),originals.sort());
  assert.deepEqual(ids.slice(0,6),['home','campaign','squad','academy','cosmetics','saves']);
  assert.equal((nav.match(/class="hub-menu-group/g)||[]).length,4);
  assert.equal((nav.match(/aria-pressed="true"/g)||[]).length,1);
  for(const key of ['missions','preparation','base','records'])assert.equal(g.detail('hub-nav-'+key).open,false);
  assert.match(g.panel.innerHTML,/Start Campaign/);assert.match(g.panel.innerHTML,/New to Silver City/);
  assert.equal(g.writes.filter(k=>k===SAVE).length,0);
 });
 test(file+' native disclosure open state and active destination survive render without checkpoint writes',()=>{
  const g=openGame(file),before=g.run('JSON.stringify(profile)');
  g.toggle('hub-nav-missions',true);g.toggle('hub-nav-records',true);g.run('render()');
  assert.equal(g.detail('hub-nav-missions').open,true);assert.equal(g.detail('hub-nav-records').open,true);
  assert.equal(g.doc.activeElement,g.detail('hub-nav-records').summary);
  g.click('menu','journal');
  assert.equal(g.run('menu'),'journal');assert.ok(g.detail('hub-nav-records').open);
  assert.match(g.nav(),/Current: Journal/);
  assert.equal(g.doc.activeElement.dataset.value,'journal');
  g.toggle('hub-nav-records',false);g.run('render()');
  assert.equal(g.detail('hub-nav-records').open,false);
  assert.match(g.nav(),/Current: Journal/);
  assert.equal(g.run('JSON.stringify(profile)'),before);assert.equal(g.writes.filter(k=>k===SAVE).length,0);
 });
 test(file+' direct advanced route reveals its category and keeps ordinary menu selection intact',()=>{
  const g=openGame(file),before=g.run('JSON.stringify(profile)');
  g.click('logistics-open');assert.equal(g.run('menu'),'logistics');
  assert.equal(g.detail('hub-nav-preparation').open,true);
  assert.match(g.nav(),/Current: Logistics/);
  assert.equal(g.detail('hub-nav-missions').open,false);
  g.click('menu','home');assert.equal(g.run('menu'),'home');
  assert.doesNotMatch(g.nav(),/Current: Logistics/);
  assert.equal(g.run('JSON.stringify(profile)'),before);assert.equal(g.writes.filter(k=>k===SAVE).length,0);
 });
 test(file+' selected mission briefing and deployment precede optional mission list; focus and unlocks preserved',()=>{
  const profile=E.newProfile();profile.clears={rescue:1};
  const storage=new Map([[SAVE,JSON.stringify(profile)]]),g=openGame(file,storage);
  const prior=storage.get(SAVE);g.click('continue-campaign');
  assert.equal(g.run('menu'),'campaign');
  assert.equal(g.doc.activeElement,g.heading());assert.equal(g.heading().tabindex,'-1');
  const h=g.panel.innerHTML;
  assert.ok(h.indexOf('class="panel briefing"')<h.indexOf('class="row readiness-deploy"'));
  assert.ok(h.indexOf('class="row readiness-deploy"')<h.indexOf('data-key="mission-selection"'));
  assert.equal(g.detail('mission-selection').open,false);
  assert.ok(g.buttons().some(b=>b.dataset.action==='deploy'&&!b.disabled&&b.getClientRects().length));
  g.toggle('mission-selection',true);g.toggle('episode-locks',true);g.run('render()');
  assert.ok(g.detail('mission-selection').open);assert.ok(g.detail('episode-locks').open);
  assert.equal(storage.get(SAVE),prior);
  const available=g.buttons().filter(b=>b.dataset.action==='episode'&&!b.disabled&&b.getClientRects().length);
  assert.ok(available.length>=2);g.click('episode','rescue');
  assert.equal(g.run('episode'),'rescue');assert.ok(g.detail('mission-selection').open);
  assert.ok(g.buttons().some(b=>b.dataset.action==='episode'&&b.disabled));
 });
 test(file+' first mission deploys and reloads its original suspended checkpoint without hub state',()=>{
  const g=openGame(file);
  g.click('continue-campaign');g.click('deploy');assert.equal(g.run('state.phase'),'battle');
  const checkpoint=JSON.parse(g.storage.get(SAVE));
  assert.equal(checkpoint.suspended.battle.episode,'rescue');
  assert.equal(Object.hasOwn(checkpoint,'hubNavigation'),false);
  assert.equal(Object.hasOwn(checkpoint,'renderedHubMenu'),false);
  const resumed=openGame(file,g.storage);
  assert.match(resumed.panel.innerHTML,/Suspended battle/);
  assert.equal(resumed.nav(),'');
  resumed.click('resume-battle');assert.equal(resumed.run('state.episode'),'rescue');
 });
}

for(const file of EDITIONS){
 test(file+' detail loading disables duplicates, exposes an accessible cancel action and preserves guest checkpoint',async()=>{
  const g=openGame(file,new Map(),{location:{protocol:'https:'},fetch:()=>new Promise(()=>{}),AbortController});
  const prior=g.run('JSON.stringify(profile)');g.click('menu','cosmetics');
  assert.match(g.panel.innerHTML,/role="status" aria-live="polite"/);
  g.click('detail-hosted');
  assert.equal(g.run('CINDetail.status().pending'),true);
  assert.equal(g.buttons().find(b=>b.dataset.action==='detail-hosted').disabled,true);
  assert.ok(g.buttons().some(b=>b.dataset.action==='detail-cancel'&&!b.disabled));
  g.click('detail-cancel');await new Promise(r=>setImmediate(r));
  assert.equal(g.run('CINDetail.status().pending'),false);assert.match(g.panel.innerHTML,/Detail pack loading canceled/);
  assert.equal(g.buttons().find(b=>b.dataset.action==='detail-hosted').disabled,false);
  assert.equal(g.buttons().some(b=>b.dataset.action==='detail-cancel'),false);
  assert.equal(g.run('JSON.stringify(profile)'),prior);assert.equal(g.writes.filter(k=>k===SAVE).length,0);
  g.click('menu','home');assert.equal(g.run('menu'),'home');
 });
}
