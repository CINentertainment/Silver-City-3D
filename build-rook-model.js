'use strict';
// Deterministically bake CIN's original Rook sculpt to two self-contained GLB 2.0
// meshes. No outside assets, network, or build-time libraries are needed.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const S=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'scene.js'),'utf8')+'\nScene');
const parents={pelvis:null,spine:'pelvis',chest:'spine',head:'chest',thighL:'pelvis',calfL:'thighL',footL:'calfL',thighR:'pelvis',calfR:'thighR',footR:'calfR',upperL:'chest',foreL:'upperL',handL:'foreL',upperR:'chest',foreR:'upperR',handR:'foreR',weapon:'handR'};
const names=Object.keys(parents),idx=n=>names.indexOf(n),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const length=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smoother=t=>{t=clamp(t);return t*t*(3-2*t);};
const glPoint=p=>[p[0]*.0018,p[2]*.0018,-p[1]*.0018],glNormal=p=>[p[0],p[2],-p[1]];
const identity=[0,0,0,1];const radians=a=>a*Math.PI/180;
function quat(x=0,y=0,z=0){const [a,b,c]=[x,y,z].map(t=>radians(t)/2),[sx,sy,sz]=[a,b,c].map(Math.sin),[cx,cy,cz]=[a,b,c].map(Math.cos);return [sx*cy*cz-cx*sy*sz,cx*sy*cz+sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz];}
const weighted=(a,b,t)=>t<=0?[[a,1]]:t>=1?[[b,1]]:[[a,1-t],[b,t]];
function weight(p,g,j){
  if(g==='weapon')return [['weapon',1]];
  if(g.startsWith('rigid:'))return [[g.slice(6),1]];
  if(g==='head')return weighted('chest','head',smoother((p[2]-803)/39));
  if(g==='body')return p[2]<620?weighted('pelvis','spine',smoother((p[2]-540)/78)):weighted('spine','chest',smoother((p[2]-620)/92));
  const side=g.slice(-1),leg=g.startsWith('leg'),a=(leg?'thigh':'upper')+side,b=(leg?'calf':'fore')+side,c=(leg?'foot':'hand')+side;
  if(leg&&p[2]<120)return weighted(c,b,smoother((p[2]-83)/42));
  const u=sub(j[b],j[a]),v=sub(j[c],j[b]);
  const q=dot(sub(p,j[b]),u)/length(u),r=dot(sub(p,j[b]),v)/length(v);
  const elbow=(q+r)/2,hand=dot(sub(p,j[c]),v)/length(v);
  if(hand>-35)return weighted(b,c,smoother((hand+35)/55));
  return weighted(a,b,smoother((elbow+36)/72));
}
function build(fine){
  const source=S.captureRook(fine),j=source.joints,groups=new Map();
  const buffers=[],views=[],access=[],materials=[],primitives=[];let bytes=0;
  const write=(b,target)=>{const pad=(-bytes)&3;if(pad){buffers.push(Buffer.alloc(pad));bytes+=pad;}const i=views.length;views.push({buffer:0,byteOffset:bytes,byteLength:b.length,...(target?{target}:{})});buffers.push(b);bytes+=b.length;return i;};
  function accessor(values,type,component,target,normalized=false,limits=false){const dim={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type],b=Buffer.alloc(values.length*({5121:1,5123:2,5125:4,5126:4}[component]));for(let i=0;i<values.length;i++){if(component===5126)b.writeFloatLE(values[i],i*4);else if(component===5121)b[i]=values[i];else if(component===5123)b.writeUInt16LE(values[i],i*2);else b.writeUInt32LE(values[i],i*4);}const a={bufferView:write(b,target),componentType:component,count:values.length/dim,type};if(normalized)a.normalized=true;if(limits){a.min=Array(dim).fill(Infinity);a.max=Array(dim).fill(-Infinity);for(let i=0;i<values.length;i++){const k=i%dim;a.min[k]=Math.min(a.min[k],values[i]);a.max[k]=Math.max(a.max[k],values[i]);}}access.push(a);return access.length-1;}
  const glossy=g=>g===2?2:g<.16?.06:g<.5?.32:.7;
  for(const t of source.triangles){const gloss=glossy(t.gloss),key=[t.color,gloss,t.double].join('|');let g=groups.get(key);if(!g){g={color:t.color,gloss,double:t.double,verts:new Map(),pos:[],normal:[],joint:[],weight:[],ind:[]};groups.set(key,g);}
    for(let i=0;i<3;i++){const p=t.points[i],n=t.normals[i],w=weight(p,t.group,j),pairs=w.map(([name,v])=>[idx(name),Math.round(v*255)]);if(pairs.length===2)pairs[1][1]=255-pairs[0][1];while(pairs.length<4)pairs.push([0,0]);const position=glPoint(p),normal=glNormal(n),key=[...position.map(v=>Math.round(v*1000000)),...normal.map(v=>Math.round(v*10000)),...pairs.flat()].join(',');let v=g.verts.get(key);if(v===undefined){v=g.pos.length/3;g.verts.set(key,v);g.pos.push(...position);g.normal.push(...normal);g.joint.push(...pairs.map(a=>a[0]));g.weight.push(...pairs.map(a=>a[1]));}g.ind.push(v);}
  }
  for(const g of groups.values()){
    const rgb=[1,3,5].map(i=>parseInt(g.color.slice(i,i+2),16)/255),m=materials.length;
    materials.push({name:`CIN ${g.color} / ${g.gloss}`,pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:g.gloss===2?0:g.gloss>=.3?g.gloss:0,roughnessFactor:g.gloss===2?.35:1-g.gloss},...(g.gloss===2?{emissiveFactor:rgb}:{}),doubleSided:g.double});
    const attrs={POSITION:accessor(g.pos,'VEC3',5126,34962,false,true),NORMAL:accessor(g.normal,'VEC3',5126,34962),JOINTS_0:accessor(g.joint,'VEC4',5121,34962),WEIGHTS_0:accessor(g.weight,'VEC4',5121,34962,true)};
    primitives.push({attributes:attrs,indices:accessor(g.ind,'SCALAR',g.pos.length/3<=65535?5123:5125,34963),material:m,mode:4});
  }
  const joints=names.map(n=>glPoint(j[n]));const nodes=names.map((n,i)=>({name:n,translation:parents[n]?sub(joints[i],joints[idx(parents[n])]):joints[i],rotation:identity,...(names.some(x=>parents[x]===n)?{children:names.filter(x=>parents[x]===n).map(idx)}:{})}));
  nodes.push({name:'Rook — original Sword uniform',mesh:0,skin:0});
  const matrices=joints.flatMap(([x,y,z])=>[1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1]);const inverse=accessor(matrices,'MAT4',5126);
  const animations=[];
  function clip(name,times,channels){const input=accessor(times,'SCALAR',5126,undefined,false,true),samplers=[],targets=[];for(const [n,kind,values] of channels){const output=accessor(values.flat(),kind==='rotation'?'VEC4':'VEC3',5126);targets.push({sampler:samplers.length,target:{node:idx(n),path:kind}});samplers.push({input,output,interpolation:'LINEAR'});}animations.push({name,samplers,channels:targets});}
  const walkTimes=[0,.25,.5,.75,1],phases=walkTimes.map(t=>t*Math.PI*2),walk=[];
  for(const [side,sign] of [['L',-1],['R',1]]){
    walk.push(['thigh'+side,'rotation',phases.map(t=>quat(sign*19*Math.sin(t),0,sign*1.5*Math.cos(t)))],['calf'+side,'rotation',phases.map(t=>quat(-Math.max(0,sign*Math.cos(t))*24,0,0))],['foot'+side,'rotation',phases.map(t=>quat(Math.max(0,sign*Math.cos(t))*12-sign*6*Math.sin(t),0,0))],['upper'+side,'rotation',phases.map(t=>quat(-sign*8*Math.sin(t),0,0))]);
  }
  walk.push(['spine','rotation',phases.map(t=>quat(0,-3*Math.sin(t),1.6*Math.cos(t)))],['chest','rotation',phases.map(t=>quat(0,3.5*Math.sin(t),0))]);clip('Walk cycle',walkTimes,walk);
  clip('Sword wind-up and strike',[0,.5,1],[['upperR','rotation',[quat(-24,-16,-10),identity,quat(25,13,6)]],['foreR','rotation',[quat(-17,7,-7),identity,quat(12,-11,4)]],['weapon','rotation',[quat(53,0,5),identity,quat(-85,0,-4)]],['chest','rotation',[quat(-4,-12,2),identity,quat(4,10,-2)]],['head','rotation',[quat(0,8,0),identity,quat(0,-7,0)]]]);
  const root=nodes[0].translation;clip('Brace',[0,1],[['pelvis','translation',[root,[root[0],root[1]-.135,root[2]]]],['thighL','rotation',[identity,quat(15,0,0)]],['thighR','rotation',[identity,quat(15,0,0)]],['calfL','rotation',[identity,quat(-30,0,0)]],['calfR','rotation',[identity,quat(-30,0,0)]],['footL','rotation',[identity,quat(15,0,0)]],['footR','rotation',[identity,quat(15,0,0)]],['spine','rotation',[identity,quat(6,0,0)]]]);
  const pad=(-bytes)&3;if(pad){buffers.push(Buffer.alloc(pad));bytes+=pad;}
  const doc={asset:{version:'2.0',generator:'CIN Studios — original Rook rig baker 080',copyright:'Original CIN Entertainment character sculpture and rig'},scene:0,scenes:[{nodes:[0,names.length]}],nodes,meshes:[{name:fine?'Rook close-up':'Rook tactical',primitives}],buffers:[{byteLength:bytes}],bufferViews:views,accessors:access,materials,skins:[{name:'Rook 17-joint armature',joints:names.map(idx),inverseBindMatrices:inverse,skeleton:0}],animations};
  const raw=Buffer.from(JSON.stringify(doc)),json=Buffer.concat([raw,Buffer.alloc((-raw.length)&3,32)]),bin=Buffer.concat(buffers),header=Buffer.alloc(28);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+bin.length,8);header.writeUInt32LE(json.length,12);header.write('JSON',16);header.writeUInt32LE(bin.length,20);header.write('BIN\0',24);const glb=Buffer.concat([header.subarray(0,20),json,header.subarray(20),bin]);
  return {glb,vertices:primitives.reduce((n,p)=>n+access[p.attributes.POSITION].count,0),triangles:source.triangles.length,joints:names.length,clips:animations.length,materials:materials.length,sha256:crypto.createHash('sha256').update(glb).digest('hex')};
}
// Small bounded lossless LZ packet format keeps both HTML editions below the existing Studio audit limit.
function pack(input){const head=new Int32Array(1<<18).fill(-1),prev=new Int32Array(input.length).fill(-1),out=[];let i=0,literal=0;const hash=p=>((Math.imul(input[p]|input[p+1]<<8|input[p+2]<<16,2654435761)>>>14)&0x3ffff);function add(p){if(p+2>=input.length)return;const h=hash(p);prev[p]=head[h];head[h]=p;}function flush(end){while(literal<end){const len=Math.min(128,end-literal);out.push(len-1);for(let j=0;j<len;j++)out.push(input[literal+j]);literal+=len;}}while(i<input.length){let best=0,dist=0;if(i+3<input.length){let p=head[hash(i)],tries=0,limit=Math.min(130,input.length-i);while(p>=0&&i-p<=65535&&tries++<48){if(input[p]===input[i]&&input[p+1]===input[i+1]&&input[p+2]===input[i+2]){let n=3;while(n<limit&&input[p+n]===input[i+n])n++;if(n>best){best=n;dist=i-p;if(n===limit)break;}}p=prev[p];}}if(best>=4){flush(i);out.push(128+best-3,dist&255,dist>>8);for(let j=0;j<best;j++)add(i+j);i+=best;literal=i;}else{add(i);i++;if(i-literal===128)flush(i);}}flush(i);return Buffer.from(out);}
const out={};for(const [key,fine] of [['tactical',false],['closeup',true]]){const {glb,...meta}=build(fine);const packed=pack(glb);out[key]={...meta,bytes:glb.length,packedBytes:packed.length,encoding:'cin-lz1',base64:packed.toString('base64')};if(process.argv[2]){fs.mkdirSync(process.argv[2],{recursive:true});fs.writeFileSync(path.join(process.argv[2],`CIN-Rook-${key}.glb`),glb);}console.log(key,JSON.stringify({...meta,bytes:glb.length,packedBytes:packed.length}));}
fs.writeFileSync(path.join(__dirname,'rook-model-data.js'),'// Generated deterministically with build-rook-model.js — CIN original asset, no external resources.\n globalThis.CINRookModels = '+JSON.stringify(out)+';\n');
