const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'gpu-mesh.js'),'utf8');
function fake(fault=''){
 const calls=[],gl={};let canvas,lost=false;const params=['VERTEX_SHADER','FRAGMENT_SHADER','COMPILE_STATUS','LINK_STATUS','ARRAY_BUFFER','FLOAT','MAX_TEXTURE_SIZE','TEXTURE_2D','UNPACK_ALIGNMENT','TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER','NEAREST','TEXTURE_WRAP_S','TEXTURE_WRAP_T','CLAMP_TO_EDGE','RGB8','RGB','UNSIGNED_BYTE','BLEND','CULL_FACE','SCISSOR_TEST','DITHER','DEPTH_TEST','LEQUAL','COLOR_BUFFER_BIT','DEPTH_BUFFER_BIT','DYNAMIC_DRAW','TEXTURE0','TRIANGLES','NO_ERROR'];
 params.forEach((p,i)=>gl[p]=i+1);
 for(const p of ['createShader','shaderSource','compileShader','createProgram','attachShader','linkProgram','deleteShader','createBuffer','createVertexArray','bindVertexArray','bindBuffer','enableVertexAttribArray','vertexAttribPointer','getUniformLocation','createTexture','bindTexture','pixelStorei','texParameteri','texImage2D','deleteTexture','viewport','disable','enable','depthFunc','depthMask','clearColor','clearDepth','clear','useProgram','bufferData','activeTexture','uniform1i','drawArrays'])gl[p]=(...args)=>{calls.push([p,...args]);return {};};
 gl.getShaderParameter=()=>fault!=='compile';gl.getProgramParameter=()=>fault!=='link';gl.getError=()=>fault==='draw'?999:gl.NO_ERROR;gl.getParameter=()=>4096;gl.isContextLost=()=>lost;
 Object.defineProperties(gl,{drawingBufferWidth:{get:()=>canvas.width},drawingBufferHeight:{get:()=>canvas.height}});
 const context={OffscreenCanvas:function(w,h){canvas=this;this.width=w;this.height=h;this.getContext=(name)=>fault==='missing'?null:gl;this.addEventListener=(event,fn)=>this.lose=()=>{lost=true;fn()};}};
 vm.runInNewContext(src,context);
 return {G:context.CINGpuMesh,calls,lose:()=>canvas.lose(),gl};
}
const bank={s:32,plane:1024,raw:Uint8Array.from({length:7*1024},(_,i)=>i<1024?255:i<2048?127:i<3072?63:0)};
const tex=[[0,0],[1,0],[0,1],bank,0,true],tri=[[0,0,-1],[20,0,1],[0,20,0],0xffffff,[0xffffff,0x808080,0],null,tex];
test('projected vertex/UV/ink/material and depth contract, valid atlas, bounds',()=>{
 const G=fake().G,p=G.prepare([tri],1,0,0,20,20);assert.equal(p.count,1);assert.deepEqual(Array.from(p.verts.slice(0,10)),[-1,1,1,1,1,1,0,0,0,1]);assert.equal(p.verts[12],-1);assert.deepEqual(Array.from(G.atlasBytes(bank,1).slice(0,6)),[255,127,63,255,127,63]);
 assert.equal(G.prepare([tri],1,0,0,2048,2048),null);assert.equal(G.prepare([[...tri.slice(0,5),[[]],tex]],1,0,0,20,20),null);assert.equal(G.prepare([[...tri.slice(0,6),null]],1,0,0,20,20),null);
 assert.equal(G.prepare([[...tri.slice(0,6),[...tex.slice(0,4),9,true]]],1,0,0,20,20),null);
});
test('GPU draw binds one buffered mesh, depth, atlas, immutable 2D copy; reuses texture and updates dimensions',()=>{
 const {G,calls,gl}=fake(),copies=[];const out={drawImage:(...v)=>copies.push(v)};
 assert.equal(G.render([tri],1,0,0,20,20,out),true);assert.equal(G.render([tri],1,0,0,24,24,out),true);
 assert.equal(G.status().draws,2);assert.equal(copies.length,2);assert.equal(calls.filter(x=>x[0]==='texImage2D').length,1);
 assert.equal(calls.filter(x=>x[0]==='drawArrays').length,2);assert.ok(calls.some(x=>x[0]==='depthFunc'&&x[1]===gl.LEQUAL));assert.ok(calls.some(x=>x[0]==='viewport'&&x[3]===24&&x[4]===24));
});
test('unavailable, failed compilation/link/draw and context loss fail closed; invalid assets skip device creation',()=>{
 const out={drawImage(){throw Error('must not copy invalid draw')}};
 for(const fault of ['missing','compile','link','draw']){const {G}=fake(fault);assert.equal(G.render([tri],1,0,0,20,20,out),false);assert.equal(G.status().mode,'software fallback');assert.equal(G.render([tri],1,0,0,20,20,out),false);}
 const {G,lose}=fake();assert.equal(G.render([tri],1,0,0,20,20,{drawImage(){}}),true);lose();assert.equal(G.status().losses,1);assert.equal(G.render([tri],1,0,0,20,20,out),false);
 const f=fake();assert.equal(f.G.render([],1,0,0,20,20,out),false);assert.equal(f.G.status().mode,'not initialized');assert.equal(f.calls.length,0);
});
test('standalone and web embed exact GPU module with explicit opt-in, bounded document size, no network',()=>{
 for(const f of ['Play-Silver-City.html','web/silver-city/play/index.html']){const h=fs.readFileSync(path.join(__dirname,f),'utf8');assert.ok(h.includes(src));assert.match(h,/WebGL2 \(experimental\)/);assert.match(h,/view.detail==='gpu'/);assert.ok(Buffer.byteLength(h)<(f.includes('web/')?3*1024*1024-4096:4*1024*1024));}
 assert.doesNotMatch(src,/\bfetch\s*\(|XMLHttpRequest|https?:\/\/|\beval\(/);
});
