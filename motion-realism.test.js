'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{webcrypto}=require('node:crypto');
const ids=['rook','iven','nera','tarn','vey','cairn','lumen','sable','rook-field'],src=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
function load(ed='desktop'){const c=vm.createContext({atob,TextDecoder,crypto:webcrypto});for(const f of [ed==='web'?'character-roster-web-data.js':'character-roster-data.js','rigged-model.js','character-roster.js','detail-pack-pin.js','detail-pack.js'])vm.runInContext(src(f),c);return c;}
const neutral={weapon:0,crouch:0},dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),plus=(a,b)=>a.map((v,i)=>v+b[i]),rest=(m,j)=>{const out=[...m.d.nodes[j].translation];let parent=m.d.nodes.findIndex(n=>n.children?.includes(j));return parent<0?out:plus(out,rest(m,parent));};
const point=(b,r)=>r.map((_,i)=>b[i]*r[0]+b[i+4]*r[1]+b[i+8]*r[2]+b[i+12]);
const delta=(a,b)=>Math.max(...a.map((m,i)=>dist(Array.from(m),Array.from(b[i]))));
const motion=(c,p,step=0)=>c.CINRoster.motion({...neutral,...p},step);
const pose=(c,m,p,step=0)=>c.CINRigged.mixedPose(m,motion(c,p,step));
const file=()=>{const bytes=fs.readFileSync(path.join(__dirname,'web/silver-city/play/assets/detail-roster-088.json'));return {size:bytes.length,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
function verifyWalk(c,m,id){
 const G=c.CINRigged;let maxErr=0,stance=0,swing=0,minLift=Infinity,maxLift=0,maxLegacy=0;
 for(let i=0;i<=64;i++){const phase=i/64,b=pose(c,m,{previewClip:0,previewTime:phase}),old=G.localPose(m,0,phase,1);
  for(const [j,offset] of [[9,0],[12,.5]]){const f=G.footTrajectory(phase+offset),r=rest(m,j+2),v=point(b[j+2],r),target=plus(r,[0,f.lift,f.z]);maxErr=Math.max(maxErr,dist(v,target));
   const h=point(b[j],rest(m,j)),k=point(b[j+1],rest(m,j+1));assert.ok(Math.abs(dist(h,k)-Math.hypot(...m.d.nodes[j+1].translation))<1e-5,id);assert.ok(Math.abs(dist(k,v)-Math.hypot(...m.d.nodes[j+2].translation))<1e-5,id);
   if(f.contact){stance++;assert.ok(Math.abs(v[1]-r[1])<1e-5,id);maxLegacy=Math.max(maxLegacy,Math.abs(point(old[j+2],r)[1]-r[1]));}else{swing++;minLift=Math.min(minLift,v[1]-r[1]);maxLift=Math.max(maxLift,v[1]-r[1]);}
  }
 }
 assert.ok(maxErr<1e-5&&stance>0&&swing>0&&minLift>=-1e-6&&maxLift>.08&&maxLegacy>.015,id+': '+[maxErr,maxLegacy,maxLift]);
 assert.ok(delta(pose(c,m,{previewClip:0,previewTime:0}),pose(c,m,{previewClip:0,previewTime:1}))<1e-5,id+' cyclic seam');
 return maxErr;
}
test('analytic stance/swing trajectories match position and velocity at the stance and loop boundaries',()=>{const G=load().CINRigged,ep=1e-6;for(let boundary of [.62,1]){const a=G.footTrajectory(boundary-ep),b=G.footTrajectory(boundary),c=G.footTrajectory(boundary+ep);for(const k of ['z','lift','roll'])assert.ok(Math.abs((b[k]-a[k])/ep-(c[k]-b[k])/ep)<.001,k);}for(let i=0;i<=100;i++){const f=G.footTrajectory(i/100);assert.ok(f.lift>=0&&f.lift<=.088&&Math.abs(f.z)<.15);}});
test('all 18 baked roster meshes retain limb lengths, planted stance ankles, clearance and loop closure',()=>{const c=load();for(const id of ids)for(const lod of ['tactical','closeup'])verifyWalk(c,c.CINRoster.get(id,lod),id+lod);});
test('all nine optional high-detail rigs retain ankle targets and lengths with the original 512px pack',async()=>{const c=load('web');assert.ok(await c.CINDetail.loadFile(file()));for(const id of ids)verifyWalk(c,c.CINDetail.get(id).model,id);assert.ok(c.CINDetail.status().loaded.length<=2);});
test('locomotion starts and stops continuously, brace settles and the blended attacks return to the selected focus pose',()=>{const c=load(),G=c.CINRigged;for(const id of ids){const m=c.CINRoster.get(id,'tactical'),start=pose(c,m,{expression:'focus'});for(const phase of [.08,.6,.97]){const amp=1e-7,walk=pose(c,m,{expression:'focus',footLift:Math.cos(phase*2*Math.PI)*amp},81*Math.sin(phase*2*Math.PI)*amp);assert.ok(delta(start,walk)<1e-5,id);}
 const brace=pose(c,m,{expression:'focus',crouch:.16});assert.ok(delta(start,brace)>.02,id);for(const j of [11,14]){const r=rest(m,j);assert.ok(Math.abs(point(brace[j],r)[1]-r[1])<1e-5,id);}
 for(const p of [0,1e-6,1-1e-6,1])assert.ok(delta(start,pose(c,m,{expression:'focus',attackProgress:p,attackPeak:.43}))<1e-5,id+' fade '+p);
 const moving={expression:'focus',footLift:.4,crouch:.08},b=pose(c,m,moving,22);for(const p of [0,1e-6,1-1e-6,1])assert.ok(delta(b,pose(c,m,{...moving,attackProgress:p,attackPeak:.55},22))<1e-5,id+' overlap');
 assert.ok(pose(c,m,{...moving,attackProgress:.5},22).every(b=>Array.from(b).every(Number.isFinite)));}});
test('branch-timed attacks, ready head lead and expressions are bounded and preserve sampled weapon-head clearance',async()=>{const c=load();assert.ok(await c.CINDetail.loadFile(file()));for(const id of ids){const m=c.CINDetail.get(id).model,peak=id==='tarn'||id==='cairn'?.60:id==='iven'?.35:['nera','vey','lumen'].includes(id)?.30:.43;assert.ok(Math.abs(motion(c,{attackProgress:peak,attackPeak:peak}).time-.9)<1e-9);let min=Infinity;
 for(let i=0;i<=20;i++){const b=pose(c,m,{attackProgress:i/20,attackPeak:peak}),r=point(b[3],[0,.0018*924,0]);for(const part of m.primitives)for(let v=0;v<part.pos.length/3;v++)if(part.joint[v*4]===21&&part.weight[v*4]>=.99){const [q]=c.CINRigged.skinVertex(part.pos,part.normal,part.joint,part.weight,v,b);min=Math.min(min,dist(q,[r[0]/.0018,-r[2]/.0018,r[1]/.0018]));}}
 assert.ok(min>80,id+' head clearance '+min);const ready=motion(c,{previewClip:3,previewTime:.3});assert.equal(ready.layers[0].headLead,true);const lead=pose(c,m,{previewClip:3,previewTime:.3});assert.ok(delta(lead,c.CINRigged.mixedPose(m,{...ready,layers:[{...ready.layers[0],headLead:false}]}))>1e-4,id);}});
test('motion sampling is deterministic and introduces no persistent or network state',()=>{const c=load(),m=c.CINRoster.get('rook','tactical'),p={attackProgress:.41,attackPeak:.43,footLift:.5,crouch:.047,expression:'focus'},snapshot=JSON.stringify(p),a=pose(c,m,p,33);for(let i=0;i<5;i++)assert.equal(delta(a,pose(c,m,p,33)),0);assert.equal(JSON.stringify(p),snapshot);assert.doesNotMatch(src('rigged-model.js')+src('character-roster.js'),/\bfetch\s*\(|XMLHttpRequest|https?:\/\//);});
