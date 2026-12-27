/* CIN 090. Bounded view-space lighting; CPU and GPU sprites share vertex ink.
   Analytic environment reflection, not ray tracing or a scene shadow map. */
(function(root){'use strict';
const sat=x=>Math.max(0,Math.min(1,x)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=v=>{const h=Math.hypot(...v);return h>1e-7?v.map(x=>x/h):[0,0,1];};
const key=norm([-.55,.53,.68]),fill=norm([.68,.42,.46]),edge=norm([.63,-.55,.49]),eye=norm([0,1,.30]),half=norm(key.map((x,i)=>x+eye[i]));
const lin=Float32Array.from({length:256},(_,i)=>Math.pow(i/255,2.2));
const color=rgb=>[lin[rgb>>16],lin[(rgb>>8)&255],lin[rgb&255]];
function profile(accent,studio,angle=0,depth=0,pulse=null){
 return {tint:color(accent),studio:!!studio,angle,depth:sat(depth),pulse};
}
function world(n,angle){const c=Math.cos(angle),s=Math.sin(angle);return [n[0]*c-n[1]*s,n[0]*s+n[1]*c,n[2]];}
function shade(rgb,n,r,m,kind,rig){
 // Normal and scalar maps have already been sampled and skinned. Roughness
 // controls the highlight width; metal controls colored specular response.
 r=Math.max(.16,sat(r));m=sat(m);const nv=sat(dot(n,eye)),nl=sat(dot(n,key)),nf=sat(dot(n,fill)),nh=sat(dot(n,half));
 const woven=kind==='woven',hide=kind==='hide',alloy=kind==='alloy',skin=kind==='skin',hair=kind==='hair',portrait=rig.portrait===true,wrap=skin?sat((dot(n,key)+(portrait?.42:.24))/(portrait?1.42:1.24)):nl;
 const hemi=(portrait?.30:.26)+.24*sat(n[2])+.070*sat(-n[2]),rim=sat(dot(n,edge))*(1-nv)**1.5;
 const a=r*r,a2=a*a,d=nh*nh*(a2-1)+1;
 // Bounded GGX-inspired lobe and Schlick Fresnel. Broad strip reflection
 // approximates the bright industrial luminaires seen in glossy surfaces.
 const spec=Math.min(.85,a2/(Math.PI*d*d)*nl*.19)+.035*nf;
 const textile=woven?.055*(1-nv)**2.3*(.4+.6*nf):hide?.032*(1-nv)**2*(.4+.6*nl):0;
 const f=(1-nv)**5,R=n.map((x,i)=>2*nv*x-eye[i]);
 const strip=Math.exp(-Math.abs(R[0]+.28)*(3+9*(1-r)))*sat(R[2]+.35)*(.18+.39*(1-r));
 const lit=rig.pulse?Math.max(0,dot(n,rig.pulse.dir))*rig.pulse.power:0;
 const base=color(rgb),out=[0,0,0];
 for(let i=0;i<3;i++){
  const diffuse=(hemi+(rig.studio?.84:.77)*wrap*[1.12,1.01,.88][i]+.38*nf*[.78,.94,1.17][i]+(skin?(portrait?.105:.065)*rim*[1.4,.65,.43][i]:0))*(1-.16*m);
  const f0=.04*(1-m)+base[i]*m,F=f0+(1-f0)*f;
  let v=base[i]*(diffuse+textile+lit*(.25+.75*(rig.pulse?.tint[i]??0)))+F*(spec+strip*(.65+.35*rig.tint[i])*(alloy?1.45:woven?.32:hide?.67:1))+rim*(.095+.14*rig.tint[i])*(hair?1.15:.85);
  // Soft highlight shoulder, mild accent-colored depth haze only on props.
  v=v>.82?.82+(v-.82)/(1+3*(v-.82)):v;
  v=v*(1-rig.depth*.13)+rig.tint[i]*rig.depth*.035;
  out[i]=Math.round(255*Math.pow(sat(v),1/2.2));
 }
 return (out[0]<<16)|(out[1]<<8)|out[2];
}
function pulse(x,y,attacks,time,angle,tiles=[]){
 let best=null;for(const a of attacks.slice(0,24)){
  if(!a.to||!Number.isFinite(a.to.x)||!Number.isFinite(a.to.y)||!/^#[0-9a-f]{6}$/i.test(a.color||''))continue;
  const dx=a.to.x-x,dy=a.to.y-y,dist=Math.hypot(dx,dy),power=Math.round(4*sat(1-dist/2.5)*Math.sin(Math.PI*sat(time)))/4;
  if(power>0&&(!best||power>best.power))best={power,dir:world(norm([dx,dy,.58]),angle),tint:color(parseInt(a.color.slice(1),16)),dynamic:true};
 }
 for(const t of tiles){if(!t.fire&&!t.relayPowered&&!t.power)continue;const dx=t.x-x,dy=t.y-y,power=Math.round(3*sat(1-Math.hypot(dx,dy)/2.8))/4;if(power>0&&(!best||power>best.power))best={power,dir:world(norm([dx,dy,.35]),angle),tint:color(t.fire?0xff9955:0x79dfff),dynamic:false};}
 return best;
}
const protectedTile=t=>t.wall||t.water||t.fire||t.cover||t.active||t.selected||t.aim||t.path||t.threat||t.site||t.stabilizationHazard||t.stabilizationNext||t.stabilizationSite||t.stabilizationControl||t.controlZone||t.gridControl||t.relay||t.relayPowered||t.vault||t.gate||t.breaker||t.extraction||t.search||t.pickup||t.station||t.lockedExit||t.entry||t.lift||t.power||t.highGround||t.coverFacing||t.engineeringMark||t.signalMark||t.medicalMark||t.routeMark||t.logHere||t.keyLocked||t.pulseMarked||t.gridSurge||t.tracePanel||t.booth||t.dispatch||t.stairs||t.controlRoom||t.shieldRelay;
const receiver=(t,x,y,z)=>!protectedTile(t)&&Math.abs((t.elevation||0)-z)<.025&&Math.hypot(t.x-x,t.y-y)<1.8;
const api={profile,shade,world,pulse,receiver,key};root.CINLighting=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
