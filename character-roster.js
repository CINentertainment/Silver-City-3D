/* Original 083 character production pack, quantized offline CPU runtime.
   No network, eval, dynamic scripts, or new save fields. */
(function(root){'use strict';
const need=(v,m)=>{if(!v)throw Error(m);},clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const norm=v=>{const n=Math.hypot(...v);return n>1e-7?v.map(x=>x/n):[0,0,1];};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
function crc32(a){let c=-1;for(let i=0;i<a.length;i++)c=(c>>>8)^crcTable[(c^a[i])&255];return (c^-1)>>>0;}
function decode85(s,n,alphabet){need(typeof s==='string'&&typeof alphabet==='string'&&alphabet.length===85&&new Set(alphabet).size===85&&Number.isInteger(n)&&n>=6&&n<=900000&&s.length===Math.ceil(n/4)*5,'Invalid encoded packet');const map=new Map([...alphabet].map((x,i)=>[x,i])),out=new Uint8Array(Math.ceil(n/4)*4);for(let i=0,j=0;i<s.length;i+=5,j+=4){let v=0;for(let k=0;k<5;k++){const p=map.get(s[i+k]);need(p!==undefined,'Invalid packet alphabet');v=v*85+p;}need(v<=0xffffffff,'Packet overflow');out[j]=v>>>24;out[j+1]=v>>>16;out[j+2]=v>>>8;out[j+3]=v;}return out.subarray(0,n);}
// Bounded zlib/DEFLATE reader for synchronous, lazy, offline model loading.
// Canonical Huffman tables are capped at 15 bits and output is preallocated.
function inflate(input,size){
  need(input instanceof Uint8Array&&input.length>=6&&Number.isInteger(size)&&size>=1&&size<=3*1024*1024,'Inflate budget');
  need((input[0]&15)===8&&(input[0]>>>4)<=7&&((input[0]<<8)+input[1])%31===0&&!(input[1]&32),'Invalid zlib header');
  const out=new Uint8Array(size),end=input.length-4;let ip=2,bits=0,hold=0,op=0;
  function read(n){while(bits<n){need(ip<end,'Truncated deflate');hold|=input[ip++]<<bits;bits+=8;}const x=hold&((1<<n)-1);hold>>>=n;bits-=n;return x;}
  function table(lengths){let max=0;const counts=new Int32Array(16),next=new Int32Array(16);for(const x of lengths){need(Number.isInteger(x)&&x>=0&&x<=15,'Invalid code length');if(x){counts[x]++;max=Math.max(max,x);}}need(max>0,'Empty Huffman tree');let c=0,left=1;for(let n=1;n<=max;n++){left=(left<<1)-counts[n];need(left>=0,'Oversubscribed Huffman tree');c=(c+counts[n-1])<<1;next[n]=c;}const levels=Array.from({length:max+1},()=>new Map());for(let i=0;i<lengths.length;i++){const n=lengths[i];if(n)levels[n].set(next[n]++,i);}return {levels,max};}
  function symbol(t){let c=0;for(let n=1;n<=t.max;n++){c=(c<<1)|read(1);const s=t.levels[n].get(c);if(s!==undefined)return s;}throw Error('Invalid Huffman code');}
  const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],db=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],de=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  let last=0;
  while(!last){last=read(1);const kind=read(2);
    if(kind===0){const drop=bits%8;read(drop);const len=read(16),check=read(16);need((len^65535)===check&&op+len<=size,'Invalid stored block');for(let i=0;i<len;i++)out[op++]=read(8);continue;}
    let lit,dist;if(kind===1){lit=table(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8));dist=table(Array(32).fill(5));}
    else if(kind===2){const nl=read(5)+257,nd=read(5)+1,nc=read(4)+4;need(nl<=286&&nd<=32,'Invalid tree counts');const order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15],cl=Array(19).fill(0);for(let i=0;i<nc;i++)cl[order[i]]=read(3);const ct=table(cl),lens=[];while(lens.length<nl+nd){const s=symbol(ct);if(s<16)lens.push(s);else{need(s!==16||lens.length>0,'Invalid repeat');const count=s===16?read(2)+3:s===17?read(3)+3:read(7)+11;need(lens.length+count<=nl+nd,'Length overrun');for(let i=0;i<count;i++)lens.push(s===16?lens[lens.length-1]:0);}}need(lens[256]>0,'Missing end code');lit=table(lens.slice(0,nl));const ds=lens.slice(nl);dist=ds.some(Boolean)?table(ds):null;}
    else throw Error('Reserved block type');
    while(true){const s=symbol(lit);if(s<256){need(op<size,'Output budget');out[op++]=s;continue;}if(s===256)break;need(s<=285&&dist,'Invalid length symbol');const count=lb[s-257]+read(le[s-257]),ds=symbol(dist);need(ds<30,'Invalid distance symbol');const distance=db[ds]+read(de[ds]);need(distance<=op&&op+count<=size,'Invalid backreference');for(let i=0;i<count;i++){out[op]=out[op-distance];op++;}}
  }
  need(op===size&&ip===end,'Invalid output length');let a=1,b=0;for(let i=0;i<out.length;i++){a=(a+out[i])%65521;b=(b+a)%65521;}const ad=(b*65536+a)>>>0,expected=new DataView(input.buffer,input.byteOffset+end,4).getUint32(0);need(ad===expected,'Adler mismatch');return out;
}
function unpack(p,data=root.CINRosterData){need(data?.format==='cin-roster-q2'&&p&&Number.isInteger(p.bytes)&&Number.isInteger(p.packedBytes),'Missing roster packet');const raw=inflate(decode85(p.data,p.packedBytes,data.alphabet),p.bytes);need(crc32(raw)===p.crc,'CRC mismatch');return raw;}
const roster={rook:['Sword','Fire'],iven:['Lance','Ice'],nera:['Gun','Bloom'],tarn:['Hammer','Stone'],vey:['Gun','Spark'],cairn:['Hammer','Stone'],lumen:['Gun','Bloom'],sable:['Sword','Fire']};
function modelKey(u,boss=false,enhanced=true){
  const x=Object.hasOwn(roster,u?.id)?roster[u.id]:null;
  if(!x||!enhanced||boss||u.side==='enemy'||u.civilian||(u.branch||u.branches?.[0])!==x[0]||(u.spirit&&u.spirit!==x[1])||(u.tier||1)!==1||Object.values(u.gear||{}).some(Boolean)||Object.values(u.appearance||{}).some(Boolean))return null;
  const outfit=u.cosmetics?.outfit;
  if(outfit==='rookfield'&&u.id==='rook')return 'rook-field';
  if(outfit)return null;
  return u.id;
}
function eligible(u,boss,enhanced){return modelKey(u,boss,enhanced)!==null;}
function parse(raw,packet,data=root.CINRosterData){
  need(raw.length>=8&&raw.length<=950000,'Model budget');const v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),jlen=v.getUint32(0,true);need(jlen>0&&jlen<=100000&&jlen+4<=raw.length,'Metadata budget');const m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw.subarray(4,4+jlen)));
  need(Array.isArray(m.parts)&&m.parts.length<=64&&m.parts.length>0&&m.materials?.length<=64&&m.nodes?.length===22&&m.inverse?.length===352&&m.clips?.length===7,'Invalid model inventory');
  let nv=0,ni=0;for(const [n,i,a] of m.parts){need(Number.isInteger(n)&&n>0&&n<=36000&&Number.isInteger(i)&&i>0&&i%3===0&&Number.isInteger(a)&&m.materials[a],'Invalid primitive');nv+=n;ni+=i;}
  need(nv===m.vertices&&nv===packet.vertices&&ni/3===m.triangles&&ni/3===packet.triangles&&nv<=36000&&ni<=120000,'Model metrics changed');
  let offset=4+jlen;const starts=[];for(const span of [nv*6,nv*2,nv*4,nv*3,ni*2]){starts.push(offset);offset+=span;}need(offset===raw.length,'Packet structure mismatch');
  const order=new Set();function walk(i){need(Number.isInteger(i)&&i>=0&&i<22&&!order.has(i),'Invalid rig');order.add(i);const n=m.nodes[i];need(n.translation?.length===3&&n.rotation?.length===4&&[...n.translation,...n.rotation].every(Number.isFinite),'Invalid joint transform');for(const k of n.children||[])walk(k);}walk(0);need(m.nodes.map(n=>n.name).join('|')==='pelvis|spine|chest|head|jaw|browL|browR|eyeL|eyeR|thighL|calfL|footL|thighR|calfR|footR|upperL|foreL|handL|upperR|foreR|handR|weapon','Rig identity');need(order.size===22&&m.inverse.every(Number.isFinite),'Invalid rig matrices');
  for(const c of m.clips){need(typeof c.name==='string'&&Array.isArray(c.channels)&&c.channels.length<=22,'Invalid clip');for(const t of c.channels){need(Number.isInteger(t.j)&&t.j>=0&&t.j<22&&['rotation','translation'].includes(t.kind)&&t.dim===(t.kind==='rotation'?4:3)&&t.t.length>=2&&t.t.length<=64&&t.t[0]===0&&t.t.at(-1)>0&&t.t.at(-1)<=10&&t.t.every((x,i)=>Number.isFinite(x)&&(!i||x>t.t[i-1]))&&t.out.length===t.t.length*t.dim&&t.out.every(Number.isFinite),'Invalid track');const duration=t.t.at(-1);t.t=t.t.map(x=>x/duration);t.out=new Float32Array(t.out);}}
  const primitives=m.parts.map(([n,i,mat])=>{
    const readDelta=(off,count,dim,bytes,scale)=>{const out=new Float32Array(count*dim),total=count*dim;for(let k=0;k<dim;k++){let val=0;for(let j=0;j<count;j++){const idx=k*count+j;let x=raw[off+idx];if(bytes===2){x|=raw[off+total+idx]<<8;val=(val+x)<<16>>16;}else val=(val+x)<<24>>24;out[j*dim+k]=val/scale;}}return out;};
    const pos=readDelta(starts[0],n,3,2,data.posScale),oct=readDelta(starts[1],n,2,1,data.normScale),uv=readDelta(starts[2],n,2,2,data.uvScale);starts[0]+=n*6;starts[1]+=n*2;starts[2]+=n*4;
    const normal=new Float32Array(n*3),joint=new Uint8Array(n*4),weight=new Float32Array(n*4);
    for(let k=0;k<n;k++){let x=oct[2*k],y=oct[2*k+1],z=1-Math.abs(x)-Math.abs(y);if(z<0){const old=x;x=(1-Math.abs(y))*(old>=0?1:-1);y=(1-Math.abs(old))*(y>=0?1:-1);}normal.set(norm([x,y,z]),k*3);joint[k*4]=raw[starts[3]+k];joint[k*4+1]=raw[starts[3]+n+k];need(joint[k*4]<22&&joint[k*4+1]<22,'Invalid skin joint');weight[k*4]=raw[starts[3]+2*n+k]/255;weight[k*4+1]=1-weight[k*4];}
    starts[3]+=n*3;const ids=readDelta(starts[4],i,1,2,1);starts[4]+=i*2;need(ids.every(x=>Number.isInteger(x)&&x>=0&&x<n),'Invalid triangle index');
    const material=m.materials[mat];need(/^#[0-9a-f]{6}$/.test(material.color)&&Number.isInteger(material.tex)&&material.tex>=0&&material.tex<5&&[material.rough,material.metal,material.normal].every(Number.isFinite),'Invalid material');
    return {pos,normal,uv,joint,weight,ind:new Uint32Array(ids),...material,normal,normalScale:material.normal};
  });
  return {d:{nodes:m.nodes},inverse:new Float32Array(m.inverse),clips:m.clips,primitives,vertices:nv,triangles:ni/3};
}
const models=new Map(),failed=new Set(),counts={tactical:0,closeup:0,fallback:0},clipsUsed=[0,0,0,0,0,0,0],expressionsUsed=[0,0];let maps=null;
function getMaps(){if(maps)return maps;const data=root.CINRosterData,s=data.textureSize;need((data.edition==='desktop'&&s===256)||(data.edition==='web'&&s===128),'Invalid texture dimensions');const raw=unpack(data.maps);need(raw.length===5*7*s*s,'Invalid texture bank');return maps={raw,s,plane:s*s};}
function get(id,lod){const key=id+':'+lod;if(models.has(key))return models.get(key);if(failed.has(key))return null;try{const p=root.CINRosterData?.roster?.[id]?.[lod];const model=parse(unpack(p),p);getMaps();models.set(key,model);return model;}catch(e){failed.add(key);return null;}}
function sample(bank,tex,u,v){const {raw,s,plane}=bank,x=Math.floor((u-Math.floor(u))*s)%s,y=Math.floor((v-Math.floor(v))*s)%s,i=tex*7*plane+y*s+x;return [raw[i],raw[i+plane],raw[i+2*plane],raw[i+3*plane],raw[i+4*plane],raw[i+5*plane],raw[i+6*plane]];}
// 092: deterministic, frame-independent crossfade on the shared 22-joint rig.
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
// 094: finite portrait-only facial performance. The original immutable rig
// and texture packets remain the source of truth; additive facial layers do
// not alter the tactical field, body positions or saved character identity.
const portraitModes=new Set(['neutral','blink','cinematic','focus','resolve']);
function facePerformance(mode,phase){
  const t=clamp(Number.isFinite(phase)?phase:0),pulse=(center,width)=>ease(1-Math.abs(t-center)/width);
  if(!portraitModes.has(mode))return null;
  const film=mode==='cinematic',blink=mode==='blink'?pulse(.45,.17):film?Math.max(pulse(.22,.065),pulse(.77,.072)):0;
  const focus=mode==='focus'?ease(t):film?pulse(.39,.30):0,resolve=mode==='resolve'?ease(t):film?pulse(.70,.28):0;
  const gaze=film?(.05*Math.sin(t*2*Math.PI)-.025*Math.sin(t*4*Math.PI))*(1-blink):0;
  return {blink,focus,resolve,gaze,breath:film?Math.sin(t*Math.PI*2)*.012:0};
}
const eyeSurface=new Set(['#cbbcb0','#ded3c4','#5b3f42','#a16c61']);
function eyeCenters(model){
  // Joint centers are bind-space positions for the pinned 22-joint rig.
  const nodes=model.d.nodes,head=[0,0,0];for(const i of [0,1,2,3])for(let k=0;k<3;k++)head[k]+=nodes[i].translation[k];
  return [7,8].map(j=>head.map((x,k)=>x+nodes[j].translation[k]));
}
function faceVertices(model,p,face){
  if(!face||face.blink<=0)return p.pos;
  const eyes=eyeCenters(model),n=p.pos.length/3,isLid=eyeSurface.has(p.color);let out=null;
  for(let i=0;i<n;i++){
    const j=i*3,k=i*4,x=p.pos[j],y=p.pos[j+1],z=p.pos[j+2],eye=eyes[x<0?0:1];
    const rigid=(p.joint[k]===7||p.joint[k]===8)&&p.weight[k]>.9;
    if(!(rigid||isLid)||Math.abs(x-eye[0])>.027||Math.abs(y-eye[1])>.021||Math.abs(z-eye[2])>.026)continue;
    if(!out)out=new Float32Array(p.pos);
    const seam=eye[1]-.0018;
    // The original upper/lower lid ribbons travel toward the same crease.
    // Eye whites and rigid iris/pupil/glint contract behind the lids.
    const white=['#cbbcb0','#ded3c4'].includes(p.color),closed=rigid?.035:white?.018:.24;
    out[j+1]=seam+(y-seam)*(1-face.blink*(1-closed));
    if(rigid||white)out[j+2]=z+face.blink*.0035;else out[j+2]=z-face.blink*.0022;
  }return out||p.pos;
}
// Gentle facial chromatic variation follows each rig's own eye landmarks.
// Use only the original skin surface in portrait mode; material maps still
// determine fine texture. Tints multiply the existing skin tone rather than
// replacing it, preserving the different character complexions.
function portraitTones(model,p){
  if(p.tex!==3||p.pos.length<1800)return null;
  if(p.portraitTones)return p.portraitTones;
  const eyes=eyeCenters(model),cy=(eyes[0][1]+eyes[1][1])/2,base=parseInt(p.color.slice(1),16),rgb=[base>>16,(base>>8)&255,base&255],tones=[];
  const bell=(x,y,cx,cz,wx,wz)=>Math.exp(-(((x-cx)/wx)**2+((y-cz)/wz)**2));
  for(let i=0;i<p.pos.length/3;i++){
    const x=p.pos[i*3],y=p.pos[i*3+1],z=p.pos[i*3+2];
    if(z>-.035||y<cy-.17||y>cy+.10){tones.push(p.color);continue;}
    const eye=eyes[x<0?0:1],front=ease((-z-.035)/.046),orbit=bell(x,y,eye[0],cy+.008,.025,.015),under=bell(x,y,eye[0],cy-.012,.023,.013);
    const cheek=bell(Math.abs(x),y,Math.abs(eye[0])+.015,cy-.037,.036,.030);
    const nose=bell(x,y,0,cy-.048,.025,.014),mouth=bell(x,y,0,cy-.084,.035,.012),shadow=front*(.105*orbit+.055*under+.10*nose+.065*mouth);
    const warmth=front*cheek*.072;
    const id=model.portraitIdentity,beard=id==='tarn'||id==='cairn';
    const jawBand=gauss(Math.abs(x),y,.049,cy-.082,.055,.031),upperLip=gauss(x,y,0,cy-.062,.031,.009);
    const stubble=beard?front*Math.max(jawBand*.43,upperLip*.33)*ease((cy-.048-y)/.024):0;
    const freckle=id==='nera'||id==='sable'?front*.012*Math.sin(x*1100)*Math.sin(y*900)*cheek:0;
    const v=rgb.map((c,j)=>Math.round(clamp(c*(1-shadow-stubble+freckle+warmth*[1.2,-.30,-.65][j]),0,255)));
    tones.push('#'+v.map(c=>c.toString(16).padStart(2,'0')).join(''));
  }p.portraitTones=tones;return tones;
}
function motion(pose,step){
  const focus={clip:5,time:.4,strength:1},layers=[];
  const add=(clip,time,strength=1,facialOnly=false)=>{if(strength>0)layers.push({clip,time,strength,facialOnly});};
  const face=facePerformance(pose.portraitMode,pose.previewTime);
  if(face){
    add(5,.6,face.focus,true);add(6,.7,face.resolve,true);
    return {clip:-1,time:0,strength:1,layers,gait:0,phase:0,brace:0,turn:0,face};
  }
  if(Number.isInteger(pose.previewClip)&&pose.previewClip>=0&&pose.previewClip<7){
    const clip=pose.previewClip,time=clamp(pose.previewTime||0),gait=clip===0?1:0,brace=clip===4?ease(time):0;
    add(clip,time);if(clip===3)layers[0].headLead=true;return {clip,time,strength:1,layers,gait,phase:time,brace,turn:0};
  }
  const lift=pose.footLift||0,amplitude=clamp(Math.hypot(step/81,lift)),phase=(Math.atan2(step/81,lift)/(2*Math.PI)+1)%1;
  const brace=ease(clamp((pose.crouch||0)/.16)),gait=amplitude*(1-brace);
  let clip=-1,time=0,strength=1,expression=pose.expression==='focus'?focus:null;
  if(gait>.0001){clip=0;time=phase;strength=gait;add(0,phase,gait);}
  if(brace>.0001){clip=4;time=brace;strength=1;add(4,brace);if(!expression)expression={...focus,strength:brace};}
  if(Number.isFinite(pose.attackProgress)){
    const p=clamp(pose.attackProgress),peak=clamp(pose.attackPeak||.43,.22,.78),w=ease(p/.20)*ease((1-p)/.22);
    // Retiming aligns the authored follow-through with the presentation peak;
    // the fade returns to locomotion/brace rather than resetting to bind pose.
    const t=p<=peak?.9*p/peak:.9+.1*(p-peak)/(1-peak);
    if(w>0){clip=1;time=t;strength=w;add(1,t,w);if(expression)add(expression.clip,expression.time,expression.strength*(1-w),true);expression={clip:6,time:p,strength:w};}
  } else if(Math.abs(pose.weapon||0)>1e-4&&!brace){
    const t=clamp(.5+pose.weapon/2.2),w=ease(Math.abs(pose.weapon)/.3);clip=1;time=t;strength=w;add(1,t,w);expression={clip:6,time:t,strength:w};
  }
  if(expression)add(expression.clip,expression.time,expression.strength,true);
  return {clip,time,strength,expression,layers,gait,phase,brace,turn:pose.gaitTurn||0};
}
function lodFor(fine,size,enhanced=true){return !enhanced?null:fine||size>=150?'closeup':'tactical';}
function prepareMaterial(p,bank){
  if(p.mappedNormal)return;
  const n=p.pos.length/3,tangent=new Float32Array(n*3),bitangent=new Float32Array(n*3),mapped=new Float32Array(n*3),gloss=new Float32Array(n),mr=new Float32Array(n*2);
  for(let i=0;i<p.ind.length;i+=3){const a=p.ind[i],b=p.ind[i+1],c=p.ind[i+2],u=p.uv[b*2]-p.uv[a*2],v=p.uv[b*2+1]-p.uv[a*2+1],x=p.uv[c*2]-p.uv[a*2],y=p.uv[c*2+1]-p.uv[a*2+1],det=u*y-x*v;if(Math.abs(det)<1e-7)continue;for(let k=0;k<3;k++){const e=p.pos[b*3+k]-p.pos[a*3+k],f=p.pos[c*3+k]-p.pos[a*3+k],t=(e*y-f*v)/det,s=(f*u-e*x)/det;for(const j of [a,b,c]){tangent[j*3+k]+=t;bitangent[j*3+k]+=s;}}}
  for(let i=0;i<n;i++){const j=i*3,N=Array.from(p.normal.subarray(j,j+3)),T0=Array.from(tangent.subarray(j,j+3)),q=dot(N,T0),T=norm(T0.map((v,k)=>v-N[k]*q)),B0=cross(N,T),B=B0.map(x=>x*(dot(B0,Array.from(bitangent.subarray(j,j+3)))<0?-1:1)),s=sample(bank,p.tex,p.uv[i*2],p.uv[i*2+1]),nx=(s[3]/127.5-1)*p.normalScale,ny=(s[4]/127.5-1)*p.normalScale,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));mapped.set(norm(N.map((v,k)=>v*nz+T[k]*nx+B[k]*ny)),j);mr[i*2]=clamp(p.rough*s[5]/255);mr[i*2+1]=clamp(p.metal*s[6]/255);gloss[i]=p.emissive?2:clamp((1-mr[i*2])*.8+mr[i*2+1]*.2);}
  p.mappedNormal=mapped;p.gloss=gloss;p.mr=mr;
}
// 096 original portrait sculpture and directional groom. Derived solely from
// the existing CIN rig/materials. Source packets and field meshes stay intact.
const sculptProfiles=Object.freeze({
  // jaw, cheek, chin, nose projection, lip width, hair lift, sweep, style
  rook:[.035,.015,-.001,.004,.05,.016,.95,'sweep'],
  iven:[-.11,-.045,.005,.009,-.05,.020,-1.18,'sweep'],
  nera:[-.04,.035,-.004,.001,.13,.008,.50,'long'],
  tarn:[.14,.055,-.004,.006,.02,.005,.18,'crop'],
  vey:[-.055,-.02,.005,.004,-.08,.012,-.62,'sweep'],
  cairn:[.09,.08,.002,.002,.10,.004,-.16,'crop'],
  lumen:[-.09,.025,-.005,-.001,.15,.007,-.42,'braid'],
  sable:[-.01,-.045,.003,.005,.08,.025,1.45,'crest'],
  'rook-field':[.035,.015,-.001,.004,.05,.004,.14,'crop']
});
const gauss=(x,y,a,b,w,h)=>Math.exp(-(((x-a)/w)**2+((y-b)/h)**2));
function sculptPoint(p,profile,cy){
  const [x,y,z]=p,front=ease((-z-.023)/.055),jaw=gauss(Math.abs(x),y,.053,cy-.089,.056,.039),cheek=gauss(Math.abs(x),y,.059,cy-.038,.030,.022);
  const chin=gauss(x,y,0,cy-.104,.046,.025),nose=gauss(x,y,0,cy-.041,.020,.021),mouth=gauss(x,y,0,cy-.073,.035,.014);
  const neck=ease((y-(cy-.155))/.039),lower=ease((cy+.008-y)/.04),f=front*neck*lower;
  return [x*(1+f*(profile[0]*jaw+profile[1]*cheek+profile[4]*mouth)),y+f*profile[2]*chin,z-f*(profile[3]*nose+.003*cheek+profile[4]*.008*mouth)];
}
function sculptPart(p,profile,cy){
  if(p.tex!==3)return p;
  const pos=new Float32Array(p.pos),normal=new Float32Array(p.normal);
  const lip=['#93625b','#744c49','#b07868'].includes(p.color);
  function deform(a){
    const b=sculptPoint(a,profile,cy);
    if(lip){b[1]=1.5705+(b[1]-1.5705)*1.30;b[2]-=.0014;}
    return b;
  }
  for(let i=0;i<pos.length;i+=3){
    const a=Array.from(p.pos.subarray(i,i+3)),b=deform(a);
    pos.set(b,i);
    if(Math.hypot(...a.map((v,k)=>v-b[k]))<1e-7)continue;
    const n=Array.from(p.normal.subarray(i,i+3)),u=norm(cross(n,Math.abs(n[1])<.9?[0,1,0]:[1,0,0])),v=cross(n,u),e=.001;
    const tangent=a=>deform(a);const q=tangent(a.map((x,k)=>x+e*u[k])),r=tangent(a.map((x,k)=>x+e*v[k]));
    normal.set(norm(cross(q.map((x,k)=>x-b[k]),r.map((x,k)=>x-b[k]))),i);
  }
  const copy={...p,pos,normal};delete copy.mappedNormal;delete copy.gloss;delete copy.mr;delete copy.portraitTones;
  return copy;
}
// Smooth original scalp cap and sculpted directional ridges: hairline and
// parting vary by identity. No floating spike strips or open polygon ends.
function buildGroom(model,id,profile){
  const hair=model.primitives.find(p=>p.tex===4&&p.joint[0]===3&&p.pos.length>300);
  if(!hair)return null;
  const base=parseInt(hair.color.slice(1),16),rgb=[base>>16,(base>>8)&255,base&255];
  const style=profile[7],lift=profile[5],sweep=profile[6],cy=(eyeCenters(model)[0][1]+eyeCenters(model)[1][1])/2;
  const width=({rook:52,iven:51,nera:49,tarn:55,vey:50,cairn:56,lumen:48,sable:50,'rook-field':52}[id]||52)*.0018;
  const knots=[[1.575,width*.96,.098,.014],[1.625,width,.103,.009],[1.67,width,.110,.003],[1.715,width*.98,.112,0],[1.744,.084,.099,0],[1.769,.057,.074,0],[1.786,.018,.034,0],[1.794,0,0,0]];
  function section(y){let i=0;while(i<knots.length-2&&y>knots[i+1][0])i++;const a=knots[i],b=knots[i+1],t=clamp((y-a[0])/(b[0]-a[0]));if(y>=1.744){const f=Math.sqrt(Math.max(0,1-((y-1.68)/.114)**2)/(1-((1.744-1.68)/.114)**2));return [.084*f,.099*f,0];}return [1,2,3].map(k=>{const prev=knots[Math.max(0,i-1)],next=knots[Math.min(knots.length-1,i+2)],span=b[0]-a[0],d=(b[k]-a[k])/span,sl=(u,v)=>u*v<=0?0:2*u*v/(u+v);const m0=i?sl((a[k]-prev[k])/(a[0]-prev[0]),d):d,m1=i<knots.length-2?sl(d,(next[k]-b[k])/(next[0]-b[0])):d;return (2*t*t*t-3*t*t+1)*a[k]+(t*t*t-2*t*t+t)*span*m0+(-2*t*t*t+3*t*t)*b[k]+(t*t*t-t*t)*span*m1;});}
  const positions=[],normals=[],tones=[],indices=[],pi=Math.PI;
  const tint=(tone)=>'#'+rgb.map(v=>Math.round(clamp(v*tone+3,0,255)).toString(16).padStart(2,'0')).join('');
  function surface(t,theta){
    const az=theta+sweep*Math.sin(t*pi*.5)*.72,front=Math.max(0,Math.cos(az)),side=Math.sin(az);
    const part=style==='crop'?.001:style==='long'||style==='braid'?.004:.010;
    const rootY=cy-.048+(.112+(style==='crop'?.013:0))*front**.64+part*Math.sin(az*2+.8)*front+(style==='crop'?.006:0);
    const y=rootY+(1.794-rootY)*t, [w,d,off]=section(y);
    // Ribbing is tangent to the swept lock direction with smooth height and
    // intensity variation; taper to zero at the closed crown and at roots.
    const taper=Math.sin(pi*t)**.8,flute=Math.cos(theta*(style==='crop'?48:26)+.6*Math.sin(theta*5))*0.5+Math.cos(theta*51)*.18;
    const rootFade=ease(t/.10),bulk=.0025*rootFade*(1-t)+taper*(style==='crop'?.0011:.0042)*(1+flute);
    const crest=lift*Math.sin(pi*t)*(.42+.58*front)*(.65+.35*Math.sin(az+.6));
    return [(w+bulk)*Math.sin(az)+lift*.38*Math.sin(sweep)*Math.sin(pi*t),y+crest,-(d+bulk)*Math.cos(az)-off];
  }
  function grid(rows,cols,point,color,around=true){
    const start=positions.length/3;
    for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
      const t=y/rows,a=x/cols*2*pi,p=point(t,a),dt=1e-4,da=1e-4;
      const q=point(clamp(t+dt),a),r=point(clamp(t-dt),a),s=point(t,a+da),v=point(t,a-da);
      let n=norm(cross(norm(q.map((k,i)=>k-r[i])),norm(s.map((k,i)=>k-v[i]))));
      // Normals on the scalp point outward, even at the closed crown.
      if(around&&dot(n,[p[0],p[1]-1.65,p[2]])<0)n=n.map(k=>-k);
      positions.push(...p);normals.push(...n);tones.push(tint(color(t,a)));
      if(x&&y){const j=start+y*(cols+1)+x;indices.push(j-cols-2,j-1,j,j-cols-2,j,j-cols-1);}
    }
  }
  grid(model.triangles<15000?26:34,model.triangles<15000?80:112,surface,(t,a)=>{
    const flow=Math.sin(a*(style==='crop'?48:26)+.6*Math.sin(a*5)),fine=Math.cos(a*54+.3*Math.sin(t*6)),shine=Math.sin(pi*t)*(.4+.6*Math.cos(a-.8)**2);
    return .87+.13*shine+(style==='crop'?.035:.07)*flow+.035*fine;
  });
  // Long tresses and the three interwoven strands of Lumen's braid are
  // closed swept elliptical meshes, not rectangular dangling blocks.
  function lock(sign,phase,length,braid=false){
    const point=(t,a)=>{
      const wobble=braid?phase+t*12*pi:phase+t*4.5;
      const taper=Math.max(.035,Math.sin(pi*(.08+.92*t))**.48);
      const x=sign*(.078+.026*Math.sin(t*pi*.8))+(braid?.013*Math.sin(wobble):.004*Math.sin(wobble));
      const y=1.716-length*t,z=.040+.076*Math.sin(pi*t*.85)+(braid?.012*Math.cos(wobble):.006*Math.cos(wobble));
      const w=(braid?.013:.029)*taper,depth=(braid?.013:.026)*taper,ridge=1+.08*Math.cos(a*10+phase);
      return [x+w*ridge*Math.cos(a),y,z+depth*ridge*Math.sin(a)];
    };
    grid(model.triangles<15000?20:28,model.triangles<15000?16:24,point,(t,a)=>.85+.12*Math.cos(a*6+phase)**2+.08*Math.sin(t*pi),false);
  }
  if(style==='long'){lock(-1,.6,.40);lock(1,2.3,.42);}
  if(style==='braid')for(let i=0;i<3;i++)lock(1,i*2*pi/3,.43,true);
  const count=positions.length/3,joint=new Uint8Array(count*4),weight=new Float32Array(count*4),gloss=new Float32Array(count).fill(.24),mr=new Float32Array(count*2);
  for(let i=0;i<count;i++){joint[i*4]=3;weight[i*4]=1;mr[i*2]=.64;}
  return {pos:new Float32Array(positions),normal:new Float32Array(normals),mappedNormal:new Float32Array(normals),ind:new Uint32Array(indices),joint,weight,uv:new Float32Array(count*2),gloss,mr,tex:4,color:hair.color,double:true,groom:true,groomTones:tones};
}
const portraits=new WeakMap();
function portraitModel(model,id){
  const profile=sculptProfiles[id];if(!profile)return model;
  const prior=portraits.get(model);if(prior?.id===id)return prior.model;
  const eyes=eyeCenters(model),cy=(eyes[0][1]+eyes[1][1])/2,groom=buildGroom(model,id,profile);
  if(!groom)return model;
  const primitives=[];
  for(const p of model.primitives){
    if(p.tex!==4){primitives.push(sculptPart(p,profile,cy));continue;}
    const brows=[];for(let i=0;i<p.ind.length;i+=3){const tri=Array.from(p.ind.subarray(i,i+3));if(tri.every(j=>p.pos[j*3+1]>cy+.008&&p.pos[j*3+1]<cy+.035&&[5,6].includes(p.joint[j*4])))brows.push(...tri);}
    if(brows.length)primitives.push({...p,ind:new Uint32Array(brows)});
  }
  // Always keep the small original weighted brow ribbons. Remove the old
  // cap, beard volumes and tresses; stubble is shaded on the sculpted face.
  primitives.push(groom);
  const derived={...model,primitives,portraitIdentity:id,vertices:primitives.reduce((n,p)=>n+p.pos.length/3,0),triangles:primitives.reduce((n,p)=>n+p.ind.length/3,0)};
  if(derived.triangles>43000||derived.vertices>39000)return model;
  portraits.set(model,{id,model:derived});return derived;
}

