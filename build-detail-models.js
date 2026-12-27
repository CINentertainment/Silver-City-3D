'use strict';
// Build the original high-detail roster 088 from the exact approved 082
// source. No external models or image downloads. Usage: node build-detail-models.js <game-directory> <map-directory> <output-directory>.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const [gameDir,mapsDir,outDir]=process.argv.slice(2);if(!gameDir||!mapsDir||!outDir)throw Error('Supply approved game, generated map and output directories.');
const trusted=fs.readFileSync(path.join(gameDir,'scene.js'));const sourceSHA='d90f0c1023d42fcdabd689d0f3800ee004c59fa6dd81e93c09fe470f42b23fc5';if(crypto.createHash('sha256').update(trusted).digest('hex')!==sourceSHA)throw Error('Expected exact approved Silver City 082 sculpture source.');
let code=trusted.toString('utf8');function swap(a,b){if(code.split(a).length!==2)throw Error('Pinned source landmark changed');code=code.replace(a,b);}
swap('function captureRook(fine=true){','function captureRook(character,fine=true){');swap('{id:"rook",side:"ally",branch:"Sword",spirit:"Fire",tier:1}', '{id:character.id,side:"ally",branch:character.branch,spirit:character.spirit,tier:1,appearance:character.appearance}');
// Sculpt refinements: subtler orbital hollows, nose bridge, nasolabial/chin
// variation and denser close-up surface. Exact named character proportions kept.
swap('const orbit=-5.6*bell','const orbit=-7.0*bell');swap('const zygoma=2.9*bell','const zygoma=3.7*bell');swap('const muzzle=2.7*bell','const muzzle=2.3*bell');swap('return orbit+ridge+zygoma+nose+muzzle+chin;','return orbit+ridge+zygoma+nose+muzzle+chin-1.3*bell(Math.abs(x),z,16,885,6,12)+.9*bell(x,z,0,881,4,5);');
swap('const faceRows=Array.from({length:fine?51:enhanced?24:15}', 'const faceRows=Array.from({length:fine?71:enhanced?28:15}');swap('((fine?51:enhanced?24:15)-1)','((fine?71:enhanced?28:15)-1)');swap('skin,.035,fine?56:enhanced?24:12','skin,.035,fine?72:enhanced?28:12');
swap('if(capture){\n        // Tailored garment details specific', 'if(capture&&id==="rook"){\n        // Tailored garment details specific');
// Smooth cubic interpolation between anatomical sections (monotonic on each interval).
swap('return [1,2,3].map(k=>a[k]+(b[k]-a[k])*t);', `return [1,2,3].map(k=>{
  const prev=knots[Math.max(0,i-1)],next=knots[Math.min(knots.length-1,i+2)],span=b[0]-a[0],delta=(b[k]-a[k])/span;
  const slope=(u,v)=>u*v<=0?0:2*u*v/(u+v);
  const m0=i?slope((a[k]-prev[k])/(a[0]-prev[0]),delta):delta;
  const m1=i<knots.length-2?slope(delta,(next[k]-b[k])/(next[0]-b[0])):delta;
  return (2*t*t*t-3*t*t+1)*a[k]+(t*t*t-2*t*t+t)*span*m0+(-2*t*t*t+3*t*t)*b[k]+(t*t*t-t*t)*span*m1;
});`);
// Shared facial landmarks: eyelids and lips are surface ribbons instead of tubes.
// Both LODs use independent weighted brows, eye targets and lower jaw.
const faceStart=code.indexOf('      if(fine){\n        for(const side of sides){\n          const sign=side;');
const eyeEnd=code.indexOf("        if(id==='vey'||gear.module==='targeting-lens')",faceStart);
if(faceStart<0||eyeEnd<faceStart)throw Error('Facial landmarks changed');
code=code.slice(0,faceStart)+`      jointSite("jaw",at(0,10,879));
      const mouthWidth={rook:15,iven:15,nera:13,tarn:16,vey:14,cairn:16,lumen:13,sable:14}[id]||13;
      for(const sign of sides){
        const suffix=sign<0?'L':'R',eye=(dx,dz,o=1.25)=>faceAt(sign*(eyeX+dx),eyeZ+dz,o);
        jointSite("brow"+suffix,eye(0,9.5,1));jointSite("eye"+suffix,eye(-.6,0,2));
        joint(at(sign*(cheek-1),2,903),7,10,15,skin,.035,fine?16:8);
        const steps=fine?16:8,upper=[],lower=[];
        for(let i=0;i<=steps;i++){
          const u=i/steps,dx=-9.8+20.6*u,arc=Math.sin(Math.PI*u);
          upper.push([dx,arc*(id==='nera'||id==='lumen'?3.5:3.0)+.7*u-.5]);
          lower.push([dx,-arc*2.3+.7*u-.5]);
        }
        const center=eye(0,0,1.7);
        const ribbon=(a,b,color,g=.03)=>{for(let i=1;i<a.length;i++){const v=[a[i-1],a[i],b[i],b[i-1]];panel(sign===1?v:v.reverse(),color,g);}};
        for(const row of [upper,lower])for(let i=1;i<row.length;i++){const v=[center,eye(...row[i-1],1.15),eye(...row[i],1.15)];panel((row===upper)===(sign===1)?v:v.reverse(),'#ded3c4',.025);}
        ribbon(upper.map(p=>eye(...p,1.4)),upper.map(([x,z])=>eye(x,z+1.25,.9)),'#5b3f42');
        ribbon(lower.map(p=>eye(...p,1.4)),lower.map(([x,z])=>eye(x,z-1.1,.9)),'#a16c61');
        group="rigid:eye"+suffix;
        const ir=eye(-.6,-.1,2.35),iris=id==='iven'?'#71949e':id==='nera'?'#746444':id==='lumen'?'#765743':'#5b4940';
        joint(ir,3.1,1.0,2.9,iris,.045,fine?16:8);
        joint(add3(ir,[0,1.1,0]),1.55,.48,1.75,ink,.08,fine?12:8);
        joint(add3(ir,[-.7,1.65,1]),.55,.25,.57,'#fff2de',.06,6);
        group="rigid:brow"+suffix;
        const browTop=[],browBottom=[];
        for(let i=0;i<=steps;i++){const u=i/steps,x=-10+22*u,z=9.0+2.0*Math.sin(Math.PI*u)-1.7*u,w=.19+1.1*Math.sin(Math.PI*u);browTop.push(eye(x,z+w,.8));browBottom.push(eye(x,z-w,.85));}
        ribbon(browTop,browBottom,id==='iven'?'#82777b':hair);
        group="head";
        const upperLip=[],seam=[],lowerLip=[],lowerSeam=[];
        for(let i=0;i<=steps;i++){const u=i/steps,x=sign*mouthWidth*u,arc=Math.sin(Math.PI*u*.5),cupid=Math.sin(Math.PI*u);
          upperLip.push(faceAt(x,874.4+1.7*cupid-.8*u,.85));
          seam.push(faceAt(x,873.1+.45*arc,1.25));
          lowerSeam.push(faceAt(x,872.7+.83*arc,1.2));
          lowerLip.push(faceAt(x,871.1+2.2*arc,.75));
        }
        ribbon(upperLip,seam,'#93625b',.02);
        ribbon(seam,lowerSeam,'#744c49',.02);
        ribbon(lowerSeam,lowerLip,'#b07868',.03);
        joint(faceAt(sign*5.6*noseWidth,889.7,.35),1.4,.45,.65,'#82594f',.02,8);
      }
      if(fine){`+code.slice(eyeEnd);
