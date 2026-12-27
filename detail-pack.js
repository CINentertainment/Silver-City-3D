/* CIN 088: optional immutable data-only high-detail art. No executable asset,
   credentials, persistent save mutation, or remote URL supplied by the player. */
(function(root){'use strict';
const pin=root.CINDetailPin,keys=['rook','iven','nera','tarn','vey','cairn','lumen','sable','rook-field'];
let data=null,bank=null,epoch=0,revision=0,draws=0,message='Standard roster active.',pending=false,active=null;
const LOAD_LIMIT_MS=45000;
const cache=new Map(),failed=new Set();
const need=(v,m)=>{if(!v)throw Error(m);};
function cancelReader(reader){try{Promise.resolve(reader?.cancel()).catch(()=>{});}catch{}}
function abandon(note){
 const op=active;if(!op)return false;
 active=null;epoch++;pending=false;
 if(op.timer!=null)root.clearTimeout?.(op.timer);
 try{op.controller?.abort();}catch{}
 cancelReader(op.reader);op.finish(false);
 if(note)message=note+(data?' Previous detail roster remains active.':' Standard roster remains active.');
 return true;
}
function cancel(){return abandon('Detail pack loading canceled.');}
function clear(){abandon();epoch++;data=null;bank=null;cache.clear();failed.clear();revision++;pending=false;message='Standard roster active.';}
function start(note,work,error){
 abandon();
 const op={token:++epoch,controller:typeof root.AbortController==='function'?new root.AbortController():null,reader:null,timer:null,finish:null};
 active=op;pending=true;message=note;
 const stopped=new Promise(resolve=>{op.finish=resolve;});
 // The deadline covers headers, every streamed chunk, file reads and digest verification.
 // Cancellation resolves the UI immediately even if a transport ignores its abort signal.
 if(typeof root.setTimeout==='function')op.timer=root.setTimeout(()=>{if(active===op)abandon('Detail pack loading timed out.');},LOAD_LIMIT_MS);
 return Promise.race([work(op),stopped]).catch(e=>{
  if(active===op)message=error(e)+(data?' Previous detail roster remains active.':' Standard roster remains active.');
  return false;
 }).finally(()=>{if(active===op){if(op.timer!=null)root.clearTimeout?.(op.timer);active=null;pending=false;}});
}
function status(){return {ready:!!data,pending,revision,draws,loaded:[...cache.keys()],failed:[...failed],message};}
async function accept(bytes,token){
 if(epoch!==token)return false;
 need(bytes?.byteLength===pin.bytes,'Wrong pack size.');
 need(root.crypto?.subtle,'SHA-256 verification unavailable in this browser.');
 const raw=new Uint8Array(bytes),hash=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
 if(epoch!==token)return false;
 need(hash===pin.sha256,'Pack hash mismatch.');
 const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)),base=root.CINRosterData;
 need(d.format==='cin-roster-q2'&&d.edition==='detail'&&d.revision===pin.revision&&d.sourceManifestSHA256===pin.sourceManifestSHA256&&d.textureSize===512&&d.alphabet===base.alphabet&&d.posScale===base.posScale&&d.normScale===base.normScale&&d.uvScale===base.uvScale,'Incompatible pack.');
 need(Object.keys(d.roster).length===keys.length&&keys.every(k=>Object.hasOwn(d.roster,k)&&Object.keys(d.roster[k]).length===1&&d.roster[k].closeup?.triangles<=40000)&&Array.isArray(d.maps)&&d.maps.length===5&&d.maps.every(p=>p.bytes===7*512*512&&p.packedBytes<=900000),'Invalid pack inventory.');
 if(epoch!==token)return false;
 data=d;bank=null;cache.clear();failed.clear();revision++;message='High-detail roster active for close-ups.';return true;
}
function loadFile(file){
 return start('Verifying detail pack…',async op=>{
  need(file?.size===pin.bytes,'Wrong pack size.');return accept(await file.arrayBuffer(),op.token);
 },e=>'Detail pack rejected. '+(e.message==='Wrong pack size.'?'Wrong pack size.':'Use the exact reviewed 088 pack.'));
}
function loadHosted(){
 return start('Downloading detail pack…',async op=>{
  need(['http:','https:'].includes(root.location?.protocol),'Hosted pack unavailable offline.');
  const options={credentials:'omit',redirect:'error',cache:'force-cache'};
  if(op.controller)options.signal=op.controller.signal;
  const r=await root.fetch('/silver-city/play/assets/'+pin.file,options);
  if(epoch!==op.token){try{cancelReader(r.body?.getReader());}catch{}return false;}
  need(r.ok&&r.body?.getReader,'Hosted pack unavailable.');
  const reader=op.reader=r.body.getReader(),out=new Uint8Array(pin.bytes);let n=0;
  try{
   for(;;){
    const {done,value}=await reader.read();
    if(epoch!==op.token)return false;
    if(done)break;
    need(value?.length>=0&&n+value.length<=out.length,'Pack exceeds budget.');out.set(value,n);n+=value.length;
   }
   need(n===out.length,'Wrong pack size.');
  }catch(e){if(epoch===op.token)cancelReader(reader);throw e;}
  finally{op.reader=null;}
  return accept(out.buffer,op.token);
 },()=> 'Hosted pack unavailable or invalid. Choose the reviewed pack file instead.');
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
root.CINDetail={status,loadFile,loadHosted,cancel,clear,get,fail,drawn};
})(globalThis);