// 098: identity-specific, bounded bind-space anatomy and fitted armor.
// Keep all joint locations, indices, UVs, skin weights and animation tracks.
// Deform the existing surfaces, not the simulation or source model packets.
const bodyProfiles=Object.freeze({
  // chest, waist, hips, upper arms, forearms, thighs, calves, head
  rook:[.95,.93,.97,.88,.83,.96,.92,.96],
  iven:[.92,.90,.93,.85,.84,.91,.91,.95],
  nera:[.94,.91,1.02,.86,.85,.98,.91,.96],
  tarn:[1.01,.98,1.00,.96,.90,1.02,.97,.97],
  vey:[.93,.92,.96,.89,.85,.94,.92,.95],
  cairn:[1.02,1.00,1.01,.97,.91,1.02,.98,.97],
  lumen:[.91,.88,.99,.85,.83,.96,.90,.96],
  sable:[.95,.91,.98,.89,.86,.97,.93,.95],
  'rook-field':[.95,.93,.97,.88,.83,.96,.92,.96]
});
function bindCenters(model){
  const centers=[];
  const visit=(i,parent)=>{const n=model.d.nodes[i],q=parent.map((x,k)=>x+n.translation[k]);centers[i]=q;for(const j of n.children||[])visit(j,q);};
  visit(0,[0,0,0]);return centers;
}
function bodyTransform(a,weights,centers,profile){
  const [x,y,z]=a,ax=Math.abs(x),out=[0,0,0];
  // Scale radial distance around each limb's actual bind axis. The end bands
  // ease back toward 1 so elbows, wrists, knees and boots stay attached.
  function limb(j,end,amount,bulge){
    const c=centers[j],d=centers[end].map((v,k)=>v-c[k]),v=a.map((q,k)=>q-c[k]),l=dot(d,d),t=clamp(dot(v,d)/l);
    const r=v.map((q,k)=>q-d[k]*t),mid=Math.sin(Math.PI*t)**2;
    const f=1+(amount-1)*(.40+.60*mid)+bulge*Math.sin(2*Math.PI*t)*mid;
    return a.map((q,k)=>q+(f-1)*r[k]);
  }
  function torso(){
    // Narrow abdominal and belt volumes, retain ribcage and the natural hip
    // transition; soften front/back bulk without moving the pelvis.
    const chest=Math.exp(-(((y-1.27)/.145)**2)),waist=Math.exp(-(((y-1.06)/.15)**2)),hip=Math.exp(-(((y-.91)/.13)**2));
    const collar=ease((1.54-y)/.10),side=ease((ax-.13)/.11);
    const sx=1+collar*((profile[0]-1)*chest+(profile[1]-1)*waist+(profile[2]-1)*hip);
    const sz=1+collar*(-.115*chest-.045*waist);
    const shoulderDrop=-.010*chest*side*collar;
    return [x*sx,y+shoulderDrop,z*sz];
  }
  for(const [j,w] of weights){
    let b=a;
    if(j<=2)b=torso();
    else if(j>=3&&j<=8){
      const c=centers[3],k=1+(profile[7]-1)*ease((y-c[1])/.07);
      b=[x*k,c[1]+(y-c[1])*k,z*k];
    }else if(j===9||j===12)b=limb(j,j+1,profile[5],.026);
    else if(j===10||j===13)b=limb(j,j+1,profile[6],.055);
    else if(j===15||j===18){
      b=limb(j,j+1,profile[3],.040);
      // Round out the high shoulder pad crown, blending toward its joint.
      b[1]-=.014*ease((y-centers[j][1])/.055)*ease((ax-.15)/.10);
    }else if(j===16||j===19)b=limb(j,j+1,profile[4],.038);
    // feet, gloves, grip and weapon (11/14/17/20/21) are exact.
    for(let k=0;k<3;k++)out[k]+=w*b[k];
  }
  // Numeric guards prevent malformed or unexpected model shapes from
  // amplifying displacement. The known packet inventory is otherwise intact.
  if(!out.every(Number.isFinite)||Math.hypot(...out.map((q,k)=>q-a[k]))>.075)return a;
  return out;
}
const bodies=new WeakMap();
function bodyModel(model,id){
  const profile=bodyProfiles[id];if(!profile)return model;
  const prior=bodies.get(model);if(prior?.id===id)return prior.model;
  const centers=bindCenters(model),primitives=model.primitives.map(p=>{
    const pos=new Float32Array(p.pos),normal=new Float32Array(p.normal);let changed=false;
    for(let i=0;i<pos.length;i+=3){
      const j=i/3*4,weights=[];
      for(let k=0;k<4;k++)if(p.weight[j+k]>0)weights.push([p.joint[j+k],p.weight[j+k]]);
      if(weights.every(([j])=>[11,14,17,20,21].includes(j)))continue;
      const a=Array.from(p.pos.subarray(i,i+3)),b=bodyTransform(a,weights,centers,profile);
      if(Math.hypot(...b.map((v,k)=>v-a[k]))<1e-7)continue;
      changed=true;pos.set(b,i);
      const n=Array.from(p.normal.subarray(i,i+3)),u=norm(cross(n,Math.abs(n[1])<.9?[0,1,0]:[1,0,0])),v=cross(n,u),e=.0006;
      const q=bodyTransform(a.map((x,k)=>x+u[k]*e),weights,centers,profile),r=bodyTransform(a.map((x,k)=>x+v[k]*e),weights,centers,profile);
      normal.set(norm(cross(q.map((x,k)=>x-b[k]),r.map((x,k)=>x-b[k]))),i);
    }
    if(!changed)return p;
    const copy={...p,pos,normal};delete copy.mappedNormal;delete copy.portraitTones;
    if(p.groom)copy.mappedNormal=normal;else{delete copy.gloss;delete copy.mr;}
    return copy;
  });
  const derived={...model,primitives,bodyIdentity:id};
  bodies.set(model,{id,model:derived});return derived;
}