const oldLow="      }else{\n        for(const side of sides)tube(faceAt(side*(eyeX-9),eyeZ+1,1.8),";
const lowAt=code.indexOf(oldLow);const lowEnd=code.indexOf("      if(civilian){",lowAt);
if(lowAt<0||lowEnd<lowAt)throw Error('Tactical face landmark changed');
code=code.slice(0,lowAt)+"      }\n"+code.slice(lowEnd);
// More closely fitted swept locks and smaller, tapered hair highlights.
swap('for(let j=-5;j<=5;j++){','for(let j=-7;j<=7;j++){');
swap('const x=j*10+Math.sin(j*1.8)*2.0','const x=j*7.4+Math.sin(j*1.8)*1.5');
swap('Math.abs(j)*4+(style', 'Math.abs(j)*2.9+(style');
swap('949+j*2.5+Math.sin(j*1.4)*6','953+j*1.6+Math.sin(j*1.4)*4');
for(const [a,b] of [['65-j*j*.88','65-j*j*.45'],['63-j*j*.88','63-j*j*.45'],['53-j*j*.9','53-j*j*.46'],['34-j*j*.62','34-j*j*.32'],['65-j*j*.87','65-j*j*.45'],['62-j*j*.85','62-j*j*.44'],['50-j*j*.56','50-j*j*.29']])swap(a,b);
swap('6,6,-dir*9','4.8,5,-dir*9');swap('9,12,-dir*4','7.2,9,-dir*4');swap('11,19,dir*4','8,15,dir*4');swap('10,22,dir*10','8,18,dir*10');
swap('1.1,.8,strandColor,.38,8','.65,.45,strandColor,.12,6');
// Shared fitted seam/panel geometry and hardware; closeup stitching adds detail.
swap('      joint(at(0,101,742),13,6,18,clasp,.48,8);',`      if(capture){
        for(const side of sides){
          const path=[at(side*21,83,574),at(side*37,80,618),at(side*53,74,662),at(side*63,76,704)];
          for(let i=1;i<path.length;i++){tube(path[i-1],path[i],1.8,1.5,lining,.12,6);
            if(fine)for(let j=1;j<5;j++){const p=mid3(path[i-1],path[i],j/5);tube(add3(p,[-1.5,.65,0]),add3(p,[1.5,.65,0]),.6,.6,lining,.12,6);}}
          const a=at(side*73,70,700),b=at(side*50,89,723),c=at(side*79,70,738);
          panel([a,b,c],steel,.43);
          for(const p of [a,b,c])joint(add3(p,[0,2,0]),2.6,1.2,2.6,clasp,.48,6);
        }
      }
      joint(at(0,101,742),13,6,18,clasp,.48,8);`);
