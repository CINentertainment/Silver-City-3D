'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto,createHash}=require('node:crypto'),test=require('node:test'),assert=require('node:assert/strict');
const pin=require('./detail-pack-pin'),f=path.join(__dirname,'web/silver-city/play/assets',pin.file),bytes=fs.readFileSync(f);
const src=f=>fs.readFileSync(path.join(__dirname,f),'utf8'),file=b=>({size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)});
const ids=['rook','iven','nera','tarn','vey','cairn','lumen','sable','rook-field'];
function load(ed='web',extra={}){
 const c=vm.createContext({atob,TextDecoder,crypto:webcrypto,...extra});
 for(const f of [ed==='web'?'character-roster-web-data.js':'character-roster-data.js','rigged-model.js','character-roster.js','gpu-mesh.js','detail-pack-pin.js','detail-pack.js'])vm.runInContext(src(f),c);
 return c;
}
const unit={id:'rook',branch:'Sword',spirit:'Fire',side:'ally',tier:1},pose={crouch:0,weapon:0},args={unit,pose,step:0,project:p=>[p[0],-p[1],p[2]],shade:()=>0xffffff};
test('separate immutable pack byte pin, all nine new models, 512 textures, 22 joints and seven clips; bounded lazy cache',async()=>{
 assert.equal(bytes.length,pin.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),pin.sha256);
 const c=load(),D=c.CINDetail;assert.equal(D.status().ready,false);assert.ok(await D.loadFile(file(bytes)));
 const modelData=JSON.parse(bytes);assert.deepEqual(Object.keys(modelData.roster),ids);
 for(const id of ids){const a=D.get(id);assert.ok(a);assert.equal(a.bank.s,512);assert.equal(a.bank.raw.length,5*7*512*512);assert.equal(a.model.clips.length,7);assert.equal(a.model.d.nodes.length,22);assert.ok(a.model.vertices<=36000&&a.model.triangles>=27000);assert.ok(D.status().loaded.length<=2);}
 assert.equal(D.status().failed.length,0);D.clear();assert.equal(D.get('rook'),null);assert.equal(D.status().ready,false);assert.equal(D.status().loaded.length,0);
});
test('tampering with same-size data, wrong length, unavailable crypto, and stale completion fail closed without replacing valid pack',async()=>{
 const c=load(),D=c.CINDetail;assert.ok(await D.loadFile(file(bytes)));const rev=D.status().revision;
 const altered=Buffer.from(bytes);altered[100]^=1;assert.equal(await D.loadFile(file(altered)),false);assert.equal(D.status().revision,rev);assert.equal(D.status().ready,true);
 assert.equal(await D.loadFile({size:1,arrayBuffer(){throw Error('must not read')}}),false);
 assert.equal(await load('web',{crypto:null}).CINDetail.loadFile(file(bytes)),false);
 let resolve;const pending=D.loadFile({size:bytes.length,arrayBuffer:()=>new Promise(r=>resolve=r)});D.clear();resolve(await file(bytes).arrayBuffer());assert.equal(await pending,false);assert.equal(D.status().ready,false);
});
test('real roster chooses detail only for close-up and preserves tactical/default/fallback and GPU 512 atlas support',async()=>{
 for(const ed of ['web','desktop']){
  const c=load(ed),D=c.CINDetail,R=c.CINRoster;
  const before=R.render({...args,fine:false,sizePx:80});assert.ok(before.length>0);
  assert.ok(await D.loadFile(file(bytes)));const after=R.render({...args,fine:false,sizePx:80});assert.equal(after.length,before.length);assert.equal(D.status().draws,0);
  const high=R.render({...args,fine:true,sizePx:250});assert.ok(high.length>before.length);assert.equal(D.status().draws,1);const p=c.CINGpuMesh.prepare(high,2,-4,-4,64,64);assert.ok(p);assert.equal(p.bank.s,512);
  D.fail('rook');const fallback=R.render({...args,fine:true,sizePx:250});assert.ok(fallback.length>0);assert.equal(D.status().draws,1);assert.equal(D.status().failed.length,1);
 }
});
test('hosted download uses fixed same-origin data-only path and bounded byte stream; overrun fails',async()=>{
 let opts,url,cancel=false;const response=b=>({ok:true,body:{getReader:()=>{let offset=0;return {async read(){if(offset>=b.length)return {done:true};const v=b.subarray(offset,offset+65536);offset+=v.length;return {value:v,done:false};},async cancel(){cancel=true;}};}}});
 const c=load('web',{location:{protocol:'https:'},fetch:async(u,o)=>{url=u;opts=o;return response(bytes);}});
 assert.ok(await c.CINDetail.loadHosted());assert.equal(url,'/silver-city/play/assets/'+pin.file);assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
 const b=load('web',{location:{protocol:'https:'},fetch:async()=>response(Buffer.concat([bytes,Buffer.from([0])]))});assert.equal(await b.CINDetail.loadHosted(),false);assert.equal(cancel,true);
 const local=load('web',{location:{protocol:'file:'},fetch(){throw Error('must not fetch')}});assert.equal(await local.CINDetail.loadHosted(),false);
});
test('both documents include loader and pin, never embed detail payload, and fit prior budgets',()=>{
 for(const f of ['Play-Silver-City.html','web/silver-city/play/index.html']){const h=src(f);assert.ok(h.includes(src('detail-pack.js'))&&h.includes(pin.sha256));assert.ok(!h.includes(bytes.toString('utf8')));assert.match(h,/Choose detail pack/);assert.ok(Buffer.byteLength(h)<(f.includes('web/')?3*1024*1024-4096:4*1024*1024));}
});

test('all nine detail rigs deform across the seven original clips and retain sampled weapon/head clearance',async()=>{
 const c=load(),D=c.CINDetail;assert.ok(await D.loadFile(file(bytes)));
 for(const id of ids){
  const m=D.get(id).model;const samples=[];
  for(let clip=0;clip<7;clip++){
   const a=c.CINRigged.localPose(m,clip,.24,1),b=c.CINRigged.localPose(m,clip,.74,1);
   assert.ok(a.every(q=>Array.from(q).every(Number.isFinite))&&b.every(q=>Array.from(q).every(Number.isFinite)));
   let diff=0;
   for(let k=0;k<a.length;k++)for(let j=0;j<a[k].length;j++)diff+=Math.abs(a[k][j]-b[k][j]);
   assert.ok(diff>1e-6,id+' clip '+clip);samples.push(diff);
   for(const p of m.primitives){const i=Math.floor(p.pos.length/6);const [v,n]=c.CINRigged.skinVertex(p.pos,p.normal,p.joint,p.weight,i,b);assert.ok(v.every(Number.isFinite)&&n.every(Number.isFinite));}
  }
  let min=Infinity;for(let t=0;t<=1.001;t+=.05){const b=c.CINRigged.localPose(m,1,t,1),a=b[3],y=.0018*924,head=[(a[4]*y+a[12])/.0018,-(a[6]*y+a[14])/.0018,(a[5]*y+a[13])/.0018];for(const p of m.primitives)for(let i=0;i<p.pos.length/3;i++){if(p.joint[i*4]!==21||p.weight[i*4]<.99)continue;const [v]=c.CINRigged.skinVertex(p.pos,p.normal,p.joint,p.weight,i,b);min=Math.min(min,Math.hypot(...v.map((x,j)=>x-head[j])));}}
  assert.ok(min>80&&Number.isFinite(min),id+': '+min);
 }
});
