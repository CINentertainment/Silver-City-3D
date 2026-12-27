const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const L=require('./lighting.js'),src=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const rgb=x=>[x>>16,(x>>8)&255,x&255];
test('bounded material-aware lighting, roughness, metallic and skin responses',()=>{
 const p=L.profile(0xb7caff,true),n=L.key;let seen=new Set();
 for(const v of [0,0x784a39,0xb4b8cc,0xffffff])for(const rough of [0,.16,.4,.8,1])for(const metal of [0,.5,1])for(const normal of [[0,0,1],[0,1,0],[0,0,-1],n]){
  const color=L.shade(v,normal,rough,metal,'surface',p);assert.ok(Number.isInteger(color)&&color>=0&&color<=0xffffff);seen.add(color);
 }
 assert.ok(seen.size>50);assert.notEqual(L.shade(0x9b9898,n,.2,1,'surface',p),L.shade(0x9b9898,n,.9,1,'surface',p));assert.notEqual(L.shade(0x9b9898,n,.3,1,'surface',p),L.shade(0x9b9898,n,.3,0,'surface',p));assert.notEqual(L.shade(0xbd896b,[-1,0,0],.7,0,'skin',p),L.shade(0xbd896b,[-1,0,0],.7,0,'surface',p));
});
test('practical and attack light is spatial, bounded, colored and disappears at end; no input mutations',()=>{
 const attacks=[{to:{x:2,y:3},color:'#ff8844'}],tiles=[{x:5,y:5,fire:true}],before=JSON.stringify({attacks,tiles});
 assert.equal(L.pulse(2,3,attacks,0,0),null);assert.equal(L.pulse(2,3,attacks,1,0),null);const p=L.pulse(2,3,attacks,.5,0);assert.equal(p.power,1);assert.equal(p.dynamic,true);assert.equal(L.pulse(7,7,attacks,.5,0),null);assert.equal(L.pulse(5,5,[],.5,0,tiles).dynamic,false);
 assert.notDeepEqual(L.pulse(1,3,attacks,.5,0).dir,L.pulse(1,3,attacks,.5,Math.PI/2).dir);assert.equal(JSON.stringify({attacks,tiles}),before);
 const n=[0,0,1],a=L.shade(0x997766,n,.6,0,'skin',L.profile(0xb7caff,true));const b=L.shade(0x997766,n,.6,0,'skin',L.profile(0xb7caff,true,0,0,p));assert.notEqual(a,b);assert.ok(rgb(b)[0]>rgb(a)[0]);
});
test('cast shadow receivers reject danger, interaction, selection, wall and elevation changes',()=>{
 const t={x:3,y:2,elevation:0};assert.ok(L.receiver(t,3,2,0));assert.ok(!L.receiver(t,7,2,0));assert.ok(!L.receiver(t,3,2,.2));
 for(const flag of ['wall','fire','water','cover','active','selected','path','aim','threat','site','stabilizationHazard','stabilizationNext','stabilizationSite','controlZone','gridControl','relay','vault','gate','extraction','pickup','lockedExit','highGround','routeMark','gridSurge','pulseMarked'])assert.ok(!L.receiver({...t,[flag]:true},3,2,0),flag);
});
test('room/field lighting code shares the same exact runtime in both editions within size budget',()=>{
 for(const f of ['Play-Silver-City.html','web/silver-city/play/index.html']){const s=src(f);assert.ok(s.includes(src('lighting.js'))&&s.includes(src('character-roster.js'))&&s.includes(src('scene.js'))&&s.includes(src('environment-models.js')));assert.ok(Buffer.byteLength(s)<(f.includes('web/')?2*1024*1024-1024:4*1024*1024));assert.match(s,/const buildNumber = '0.82.0'/);}
 assert.doesNotMatch(src('lighting.js'),/\bfetch\s*\(|XMLHttpRequest|https?:\/\/|\beval\(/);
});
test('real roster forwards independently sampled roughness and metal, emits same topology as existing renderer, all values finite',()=>{
 const c=vm.createContext({atob,TextDecoder});for(const f of ['lighting.js','character-roster-web-data.js','rigged-model.js','character-roster.js'])vm.runInContext(src(f),c);
 const values=new Set(),unit={id:'rook',side:'ally',branch:'Sword',spirit:'Fire',tier:1},p=c.CINLighting.profile(0xb7caff,true),args={unit,pose:{crouch:0,weapon:0},step:0,fine:true,sizePx:150,project:v=>[v[0],-v[2],v[1]]};const a=c.CINRoster.render({...args,shade:()=>0xffffff}),b=c.CINRoster.render({...args,shade:(color,n,gloss,tex,rough,metal)=>{assert.ok(Number.isFinite(rough)&&rough>=0&&rough<=1&&Number.isFinite(metal)&&metal>=0&&metal<=1);values.add(`${rough}:${metal}`);return gloss===2?parseInt(color.slice(1),16):c.CINLighting.shade(parseInt(color.slice(1),16),n,rough,metal,tex===0?'skin':'surface',p);}});assert.ok(a.length>0);assert.equal(a.length,b.length);assert.ok(values.size>10);assert.equal(JSON.stringify(a.map(x=>x.slice(0,3))),JSON.stringify(b.map(x=>x.slice(0,3))));assert.ok(new Set(b.map(t=>t[3])).size>20);
});