// Replace primitive hair cap and side tubes with a scalp-fitted surface.
swap(`        body([[881,43,42,0,-25],[920,54,60,0,-19],[944,58,65,0,-11],
          [965,59,67],[984,53,60],[1001,39,46],[1008,16,25],[1010,5,8]],hair,.12,fine?32:rings);
        for(const s of sides){
          tube(at(s*50,30,905),at(s*48,21,965),6,21,hair);`, `        const capRows=Array.from({length:fine?23:12},(_,i)=>[[0,0,height(i/(fine?22:11))],1,1]);
        loft(capRows,hair,.12,fine?48:24,[0,0,1],([x,y,z])=>{
          const u=z+bend,front=Math.max(0,y),line=style==='crop'?901+45*front+3*Math.sin(x*Math.PI):895+52*front;
          const h=line+(1001-line)*Math.sin(u*Math.PI*.5),[w,d,cy]=anatomy.section(Math.min(995,h));
          const fade=h>995?Math.max(.03,(1001-h)/6):1;
          const bulk=style==='crop'?2.5:4.0;
          const p=anatomy.sculpt([x*(w+bulk)*fade,cy+y*(d+bulk)*fade,Math.min(995,h)]);
          return [p[0],p[1],height(h)];
        });
        for(const s of sides){
          // Narrow tapered sideburns follow the temple, rather than square side hair blocks.
          const sideRows=Array.from({length:5},(_,i)=>{
            const z=903+i*8,[w,d,cy]=anatomy.section(z),factor=i/4;
            return [[s*w*.91,cy+d*.38,height(z)],1.3+factor*5.3,1.5+factor*4.8];
          });
          loft(sideRows,hair,.10,fine?16:8);`);
