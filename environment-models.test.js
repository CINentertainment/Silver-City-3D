const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto'),E=require('./engine.js');
const source=f=>fs.readFileSync(path.join(__dirname,f),'utf8'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const inventory={'station-facade':[644,1200],'service-gateway':[392,984],'coolant-manifold':[872,2796],ventilator:[424,1204],'drainage-deck':[420,1164],'utility-light':[260,804]};
function load(edition='desktop'){
 const c=vm.createContext({TextDecoder,atob,performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}});
 for(const f of ['character-roster.js',edition==='desktop'?'environment-data.js':'environment-web-data.js','environment-models.js'])vm.runInContext(source(f),c);
 return {c,R:c.CINEnvironment,D:c.CINEnvironmentData};
}
test('all exact approved interleaved static mesh bytes and 12/6 LOD inventories decode',()=>{
 const d=load(),w=load('web');for(const [id,counts] of Object.entries(inventory)){
  for(const [i,lod] of ['tactical','detail'].entries()){const a=d.R.model(id,lod),p=d.D.models[id][lod];assert.equal(a.triangles,counts[i]);assert.equal(sha(a.exact),p.geometry);assert.ok(/^[a-f0-9]{64}$/.test(p.source));}
  const a=w.R.model(id,'tactical');assert.equal(a.triangles,counts[0]);assert.equal(sha(a.exact),d.D.models[id].tactical.geometry);
  assert.equal(JSON.stringify(w.D.models[id].tactical),JSON.stringify(d.D.models[id].tactical));assert.equal(w.R.model(id,'detail'),a);
 }
 assert.equal(d.R.status().loaded.length,12);assert.equal(w.R.status().loaded.length,6);assert.equal(d.R.maps().raw.length,8*7*128**2);assert.equal(w.R.maps().raw.length,8*7*32**2);
});
test('actual static triangles, normals and UVs project finitely; compact material bank used',()=>{
 const {R}=load();for(const id of R.ids){const tris=R.render(id,'detail',(x,y,z)=>[x*60-y*14,y*45-z*55,y+z],[.9,.54,.6],0,0xa0d9ff);assert.ok(tris.length>0&&tris.length<=inventory[id][1]);assert.ok(tris.every(t=>t.slice(0,3).every(v=>v.every(Number.isFinite))&&t[6][3].s===128&&Number.isInteger(t[6][4])));assert.ok(new Set(tris.map(t=>t[3])).size>1);}
 assert.equal(R.lod(1),'tactical');assert.equal(R.lod(1.35),'detail');assert.equal(load('web').R.lod(2),'tactical');
});
test('corrupt payload, missing bank, bad indices and metadata fail closed',()=>{
 const a=load();a.D.models.ventilator.tactical.crc^=1;assert.equal(a.R.model('ventilator'),null);assert.equal(a.R.render('ventilator','tactical',()=>[0,0,0],[1,1,1]),null);assert.ok(a.R.status().failed.includes('ventilator:tactical'));assert.ok(a.R.model('coolant-manifold'));
 const b=load();b.D.maps.crc^=1;assert.equal(b.R.model('station-facade'),null);
 const c=load();const p=c.D.models.ventilator.tactical,raw=c.R.unpack(p,100000);p.groups[0][1]=4;assert.throws(()=>c.R.parse(raw,p),/group/);
 const d=load();const q=d.D.models.ventilator.tactical,r=d.R.unpack(q,100000);const off=q.groups[0][3];r[off]=255;r[off+1]=255;assert.throws(()=>d.R.parse(r,q),/index/);
 const f=load();vm.runInContext("globalThis.CINEnvironmentData=undefined",f.c);assert.equal(f.R.model('utility-light'),null);
});
test('rear plan only uses existing plain blocked cells, never objectives, and is deterministic',()=>{
 const {R}=load(),ts=E.map.flatMap((row,y)=>[...row].map((symbol,x)=>({x,y,wall:symbol==='#',fire:symbol==='~',vault:symbol==='V',cover:symbol==='C'}))),before=JSON.stringify(ts);
 const rear=R.rear(ts,'vault');assert.equal(rear.size,5);for(const [key] of rear){const t=ts.find(t=>t.x+','+t.y===key);assert.ok(t.wall&&t.y===0);}
 assert.equal(JSON.stringify(ts),before);assert.equal(R.rear(ts,'camp').size,0);assert.equal(R.rear(ts.slice(0,10),'vault').size,0);
 ts.find(t=>t.x===3&&t.y===0).gate=true;assert.equal(R.rear(ts,'vault').has('3,0'),false);
 const floor={x:4,y:4};assert.equal(R.deck(floor),true);for(const flag of ['actor','selected','path','aim','active','threat'])assert.equal(R.deck({...floor,[flag]:true}),true);
 for(const flag of ['wall','water','fire','cover','gate','pickup','stabilizationHazard','gridControl','engineeringMark','signalMark','extraction'])assert.equal(R.deck({...floor,[flag]:true}),false,flag);
 assert.equal(R.wall({x:3,y:3,wall:true,selected:true},'vault'),null);assert.equal(R.wall({x:3,y:3,wall:true},'stabilization-coolantloop'),'coolant-manifold');
});
test('new generated offline builds include exact respective packs within document budget',()=>{
 for(const [f,p,max] of [['Play-Silver-City.html','environment-data.js',4*1024*1024],['web/silver-city/play/index.html','environment-web-data.js',3*1024*1024-4096]]){
  const h=source(f);assert.ok(h.includes(source(p))&&h.includes(source('environment-models.js'))&&h.includes("const buildNumber = '0.90.0'"));assert.ok(Buffer.byteLength(h)<max);
 }
 assert.doesNotMatch(source('environment-models.js'),/\bfetch\s*\(|XMLHttpRequest|https?:\/\/|\beval\(/);
});
