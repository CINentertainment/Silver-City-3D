'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const L=require('./lighting'),R=require('./character-roster');
test('derived banks are deterministic, cached, bounded and immutable; skin, hair and metal channel stay exact',()=>{
 for(const s of [128,256,512]){
  const plane=s*s,raw=Uint8Array.from({length:35*plane},(_,i)=>(i*17+13)%256),source={s,plane,raw},before=hash(raw);
  const a=R.surfaceBank(source),b=R.surfaceBank({s,plane,raw:raw.slice()});
  assert.equal(a,R.surfaceBank(source));assert.equal(a.raw.length,raw.length);assert.equal(hash(a.raw),hash(b.raw));assert.equal(hash(raw),before);
  assert.deepEqual(a.raw.subarray(21*plane),raw.subarray(21*plane));
  for(let m=0;m<3;m++){
   const o=m*7*plane;assert.notEqual(hash(a.raw.subarray(o,o+6*plane)),hash(raw.subarray(o,o+6*plane)));
   assert.deepEqual(a.raw.subarray(o+6*plane,o+7*plane),raw.subarray(o+6*plane,o+7*plane));
   const rough=a.raw.subarray(o+5*plane,o+6*plane);assert.ok(new Set(rough).size>12);
   for(let i=o+3*plane;i<o+5*plane;i++)assert.ok(a.raw[i]>=57&&a.raw[i]<=198);
  }
 }
 assert.throws(()=>R.surfaceBank({s:1024,plane:1,raw:new Uint8Array(35)}),/budget/);
});
test('actual nine roster views use the new material banks while dedicated portrait retains original; topology, source and skin tones persist',()=>{
 const c=vm.createContext({atob,TextDecoder});for(const f of ['character-roster-web-data.js','rigged-model.js','character-roster.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c);
 const r=c.CINRoster,bank=r.getMaps(),pin=hash(bank.raw),looks=[['rook','Sword','Fire'],['iven','Lance','Ice'],['nera','Gun','Bloom'],['tarn','Hammer','Stone'],['vey','Gun','Spark'],['cairn','Hammer','Stone'],['lumen','Gun','Bloom'],['sable','Sword','Fire'],['rook','Sword','Fire',{outfit:'rookfield'}]];
 for(const [id,branch,spirit,cosmetics] of looks){
  const unit={id,branch,spirit,cosmetics,side:'ally',tier:1},source=r.get(r.modelKey(unit),'tactical'),body=r.bodyModel(source,r.modelKey(unit)),surface=r.surfaceModel(body);
  assert.equal(surface,r.surfaceModel(body));assert.equal(surface.primitives.length,body.primitives.length);
  for(let i=0;i<body.primitives.length;i++){const a=body.primitives[i],b=surface.primitives[i];for(const field of ['pos','normal','uv','ind','joint','weight'])assert.equal(a[field],b[field]);}
  const kinds=new Set(),args={unit,step:0,fine:true,sizePx:200,project:p=>[p[0],-p[2],p[1]],shade:(col,n,g,t,rough,metal,kind)=>{kinds.add(kind);assert.ok(n.every(Number.isFinite));return parseInt(col.slice(1),16);}};
  const t=r.render({...args,pose:{weapon:0,crouch:0,fullBodyArt:true}});
  assert.ok(t.length>1000&&t.some(q=>q[6]?.[3]===r.surfaceBank(bank)));assert.ok(kinds.has('woven')&&kinds.has('alloy'));
  const portrait=r.render({...args,pose:{weapon:0,crouch:0,portraitMode:'neutral'}});
  assert.ok(portrait.length>1000&&portrait.every(q=>!q[6]||q[6][3]===bank),id);
 }
 assert.equal(hash(bank.raw),pin);assert.equal(r.status().failed.length,0);
});
test('material-specific light distinguishes textiles, hide and alloy with finite bounded ink',()=>{
 const p=L.profile(0xb7caff,true),colors=new Set();
 for(const n of [[0,0,1],[0,1,0],[-.55,.53,.68],[-.5,.2,.84]])for(const k of ['woven','hide','alloy','surface','skin','hair']){
  const ink=L.shade(0x74828e,n,.55,.35,k,p);assert.ok(Number.isInteger(ink)&&ink>=0&&ink<=0xffffff);colors.add(ink);
 }
 assert.ok(colors.size>=12);
});
