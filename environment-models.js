/* Original CIN 085 exact static geometry. Offline depth-raster-ready packets.
   No network or game state writes. Shared bounded decoder from CINRoster. */
(function(root){'use strict';
const need=(v,m)=>{if(!v)throw Error(m);},clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ids=['station-facade','service-gateway','coolant-manifold','ventilator','drainage-deck','utility-light'];
const materials=['concrete','steel','paint','pavement','rubber','brass','glass','lamp'];
const pin='57ece221ec60f5f48dc93829bc336034907391d6ff9b5ce8820f1769f3b53465';
const models=new Map(),failed=new Set(),draws={},placements={};let bank=null;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normalize=v=>{const h=Math.hypot(...v);return h>1e-8?v.map(x=>x/h):[0,1,0];};
function data(){const d=root.CINEnvironmentData;need(d?.format==='cin-environment-q1'&&d.source===pin&&d.materials?.join('|')===materials.join('|')&&((d.edition==='desktop'&&d.textureSize===128)||(d.edition==='web'&&d.textureSize===32)),'Unapproved environment pack');return d;}
function unpack(p,max){const d=data(),r=root.CINRoster;need(r&&p&&Number.isInteger(p.bytes)&&p.bytes>0&&p.bytes<=max&&Number.isInteger(p.packedBytes)&&p.packedBytes>0&&p.packedBytes<=max+1000,'Environment packet budget');const raw=r.inflate(r.decode85(p.data,p.packedBytes,d.alphabet),p.bytes);need(r.crc32(raw)===p.crc,'Environment CRC');return raw;}
function maps(){if(bank)return bank;const s=data().textureSize,raw=unpack(data().maps,8*7*128*128);need(raw.length===8*7*s*s,'Texture bank length');return bank={s,plane:s*s,raw};}
function parse(raw,p){
 need(raw instanceof Uint8Array&&raw.length===p.bytes&&Array.isArray(p.groups)&&p.groups.length>0&&p.groups.length<=8&&p.bounds?.length===2&&p.bounds.every(a=>a.length===3&&a.every(Number.isFinite)),'Invalid static mesh metadata');
 const [lo,hi]=p.bounds,span=hi.map((x,i)=>x-lo[i]);need(span.every(x=>x>0&&x<=10)&&lo.every(x=>Math.abs(x)<10)&&Math.abs(lo[1])<.002,'Invalid ground bounds');
 const exact=new Uint8Array(raw.length),parts=[];let last=0,triangles=0;
 for(const group of p.groups){const [mat,vo,n,io,ic]=group;need(group.length===5&&group.every(Number.isInteger)&&mat>=0&&mat<8&&vo===last&&n>0&&n<=20000&&io===vo+n*16&&ic>0&&ic%3===0&&io+ic*2<=raw.length,'Invalid static group');
  last=(io+ic*2+3)&~3;need(last<=raw.length,'Index bounds');triangles+=ic/3;
  for(let i=0;i<n;i++)for(let j=0;j<16;j++)exact[vo+i*16+j]=raw[vo+j*n+i];
  exact.set(raw.subarray(io,io+ic*2),io);
  const v=new DataView(exact.buffer),pos=[],norm=[],uv=[],index=[];
  for(let i=0;i<n;i++){const o=vo+i*16;pos.push([0,1,2].map(j=>lo[j]+span[j]*v.getUint16(o+j*2,true)/65535));norm.push(normalize([v.getInt8(o+6)/127,v.getInt8(o+7)/127,v.getInt8(o+8)/127]));uv.push([v.getInt16(o+10,true)/1024,v.getInt16(o+12,true)/1024]);}
  for(let i=0;i<ic;i++){const j=v.getUint16(io+i*2,true);need(j<n,'Static mesh index');index.push(j);}
  parts.push({mat,pos,norm,uv,index});
 }
 need(last===raw.length&&triangles===p.triangles&&triangles<=12000,'Static mesh metrics');return {bounds:p.bounds,parts,triangles,exact};
}
function model(id,lod='tactical'){
 if(!ids.includes(id))return null;let d;try{d=data();}catch{return null;}
 if(d.edition==='web')lod='tactical';const key=id+':'+lod;if(models.has(key))return models.get(key);if(failed.has(key))return null;
 try{const p=d.models[id][lod];const m=parse(unpack(p,100000),p);maps();models.set(key,m);return m;}catch{failed.add(key);return null;}
}
function sample(bank,m,u,v){const {raw,s,plane}=bank,i=m*7*plane+Math.floor((v-Math.floor(v))*s)*s+Math.floor((u-Math.floor(u))*s);return [raw[i+3*plane]/127.5-1,raw[i+4*plane]/127.5-1,raw[i+5*plane]/255,raw[i+6*plane]/255];}
function mappedNormal(part,i,tangent,bitangent,bank){const [x,y,rough,metal]=sample(bank,part.mat,...part.uv[i]),N=part.norm[i],q=dot(N,tangent),T=normalize(tangent.map((v,k)=>v-q*N[k])),B0=cross(N,T),sign=dot(B0,bitangent)<0?-1:1,B=B0.map(v=>v*sign),z=Math.sqrt(Math.max(0,1-x*x-y*y));return [normalize(N.map((v,k)=>v*z+T[k]*x*.65+B[k]*y*.65)),rough,metal];}
function shade(n,rough,metal,accent,emissive){
 if(emissive)return 0xffffff;
 const key=Math.max(0,dot(n,[-.45,.57,.68])),fill=Math.max(0,dot(n,[.65,-.40,.64])),rim=Math.max(0,dot(n,[.31,.85,.4]))**3;
 const a=.45+.54*key+.24*fill+.13*Math.max(0,n[2]),spec=(.10+.33*metal)*(1-.5*rough)*Math.max(0,dot(n,[-.30,.61,.73]))**(4+18*(1-rough));
 const tint=[(accent>>16)&255,(accent>>8)&255,accent&255],s=[1.04,.99,.96].map((v,k)=>Math.round(clamp(a*v+spec+rim*tint[k]/255*.16,0,1)*255));return (s[0]<<16)|(s[1]<<8)|s[2];
}
function render(id,lod,project,fit,rotation=0,accent=0xb8c9e8,rig=null){
 const m=model(id,lod);if(!m)return null;
 const [lo,hi]=m.bounds,span=hi.map((v,k)=>v-lo[k]),center=[(hi[0]+lo[0])/2,lo[1],(hi[2]+lo[2])/2],s=fit.map((v,k)=>v/span[k]);
 const c=Math.cos(rotation),r=Math.sin(rotation),bank=maps(),tris=[];
 const world=p=>{const x=(p[0]-center[0])*s[0],y=(p[2]-center[2])*s[2];return [x*c-y*r,x*r+y*c,(p[1]-center[1])*s[1]];};
 const worldNormal=n=>{const x=n[0]/s[0],y=n[2]/s[2],z=n[1]/s[1];return normalize([x*c-y*r,x*r+y*c,z]);};
 for(const p of m.parts){
  const pts=p.pos.map(v=>project(...world(v)));
  for(let k=0;k<p.index.length;k+=3){const a=p.index[k],b=p.index[k+1],c=p.index[k+2],pa=pts[a],pb=pts[b],pc=pts[c];
   if(![pa,pb,pc].every(v=>v.every(Number.isFinite)))return null;
   const area=(pb[0]-pa[0])*(pc[1]-pa[1])-(pb[1]-pa[1])*(pc[0]-pa[0]);if(Math.abs(area)<1e-7)continue;
   const e=p.pos[b].map((v,j)=>v-p.pos[a][j]),f=p.pos[c].map((v,j)=>v-p.pos[a][j]),u=p.uv[b].map((v,j)=>v-p.uv[a][j]),v=p.uv[c].map((v,j)=>v-p.uv[a][j]),det=u[0]*v[1]-u[1]*v[0];
   const T=Math.abs(det)>1e-8?e.map((x,j)=>(v[1]*x-u[1]*f[j])/det):[1,0,0],B=Math.abs(det)>1e-8?f.map((x,j)=>(u[0]*x-v[0]*e[j])/det):[0,0,1];
   const colors=[a,b,c].map(i=>{const [n,rough,metal]=mappedNormal(p,i,T,B,bank);return rig&&root.CINLighting&&p.mat!==7?root.CINLighting.shade(0xffffff,root.CINLighting.world(worldNormal(n),rig.angle),rough,metal,'surface',rig):shade(worldNormal(n),rough,metal,accent,p.mat===7);});
   const avg=(shift)=>Math.round(colors.reduce((s,c)=>s+((c>>shift)&255),0)/3),ink=(avg(16)<<16)|(avg(8)<<8)|avg(0);
   tris.push([pa,pb,pc,ink,colors,null,[p.uv[a],p.uv[b],p.uv[c],bank,p.mat,true]]);
  }
 }
 if(!tris.length)return null;const key=id+':'+(data().edition==='web'?'tactical':lod);draws[key]=(draws[key]||0)+1;return tris;
}
// Decorations never allocate collision or tile state. Only plain existing
// blocked cells can have tall props; active/interactive tiles stay original.
const reserved=t=>Boolean(t.actor||t.active||t.selected||t.aim||t.path||t.threat||t.site||t.water||t.fire||t.cover||t.coverFacing||t.highGround||t.gate||t.breaker||t.station||t.vault||t.relay||t.pickup||t.search||t.extraction||t.tracePanel||t.logHere||t.booth||t.dispatch||t.stairs||t.entry||t.controlRoom||t.shieldRelay||t.relayPowered||t.pulseMarked||t.gridSurge||t.gridControl||t.controlZone||t.lockedExit||t.keyLocked||t.lift||t.power||t.stabilizationSite||t.stabilizationControl||t.stabilizationHazard||t.stabilizationNext||t.engineeringMark||t.signalMark||t.medicalMark||t.routeMark);
function rear(tiles,site){
 if(tiles.length<77||['room','camp'].includes(site))return new Map();const minY=Math.min(...tiles.map(t=>t.y)),minX=Math.min(...tiles.map(t=>t.x)),maxX=Math.max(...tiles.map(t=>t.x)),out=new Map();
 const choices=['station-facade','service-gateway','coolant-manifold','ventilator','utility-light'];
 for(let i=0;i<choices.length;i++){const x=minX+1+i*2;if(x>=maxX)break;const t=tiles.find(t=>t.x===x&&t.y===minY&&t.wall&&!reserved(t));if(t)out.set(x+','+minY,choices[i]);}
 return out;
}
function wall(t,site){if(!t?.wall||reserved(t))return null;return site?.includes('coolant')?'coolant-manifold':site?.includes('fume')||site?.includes('sump')?'ventilator':['station-facade','ventilator','coolant-manifold'][(t.x*7+t.y*11)%3];}
function deck(t){const {actor,active,selected,aim,path,threat,...terrain}=t;return !t.wall&&!reserved(terrain)&&((t.x*7+t.y*11)%4===0);}
function lod(zoom){return data().edition==='desktop'&&zoom>=1.3?'detail':'tactical';}
function placed(id){placements[id]=(placements[id]||0)+1;}
function status(){return {edition:root.CINEnvironmentData?.edition,draws:{...draws},placements:{...placements},loaded:[...models.keys()],failed:[...failed]};}
const api={ids,materials,model,parse,unpack,maps,render,rear,wall,deck,lod,placed,status};root.CINEnvironment=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
