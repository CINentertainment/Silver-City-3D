'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto'),test=require('node:test'),assert=require('node:assert/strict');
const src=f=>fs.readFileSync(path.join(__dirname,f),'utf8'),ids=['rook','iven','nera','tarn','vey','cairn','lumen','sable','rook-field'];
function load(ed='desktop'){const c=vm.createContext({atob,TextDecoder,crypto:webcrypto});for(const f of [ed==='web'?'character-roster-web-data.js':'character-roster-data.js','lighting.js','rigged-model.js','character-roster.js','detail-pack-pin.js','detail-pack.js'])vm.runInContext(src(f),c);return c;}
const clean=x=>JSON.parse(JSON.stringify(x));
test('bounded finite performance with deterministic blink timing, smooth edges, neutral endpoints and reduced motion snapshot',()=>{
 const R=load().CINRoster;
 for(const mode of ['neutral','blink','cinematic','focus','resolve'])for(let i=0;i<=100;i++){const f=R.facePerformance(mode,i/100);assert.ok([f.blink,f.focus,f.resolve].every(v=>v>=0&&v<=1));assert.ok(Math.abs(f.gaze)<=.075&&Math.abs(f.breath)<=.012);assert.deepEqual(clean(f),clean(R.facePerformance(mode,i/100)));}
 assert.equal(R.facePerformance('blink',.45).blink,1);assert.equal(R.facePerformance('blink',0).blink,0);assert.equal(R.facePerformance('blink',1).blink,0);assert.equal(R.facePerformance('cinematic',.22).blink,1);assert.equal(R.facePerformance('cinematic',.77).blink,1);assert.equal(R.facePerformance('cinematic',1).blink,0);assert.equal(R.facePerformance('unknown',.5),null);
 assert.ok(R.facePerformance('blink',.28+.00001).blink<1e-6);
});
function checkModel(c,m){
 const R=c.CINRoster,G=c.CINRigged;let changed=0,eyeWhite=0,pupil=0;
 const blink=R.facePerformance('blink',.45);
 for(const p of m.primitives){
  const raw=Buffer.from(p.pos.buffer,p.pos.byteOffset,p.pos.byteLength).toString('hex'),q=R.faceVertices(m,p,blink);
  assert.equal(q.length,p.pos.length);assert.ok(q.every(Number.isFinite));
  for(let i=0;i<p.pos.length/3;i++){if(q[i*3+1]!==p.pos[i*3+1]||q[i*3+2]!==p.pos[i*3+2]){changed++;assert.equal(q[i*3],p.pos[i*3]);assert.ok(Math.abs(q[i*3+1]-p.pos[i*3+1])<=.025);assert.ok(Math.abs(q[i*3+2]-p.pos[i*3+2])<=.0036);
    if(['#cbbcb0','#ded3c4'].includes(p.color))eyeWhite++;
    if([7,8].includes(p.joint[i*4]))pupil++;
  }}
  assert.equal(Buffer.from(p.pos.buffer,p.pos.byteOffset,p.pos.byteLength).toString('hex'),raw);assert.equal(R.faceVertices(m,p,R.facePerformance('blink',0)),p.pos);
 }
 assert.ok(changed>0&&eyeWhite>0&&pupil>0,`${changed}, ${eyeWhite}, ${pupil}`);
 const base=G.mixedLocal(m,R.motion({portraitMode:'neutral',previewTime:0},0));
 for(let i=0;i<=10;i++){const plan=R.motion({portraitMode:'cinematic',previewTime:i/10},0),v=G.mixedLocal(m,plan),bones=G.mixedPose(m,plan);assert.ok(bones.every(b=>b.every(Number.isFinite)));for(const j of [0,9,10,11,12,13,14,15,16,17,18,19,20,21])assert.deepEqual(clean(v[j]),clean(base[j]));}
}
test('all 18 desktop LODs deform actual eyelid/eye surfaces, keep source bytes and leg/weapon transforms intact',()=>{const c=load();for(const id of ids)for(const lod of ['tactical','closeup'])checkModel(c,c.CINRoster.get(id,lod));});
test('all nine original 512px detail models have bounded facial geometry and exact neutral restoration',async()=>{const c=load('web'),b=fs.readFileSync(path.join(__dirname,'web/silver-city/play/assets/detail-roster-088.json'));assert.ok(await c.CINDetail.loadFile({size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}));for(const id of ids){checkModel(c,c.CINDetail.get(id).model);assert.ok(c.CINDetail.status().loaded.length<=2);}});
test('portrait dermal tones are bounded, varied and retain original mesh/material identity',()=>{const c=load(),R=c.CINRoster;for(const id of ids){const m=R.get(id,'closeup');const p=m.primitives.find(x=>x.tex===3&&x.pos.length>=1800),before=p.color,t=R.portraitTones(m,p);assert.equal(t.length,p.pos.length/3);assert.ok(new Set(t).size>4);assert.ok(t.every(v=>/^#[0-9a-f]{6}$/.test(v)));assert.equal(p.color,before);assert.equal(R.portraitTones(m,p),t);}});
test('portrait-only material response stays bounded and differs from tactical skin response',()=>{const L=load().CINLighting,base=L.profile(0x8465b8,true,0),p={...base,portrait:true};let changed=0;for(const kind of ['skin','hair','surface'])for(const n of [[0,1,0],[0,0,1],[1,0,0],[-1,0,0]]){const a=L.shade(0xb8795d,n,.65,0,kind,base),b=L.shade(0xb8795d,n,.65,0,kind,p);assert.ok(Number.isInteger(b)&&b>=0&&b<=0xffffff);if(a!==b)changed++;}assert.ok(changed>4);});
test('both editions ship the exact runtime, portrait controls, version and bounded document size',()=>{for(const f of ['Play-Silver-City.html','web/silver-city/play/index.html']){const h=src(f);assert.ok(h.includes(src('character-roster.js'))&&h.includes(src('scene.js'))&&h.includes(src('lighting.js')));assert.ok(h.includes("const buildNumber = '0.84.0'")&&h.includes("button('armory-motion','Blink','blink')")&&h.includes("button('armory-motion','Cinematic','cinematic')"));assert.ok(Buffer.byteLength(h)<(f.startsWith('web/')?3*1024*1024-4096:4*1024*1024));}});
