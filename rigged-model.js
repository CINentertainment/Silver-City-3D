/* Native offline GLB skinning for CIN's release-pinned Rook pilot. GPU/remote
   dependencies are not required: the existing per-actor depth rasterizer owns
   projection, lighting, occlusion, selection, effects and presentation. */
(function(root){'use strict';
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mul=(a,b)=>{const c=new Float64Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)c[j*4+i]+=a[k*4+i]*b[j*4+k];return c;};
const trs=(t=[0,0,0],q=[0,0,0,1])=>{const h=Math.hypot(...q)||1,[x,y,z,w]=q.map(v=>v/h);return [1-2*y*y-2*z*z,2*x*y+2*z*w,2*x*z-2*y*w,0,2*x*y-2*z*w,1-2*x*x-2*z*z,2*y*z+2*x*w,0,2*x*z+2*y*w,2*y*z-2*x*w,1-2*x*x-2*y*y,0,...t,1];};
function slerp(a,b,t){let dot=a.reduce((n,x,i)=>n+x*b[i],0);if(dot<0){b=b.map(v=>-v);dot=-dot;}let v;if(dot>.9995)v=a.map((x,i)=>x+(b[i]-x)*t);else{const d=Math.acos(clamp(dot,-1,1)),s=Math.sin(d);v=a.map((x,i)=>(x*Math.sin((1-t)*d)+b[i]*Math.sin(t*d))/s);}const n=Math.hypot(...v)||1;return v.map(x=>x/n);}
function decode(encoded){if(typeof root.atob==='function'){const s=root.atob(encoded),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b;}if(typeof Buffer!=='undefined')return Uint8Array.from(Buffer.from(encoded,'base64'));throw Error('No base64 decoder');}
const need=(b,m)=>{if(!b)throw Error(m);};
// CIN-LZ1: literal runs and bounded 16-bit backward copies. Decoding is
// synchronous, allocation-bounded, and produces the original GLB bytes.
function unpack(packed,size){need(packed instanceof Uint8Array&&Number.isInteger(size)&&size>=28&&size<=2*1024*1024&&packed.length<=size+Math.ceil(size/128),'Invalid packet budget');const out=new Uint8Array(size);let i=0,j=0;while(i<packed.length){const control=packed[i++];if(control<128){const n=control+1;need(i+n<=packed.length&&j+n<=size,'Invalid literal run');out.set(packed.subarray(i,i+n),j);i+=n;j+=n;}else{const n=control-128+3;need(i+2<=packed.length&&j+n<=size,'Invalid match run');const d=packed[i]|packed[i+1]<<8;i+=2;need(d>0&&d<=j,'Invalid backward distance');for(let k=0;k<n;k++){out[j]=out[j-d];j++;}}}need(j===size,'Truncated packet');return out;}
function assetBytes(a){need(a?.encoding==='cin-lz1'&&typeof a.base64==='string'&&a.base64.length<=2700000,'Model absent');const packed=decode(a.base64);need(packed.length===a.packedBytes,'Unexpected packet size');return unpack(packed,a.bytes);}

function parse(bytes){
  need(bytes instanceof Uint8Array&&bytes.length>=28&&bytes.length<=2*1024*1024,'Model byte budget');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);need(v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===bytes.length,'Invalid GLB header');
  const n=v.getUint32(12,true),start=n+28;need(n%4===0&&n<=256*1024&&start<=bytes.length&&v.getUint32(16,true)===0x4e4f534a&&v.getUint32(24+n,true)===0x004e4942&&v.getUint32(20+n,true)===bytes.length-start,'Invalid GLB chunks');
  const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,20+n)));need(d.asset?.version==='2.0'&&d.buffers?.length===1&&!d.buffers[0].uri&&d.buffers[0].byteLength<=bytes.length-start&&!d.extensionsUsed&&!d.extensionsRequired&&d.meshes?.length===1&&d.skins?.length===1&&d.nodes?.length===18&&d.skins[0].joints?.length===17&&d.animations?.length===3,'Unexpected pilot model inventory');
  const cache=new Map(),types={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},sizes={5121:1,5123:2,5125:4,5126:4},read={5121:'getUint8',5123:'getUint16',5125:'getUint32',5126:'getFloat32'};
  function data(i,dim,comps){const a=d.accessors?.[i];need(a&&types[a.type]===dim&&comps.includes(a.componentType),'Unexpected accessor type');if(cache.has(i))return cache.get(i);const b=d.bufferViews?.[a.bufferView],size=sizes[a.componentType],stride=b?.byteStride??dim*size,offset=start+(b?.byteOffset??0)+(a.byteOffset??0);need(b&&b.buffer===0&&Number.isInteger(a.count)&&a.count>=1&&a.count*dim<=400000&&offset>=start&&offset+(a.count-1)*stride+dim*size<=bytes.length&&offset+(a.count-1)*stride+dim*size<=start+(b.byteOffset??0)+b.byteLength,'Accessor out of bounds');const out=new Float32Array(a.count*dim);for(let k=0;k<a.count;k++)for(let j=0;j<dim;j++){let val=v[read[a.componentType]](offset+k*stride+j*size,true);if(a.normalized)val/=a.componentType===5121?255:65535;need(Number.isFinite(val),'Nonfinite data');out[k*dim+j]=val;}cache.set(i,out);return out;}
  let vertices=0,triangles=0;const primitives=d.meshes[0].primitives.map(p=>{need(p.mode===4&&Number.isInteger(p.material)&&d.materials[p.material],'Invalid material or mode');const a=p.attributes,pos=data(a.POSITION,3,[5126]),normal=data(a.NORMAL,3,[5126]),joint=data(a.JOINTS_0,4,[5121,5123]),weight=data(a.WEIGHTS_0,4,[5121,5123,5126]),ind=data(p.indices,1,[5121,5123,5125]),count=pos.length/3;
    need(normal.length===pos.length&&joint.length===count*4&&weight.length===count*4&&ind.length%3===0,'Invalid vertex counts');vertices+=count;triangles+=ind.length/3;need(vertices<=30000&&triangles<=35000,'Mesh budget');
    for(let i=0;i<count;i++){let sum=0;for(let k=0;k<4;k++){const j=i*4+k;need(Number.isInteger(joint[j])&&joint[j]>=0&&joint[j]<17&&weight[j]>=0&&weight[j]<=1,'Invalid skin');sum+=weight[j];}need(Math.abs(sum-1)<.02,'Invalid skin weight sum');}
    need(ind.every(x=>Number.isInteger(x)&&x>=0&&x<count),'Index out of bounds');const m=d.materials[p.material],pbr=m.pbrMetallicRoughness,hex=pbr.baseColorFactor.slice(0,3).map(v=>Math.round(clamp(v)*255).toString(16).padStart(2,'0')).join(''),gloss=m.emissiveFactor?2:1-pbr.roughnessFactor;
    return {pos,normal,joint,weight,ind:new Uint32Array(ind),color:'#'+hex,gloss,double:m.doubleSided,kind:gloss===2?0:hex==='cc9271'?1:gloss<.16?2:3};});
  const inverse=data(d.skins[0].inverseBindMatrices,16,[5126]);need(inverse.length===272,'Invalid bind matrices');const visited=new Set();function visit(i){need(Number.isInteger(i)&&i>=0&&i<17&&!visited.has(i),'Invalid skeleton hierarchy');visited.add(i);const n=d.nodes[i];need(n.translation?.length===3&&n.translation.every(Number.isFinite)&&n.rotation?.length===4&&n.rotation.every(Number.isFinite),'Invalid bind transform');for(const j of n.children??[])visit(j);}visit(0);need(visited.size===17&&d.skins[0].joints.every((j,i)=>j===i),'Unsupported joint mapping');
  const clips=d.animations.map(a=>{need(a.channels.length<=17,'Clip budget');return {name:a.name,channels:a.channels.map(c=>{const s=a.samplers[c.sampler],kind=c.target.path,j=c.target.node;need(s.interpolation==='LINEAR'&&['rotation','translation'].includes(kind)&&j>=0&&j<17,'Unsupported track');const t=data(s.input,1,[5126]),dim=kind==='rotation'?4:3,out=data(s.output,dim,[5126]);need(t.length>=2&&t[0]===0&&t[t.length-1]===1&&t.every((v,i)=>i===0||v>t[i-1])&&out.length===t.length*dim,'Invalid animation track');return {j,kind,t,out,dim};})};});
  need(clips.map(c=>c.name).join('|')==='Walk cycle|Sword wind-up and strike|Brace','Unexpected animation clips');return {d,primitives,inverse,clips,vertices,triangles};
}
// 092: sample local transforms first, then blend on the skeleton. The original
// localPose path remains available for the pilot and asset-integrity checks.
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const faceJoints=new Set(['jaw','browL','browR','eyeL','eyeR']);
function localTransforms(model,layers,eased=false){
  const nodes=model.d.nodes.slice(0,model.inverse.length/16),local=nodes.map(n=>({t:n.translation.slice(),q:n.rotation.slice()}));
  for(const {clip:index,time:phase,strength:amount=1,facialOnly=false,headLead=false} of layers){
    if(index<0||!model.clips[index]||amount<=0)continue;
    for(const c of model.clips[index].channels){
      if(facialOnly&&!faceJoints.has(nodes[c.j].name))continue;
      const lead=headLead?Math.sin(Math.PI*clamp(phase))*(nodes[c.j].name==='head'?.09:-.04):0;
      const t=clamp(phase+lead);let k=0;while(k<c.t.length-2&&c.t[k+1]<t)k++;
      let f=(t-c.t[k])/(c.t[k+1]-c.t[k]);if(eased)f=smooth(f);
      const a=Array.from(c.out.subarray(k*c.dim,(k+1)*c.dim)),b=Array.from(c.out.subarray((k+1)*c.dim,(k+2)*c.dim));
      const val=c.kind==='rotation'?slerp(a,b,f):a.map((v,i)=>v+(b[i]-v)*f),node=local[c.j];
      if(c.kind==='rotation')node.q=slerp(node.q,val,amount);else node.t=node.t.map((v,i)=>v+(val[i]-v)*amount);
    }
  }return local;
}
function matrices(model,local){const nodes=model.d.nodes,w=[];function walk(j,parent){w[j]=mul(parent,trs(local[j].t,local[j].q));for(const child of nodes[j].children??[])walk(child,w[j]);}walk(0,I());return w.map((a,j)=>mul(a,model.inverse.subarray(j*16,j*16+16)));}
function localPose(model,clip=-1,time=0,strength=1,expression=null){return matrices(model,localTransforms(model,[{clip,time,strength},...(expression?[{...expression,facialOnly:true}]:[])]));}
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((r,v,i)=>r+v*b[i],0),norm=a=>{const n=Math.hypot(...a);return n>1e-9?scale(a,1/n):[0,0,1];};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const qmul=(a,b)=>{const [x,y,z,w]=a,[i,j,k,h]=b;return [w*i+x*h+y*k-z*j,w*j-x*k+y*h+z*i,w*k+x*j-y*i+z*h,w*h-x*i-y*j-z*k];};
const conj=q=>[-q[0],-q[1],-q[2],q[3]],axisQ=(a,t)=>[...scale(a,Math.sin(t/2)),Math.cos(t/2)],qrot=(q,v)=>qmul(qmul(q,[...v,0]),conj(q)).slice(0,3);
function aim(a,b){a=norm(a);b=norm(b);const d=clamp(dot(a,b),-1,1);if(d<-.99999)return axisQ(norm(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0])),Math.PI);const v=[...cross(a,b),1+d];return scale(v,1/Math.hypot(...v));}
// Analytic periodic stride: 62% stance with a flat ankle trajectory, 38%
// swing with smooth heel/toe clearance. Position and velocity match at wrap.
function footTrajectory(phase){const p=((phase%1)+1)%1,stance=.62,stride=.125;if(p<stance)return {z:-stride+2*stride*p/stance,lift:0,roll:0,contact:true};const t=(p-stance)/(1-stance),v=2*stride*(1-stance)/stance,h=t*t*(3-2*t),arc=Math.sin(Math.PI*t)**2;return {z:stride*(1-2*h)+v*(2*t*t*t-3*t*t+t),lift:.088*arc,roll:.14*Math.sin(2*Math.PI*t)*arc,contact:false};}
function solveLeg(nodes,local,index,target,roll,weight){
  const hip=local[index],calf=local[index+1],foot=local[index+2],pelvis=local[0];
  const a=nodes[index+1].translation,b=nodes[index+2].translation,L=Math.hypot(...a),M=Math.hypot(...b);
  // Solve in pelvis-local coordinates; preserve the two original segment lengths.
  const end=sub(qrot(conj(pelvis.q),sub(target,pelvis.t)),hip.t),direction=norm(end),length=clamp(Math.hypot(...end),Math.abs(L-M)+.001,L+M-.001);
  const axis=norm(sub([index===9?-.12:.12,0,-1],scale(direction,dot([index===9?-.12:.12,0,-1],direction))));
  const along=(L*L-M*M+length*length)/(2*length),knee=add(scale(direction,along),scale(axis,Math.sqrt(Math.max(0,L*L-along*along))));
  const lower=sub(scale(direction,length),knee),q1=aim(a,knee),q2=aim(b,qrot(conj(q1),lower)),worldQ=qmul(pelvis.q,qmul(q1,q2)),q3=qmul(conj(worldQ),axisQ([1,0,0],roll));
  hip.q=slerp(hip.q,q1,weight);calf.q=slerp(calf.q,q2,weight);foot.q=slerp(foot.q,q3,weight);
}
function mixedLocal(model,plan){
  const local=localTransforms(model,plan.layers,true),nodes=model.d.nodes;
  if(nodes.length!==22)return local;
  if(plan.face){
    const f=plan.face;
    // Very small conjugate eye turns, head/chest breathing and authored
    // brow/jaw expression layers. No translation of the root or feet.
    for(const i of [7,8])local[i].q=qmul(local[i].q,axisQ([0,1,0],f.gaze));
    local[3].q=qmul(local[3].q,axisQ([1,0,0],f.breath));
    local[2].q=qmul(local[2].q,axisQ([1,0,0],f.breath*.3));
  }
  const gait=clamp(plan.gait||0),brace=clamp(plan.brace||0),phase=plan.phase||0,turn=clamp(plan.turn||0,-1,1),step=Math.sin(phase*2*Math.PI);
  if(gait>0){
    // Pelvis transfer is internal to the rig; camera/world position stays on the
    // tactical route. Mild chest counter-rotation keeps the head more stable.
    local[0].t=add(local[0].t,[.018*step*gait,-(.055+.009*Math.cos(phase*4*Math.PI))*gait,0]);
    local[0].q=qmul(local[0].q,axisQ([0,0,1],-.028*step*gait));
    local[1].q=qmul(local[1].q,axisQ([0,1,0],.065*step*gait));
    local[2].q=qmul(local[2].q,axisQ([0,1,0],-.11*step*gait));
    local[3].q=qmul(local[3].q,axisQ([0,1,0],(.045*step+.07*turn)*gait));
  }
  // The same IK pass stabilizes both feet during a brace. Blend in only near
  // active motion, so even a fractional route start/end cannot snap the rig.
  const weight=smooth(Math.max(gait,brace)/.16);
  if(weight>0)for(const [j,offset] of [[9,0],[12,.5]]){
    const f=footTrajectory(phase+offset),rest=add(add(add(nodes[0].translation,nodes[j].translation),nodes[j+1].translation),nodes[j+2].translation);
    const target=add(rest,[(j===9?-1:1)*.018*brace,f.lift*gait,f.z*gait]);
    solveLeg(nodes,local,j,target,f.roll*gait,weight);
  }
  return local;
}
function mixedPose(model,plan){return matrices(model,mixedLocal(model,plan));}
function motion(pose,step){if(pose.crouch>.001)return {clip:2,time:clamp(pose.crouch/.16),strength:1};if(Math.abs(pose.weapon)>1e-4)return {clip:1,time:clamp(.5+pose.weapon/2.2),strength:1};const lift=pose.footLift||0,amplitude=clamp(Math.hypot(step/81,lift));if(amplitude>.001)return {clip:0,time:(Math.atan2(step/81,lift)/(2*Math.PI)+1)%1,strength:amplitude};return {clip:-1,time:0,strength:1};}
const models=new Map(),failed=new Set(),counts={tactical:0,closeup:0,fallback:0};
function get(lod){if(models.has(lod))return models.get(lod);if(failed.has(lod))return null;try{const a=root.CINRookModels?.[lod];need(a&&typeof a.base64==='string'&&a.base64.length<=2700000,'Model absent');const bytes=assetBytes(a);need(bytes.length===a.bytes,'Unexpected byte count');const m=parse(bytes);need(m.vertices===a.vertices&&m.triangles===a.triangles,'Unexpected asset metrics');models.set(lod,m);return m;}catch(e){failed.add(lod);return null;}}
function eligible(unit,boss,enhanced){return Boolean(enhanced&&!boss&&unit?.id==='rook'&&unit.side!=='enemy'&&!unit.civilian&&(unit.branch||unit.branches?.[0])==='Sword'&&(unit.tier||1)===1&&(!unit.spirit||unit.spirit==='Fire')&&!Object.values(unit.appearance||{}).some(Boolean)&&!Object.values(unit.gear||{}).some(Boolean)&&!Object.values(unit.cosmetics||{}).some(Boolean));}
function skinVertex(p,n,j,w,i,matrices){let x=0,y=0,z=0,nx=0,ny=0,nz=0;const pos=i*3,idx=i*4,a=p[pos],b=p[pos+1],c=p[pos+2],d=n[pos],e=n[pos+1],f=n[pos+2];for(let k=0;k<4;k++){const t=w[idx+k];if(!t)continue;const m=matrices[j[idx+k]];x+=(m[0]*a+m[4]*b+m[8]*c+m[12])*t;y+=(m[1]*a+m[5]*b+m[9]*c+m[13])*t;z+=(m[2]*a+m[6]*b+m[10]*c+m[14])*t;nx+=(m[0]*d+m[4]*e+m[8]*f)*t;ny+=(m[1]*d+m[5]*e+m[9]*f)*t;nz+=(m[2]*d+m[6]*e+m[10]*f)*t;}return [[x/.0018,-z/.0018,y/.0018],[nx,-nz,ny]];}
function render({pose,step,fine,project,shade}){
  const lod=fine?'closeup':'tactical',model=get(lod);if(!model){counts.fallback++;return null;}try{const m=motion(pose,step),bones=localPose(model,m.clip,m.time,m.strength),triangles=[];
    for(const p of model.primitives){const points=[],normals=[],colors=[],rest=[];for(let i=0;i<p.pos.length/3;i++){const [point,n]=skinVertex(p.pos,p.normal,p.joint,p.weight,i,bones);const v=project(point);need(v.every(Number.isFinite),'Nonfinite projection');points.push(v);normals.push(n);colors.push(shade(p.color,n,p.gloss));if(fine)rest.push([p.pos[i*3]/.0018,-p.pos[i*3+2]/.0018,p.pos[i*3+1]/.0018]);}
      const mean=(a,b,c)=>((Math.round(((a>>16)+(b>>16)+(c>>16))/3)<<16)|(Math.round((((a>>8)&255)+((b>>8)&255)+((c>>8)&255))/3)<<8)|Math.round(((a&255)+(b&255)+(c&255))/3));
      for(let i=0;i<p.ind.length;i+=3){let a=p.ind[i],b=p.ind[i+1],c=p.ind[i+2];const u=points[a],v=points[b],w=points[c],area=(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);if(Math.abs(area)<1e-8||(!p.double&&area<0))continue;let ink=[colors[a],colors[b],colors[c]];if(area<0)ink=[a,b,c].map(j=>shade(p.color,normals[j].map(x=>-x),p.gloss));triangles.push([u,v,w,mean(...ink),ink,fine&&p.kind?[rest[a],rest[b],rest[c],p.kind]:null]);}
    }
    if(!triangles.length)throw Error('Empty raster');counts[lod]++;return triangles;
  }catch(e){failed.add(lod);models.delete(lod);counts.fallback++;return null;}}
const status=()=>({draws:{...counts},loaded:[...models.keys()],failed:[...failed]});
const api={eligible,render,parse,assetBytes,unpack,localPose,mixedPose,mixedLocal,footTrajectory,motion,skinVertex,status};root.CINRigged=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