// 100: derived original material tiles. Source packets remain immutable.
// Each material has a periodic multiscale height field: broad folds, fine
// twill; irregular leather pebble/crease; directional brushed alloy wear.
// The same texture bank is used by CPU and GPU. Weak keys release optional
// pack-derived art when the verified pack is cleared; no new asset download.
const surfaceBanks=new WeakMap(),surfaceModels=new WeakMap();
const surfaceKinds=['woven','hide','alloy','skin','hair'];
function surfaceBank(source){
  if(surfaceBanks.has(source))return surfaceBanks.get(source);
  const {s,plane,raw}=source;
  need([128,256,512].includes(s)&&plane===s*s&&raw.length===35*plane,'Surface bank budget');
  const next=new Uint8Array(raw),tau=Math.PI*2,byte=x=>Math.round(clamp(x,0,255));
  // Precompute periodic waves so material initialization is bounded and the
  // same UV features survive at all three physical atlas resolutions.
  const waves={};for(const f of [2,3,5,7,9,13,17,23,29,37])waves[f]=Float32Array.from({length:s},(_,i)=>Math.sin(tau*f*i/s));
  const W=(f,i)=>waves[f][(i%s+s)%s];
  for(let mat=0;mat<3;mat++){
    const h=new Float32Array(plane),color=new Float32Array(plane),rough=new Float32Array(plane),base=mat*7*plane;
    for(let y=0;y<s;y++)for(let x=0;x<s;x++){
      const i=y*s+x,warp=W(5,x)+.40*W(3,y),weft=W(7,y)+.32*W(2,x);
      const cloud=.54*W(3,x+y)*W(2,y)+.30*W(5,x-y)+.16*W(9,x+2*y);
      if(mat===0){
        const folds=.60*W(3,x+Math.round(s*.035*W(2,y)))+.34*W(5,y+Math.round(s*.028*W(3,x)));
        const twill=W(29,x+y)*W(23,x-y),thread=W(37,x)*W(29,y);
        h[i]=.37*folds+.075*twill+.035*thread;
        color[i]=.93+.073*folds+.028*twill+.012*thread+.045*cloud;rough[i]=.96+.033*twill+.027*cloud;
      }else if(mat===1){
        const pebble=W(17,x+Math.round(s*.018*W(7,y)))*W(13,y+Math.round(s*.018*W(5,x)));
        const crease=Math.pow(Math.abs(W(5,x+y)+.24*warp)/1.33,7);
        h[i]=.17*pebble-.28*crease+.20*cloud;
        color[i]=.91+.055*pebble-.14*crease+.07*cloud;rough[i]=.81+.11*crease+.045*pebble;
      }else{
        const brush=.64*W(37,y)+.36*W(23,y+Math.round(s*.008*W(3,x)));
        // Scattered directional hairline abrasion; no painted outline or
        // material damage to hit indicators or emissive blade trim.
        const scratch=Math.pow(Math.max(0,W(17,y+Math.round(s*.012*W(2,x)))),16)*Math.max(0,W(5,x+y));
        h[i]=.055*brush-.10*scratch+.09*cloud;
        color[i]=.94+.038*brush+.085*cloud-.12*scratch;rough[i]=.60+.095*cloud+.12*scratch+.035*brush;
      }
    }
    for(let y=0;y<s;y++)for(let x=0;x<s;x++){
      const i=y*s+x,j=base+i,dx=(h[y*s+(x+s-1)%s]-h[y*s+(x+1)%s])*(s/128),dy=(h[((y+s-1)%s)*s+x]-h[((y+1)%s)*s+x])*(s/128);
      const factor=color[i];for(let k=0;k<3;k++)next[j+k*plane]=byte(raw[j+k*plane]*factor);
      // Combine the existing material micro-normal with the authored relief.
      next[j+3*plane]=byte(127.5+clamp((raw[j+3*plane]-127.5)/127.5+dx,-.55,.55)*127.5);
      next[j+4*plane]=byte(127.5+clamp((raw[j+4*plane]-127.5)/127.5+dy,-.55,.55)*127.5);
      next[j+5*plane]=byte(rough[i]*255);
    }
  }
  const bank={raw:next,s,plane};surfaceBanks.set(source,bank);return bank;
}
function surfaceModel(model){
  if(surfaceModels.has(model))return surfaceModels.get(model);
  // Keep cache ownership separate from the dedicated portrait and original
  // anatomy meshes; no normal/material cache may bleed between those paths.
  const primitives=model.primitives.map(p=>{
    if(p.emissive||p.groom||p.tex>=3)return p;
    const q={...p};delete q.mappedNormal;delete q.gloss;delete q.mr;return q;
  });
  const derived={...model,primitives};surfaceModels.set(model,derived);return derived;
}