swap('dir*4,34-j*j*.32','dir*4-x*dir*.24,34-j*j*.32');
swap('dir*10,8','dir*10-x*dir*.43,8');
swap('dir*15,-17','dir*15-x*dir*.55,-17');
swap("if(style==='crest')tube(at(-18,25,988),at(24,-41,1055),36,4,hair,.22);",`if(style==='crest')shell(0,0,[[height(978),17,18,-10,18],[height(992),24,25,-4,5],[height(1010),18,22,4,-10],[height(1029),9,13,11,-21],[height(1038),1,3,17,-30]],hair,.16,fine?24:12);`);
// Ensure identity-defining eyewear and facial hair are present in both LODs.
swap("      if(fine){        if(id==='vey'||gear.module==='targeting-lens')","      {        if(id==='vey'||gear.module==='targeting-lens')");
const beardStart=code.indexOf("          // A fitted beard skin"),beardEnd=code.indexOf("        }\n      }\n      if(civilian)",beardStart);
if(beardStart<0||beardEnd<beardStart)throw Error('Beard landmark changed');
code=code.slice(0,beardStart)+`          const strips=fine?24:12,levels=fine?8:4;
          function beardPoint(i,j){
            const u=-1+2*i/strips,a=Math.abs(u),low=850+16*a*a,high=861+41*a*a*a;
            const z=low+(high-low)*(j/levels),[w]=anatomy.section(z);
            return faceAt(u*w*.985,z,1.05+.22*Math.sin(i*5+j*2));
          }
          for(let i=0;i<strips;i++)for(let j=0;j<levels;j++)panel([beardPoint(i,j+1),beardPoint(i+1,j+1),beardPoint(i+1,j),beardPoint(i,j)],hair,.06);
          for(const s of sides){
            const p=[faceAt(s*1,880.4,.8),faceAt(s*14,878.7,.9),faceAt(s*19,874,.45),faceAt(s*13,876.5,.8),faceAt(s*2,878.1,.8)];
            panel(s>0?p:p.reverse(),hair,.06);
          }
`+code.slice(beardEnd);
// New high-detail sculpt changes are confined to the generated presentation meshes.
swap('const pad=heavy||outfit===\'pumpjacket\'||enemy?49:31;', 'const pad=heavy||outfit===\'pumpjacket\'||enemy?44:27;');
const S=vm.runInNewContext(code+'\nScene');
const roster=[{id:'rook',name:'Rook',branch:'Sword',spirit:'Fire',skin:'#cc9271',hair:'#462a32'},{id:'iven',name:'Iven',branch:'Lance',spirit:'Ice',skin:'#edcbbc',hair:'#c3d6e4'},{id:'nera',name:'Nera',branch:'Gun',spirit:'Bloom',skin:'#ad755a',hair:'#392039'},{id:'tarn',name:'Tarn',branch:'Hammer',spirit:'Stone',skin:'#d3a782',hair:'#5e443a'},{id:'vey',name:'Vey',branch:'Gun',spirit:'Spark',skin:'#d2a07e',hair:'#583545'},{id:'cairn',name:'Cairn',branch:'Hammer',spirit:'Stone',skin:'#c58f68',hair:'#48312b'},{id:'lumen',name:'Lumen',branch:'Gun',spirit:'Bloom',skin:'#a67158',hair:'#422538'},{id:'sable',name:'Sable',branch:'Sword',spirit:'Fire',skin:'#d4a391',hair:'#763753'},{id:'rook',name:'Rook-Field',variant:'field-coat-crop',branch:'Sword',spirit:'Fire',skin:'#cc9271',hair:'#462a32',appearance:{skin:'#cc9271',hair:'crop',uniform:'#43566c'}}];
const categories=['skin','fabric','metal','hair','leather'];
const colorType=(t,c)=>t.color===c.skin||t.color==='#a36e5c'||['#93625b','#895954','#744c49','#b07868','#82594f','#a16c61','#5b3f42','#cbbcb0'].includes(t.color)?'skin':t.color===c.hair||['#d0dce5','#804158'].includes(t.color)?'hair':t.gloss>=.25?'metal':['#292b3a','#131624','#3a3d4d','#5a5b70'].includes(t.color)?'leather':'fabric';
// UVs use a continuous cylindrical face/skin wrap (unwrapped triangle seams)
// and local dominant-plane tiled coordinates for fabric, hair and hard surfaces.
function texcoords(t,category){if(category==='skin'&&(t.group==='head'||t.group.startsWith('rigid:eye')||t.group.startsWith('rigid:brow'))){const uv=t.points.map(([x,y,z])=>[(Math.atan2(x,y+1)/(2*Math.PI)+1)%1,(z-790)/222]);if(Math.max(...uv.map(u=>u[0]))-Math.min(...uv.map(u=>u[0]))>.5)for(const u of uv)if(u[0]<.5)u[0]+=1;return uv;}const n=[0,0,0];for(const normal of t.normals)for(let i=0;i<3;i++)n[i]+=Math.abs(normal[i]);let a=n.indexOf(Math.max(...n)),scale=category==='hair'?61:category==='metal'?105:category==='skin'?105:130;return t.points.map(p=>[p[(a+1)%3]/scale,p[(a+2)%3]/scale]);}
const parents={pelvis:null,spine:'pelvis',chest:'spine',head:'chest',jaw:'head',browL:'head',browR:'head',eyeL:'head',eyeR:'head',thighL:'pelvis',calfL:'thighL',footL:'calfL',thighR:'pelvis',calfR:'thighR',footR:'calfR',upperL:'chest',foreL:'upperL',handL:'foreL',upperR:'chest',foreR:'upperR',handR:'foreR',weapon:'handR'};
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
  if(g==='head'){const t=smoother((884-p[2])/14)*smoother((p[2]-844)/10)*smoother((p[1]-22)/15)*smoother((48-Math.abs(p[0]))/10);return t>.001?weighted('head','jaw',t):weighted('chest','head',smoother((p[2]-803)/39));}
  if(g==='body')return p[2]<620?weighted('pelvis','spine',smoother((p[2]-540)/78)):weighted('spine','chest',smoother((p[2]-620)/92));
  const side=g.slice(-1),leg=g.startsWith('leg'),a=(leg?'thigh':'upper')+side,b=(leg?'calf':'fore')+side,c=(leg?'foot':'hand')+side;
  if(leg&&p[2]<120)return weighted(c,b,smoother((p[2]-83)/42));
  const u=sub(j[b],j[a]),v=sub(j[c],j[b]);
  const q=dot(sub(p,j[b]),u)/length(u),r=dot(sub(p,j[b]),v)/length(v);
  const elbow=(q+r)/2,hand=dot(sub(p,j[c]),v)/length(v);
  if(hand>-35)return weighted(b,c,smoother((hand+35)/55));
  return weighted(a,b,smoother((elbow+36)/72));
}
function build(character,fine){
  const source=S.captureRook(character,fine),j=source.joints,groups=new Map();
  function sculpt([x,y,z]){const t=smoother((z-805)/40),c=smoother((z-955)/55);return [x*(1-.055*t),y*(1-.035*t),z-(z-845)*.040*t-Math.max(0,z-965)*.13*c];}
  function surfaceNormal(p,n){const base=sculpt(p),cols=[0,1,2].map(k=>{const q=p.slice();q[k]+=.05;return sculpt(q).map((v,i)=>(v-base[i])/.05);});
    const cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],a=cr(cols[1],cols[2]),b=cr(cols[2],cols[0]),c=cr(cols[0],cols[1]);const q=a.map((v,i)=>v*n[0]+b[i]*n[1]+c[i]*n[2]);return q.map(v=>v/Math.max(1e-8,length(q)));}
  for(const t of source.triangles){if(t.group==='head'||t.group.startsWith('rigid:eye')||t.group.startsWith('rigid:brow')){t.normals=t.normals.map((n,i)=>surfaceNormal(t.points[i],n));t.points=t.points.map(sculpt);}}
  for(const k of ['head','jaw','browL','browR','eyeL','eyeR'])j[k]=sculpt(j[k]);
  const buffers=[],views=[],access=[],materials=[],primitives=[];let bytes=0;
  const write=(b,target)=>{const pad=(-bytes)&3;if(pad){buffers.push(Buffer.alloc(pad));bytes+=pad;}const i=views.length;views.push({buffer:0,byteOffset:bytes,byteLength:b.length,...(target?{target}:{})});buffers.push(b);bytes+=b.length;return i;};
  function accessor(values,type,component,target,normalized=false,limits=false){const dim={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type],b=Buffer.alloc(values.length*({5121:1,5123:2,5125:4,5126:4}[component]));for(let i=0;i<values.length;i++){if(component===5126)b.writeFloatLE(values[i],i*4);else if(component===5121)b[i]=values[i];else if(component===5123)b.writeUInt16LE(values[i],i*2);else b.writeUInt32LE(values[i],i*4);}const a={bufferView:write(b,target),componentType:component,count:values.length/dim,type};if(normalized)a.normalized=true;if(limits){a.min=Array(dim).fill(Infinity);a.max=Array(dim).fill(-Infinity);for(let i=0;i<values.length;i++){const k=i%dim;a.min[k]=Math.min(a.min[k],values[i]);a.max[k]=Math.max(a.max[k],values[i]);}}access.push(a);return access.length-1;}
  const glossy=g=>g===2?2:g<.16?.06:g<.5?.32:.7;
  for(const t of source.triangles){const gloss=glossy(t.gloss),category=colorType(t,character),uvs=texcoords(t,category),key=[t.color,gloss,t.double,category].join('|');let g=groups.get(key);if(!g){g={color:t.color,gloss,double:t.double,category,verts:new Map(),pos:[],normal:[],uv:[],joint:[],weight:[],ind:[]};groups.set(key,g);}
    for(let i=0;i<3;i++){const p=t.points[i],n=t.normals[i],w=weight(p,t.group,j),pairs=w.map(([name,v])=>[idx(name),Math.round(v*255)]);if(pairs.length===2)pairs[1][1]=255-pairs[0][1];while(pairs.length<4)pairs.push([0,0]);const position=glPoint(p),normal=glNormal(n),key=[...position.map(v=>Math.round(v*1000000)),...normal.map(v=>Math.round(v*10000)),...uvs[i].map(v=>Math.round(v*1000000)),...pairs.flat()].join(',');let v=g.verts.get(key);if(v===undefined){v=g.pos.length/3;g.verts.set(key,v);g.pos.push(...position);g.normal.push(...normal);g.uv.push(...uvs[i]);g.joint.push(...pairs.map(a=>a[0]));g.weight.push(...pairs.map(a=>a[1]));}g.ind.push(v);}
  }
  const images=[],textures=[];const texture=(c,k)=>{const name=c+'-'+k,found=images.findIndex(i=>i.name===name);if(found>=0)return found;const b=fs.readFileSync(path.join(mapsDir,name+'.png'));const i=images.length;images.push({name,bufferView:write(b),mimeType:'image/png'});textures.push({source:i,sampler:0});return i;};
  for(const g of groups.values()){
    const rgb=[1,3,5].map(i=>parseInt(g.color.slice(i,i+2),16)/255),m=materials.length;
    const base=texture(g.category,'base'),normal=texture(g.category,'normal'),mr=texture(g.category,'mr');
    materials.push({name:`CIN ${g.category} ${g.color} / ${g.gloss}`,pbrMetallicRoughness:{baseColorFactor:[...rgb,1],baseColorTexture:{index:base},metallicFactor:g.gloss===2?0:g.gloss>=.3?g.gloss:0,roughnessFactor:g.gloss===2?.35:1-g.gloss,metallicRoughnessTexture:{index:mr}},normalTexture:{index:normal,scale:g.category==='skin'?.45:.7},...(g.gloss===2?{emissiveFactor:rgb}:{}),doubleSided:g.double});
    const attrs={POSITION:accessor(g.pos,'VEC3',5126,34962,false,true),NORMAL:accessor(g.normal,'VEC3',5126,34962),TEXCOORD_0:accessor(g.uv,'VEC2',5126,34962),JOINTS_0:accessor(g.joint,'VEC4',5121,34962),WEIGHTS_0:accessor(g.weight,'VEC4',5121,34962,true)};
    primitives.push({attributes:attrs,indices:accessor(g.ind,'SCALAR',g.pos.length/3<=65535?5123:5125,34963),material:m,mode:4});
  }
  const joints=names.map(n=>glPoint(j[n]));const nodes=names.map((n,i)=>({name:n,translation:parents[n]?sub(joints[i],joints[idx(parents[n])]):joints[i],rotation:identity,...(names.some(x=>parents[x]===n)?{children:names.filter(x=>parents[x]===n).map(idx)}:{})}));
  nodes.push({name:character.name+' — original '+character.branch+' uniform',mesh:0,skin:0});
  const matrices=joints.flatMap(([x,y,z])=>[1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1]);const inverse=accessor(matrices,'MAT4',5126);
  const animations=[];
  function clip(name,times,channels){const input=accessor(times,'SCALAR',5126,undefined,false,true),samplers=[],targets=[];for(const [n,kind,values] of channels){const output=accessor(values.flat(),kind==='rotation'?'VEC4':'VEC3',5126);targets.push({sampler:samplers.length,target:{node:idx(n),path:kind}});samplers.push({input,output,interpolation:'LINEAR'});}animations.push({name,samplers,channels:targets});}
  const walkTimes=[0,.25,.5,.75,1],phases=walkTimes.map(t=>t*Math.PI*2),walk=[];
  for(const [side,sign] of [['L',-1],['R',1]]){
    walk.push(['thigh'+side,'rotation',phases.map(t=>quat(sign*19*Math.sin(t),0,sign*1.5*Math.cos(t)))],['calf'+side,'rotation',phases.map(t=>quat(-Math.max(0,sign*Math.cos(t))*24,0,0))],['foot'+side,'rotation',phases.map(t=>quat(Math.max(0,sign*Math.cos(t))*12-sign*6*Math.sin(t),0,0))],['upper'+side,'rotation',phases.map(t=>quat(-sign*8*Math.sin(t),0,0))]);
  }
  walk.push(['spine','rotation',phases.map(t=>quat(0,-3*Math.sin(t),1.6*Math.cos(t)))],['chest','rotation',phases.map(t=>quat(0,3.5*Math.sin(t),0))]);clip('Walk cycle',walkTimes,walk);
  const attacks={Sword:{name:'Sword wind-up and strike',upper:[quat(-24,-16,-10),identity,quat(25,13,6)],fore:[quat(-17,7,-7),identity,quat(12,-11,4)],weapon:[quat(53,0,5),identity,quat(-85,0,-4)]},Lance:{name:'Lance thrust',upper:[quat(-12,-8,-5),identity,quat(22,4,1)],fore:[quat(-12,0,0),identity,quat(12,0,0)],weapon:[quat(8,0,2),identity,quat(-44,0,0)]},Gun:{name:'Gun aim and recoil',upper:[quat(-8,-8,-2),quat(14,3,0),quat(10,3,0)],fore:[quat(-4,0,0),quat(18,0,0),quat(10,0,0)],weapon:[identity,quat(-25,0,0),quat(-10,0,0)]},Hammer:{name:'Hammer wind-up and strike',upper:[quat(-18,-8,-12),identity,quat(20,8,5)],fore:[quat(-14,0,0),identity,quat(12,0,0)],weapon:[quat(37,0,5),identity,quat(-70,0,-4)]}};
  const attack=attacks[character.branch];clip(attack.name,[0,.5,1],[['upperR','rotation',attack.upper],['foreR','rotation',attack.fore],['weapon','rotation',attack.weapon],['chest','rotation',[quat(-3,-8,2),identity,quat(3,7,-2)]],['head','rotation',[quat(0,5,0),identity,quat(0,-5,0)]]]);
  clip('Idle breath',[0,.75,1.5,2.25,3],[['spine','rotation',[identity,quat(1.3,.7,.55),identity,quat(-1.0,-.55,-.4),identity]],['chest','rotation',[identity,quat(-1.8,-.5,.25),identity,quat(1.1,.35,-.2),identity]],['head','rotation',[identity,quat(.4,0,0),identity,quat(-.5,0,0),identity]]]);
  clip('Ready turn',[0,.5,1],[['chest','rotation',[identity,quat(0,12,0),identity]],['head','rotation',[identity,quat(0,23,0),identity]],['spine','rotation',[identity,quat(0,5,0),identity]]]);
  const facial=(name,offsets)=>[name,'translation',offsets.map(d=>nodes[idx(name)].translation.map((v,k)=>v+d[k]*.0018))];
  const none=[0,0,0];
  clip('Expression - focus',[0,.4,1],[facial('browL',[none,[.8,-2.0,.15],none]),facial('browR',[none,[-.8,-2.0,.15],none]),facial('eyeL',[none,[.65,.15,.05],none]),facial('eyeR',[none,[.65,.15,.05],none])]);
  clip('Expression - resolve',[0,.35,1],[facial('browL',[none,[-.4,1.9,0],none]),facial('browR',[none,[.4,1.2,0],none]),facial('jaw',[none,[0,-2.0,-.45],none]),['head','rotation',[identity,quat(2,0,0),identity]]]);
  const root=nodes[0].translation;clip('Brace',[0,1],[['pelvis','translation',[root,[root[0],root[1]-.135,root[2]]]],['thighL','rotation',[identity,quat(15,0,0)]],['thighR','rotation',[identity,quat(15,0,0)]],['calfL','rotation',[identity,quat(-30,0,0)]],['calfR','rotation',[identity,quat(-30,0,0)]],['footL','rotation',[identity,quat(15,0,0)]],['footR','rotation',[identity,quat(15,0,0)]],['spine','rotation',[identity,quat(6,0,0)]]]);
  const pad=(-bytes)&3;if(pad){buffers.push(Buffer.alloc(pad));bytes+=pad;}
  const doc={asset:{version:'2.0',generator:'CIN Studios — detail character production 088',copyright:'Original CIN Entertainment character sculpture, textures and rig'},scene:0,scenes:[{nodes:[0,names.length]}],nodes,meshes:[{name:character.name+(fine?' close-up':' tactical'),primitives}],buffers:[{byteLength:bytes}],bufferViews:views,accessors:access,materials,images,textures,samplers:[{wrapS:10497,wrapT:10497,minFilter:9987,magFilter:9729}],skins:[{name:character.name+' 22-joint armature',joints:names.map(idx),inverseBindMatrices:inverse,skeleton:0}],animations};
  const raw=Buffer.from(JSON.stringify(doc)),json=Buffer.concat([raw,Buffer.alloc((-raw.length)&3,32)]),bin=Buffer.concat(buffers),header=Buffer.alloc(28);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+bin.length,8);header.writeUInt32LE(json.length,12);header.write('JSON',16);header.writeUInt32LE(bin.length,20);header.write('BIN\0',24);const glb=Buffer.concat([header.subarray(0,20),json,header.subarray(20),bin]);
  return {glb,vertices:primitives.reduce((n,p)=>n+access[p.attributes.POSITION].count,0),triangles:source.triangles.length,joints:names.length,clips:animations.length,materials:materials.length,textures:textures.length,sha256:crypto.createHash('sha256').update(glb).digest('hex')};
}
fs.mkdirSync(outDir,{recursive:true});const inventory=[];
for(const c of roster){for(const [lod,fine] of [['closeup',true]]){const {glb,...meta}=build(c,fine),file=`CIN-${c.name}-${lod}.glb`;fs.writeFileSync(path.join(outDir,file),glb);const r={character:c.id,variant:c.variant||'standard',branch:c.branch,lod,file,...meta,bytes:glb.length};inventory.push(r);console.log(JSON.stringify(r));}}
fs.writeFileSync(path.join(outDir,'production-manifest.json'),JSON.stringify({format:'cin-detail-character-production-v1',sourceGame:'0.80.0',sourceSceneSHA256:sourceSHA,rights:'Original CIN Entertainment; original detail roster review candidate',assets:inventory},null,2)+'\n');
