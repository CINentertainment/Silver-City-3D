/* CIN 088: optional immutable data-only high-detail art. No executable asset,
   credentials, persistent save mutation, or remote URL supplied by the player. */
(function(root){'use strict';
const pin=root.CINDetailPin,keys=['rook','iven','nera','tarn','vey','cairn','lumen','sable','rook-field'];
let data=null,bank=null,epoch=0,revision=0,draws=0,message='Standard roster active.',pending=false;
const cache=new Map(),failed=new Set();
const need=(v,m)=>{if(!v)throw Error(m);};
function clear(){epoch++;data=null;bank=null;cache.clear();failed.clear();revision++;pending=false;message='Standard roster active.';}
function status(){return {ready:!!data,pending,revision,draws,loaded:[...cache.keys()],failed:[...failed],message};}
async function accept(bytes,token){
 need(bytes?.byteLength===pin.bytes,'Wrong pack size.');
 need(root.crypto?.subtle,'SHA-256 verification unavailable in this browser.');
 const raw=new Uint8Array(bytes),hash=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
 need(hash===pin.sha256,'Pack hash mismatch.');
 const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)),base=root.CINRosterData;
 need(d.format==='cin-roster-q2'&&d.edition==='detail'&&d.revision===pin.revision&&d.sourceManifestSHA256===pin.sourceManifestSHA256&&d.textureSize===512&&d.alphabet===base.alphabet&&d.posScale===base.posScale&&d.normScale===base.normScale&&d.uvScale===base.uvScale,'Incompatible pack.');
 need(Object.keys(d.roster).length===keys.length&&keys.every(k=>Object.hasOwn(d.roster,k)&&Object.keys(d.roster[k]).length===1&&d.roster[k].closeup?.triangles<=40000)&&Array.isArray(d.maps)&&d.maps.length===5&&d.maps.every(p=>p.bytes===7*512*512&&p.packedBytes<=900000),'Invalid pack inventory.');
 if(epoch!==token)return false;
 data=d;bank=null;cache.clear();failed.clear();revision++;message='High-detail roster active for close-ups.';return true;
}
async function loadFile(file){
 const t=++epoch;pending=true;message='Verifying detail pack…';
 try{need(file?.size===pin.bytes,'Wrong pack size.');return await accept(await file.arrayBuffer(),t);}
 catch(e){if(t===epoch)message='Detail pack rejected. '+(e.message==='Wrong pack size.'?'Wrong pack size.':'Use the exact reviewed 088 pack.');return false;}
 finally{if(t===epoch)pending=false;}
}
async function loadHosted(){
 const t=++epoch;pending=true;message='Downloading detail pack…';
 try{
  need(['http:','https:'].includes(root.location?.protocol),'Hosted pack unavailable offline.');
  const r=await root.fetch('/silver-city/play/assets/'+pin.file,{credentials:'omit',redirect:'error',cache:'force-cache'});
  need(r.ok&&r.body?.getReader,'Hosted pack unavailable.');
  const reader=r.body.getReader(),out=new Uint8Array(pin.bytes);let n=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;need(n+value.length<=out.length,'Pack exceeds budget.');out.set(value,n);n+=value.length;if(t!==epoch){await reader.cancel();return false;}}}catch(e){await reader.cancel().catch(()=>{});throw e;}
  need(n===out.length,'Wrong pack size.');return await accept(out.buffer,t);
 }catch(e){if(t===epoch)message='Hosted pack unavailable or invalid. Choose the reviewed pack file instead.';return false;}
 finally{if(t===epoch)pending=false;}
}
function get(id){
 if(!data||!keys.includes(id)||failed.has(id))return null;
 try{
  const R=root.CINRoster;
  if(!bank){const plane=512*512,raw=new Uint8Array(5*7*plane);data.maps.forEach((p,i)=>raw.set(R.unpack(p,data),i*7*plane));bank={raw,s:512,plane};}
  if(cache.has(id)){const m=cache.get(id);cache.delete(id);cache.set(id,m);return {model:m,bank};}
  const p=data.roster[id].closeup,m=R.parse(R.unpack(p,data),p,data);cache.set(id,m);if(cache.size>2)cache.delete(cache.keys().next().value);
  return {model:m,bank};
 }catch(e){fail(id);return null;}
}
function fail(id){cache.delete(id);failed.add(id);message='Some detail assets could not render; standard roster remains available.';}
function drawn(){draws++;}
root.CINDetail={status,loadFile,loadHosted,clear,get,fail,drawn};
})(globalThis);