function renderMesh(model,bank,lod,pose,step,project,shade,id){
    if(pose.portraitMode)model=portraitModel(model,id);
    else {model=surfaceModel(bodyModel(pose.fullBodyArt?portraitModel(model,id):model,id));bank=surfaceBank(bank);}
    const m=motion(pose,step),bones=root.CINRigged.mixedPose(model,m),triangles=[];if(m.clip>=0)clipsUsed[m.clip]++;if(m.expression)expressionsUsed[m.expression.clip-5]++;
    for(const p of model.primitives){prepareMaterial(p,bank);const positions=faceVertices(model,p,m.face),tones=p.groom?p.groomTones:(m.face||pose.fullBodyArt)?portraitTones(model,p):null,points=[],normals=[],colors=[],texels=[];for(let i=0;i<p.pos.length/3;i++){const [point,n]=root.CINRigged.skinVertex(positions,p.mappedNormal,p.joint,p.weight,i,bones),v=project(point);need(v.every(Number.isFinite),'Invalid projection');points.push(v);normals.push(n);colors.push(shade(tones?.[i]??p.color,n,p.gloss[i],p.tex,p.mr[i*2],p.mr[i*2+1],pose.portraitMode?undefined:surfaceKinds[p.tex]));texels.push([p.uv[i*2],p.uv[i*2+1]]);}
      const mean=(a,b,c)=>((Math.round(((a>>16)+(b>>16)+(c>>16))/3)<<16)|(Math.round((((a>>8)&255)+((b>>8)&255)+((c>>8)&255))/3)<<8)|Math.round(((a&255)+(b&255)+(c&255))/3));
      for(let i=0;i<p.ind.length;i+=3){const a=p.ind[i],b=p.ind[i+1],c=p.ind[i+2],u=points[a],v=points[b],w=points[c],area=(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);if(Math.abs(area)<1e-8||(!p.double&&area<0))continue;let ink=[colors[a],colors[b],colors[c]];if(area<0)ink=[a,b,c].map(j=>shade(tones?.[j]??p.color,normals[j].map(x=>-x),p.gloss[j],p.tex,p.mr[j*2],p.mr[j*2+1],pose.portraitMode?undefined:surfaceKinds[p.tex]));triangles.push([u,v,w,mean(...ink),ink,null,p.emissive||p.groom?null:[texels[a],texels[b],texels[c],bank,p.tex,lod==='closeup'&&m.clip===-1]]);}
    }
    need(triangles.length>0,'Empty raster');return triangles;

}
function render({unit,pose,step,fine,sizePx,project,shade}){
  const id=modelKey(unit),requested=lodFor(fine,sizePx),lod=root.CINRosterData?.edition==='web'?'tactical':requested,key=id+':'+lod;
  if(id&&requested==='closeup'){
    const extra=root.CINDetail?.get(id);
    if(extra)try{const tris=renderMesh(extra.model,extra.bank,'closeup',pose,step,project,shade,id);root.CINDetail.drawn();counts.closeup++;return tris;}catch(e){root.CINDetail.fail(id);}
  }
  const model=id&&get(id,lod);if(!model){counts.fallback++;return null;}
  try{const tris=renderMesh(model,getMaps(),lod,pose,step,project,shade,id);counts[lod]++;return tris;}
  catch(e){models.delete(key);failed.add(key);counts.fallback++;return null;}
}
const status=()=>({draws:{...counts},clips:[...clipsUsed],expressions:[...expressionsUsed],edition:root.CINRosterData?.edition,loaded:[...models.keys()],failed:[...failed]});
const api={modelKey,eligible,render,parse,unpack,inflate,decode85,crc32,get,status,motion,lodFor,sample,getMaps,facePerformance,faceVertices,eyeCenters,portraitTones,portraitModel,sculptPoint,bodyModel,bindCenters,bodyTransform,surfaceBank,surfaceModel};root.CINRoster=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
