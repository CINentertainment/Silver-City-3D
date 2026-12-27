'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict'),{webcrypto,createHash}=require('node:crypto');
const src=f=>fs.readFileSync(path.join(__dirname,f),'utf8'),ids=['rook','iven','nera','tarn','vey','cairn','lumen','sable','rook-field'];
function load(ed='desktop'){const c=vm.createContext({atob,TextDecoder,crypto:webcrypto});for(const f of [ed==='web'?'character-roster-web-data.js':'character-roster-data.js','lighting.js','rigged-model.js','character-roster.js','detail-pack-pin.js','detail-pack.js'])vm.runInContext(src(f),c);return c;}
const digest=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
function check(c,m,id){const R=c.CINRoster,rig=c.CINRigged,source=m.primitives.map(p=>[digest(p.pos),digest(p.normal),digest(p.ind),digest(p.weight)]),q=R.bodyModel(m,id);
  assert.notEqual(q,m);assert.equal(q,R.bodyModel(m,id));assert.equal(q.bodyIdentity,id);assert.equal(q.vertices,m.vertices);assert.equal(q.triangles,m.triangles);assert.equal(q.d,m.d);assert.equal(q.inverse,m.inverse);assert.equal(q.clips,m.clips);let changed=0,protectedCount=0;
  for(const [i,p] of m.primitives.entries()){const b=q.primitives[i];assert.equal(b.ind,p.ind);assert.equal(b.uv,p.uv);assert.equal(b.joint,p.joint);assert.equal(b.weight,p.weight);
    for(let k=0;k<p.pos.length;k+=3){const j=k/3*4,delta=Math.hypot(...p.pos.subarray(k,k+3).map((x,d)=>x-b.pos[k+d]));assert.ok(delta<=.075001);if(delta>1e-6)changed++;
      if(Array.from(p.joint.subarray(j,j+4)).every((n,a)=>!p.weight[j+a]||[11,14,17,20,21].includes(n))){assert.equal(delta,0);protectedCount++;}
      assert.ok(Math.abs(Math.hypot(...b.normal.subarray(k,k+3))-1)<.002);
    }
  }
  assert.ok(changed>1000,id+': '+changed);assert.ok(protectedCount>100);assert.deepEqual(m.primitives.map(p=>[digest(p.pos),digest(p.normal),digest(p.ind),digest(p.weight)]),source);
  for(let clip=0;clip<7;clip++){const bones=rig.mixedPose(q,R.motion({previewClip:clip,previewTime:.52},0));for(const p of q.primitives.slice(0,4)){const v=rig.skinVertex(p.pos,p.normal,p.joint,p.weight,0,bones);assert.ok(v.flat().every(Number.isFinite));}}
  return q;
}
test('all desktop and web standard LODs use independent bounded zero-topology anatomy with source, rig, UVs and protected grip intact',()=>{for(const ed of ['desktop','web']){const c=load(ed);for(const lod of ed==='web'?['tactical']:['tactical','closeup'])for(const id of ids)check(c,c.CINRoster.get(id,lod),id);}});
test('all 512px models retain exact packet/geometry budgets, derived armory groom, and loader cap',async()=>{const c=load('web'),R=c.CINRoster,b=fs.readFileSync(path.join(__dirname,'web/silver-city/play/assets/detail-roster-088.json'));assert.ok(await c.CINDetail.loadFile({size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}));for(const id of ids){const m=c.CINDetail.get(id).model;check(c,m,id);const portrait=R.portraitModel(m,id),full=check(c,portrait,id);assert.ok(full.primitives.some(p=>p.groom));assert.ok(full.vertices<=39000&&full.triangles<=43000);assert.ok(c.CINDetail.status().loaded.length<=2);}});
test('unknown variants remain unmodified and body proportions differ across identities on identical source',()=>{const c=load(),R=c.CINRoster,m=R.get('rook','tactical');assert.equal(R.bodyModel(m,'unknown'),m);const a=R.bodyModel(m,'rook'),b=R.bodyModel(m,'tarn');assert.notEqual(digest(a.primitives[0].pos),digest(b.primitives[0].pos));assert.deepEqual(m.d.nodes,a.d.nodes);});
