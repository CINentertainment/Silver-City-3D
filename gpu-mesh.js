/* CIN 087: bounded WebGL2 depth raster for existing textured mesh sprites.
 * The game still owns projection, lighting, animation, composition and picking.
 * CPU render remains the default and is the fail-closed fallback. */
(function(root){'use strict';
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 color;
layout(location=2) in vec2 uv;
layout(location=3) in vec2 material;
out vec3 vColor;
out vec2 vUV;
flat out vec2 vMaterial;
void main(){gl_Position=vec4(position,1.0);vColor=color;vUV=uv;vMaterial=material;}
`;
const FS=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D atlas;
uniform int texSize;
in vec3 vColor;
in vec2 vUV;
flat in vec2 vMaterial;
out vec4 frag;
vec3 texel(ivec2 p,int m){return texelFetch(atlas,ivec2(p.x%texSize,p.y%texSize+m*texSize),0).rgb;}
void main(){
 vec3 c=vColor;
 if(vMaterial.x>=0.0){
  int m=int(vMaterial.x);vec2 pos=fract(vUV)*float(texSize);ivec2 i=ivec2(floor(pos));vec2 f=fract(pos);
  vec3 base=texel(i,m);
  if(vMaterial.y>0.5)base=mix(mix(base,texel(i+ivec2(1,0),m),f.x),mix(texel(i+ivec2(0,1),m),texel(i+ivec2(1,1),m),f.x),f.y);
  c*=base;
 }
 frag=vec4(clamp(c,0.0,1.0),1.0);
}
`;
let device=null,disabled=false,reason='not requested',draws=0,fallbacks=0,triangles=0,losses=0;
const need=(v,m)=>{if(!v)throw Error(m);};
const state=()=>({mode:disabled?'software fallback':device?'webgl2':'not initialized',reason,draws,fallbacks,triangles,losses});
function prepare(tris,scale,x0,y0,w,h){
 if(!Number.isFinite(scale)||scale<=0||scale>4||!Number.isFinite(x0)||!Number.isFinite(y0)||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>2048||h>2048||w*h>1800000||!tris.length||tris.length>60000)return null;
 let low=Infinity,high=-Infinity,bank=null;
 for(const t of tris){
  if(t[5])return null; // Procedural surface grain stays on the exact CPU path.
  for(let i=0;i<3;i++){const p=t[i];if(!p||p.length<3||!p.every(Number.isFinite))return null;low=Math.min(low,p[2]);high=Math.max(high,p[2]);}
  const tex=t[6];if(tex){if(bank&&bank!==tex[3])return null;bank=tex[3];}
 }
 if(!bank||![32,128,256,512].includes(bank.s)||bank.plane!==bank.s*bank.s||!bank.raw||bank.raw.length%(7*bank.plane)!==0)return null;
 const count=bank.raw.length/(7*bank.plane);if(count<1||count>8)return null;
 const verts=new Float32Array(tris.length*30),span=high-low;let o=0;
 for(const t of tris){
  const colors=t[4]??[t[3],t[3],t[3]],tex=t[6],m=tex?tex[4]:-1;
  if(!Number.isInteger(m)||m>=count||m< -1)return null;
  for(let i=0;i<3;i++){
   const [x,y,z]=t[i],color=colors[i],uv=tex?tex[i]:[0,0];
   if(!Number.isInteger(color)||color<0||color>0xffffff||!uv||!uv.every(Number.isFinite))return null;
   verts.set([(x*scale-x0)*2/w-1,1-(y*scale-y0)*2/h,span?1-2*(z-low)/span:0,
    (color>>16)/255,((color>>8)&255)/255,(color&255)/255,uv[0],uv[1],m,tex?.[5]?1:0],o);o+=10;
  }
 }
 return {verts,bank,count};
}
function atlasBytes(bank,count){
 const {s,plane,raw}=bank,a=new Uint8Array(count*plane*3);
 for(let m=0;m<count;m++)for(let i=0;i<plane;i++){let j=(m*plane+i)*3,k=m*7*plane+i;a[j]=raw[k];a[j+1]=raw[k+plane];a[j+2]=raw[k+2*plane];}
 return a;
}
function init(){
 if(disabled)return null;if(device)return device;
 try{
  const canvas=root.OffscreenCanvas?new root.OffscreenCanvas(1,1):root.document?.createElement('canvas');
  need(canvas,'no canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,depth:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true});
  need(gl,'WebGL2 unavailable');
  const fail=()=>{losses++;disabled=true;reason='WebGL context lost';device=null;};
  canvas.addEventListener?.('webglcontextlost',fail,{once:true});
  const shader=(type,source)=>{let s=gl.createShader(type);need(s,'shader unavailable');gl.shaderSource(s,source);gl.compileShader(s);need(gl.getShaderParameter(s,gl.COMPILE_STATUS),'shader compilation failed');return s;};
  const vs=shader(gl.VERTEX_SHADER,VS),fs=shader(gl.FRAGMENT_SHADER,FS),program=gl.createProgram();
  need(program,'program unavailable');gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  need(gl.getProgramParameter(program,gl.LINK_STATUS),'shader link failed');gl.deleteShader(vs);gl.deleteShader(fs);
  const buffer=gl.createBuffer(),vao=gl.createVertexArray();need(buffer&&vao,'buffer unavailable');
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [i,n,o] of [[0,3,0],[1,3,12],[2,2,24],[3,2,32]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,o);}
  const size=gl.getUniformLocation(program,'texSize'),sampler=gl.getUniformLocation(program,'atlas');
  need(size!==null&&sampler!==null,'uniform unavailable');
  device={canvas,gl,program,buffer,vao,size,sampler,textures:new Map()};reason='ready';return device;
 }catch(e){disabled=true;reason=String(e.message||e);return null;}
}
function texture(d,p){
 const {gl,textures}=d;if(textures.has(p.bank))return textures.get(p.bank);
 const {s}=p.bank;need(s*p.count<=gl.getParameter(gl.MAX_TEXTURE_SIZE),'atlas too large');
 const tex=gl.createTexture();need(tex,'texture unavailable');gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,s,s*p.count,0,gl.RGB,gl.UNSIGNED_BYTE,atlasBytes(p.bank,p.count));
 if(textures.size>=2){const k=textures.keys().next().value;gl.deleteTexture(textures.get(k));textures.delete(k);}
 textures.set(p.bank,tex);return tex;
}
function render(tris,scale,x0,y0,w,h,out){
 if(disabled){fallbacks++;return false;}
 let p;try{p=prepare(tris,scale,x0,y0,w,h);}catch{return false;}if(!p||!out?.drawImage)return false;
 const d=init();if(!d){fallbacks++;return false;}
 try{
  const {canvas,gl}=d;need(!gl.isContextLost(),'WebGL context lost');
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  need(gl.drawingBufferWidth===w&&gl.drawingBufferHeight===h,'invalid drawing buffer');
  gl.viewport(0,0,w,h);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DITHER);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(d.program);gl.bindVertexArray(d.vao);gl.bindBuffer(gl.ARRAY_BUFFER,d.buffer);gl.bufferData(gl.ARRAY_BUFFER,p.verts,gl.DYNAMIC_DRAW);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture(d,p));gl.uniform1i(d.size,p.bank.s);gl.uniform1i(d.sampler,0);
  gl.drawArrays(gl.TRIANGLES,0,tris.length*3);
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,'WebGL draw failed');
  // Copy to independently owned 2D sprite before next resize/draw or context loss.
  out.drawImage(canvas,0,0);need(!gl.isContextLost(),'WebGL context lost');
  draws++;triangles+=tris.length;return true;
 }catch(e){fallbacks++;disabled=true;reason=String(e.message||e);device=null;return false;}
}
const api={render,status:state,prepare,atlasBytes,shaders:{vertex:VS,fragment:FS}};root.CINGpuMesh=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
