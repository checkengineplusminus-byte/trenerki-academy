/* TRENERKI original vehicle geometry. Authored in metres; +X forward, +Y right, +Z up.
No external models, photographic textures or runtime libraries. 2026-12-06: silhouette revision using owner-supplied reference profiles. */
(function(root){"use strict";
const spec=Object.freeze({id:"126p",variant:"Polski Fiat 126p 650 — early 1977 body",length:3.054,width:1.377,height:1.335,wheelbase:1.840,frontOverhang:.529,rearOverhang:.685,frontTrack:1.142,rearTrack:1.203,clearance:.144,curbMassKg:600,payloadKg:320,powerKw:17.65,torqueNm:42.5,displacementCm3:652,drive:"RWD",enginePosition:"rear",gears:4,topKmh:105,zeroTo100Seconds:51,turnCircleM:8.6,fuelCapacityL:21,consumptionL100km:7.1,tireWidth:.135,tireRadius:.2604,doors:2,seats:4,sourceUrls:["https://webshop.fiat500126.com/downloads/datenblatt_126_650.pdf","https://magazynauto.pl/wiadomosci/polski-fiat-126p-650-badanie-drogowe-motoru-z-1979-roku%2Caid%2C1861","https://muzeumgryf.pl/eksponaty/polski-fiat-126p-maluch-1977-r/","https://www.autocentrum.pl/dane-techniczne/fiat/126p-maluch/hatchback-3d/silnik-benzynowy-0.65-24km-1977-2001/","https://www.otomoto.pl/news/fiat-126p","https://dzieje.pl/rozmaitosci/nowy-maluch-po-34-latach-odnaleziony-w-garazu"]});
const materials=[["paint","#e6b54f",.52],["tire","#383b3e",.04],["steel","#9da6ac",.45],["chrome","#c4ccd0",.84],["glass","#567784",.76],["seal","#20272b",.10],["lamp","#e6e2d1",.68],["red","#b22b22",.55],["amber","#c97a24",.50],["plate","#ecebe4",.25],["vent","#363936",.13],["underbody","#383a38",.06],["badge","#323f48",.25],["interior","#4a4842",.08]];
const M={paint:0,tire:1,steel:2,chrome:3,glass:4,seal:5,lamp:6,red:7,amber:8,plate:9,vent:10,underbody:11,badge:12,interior:13};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)),sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
// Shape-preserving cubic profiles: denser curves, no overshoot beyond measured
// width/height. Deliberately keep sharp mechanical edges and lamp housings.
function profileSample(points,x,k){
 let i=1;while(i<points.length-1&&x>points[i][0])i++;
 const a=points[i-1],b=points[i],h=b[0]-a[0],t=clamp((x-a[0])/h,0,1),s=(b[k]-a[k])/h;
 const slope=(j)=>{if(j===0||j===points.length-1)return s;const p=points[j-1],q=points[j],r=points[j+1],u=(q[k]-p[k])/(q[0]-p[0]),v=(r[k]-q[k])/(r[0]-q[0]);return u*v<=0?0:2*u*v/(u+v);};
 const y=(2*t*t*t-3*t*t+1)*a[k]+(t*t*t-2*t*t+t)*h*slope(i-1)+(-2*t*t*t+3*t*t)*b[k]+(t*t*t-t*t)*h*slope(i);
 return clamp(y,Math.min(a[k],b[k]),Math.max(a[k],b[k]));
}
function densify(xs,points,detail){const step=detail==="high"?.050:detail==="traffic"?.24:.110;for(let i=1;i<points.length;i++){const a=points[i-1][0],b=points[i][0],n=Math.ceil((b-a)/step);for(let j=1;j<n;j++)xs.add(mix(a,b,j/n));}}
// Continuous crowned glass and painted metal, with matching panel edges.
function curvedPanel(a,b,c,d,normal,u,v,bow=.026,crown=0,maxH=Infinity){
 const p=lerp(lerp(a,b,u),lerp(d,c,u),v),span=Math.min(Math.hypot(...sub(b,a)),Math.hypot(...sub(c,d))),rise=Math.min(Math.hypot(...sub(d,a)),Math.hypot(...sub(c,b)));
 const offset=Math.min(bow,span*.055,rise*.085)*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),q=p.map((x,i)=>x+normal[i]*offset);q[2]=Math.min(maxH,q[2]+crown*v*Math.sqrt(Math.max(0,1-(2*u-1)**2)));return q;
}
function surfaceBand(B,p,u0,u1,v0,v1,m,normal,detail){
 if(u1-u0<1e-8||v1-v0<1e-8)return;
 const nu=Math.max(1,Math.ceil((u1-u0)*(detail==="high"?12:detail==="traffic"?3:7))),nv=Math.max(1,Math.ceil((v1-v0)*(detail==="high"?8:detail==="traffic"?2:5)));
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=mix(u0,u1,i/nu),b=mix(u0,u1,(i+1)/nu),c=mix(v0,v1,j/nv),d=mix(v0,v1,(j+1)/nv);B.quad(p(a,c),p(b,c),p(b,d),p(a,d),m,normal);}
}
function roofEdge(r,s,drop){return [r[3],s*r[4],r[5]-drop];}
function roofCrown(r,t,H,rise){return [r[0],r[1]*t,Math.min(H,r[2]+rise*Math.sqrt(Math.max(0,1-t*t)))];}
function crossBand(B,p,a,b,u,v,m,normal,detail){
 const N=Math.max(1,Math.ceil((v-u)*(detail==="high"?8:detail==="traffic"?2:4)));
 for(let i=0;i<N;i++){const q=mix(u,v,i/N),r=mix(u,v,(i+1)/N);B.quad(p(a,q),p(b,q),p(b,r),p(a,r),m,normal);}
}
function smoothPanels(data){
 // Join the tangent field across a curved pane, but keep its seal, pillars
 // and adjoining paint separate. Neither the silhouette nor the depth changes.
 const groups=new Map(),corners=new Array(data.length/7);
 let roof=0;
 for(let i=0;i<data.length;i+=7){
  const m=data[i+6];if(m!==M.paint&&m!==M.glass)continue;
  roof=Math.max(roof,data[i+2]);
  const key=m+':'+Math.round(data[i]*1e5)+':'+Math.round(data[i+1]*1e5)+':'+Math.round(data[i+2]*1e5);
  let group=groups.get(key);
  if(!group){group=[];groups.set(key,group);}
  group.push([data[i+3],data[i+4],data[i+5]]);corners[i/7]=group;
 }
 for(let i=0;i<data.length;i+=7){
  const group=corners[i/7];if(!group)continue;
  const paint=data[i+6]===M.paint,n=[data[i+3],data[i+4],data[i+5]],sum=[0,0,0];
  for(const p of group)if(dot(n,p)>(paint?.79:.925))for(let k=0;k<3;k++)sum[k]+=p[k];
  const z=unit(sum);
  // A shallow pressed shoulder below the window and the rolled lower edge
  // of the doors bend the reflected horizon. Bake once for both renderers.
  if(paint&&roof>1&&roof<2.1&&Math.abs(z[2])<.7){
   const h=data[i+2]/roof;
   const shoulder=Math.max(0,1-Math.abs(h-.545)*7.1),sill=Math.max(0,1-Math.abs(h-.22)*9);
   z[2]+=(.14*shoulder-.06*sill)*(1-z[2]*z[2]*2);
  }
  const mag=Math.sqrt(dot(z,z));
  if(mag>.8)for(let k=0;k<3;k++)data[i+3+k]=z[k]/mag;
 }
 return data;
}
// Fold the wheel opening out to a narrow painted lip. The centre of the
// arch and its spring points follow the same stations as the tyre tub.
function pressedWing(axles,arch,section){
 return (x,side)=>{
  const p=section(x,side);
  const d=Math.min(Math.abs(axles[0]-x),Math.abs(axles[1]-x)),f=clamp((arch+.16-d)/.16,0,1);
  if(!f)return p;
  const outer=side*Math.max(...p.map(q=>Math.abs(q[1])));
  p[0][1]=mix(p[0][1],outer*.981,f);
  p[1][1]=mix(p[1][1],outer,f);
  p[1][2]=mix(p[1][2],p[0][2]+Math.min(.026,(p[2][2]-p[0][2])*.38),f);
  p[2][1]=mix(p[2][1],outer*.998,f);
  return p;
 };
}
// Follow each pressed panel instead of running a single strip across
// wheel openings. Every door cut stops at the sill or at the arch.
function sideTrim(B,S,section,side,detail){
 const normal=[0,side,0];
 function at(x,z,off=.003){
  const p=section(x,side);
  for(let i=1;i<p.length;i++)if(p[i][2]>=z){
   const a=p[i-1],b=p[i],t=clamp((z-a[2])/Math.max(.00001,b[2]-a[2]),0,1);
   return [x,side*Math.min(S.width/2+.0005,Math.abs(mix(a[1],b[1],t))+off),z];
  }
  return [x,p.at(-1)[1],z];
 }
 const seam=(x,top,bottom,width=.009)=>{
  const p=section(x,side),foot=Math.max(bottom,p[0][2]+.012);
  if(top<=foot)return;
  const levels=[foot,...p.map(q=>q[2]).filter(z=>z>foot&&z<top),top];
  for(let j=1;j<levels.length;j++)B.strip(at(x,levels[j-1]),at(x,levels[j]),width,M.seal,normal);
 };
 const belt=(x0,x1,z,width,m)=>{
  const n=Math.ceil((x1-x0)/(S===trainingSpec?.34:detail==="traffic"?.16:.072));
  let last=null;
  for(let i=0;i<=n;i++){
   const x=mix(x0,x1,i/n),p=section(x,side)[0][2]+width*.5<z?at(x,z,.005):null;
   if(last&&p)B.strip(last,p,width,m,normal);
   last=p;
  }
 };
 return {at,seam,belt};
}
// Curved stamped bumper with turned corners, a sloping polished
// upper edge and shaded lower return, following the nominal length.
function bumperBeam(B,sign,L,width,z0,z1,depth,mat){
 const h=z1-z0,bevel=Math.min(.018,h*.22);
 for(const side of [-1,1]){
  const point=(y,t,d,z)=>[sign*(L-depth*t-d),side*y,z];
  const stations=[[0,0],[width*.76,0],[width*.89,.055],[width*.964,.23],[width,.63],[width,1.1]];
  const profile=[[depth,z0],[bevel,z0],[0,z0+bevel],[0,z1-bevel],[bevel,z1],[depth,z1]];
  for(let i=1;i<stations.length;i++)for(let j=1;j<profile.length;j++){
   const p=(a,b)=>point(...stations[a],...profile[b]);
   B.quad(p(i-1,j-1),p(i,j-1),p(i,j),p(i-1,j),j===1?M.underbody:mat,[sign,side*(i-1)*.3,j-3]);
  }
  B.plate(profile.map(([d,z])=>point(width,1.1,d,z)),mat,[0,side,0]);
 }
}
// The main end panel has a shallow crown. More lateral samples also
// keep the two reflected lamp pools separate on the software renderer.
function endPanel(B,p,q,sign,count,detail){
 const N=detail==="traffic"?4:detail==="low"?6:10;
 const point=(j,u)=>{
  const s=lerp(p[j],q[j],u);
  s[0]+=sign*.0045*4*u*(1-u);
  return s;
 };
 for(let j=0;j<count;j++)for(let i=1;i<=N;i++){
  const a=(i-1)/N,b=i/N;
  B.quad(point(j,a),point(j,b),point(j+1,b),point(j+1,a),M.paint,[sign,0,0]);
 }
}
// Full opaque underfloor, inner wheel tubs and arch ceilings. At an axle
// the wheel opening stays clear: the tub is inboard of the inner tyre face.
function closeLowerHull(B,sorted,section,S,arch){
 const f=S.length/2-S.frontOverhang,r=f-S.wheelbase,floor=Math.max(.15,Math.min(.23,S.clearance||.18));
 const row=(x,side)=>{const o=section(x,side)[0],a=Math.abs(x-f)<arch+.004?S.frontTrack:Math.abs(x-r)<arch+.004?S.rearTrack:null,inner=a===null?Math.abs(o[1]):Math.min(Math.abs(o[1]),a/2-S.tireWidth/2-.037);
  // the chassis slopes up behind the wheels, leaving the tread visible
  const h=S===trainingSpec?floor+.10*clamp((-x-1.72)/.58,0,1)+.059*clamp((x-1.77)/.53,0,1):floor;
  return [o,[o[0],side*inner,o[2]],[o[0],side*inner,h]];};
 for(let i=1;i<sorted.length;i++){
  const x=sorted[i-1],y=sorted[i],a=row(x,-1),b=row(y,-1),c=row(y,1),d=row(x,1);
  // Only the external arch follows the full tyre profile. The floor
  // through a wheel well is one plane of constant width and height.
  const well=S===trainingSpec&&[f,r].find(t=>Math.abs(x-t)<arch+.004&&Math.abs(y-t)<arch+.004);
  if(!well)B.quad(a[2],b[2],c[2],d[2],M.interior,[0,0,1]);
  else if(x<=well-arch+.0001)B.quad(a[2],row(well+arch,-1)[2],row(well+arch,1)[2],d[2],M.interior,[0,0,1]);
  for(const side of [-1,1]){const p=row(x,side),q=row(y,side);B.quad(p[0],q[0],q[1],p[1],M.underbody,[0,0,-1]);B.quad(p[1],q[1],q[2],p[2],M.underbody,[0,side,0]);}
 }
 for(const x of [sorted[0],sorted.at(-1)]){const a=row(x,-1),b=row(x,1);B.quad(a[0],b[0],b[2],a[2],M.underbody,[Math.sign(x),0,0]);}
}
// Interior trim is inside the measured body envelope and common to both LODs.
function cabinTrim(B,S,detail){
 const small=S.id==="126p",W=S.width/2,H=S.height,y=W*.48,outer=W*.74,top=small?.75:.84,lo=small?-.63:-.75,hi=small?.48:.62;
 // Full opaque carpeting and door liners with armrests. No open sight line to the road.
 B.box(lo,hi,-outer,outer,.28,.32,M.interior);
 for(const side of [-1,1]){
  const a=side>0?outer-.025:-outer,b=side>0?outer:-outer+.025;
  B.box(lo,hi,a,b,.36,top,M.interior);
  B.box(-.15,.22,side>0?a-.045:a,side>0?b:b+.045,top-.12,top-.075,M.seal);
  if(detail==="high"){
   B.box(.18,.26,side>0?a-.012:a,side>0?b:b+.012,top-.06,top-.04,M.chrome);
   for(const offset of [-.09,0,.09])B.strip([-.19,side*y+offset,.574],[.18,side*y+offset,.574],.006,M.seal,[0,0,1]);
  }
 }
 B.box(lo,lo+.04,-outer,outer,.32,.61,M.interior);
 B.box(hi-.035,hi,-outer,outer,.32,top-.045,M.interior);
 B.box(-.27,.36,-.07,.07,.32,.43,M.seal);
 if(!small){
  const hub=[.38,-y,H-.47],r=.155,n=detail==="high"?28:detail==="traffic"?12:16;
  const p=(t,d)=>[hub[0]-.32*(r+d)*Math.sin(t),hub[1]+(r+d)*Math.cos(t),hub[2]+.947*(r+d)*Math.sin(t)];
  for(let i=0;i<n;i++){const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;B.quad(p(a,-.012),p(a,.012),p(b,.012),p(b,-.012),M.seal,[-1,0,.32]);}
  for(const a of [0,Math.PI,Math.PI*1.5])B.strip(hub,p(a,-.012),.025,M.seal,[-1,0,.32]);
  B.box(.38,.55,-y-.03,-y+.03,H-.50,H-.44,M.underbody);
  if(detail==="high")for(let i=0;i<3;i++)B.box(.62,.635,-y-.11+i*.10,-y-.05+i*.10,H-.57,H-.53,M.badge);
 }
 if(detail==="high"){
  B.box(.06,.095,-.018,.018,.43,.58,M.chrome);
  B.box(.04,.115,-.036,.036,.57,.61,M.seal);
  B.box(-.25,-.08,.025,.057,.43,.46,M.seal);
  for(let j=0;j<3;j++)B.box(hi-.10,hi-.065,-y-.10+j*.075,-y-.055+j*.075,.37,.44,M.underbody);
 }
}
// A small swept casing and recessed polished insert, attached with a
// short stalk. All dimensions refer to the local vehicle basis.
function mirrorShell(B,side,mount,x,y,z,ry,rz,finish,detail){
 const n=detail==="high"?16:8;
 const pt=(i,scale,depth)=>{
  const a=i*2*Math.PI/n,c=Math.cos(a),s=Math.sin(a);
  const u=Math.sign(c)*Math.pow(Math.abs(c),.7),v=Math.sign(s)*Math.pow(Math.abs(s),.7);
  return [x+depth-.012*u,side*(y+ry*u*scale),z+(v+.10*u)*rz*scale];
 };
 B.strip(mount,[x,side*(y-ry*.45),z-.4*rz],.028,M.seal,[1,0,0]);
 for(let i=0;i<n;i++){
  const a=pt(i,1,0),b=pt(i+1,1,0),u=pt(i,.79,-.004),v=pt(i+1,.79,-.004);
  B.quad(a,b,v,u,M.seal,[-1,0,0]);
  B.tri(u,v,[x,side*y,z],M.chrome,[-1,0,0]);
  B.quad(a,b,pt(i+1,.73,ry*.57),pt(i,.73,ry*.57),finish,[1,0,0]);
  B.tri(pt(i,.73,ry*.57),pt(i+1,.73,ry*.57),[x+ry*.78,side*y,z],finish,[1,0,0]);
 }
}
// Metallic bezels are rings rather than extra disks over an opaque wall.
// Separate the shell from the convex glass so active lamps retain a dark rim.
function projector(B,x,y,z,r,detail,metal=M.chrome){
 const n=detail==="high"?24:detail==="traffic"?10:14;
 const p=(i,rho,d)=>[x+r*d,y+r*rho*Math.cos(i*2*Math.PI/n),z+r*rho*Math.sin(i*2*Math.PI/n)];
 for(let i=0;i<n;i++){
  B.quad(p(i,1,0),p(i+1,1,0),p(i+1,.90,.068),p(i,.90,.068),metal,[1,0,0]);
  B.quad(p(i,.90,.068),p(i+1,.90,.068),p(i+1,.81,.025),p(i,.81,.025),M.steel,[1,0,0]);
  B.tri(p(i,.81,.025),p(i+1,.81,.025),[x+r*.10,y,z],M.lamp,[1,0,0]);
 }
 if(detail==="high")for(let j=-2;j<=2;j++){
  const u=j*.25*r,v=Math.sqrt((r*.79)**2-u*u);
  B.strip([x+r*.11,y+u,z-v],[x+r*.11,y+u,z+v],.002,M.steel,[1,0,0]);
 }
}
function sideRepeaters(B,S,sample){
 const x=S.length/2-S.frontOverhang-.19,z=sample(x,2)-.16;
 for(const side of [-1,1]){const y=side*Math.min(S.width/2-.0005,sample(x,1)+.009),p=(u,v)=>[x+u,y,z+v];
  B.quad(p(-.052,-.027),p(.052,-.027),p(.052,.027),p(-.052,.027),M.amber,[0,side,0]);}
}
function builder(name,center=[0,0,0],wheel=null){
 const data=[];let triangles=0;
 function tri(a,b,c,m,out){
  let n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-9)return;n=unit(n);
  if(out&&dot(n,out)<0){[b,c]=[c,b];n=n.map(v=>-v);}
  for(const p of [a,b,c])data.push(...p,...n,m);triangles++;
 }
 const quad=(a,b,c,d,m,out)=>{tri(a,b,c,m,out);tri(a,c,d,m,out);};
 function plate(points,m,out){for(let i=1;i<points.length-1;i++)tri(points[0],points[i],points[i+1],m,out);}
 function box(x0,x1,y0,y1,z0,z1,m){
  const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  for(const [indices,n] of [[[0,3,2,1],[0,0,-1]],[[4,5,6,7],[0,0,1]],[[0,1,5,4],[0,-1,0]],[[1,2,6,5],[1,0,0]],[[2,3,7,6],[0,1,0]],[[3,0,4,7],[-1,0,0]]])quad(...indices.map(i=>p[i]),m,n);
 }
 function strip(a,b,width,m,normal=[0,0,1]){const d=unit(sub(b,a)),p=unit(cross(d,normal)).map(x=>x*width/2),add=(a,b,s)=>a.map((x,i)=>x+s*b[i]);quad(add(a,p,1),add(b,p,1),add(b,p,-1),add(a,p,-1),m,normal);}
 return {tri,quad,plate,box,strip,finish:()=>({name,center,wheel,vertices:new Float32Array(name==="body"?smoothPanels(data):data),triangles})};
}
const front=spec.length/2-spec.frontOverhang,rear=front-spec.wheelbase;
function build126p(detail="high"){
 const B=builder("body"),S=spec,R=S.tireRadius,arch=R+.048;
 // x, half-width and shoulder height: authored control sections based on
 // early 126p photos, not surveyed factory body-surface coordinates.
 // Reprofiled against the owner's four reference views (later 650 E body).
 // Use these as silhouette guidance, not measured ST factory coordinates.
 const shape=[[-1.491,.568,.674],[-1.45,.606,.710],[-1.37,.637,.765],[-1.24,.657,.848],[-1.13,.674,.904],[-.96,.681,.925],[-.75,.687,.929],[-.49,.6885,.927],[-.20,.685,.922],[.12,.683,.917],[.49,.676,.906],[.68,.672,.877],[.93,.661,.836],[1.15,.645,.798],[1.38,.621,.752],[1.47,.594,.712],[1.493,.573,.700]];
 const sample=(x,col)=>profileSample(shape,x,col);
 const cabin=[[-1.13,.568,.904,-.865,.463,1.245],[-.96,.613,.925,-.81,.489,1.288],[-.75,.626,.929,-.70,.504,1.309],[-.32,.642,.925,-.32,.510,1.317],[.12,.639,.917,.12,.511,1.314],[.68,.605,.877,.365,.469,1.274]];
 const belt=(x,side)=>{let i=1;while(i<cabin.length-1&&x>cabin[i][0])i++;const a=cabin[i-1],b=cabin[i],q=clamp((x-a[0])/(b[0]-a[0]),0,1);return [x,side*mix(a[1],b[1],q),mix(a[2],b[2],q)];};
 const sill=.202,bottom=x=>{let z=sill;for(const a of [front,rear]){const d=Math.abs(x-a);if(d<arch)z=Math.max(z,R+Math.sqrt(Math.max(0,arch*arch-d*d)));}return Math.min(sample(x,2)-.075,z);};
 const xs=new Set([...shape.map(p=>p[0]),...cabin.map(p=>p[0])]),n=detail==="high"?28:detail==="traffic"?12:16;
 for(const a of [front,rear]){for(let j=0;j<=n;j++)xs.add(a+arch*Math.cos(Math.PI*j/n)*.9999);xs.add(a-arch-.002);xs.add(a+arch+.002);}
 densify(xs,shape,detail);
 const sorted=[...xs].filter(x=>x>=shape[0][0]&&x<=shape.at(-1)[0]).sort((a,b)=>a-b);
 const section=pressedWing([front,rear],arch,(x,side)=>{const w=sample(x,1),z=sample(x,2),b=bottom(x),h=z-b;return [[x,side*w*.92,b],[x,side*w*.991,b+h*.13],[x,side*w,b+h*.48],[x,side*w*.989,b+h*.74],[x,side*w*.961,b+h*.93],[x,side*w*.875,z],[x,side*w*.54,z+.012],[x,0,z+.014]];});
 for(let i=0;i<sorted.length-1;i++)for(const side of [-1,1]){const a=section(sorted[i],side),b=section(sorted[i+1],side);const open=sorted[i]>=cabin[0][0]-1e-8&&sorted[i+1]<=cabin.at(-1)[0]+1e-8;for(let j=0;j<(open?4:a.length-1);j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,[0,side*(j<5?1:.15),j<3?0:.7]);if(open)B.quad(a[4],b[4],belt(sorted[i+1],side),belt(sorted[i],side),M.paint,[0,side*.2,1]);}
 for(const [x,normal] of [[shape[0][0],[-1,0,0]],[shape.at(-1)[0],[1,0,0]]]){const a=section(x,-1),b=section(x,1);endPanel(B,a,b,normal[0],a.length-1,detail);}
 closeLowerHull(B,sorted,section,S,arch);
 B.box(-1.26,1.26,-.42,.42,.144,.183,M.underbody);
 B.box(-.73,.58,-.55,.55,.20,.27,M.interior);
 sideRepeaters(B,S,sample);
 // Cabin: separate sloping screens, front door glass, small vent pane and
 // rear quarter glass. Only the actual window divisions have pillars.
 // Lower window aperture and longer, shallower A/C pillars. Preserve the
 // measured overall roof crown, axle centres and ground contact.
 // Each station: belt x, half-width, z, roof x, half-width, z (metres).

 const roofRise=.038,base=(r,s)=>[r[0],s*r[1],r[2]],roof=(r,s)=>roofEdge(r,s,.020);
 // Open window frames with rounded contours, no opaque surface behind glass.
 const aperture=(p,n,split=[])=>{
  const outer=[.045,.955,.085,.93,.093],trim=[.057,.943,.106,.909,.083],inner=[.072,.928,.127,.888,.071];
  // Sample the shared glass curvature once. Only the radiused corners
  // need additional cuts where the trim and seal meet the metal.
  const steps=detail==="high"?18:detail==="traffic"?6:10,us=new Set([0,1,...split]);
  for(let j=1;j<steps;j++)us.add(j/steps);
  for(const q of [outer,trim,inner]){
   us.add(q[0]);us.add(q[1]);us.add(q[0]+q[4]);us.add(q[1]-q[4]);
   if(detail!=="traffic"){us.add(q[0]+q[4]*.33);us.add(q[1]-q[4]*.33);}
  }
  const cuts=[...us].sort((a,b)=>a-b);
  const limits=(q,u)=>{const k=clamp(Math.min(u-q[0],q[1]-u)/q[4],0,1),d=q[4]*(1-Math.sqrt(Math.max(0,1-(1-k)**2)));return [q[2]+d,q[3]-d];};
  const band=(u,w,a,b,c,d,m,o)=>{if(Math.max(b-a,d-c)>1e-8){const N=Math.max(b-a,d-c)<.18?1:detail==="high"?5:2;for(let j=0;j<N;j++){const t=j/N,v=(j+1)/N;B.quad(p(u,mix(a,b,t),o),p(w,mix(c,d,t),o),p(w,mix(c,d,v),o),p(u,mix(a,b,v),o),m,n);}}};
  for(let i=0;i<cuts.length-1;i++){
   const u=cuts[i],w=cuts[i+1],mid=(u+w)/2;
   let a=[0,1],b=[0,1],open=true;
   for(const [q,mat,o] of [[outer,M.paint,0],[trim,M.seal,.002],[inner,M.chrome,.003]]){
    if(mid<q[0]||mid>q[1]){band(u,w,a[0],a[1],b[0],b[1],mat,o);open=false;break;}
    const c=limits(q,u),d=limits(q,w);band(u,w,a[0],c[0],b[0],d[0],mat,o);band(u,w,c[1],a[1],d[1],b[1],mat,o);a=c;b=d;
   }
   if(open)band(u,w,a[0],a[1],b[0],b[1],M.glass,.001);
  }
 };
 for(const side of [-1,1]){
  const n=unit([0,side,.2]);
  const sideCabin=[cabin[0],cabin[2],cabin[3],cabin[4],cabin[5]];for(const first of [0,2])aperture((u,v,o)=>{const t=clamp(u*2,0,2),i=Math.min(1,Math.floor(t)),a=sideCabin[first+i],b=sideCabin[first+i+1],q=t-i;return curvedPanel(base(a,side),base(b,side),roof(b,side),roof(a,side),n,q,v,.022).map((x,j)=>x+n[j]*o);},n,[.5]);
 }
 for(const [r,sign] of [[cabin[0],-1],[cabin.at(-1),1]]){
  const n=unit([sign,0,.85]),p=(u,v,o=0)=>{const q=curvedPanel(base(r,-1),base(r,1),roof(r,1),roof(r,-1),n,u,v,.036,roofRise,S.height);return q.map((x,j)=>x+n[j]*o);};
  aperture(p,n);
  if(sign===1)for(const y of [.25,.66]){B.strip(p(y,.12,.014),p(y+.18,.23,.014),.013,M.seal,n);B.strip(p(y+.08,.22,.014),p(y+.31,.26,.014),.014,M.seal,n);}
 }
 // Visible period cabin details; interior dimensions are artistic estimates.
 for(const side of [-1,1]){
  const y=side*.30;
  const back=[[-.31,y-.19,.52],[-.31,y+.19,.52],[-.43,y+.17,.99],[-.43,y-.17,.99]],front=back.map(([x,y,z])=>[x+.085,y,z]);
  B.plate(back,M.interior,[-1,0,0]);B.plate(front,M.interior,[1,0,0]);for(let j=0;j<4;j++)B.quad(back[j],back[(j+1)%4],front[(j+1)%4],front[j],M.interior);
  B.box(-.23,.25,y-.19,y+.19,.45,.54,M.interior);
  B.box(-.35,.60,side>0?.555:-.58,side>0?.58:-.555,.47,.80,M.interior);
 }
 B.box(-1.0,-.46,-.49,.49,.43,.54,M.interior);
 B.quad([-1.04,-.46,.52],[-1.04,.46,.52],[-1.11,.44,.94],[-1.11,-.44,.94],M.interior,[1,0,0]);
 B.box(.47,.68,-.56,.56,.70,.88,M.seal);
 B.box(.42,.55,-.45,-.17,.82,.94,M.interior);B.box(.416,.422,-.43,-.19,.84,.91,M.badge);
 const hub=[.30,-.31,.96],rw=.145,N=detail==="high"?32:16;
 const wheelPt=(a,d)=>[hub[0]-.35*(rw+d)*Math.sin(a),hub[1]+(rw+d)*Math.cos(a),hub[2]+.936*(rw+d)*Math.sin(a)];
 for(let j=0;j<N;j++){const a=j*2*Math.PI/N,b=(j+1)*2*Math.PI/N;B.quad(wheelPt(a,-.012),wheelPt(a,.012),wheelPt(b,.012),wheelPt(b,-.012),M.seal,[-1,0,.35]);}
 for(const a of [0,Math.PI,Math.PI/2])B.strip(hub,wheelPt(a,-.012),.027,M.seal,[-1,0,.35]);
 B.box(.29,.35,-.35,-.27,.92,1.00,M.seal);
 B.box(.32,.50,-.337,-.283,.91,.97,M.underbody);
 B.box(-.03,.015,-.019,.019,.31,.59,M.chrome);B.box(-.05,.04,-.04,.04,.57,.62,M.seal);
 for(let i=0;i<cabin.length-1;i++)for(const side of [-1,1]){
  const a=roof(cabin[i],side),b=roof(cabin[i+1],side);
  const crown=(r,t)=>roofCrown(r,t,S.height,roofRise),N=detail==="high"?12:detail==="traffic"?4:7;
  for(let j=0;j<N;j++){const t=j/N,u=(j+1)/N;B.quad(crown(a,u),crown(b,u),crown(b,t),crown(a,t),M.paint,[0,side*t*.20,1]);}
 }
 const vertical=(x,y0,y1,z0,z1,m,sign)=>B.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],m,[sign,0,0]);
 // Pressed chrome bumpers: rounded section and return around each corner.
 // No continuous black rubber strip on the selected ST chrome variant.
 const bumper=(sign)=>{
  const stations=[[0,1.527],[.39,1.527],[.49,1.524],[.55,1.513],[.59,1.491],[.618,1.460],[.632,1.421],[.638,1.388]];
  const profile=[[0,.344],[.004,.329],[.017,.323],[.032,.331],[.035,.383],[.022,.397],[.006,.389],[0,.374]];
  const point=(r,k,side)=>[sign*(r[1]-k[0]),side*(r[0]-k[0]*Math.max(0,(r[0]-.49)/.148)),k[1]];
  for(const side of [-1,1])for(let i=0;i<stations.length-1;i++)for(let j=0;j<profile.length;j++){
   const a=stations[i],b=stations[i+1],u=profile[j],v=profile[(j+1)%profile.length];
   B.quad(point(a,u,side),point(b,u,side),point(b,v,side),point(a,v,side),M.chrome,[sign,.25*side,j<4?-.4:.4]);
  }
  for(const side of [-1,1]){
   B.plate(profile.map(q=>point(stations.at(-1),q,side)),M.chrome,[0,side,0]);
   B.box(sign<0?-1.49:1.44,sign<0?-1.44:1.49,side*.43-.022,side*.43+.022,.339,.382,M.underbody);
  }
 };
 for(const sign of [-1,1]){
  const x=sign*1.496;bumper(sign);
  for(const side of [-1,1]){
   const y=side*(sign===1?.435:.543);
   if(sign===1){
    // Period rectangular headlamp, separate bevel and fluted clear lens.
    // Rounded rectangular bezel and lens, not square flat blocks.
    const rounded=(xx,half,z0,z1,r,m)=>{
     const points=[];for(const [cy,cz,start] of [[y+half-r,z1-r,0],[y-half+r,z1-r,90],[y-half+r,z0+r,180],[y+half-r,z0+r,270]])for(let j=0;j<=4;j++){const t=(start+j*22.5)*Math.PI/180;points.push([xx,cy+r*Math.cos(t),cz+r*Math.sin(t)]);}
     B.plate(points,m,[1,0,0]);
    };
    rounded(x+.006,.116,.475,.650,.021,M.seal);
    rounded(x+.009,.108,.484,.643,.019,M.chrome);
    rounded(x+.012,.100,.491,.636,.017,M.lamp);
    for(let i=0;i<9;i++)vertical(x+.013,y-.087+i*.021,y-.085+i*.021,.506,.623,M.steel,1);
    B.box(x-.005,x+.006,y-.077,y+.077,.417,.474,M.seal);
    vertical(x+.009,y-.069,y+.069,.424,.467,M.amber,1);
   }
   else{
    // Rounded moulded rear lamp cluster: separate housing, bevels, lens colours.
    const lamp=(xx,half,lo,hi,r,m)=>{const pts=[];for(const [cy,cz,start] of [[y+half-r,hi-r,0],[y-half+r,hi-r,90],[y-half+r,lo+r,180],[y+half-r,lo+r,270]])for(let j=0;j<=4;j++){const t=(start+j*22.5)*Math.PI/180;pts.push([xx,cy+r*Math.cos(t),cz+r*Math.sin(t)]);}B.plate(pts,m,[-1,0,0]);return pts;};
    const outer=lamp(x-.003,.060,.426,.668,.012,M.seal),inner=lamp(x-.016,.052,.433,.661,.010,M.red);
    for(let k=0;k<outer.length;k++)B.quad(outer[k],outer[(k+1)%outer.length],inner[(k+1)%inner.length],inner[k],M.seal,[-1,0,0]);
    lamp(x-.019,.047,.443,.538,.008,M.red);lamp(x-.019,.047,.544,.652,.008,M.amber);
    for(let k=0;k<6;k++)vertical(x-.020,y-.040,y+.040,.448+k*.014,.450+k*.014,M.red,-1);
    for(let k=0;k<6;k++)vertical(x-.020,y-.040,y+.040,.550+k*.016,.552+k*.016,M.amber,-1);
   }
  }
  const z=sign===1?.276:.452;vertical(x+sign*.009,-.20,.20,z,z+.087,M.seal,sign);

 }
 // July 1977 ST II-series diamond-shaped Polski Fiat badge.
 B.plate([[1.504,0,.615],[1.504,-.043,.580],[1.504,0,.545],[1.504,.043,.580]],M.chrome,[1,0,0]);
 B.plate([[1.506,0,.608],[1.506,-.035,.580],[1.506,0,.552],[1.506,.035,.580]],M.badge,[1,0,0]);
 for(const z of [.573,.584])vertical(1.508,-.015,.015,z,z+.005,M.chrome,1);
 B.strip([1.496,-.568,.647],[1.496,.568,.647],.009,M.seal,[1,0,0]);
 // Recessed engine lid, rear fascia, number-plate lamp and exhaust.
 const xr=-1.503;
 for(const side of [-1,1]){
  const y=side*.543;
  // Lens fluting is built into the bevelled rear lamp clusters above.
  B.box(-1.520,-1.490,side*.49-.022,side*.49+.022,.305,.410,M.chrome);
 }
 for(const side of [-1,1])B.strip([-1.452,side*.466,.410],[-1.452,side*.466,.662],.008,M.seal,[-1,0,0]);
 B.strip([-1.453,-.466,.410],[-1.453,.466,.410],.008,M.seal,[-1,0,0]);
 B.box(-1.520,-1.495,-.104,.104,.544,.564,M.chrome);
 B.box(-1.522,-1.495,-.083,.083,.548,.556,M.lamp);
 B.box(-1.518,-1.495,-.053,.053,.622,.641,M.chrome);
 // Exhaust tube: open dark centre within the metal rim.
 for(let i=0;i<24;i++){const a=i*Math.PI/12,b=(i+1)*Math.PI/12,p=(x,r,t)=>[x,-.413+r*Math.cos(t),.237+r*Math.sin(t)];
 B.quad(p(-1.32,.023,a),p(-1.51,.023,a),p(-1.51,.023,b),p(-1.32,.023,b),M.steel);
 B.quad(p(-1.511,.023,a),p(-1.511,.015,a),p(-1.511,.015,b),p(-1.511,.023,b),M.chrome,[-1,0,0]);
 B.tri([-1.509,-.413,.237],p(-1.509,.015,a),p(-1.509,.015,b),M.vent,[-1,0,0]);}
 // Two groups of vertical vents on sloped engine lid.
 const deck=(x,y,offset=.003)=>{
  const r=section(x,Math.sign(y)||1);for(let k=5;k<r.length-1;k++){const a=r[k],b=r[k+1],ay=Math.abs(a[1]),by=Math.abs(b[1]),v=Math.abs(y);if(v<=ay&&v>=by)return [x,y,mix(a[2],b[2],(ay-v)/(ay-by))+offset];}
  return [x,y,sample(x,2)+offset];
 };
 // Rear engine cover shut line follows the real curved skin across its width.
 for(const side of [-1,1]){
  for(let k=0;k<15;k++){
   const u=-1.475+k*.023,v=u+.023;
   B.strip(deck(u,side*.47,.006),deck(v,side*.47,.006),.007,M.seal,[-.45,0,1]);
  }
  for(let k=0;k<14;k++){
   const y=side*k*.47/14,v=side*(k+1)*.47/14;
   B.strip(deck(-1.130,y,.006),deck(-1.130,v,.006),.008,M.seal,[-.45,0,1]);
  }
 }
 for(const side of [-1,1]){
  // Follow the sloped engine lid rather than floating or disappearing inside it.
  for(let j=0;j<13;j++){const y=side*.285+(j-6)*.015;
   for(let k=0;k<6;k++){const x=-1.475+k*.025,u=x+.025;B.quad(deck(x,y-.0038),deck(x,y+.0038),deck(u,y+.0038),deck(u,y-.0038),M.vent,[-.45,0,1]);}
  }
 }
 // Engine version and model emblems on the rear fascia.
 for(const [y,width] of [[-.285,.096],[.285,.123]]){vertical(-1.506,y-width/2,y+width/2,.575,.604,M.badge,-1);for(let j=0;j<3;j++)vertical(-1.508,y-width*.38+j*width*.25,y-width*.20+j*width*.25,.582,.597,M.chrome,-1);}
 for(const side of [-1,1]){
  const surface=(x,z)=>{const pts=section(x,side);for(let k=0;k<pts.length-1;k++){const a=pts[k],b=pts[k+1];if(z>=a[2]&&z<=b[2]&&b[2]>a[2])return [x,side*Math.min(S.width/2-.002,Math.abs(mix(a[1],b[1],(z-a[2])/(b[2]-a[2])))+.003),z];}return [x,side*Math.min(S.width/2-.002,sample(x,1)),z];};
  const path=[[-.32,.925],[-.32,.297],[-.28,.276],[.55,.276],[.625,.320],[.680,.877]];
  const traced=(a,b,width,mat)=>{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.025));for(let i=0;i<n;i++){const p=lerp(a,b,i/n),q=lerp(a,b,(i+1)/n);B.strip(surface(...p),surface(...q),width,mat,[0,side,0]);}};
  for(let i=1;i<path.length;i++)traced(path[i-1],path[i],.010,M.seal);
  const patch=(points,mat,eps=.001)=>B.plate(points.map(([x,z])=>{const p=surface(x,z);p[1]+=side*eps;return p;}),mat,[0,side,0]);
  patch([[-.265,.806],[-.150,.806],[-.150,.843],[-.265,.843]],M.seal);
  patch([[-.251,.818],[-.163,.818],[-.163,.835],[-.251,.835]],M.chrome,.003);
  // Side intake housing and horizontal slats; separate round fuel cap.
  patch([[-1.075,.650],[-.845,.650],[-.858,.718],[-1.035,.718]],M.seal);
  for(let i=0;i<5;i++)traced([-1.045+i*.006,.662+i*.010],[-.864,.662+i*.010],.004,M.steel);
  if(side===-1){const cap=[-.68,.602];patch(Array.from({length:24},(_,i)=>[cap[0]+.036*Math.cos(i*Math.PI/12),cap[1]+.036*Math.sin(i*Math.PI/12)]),M.seal);
  patch(Array.from({length:24},(_,i)=>[cap[0]+.024*Math.cos(i*Math.PI/12),cap[1]+.024*Math.sin(i*Math.PI/12)]),M.chrome,.002);}
  // The ST has pressed body creases rather than a continuous chrome side moulding.
  // Use a shallow painted relief constrained by the existing body envelope.
  for(let j=0;j<32;j++){const x=-1.28+2.62*j/32,q=-1.28+2.62*(j+1)/32;
   const a=surface(x,.595),b=surface(q,.595),c=surface(q,.605),d=surface(x,.605);
   B.quad(a,b,c,d,M.paint,[0,side,-.4]);
  }
  // Raised rain gutter follows the actual side of the roof.
  for(let j=0;j<cabin.length-1;j++){const a=roof(cabin[j],side),b=roof(cabin[j+1],side);B.strip(a.map((v,k)=>v+(k===1?side*.003:0)),b.map((v,k)=>v+(k===1?side*.003:0)),.009,M.chrome,[0,side,0]);}
  // Front luggage-compartment shut line follows the shoulder instead of floating.
  for(let j=0;j<16;j++){const x=.74+.71*j/16,q=.74+.71*(j+1)/16;traced([x,sample(x,2)-.028],[q,sample(q,2)-.028],.007,M.seal);}
  // Stalk and compact period exterior mirror; dimensions are artistic estimates.
  const mount=surface(.64,.873);
  mirrorShell(B,side,mount,.585,.645,.977,.043,.039,M.chrome,detail);
 }
 cabinTrim(B,S,detail);
 const parts=[B.finish(),...roadWheels(S,detail)];
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials,transparentGlass:true,bodyProfile:{cabin:cabin.map(v=>v.slice()),sill,reference:"Owner supplied 126p GLB point-cloud silhouette; metre-scale profile fit, independently authored ST trim."}};
}

// Body stations in metres from reference photographs. The original surfacing,
// not a factory CAD scan; published dimensions are separate from estimates.
const spec125p=Object.freeze({"id":"125p","variant":"Polski Fiat 125p MR75 1500","length":4.226,"width":1.63,"height":1.44,"wheelbase":2.506,"frontOverhang":0.67,"rearOverhang":1.05,"frontTrack":1.298,"rearTrack":1.275,"curbMassKg":970,"payloadKg":400,"powerKw":55.2,"torqueNm":115,"displacementCm3":1481,"drive":"RWD","enginePosition":"front","gears":4,"topKmh":155,"zeroTo100Seconds":18,"turnCircleM":10.6,"fuelCapacityL":45,"consumptionL100km":8.5,"tireWidth":0.165,"tireRadius":0.2971,"doors":4,"seats":5,"estimated":["turnCircleM","payloadKg","consumptionL100km"],"sourceUrls":["https://classicautomag.pl/ca.classic/zagraniczne-marzenia-471611","https://www.autocentrum.pl/dane-techniczne/fiat/125p/sedan/silnik-benzynowy-1.5-70km-1967-1983/","https://polska-motoryzacja.5v.pl/fso.htm","https://www.auto-swiat.pl/klasyki/polski-fiat-125p-mr-75-marzenie-polakow/k45fctx"]});
const specPolonez=Object.freeze({"id":"polonez","variant":"FSO Polonez MR78 1500 5d","length":4.272,"width":1.651,"height":1.379,"wheelbase":2.509,"frontOverhang":0.742,"rearOverhang":1.021,"frontTrack":1.314,"rearTrack":1.292,"curbMassKg":1140,"payloadKg":400,"powerKw":55,"torqueNm":115,"displacementCm3":1481,"drive":"RWD","enginePosition":"front","gears":4,"topKmh":150,"zeroTo100Seconds":17.5,"turnCircleM":11,"fuelCapacityL":45,"consumptionL100km":9.6,"tireWidth":0.165,"tireRadius":0.2971,"doors":5,"seats":5,"estimated":[],"sourceUrls":["https://www.forumsamochodowe.pl/dane-techniczne/15125-fso-polonez-i-1-5-mt-75-km-hatchback","https://www.autocentrum.pl/dane-techniczne/fso/polonez/hatchback/silnik-benzynowy-1.3-65km-1978-1980/","https://www.autocentrum.pl/spalanie/fso/polonez/hatchback/silnik-benzynowy-1.5-75km-1978-1988/","https://commons.wikimedia.org/wiki/Category:FSO_Polonez_MR%2778","https://opcwaw.blogspot.com/2013/09/1982-fso-polonez-1500.html"]});
// A turned bead, dished wheel centre and raised cap, all fixed to the
// spinning axle. The silhouette is common to each LOD. Small reflections on
// the lips and lugs come from their real bevels, not painted highlights.
// Rim radius (m), vent count, cap fraction, bolt count, cap finish.
const wheelDesign={
 "126p":[.155,8,.35,4,M.chrome],"125p":[.166,10,.60,4,M.chrome],polonez:[.166,8,.32,4,M.seal],
 lada2103:[.166,12,.63,4,M.chrome],lada2104:[.166,8,.29,4,M.steel],lada2105:[.166,8,.34,4,M.seal],
 lada2106:[.166,10,.54,4,M.chrome],lada2107:[.166,10,.39,4,M.chrome],
 syrena:[.186,8,.65,4,M.chrome],warszawa:[.202,6,.68,5,M.chrome],
 zuk:[.205,6,.33,5,M.steel],nysa:[.199,6,.42,5,M.chrome],lublin:[.204,6,.36,6,M.seal],
 jelcz043:[.265,8,.41,8,M.steel],autosan:[.278,10,.37,10,M.steel],
 "training-car":[.217,5,.225,5,M.chrome]
};
function roadWheels(S,detail){
 const parts=[],R=S.tireRadius,h=S.tireWidth/2,front=S.length/2-S.frontOverhang;
 const [rim,vents,cap,bolts,finish]=wheelDesign[S.id],alloy=S===trainingSpec,bus=S.shape==="bus";
 const high=detail==="high",far=detail==="traffic",N=high?36:far?16:24;
 for(const [axle,track,isFront] of [[front,S.frontTrack,true],[front-S.wheelbase,S.rearTrack,false]])for(const side of [-1,1]){
  const W=builder(isFront?"front-wheel":"rear-wheel",[axle,side*track/2,R],{side,front:isFront});
  const point=(r,d,a)=>[r*Math.cos(a),side*h*d,r*Math.sin(a)];
  const band=(r0,d0,r1,d1,m,out=1,segments=N)=>{
   for(let i=0;i<segments;i++){
    const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments,ang=(a+b)/2;
    const n=m===M.tire||(r0===R&&r1===R)?[Math.cos(ang),side*(d0+d1)*.5,Math.sin(ang)]:[0,side*out,0];
    if(!r1)W.tri(point(r0,d0,a),point(r0,d0,b),point(0,d1,0),m,n);
    else W.quad(point(r0,d0,a),point(r0,d0,b),point(r1,d1,b),point(r1,d1,a),m,n);
   }
  };
  // Rounded tread shoulders, tyre wall, rolled steel lip and inset dish.
  const casing=far?[[rim,-.73],[R*.92,-1],[R,-.62],[R,.62],[R*.92,1],[rim,.84]]:
   [[rim,-.73],[R*.86,-1],[R*.959,-.9],[R,-.62],[R,.62],[R*.959,.9],[R*.88,1],[mix(rim,R,.24),.98],[rim,.84]];
  // The closed inner face of the school alloy is entirely inside its
  // wheel tub. A single fan closes it up to the inner tyre shoulder.
  const closedBack=far&&alloy;
  for(let j=closedBack?2:1;j<casing.length;j++){
   if(high&&casing[j-1][0]===R&&casing[j][0]===R){
    let d=-.62;
    for(const y of [-.29,.29]){
     band(R,d,R,y-.032,M.tire);
     band(R,y-.032,R,y+.032,M.seal);
     d=y+.032;
    }
    band(R,d,R,.62,M.tire);
   }else band(...casing[j-1],...casing[j],M.tire);
  }
  if(closedBack)band(R*.92,-1,0,-.68,M.underbody,-1);
  else band(rim,-.73,0,-.68,M.underbody,-1);
  const dish=alloy?.58:bus&&!isFront?.51:.72;
  if(!far)band(rim,.84,rim*.96,.96,M.steel);
  band(rim*(far?1:.96),far?.84:.96,rim*.88,dish,M.chrome);
  if(closedBack){
   // Keep all sixteen tyre stations. A recessed disc behind the twin
   // spokes only needs one fan. The small hub has its own machined lip.
   band(rim*.88,dish,0,dish,M.vent);
   band(rim*cap*1.2,dish,rim*cap,.96,finish,1,8);
   band(rim*cap,.96,0,.99,M.badge,1,8);
  }else{
   band(rim*.88,dish,rim*cap,dish,alloy?M.vent:M.steel);
   band(rim*cap,dish,rim*cap*.87,.94,finish);
   band(rim*cap*.87,.94,0,.99,finish);
  }
  if(high)band(rim*1.04,.88,rim*1.063,.914,M.vent);
  for(let j=0;j<vents;j++){
   const a=j*2*Math.PI/vents,inner=Math.max(.54,cap+.035);
   if(alloy){
    for(const sign of [-1,1]){
     const p=(r,d,t)=>point(rim*r,d,a+sign*t);
     W.quad(p(.24,.85,.00),p(.955,.95,.16),p(.955,.95,.30),p(.24,.85,.34),M.steel,[0,side,0]);
     W.quad(p(.24,.85,.34),p(.955,.95,.30),p(.88,.66,.39),p(.25,.69,.45),M.chrome,[0,side,0]);
    }
   }else{
    const ww=1.46/vents,at=(x,z)=>point(rim*x,dish+.012,a+z*ww);
    const shape=far?[[inner,-.76],[.83,-1],[.83,1],[inner,.76]]:
      [[inner,-.62],[inner+.045,-.95],[.79,-1],[.83,-.69],[.83,.69],[.79,1],[inner+.045,.95],[inner,.62]];
    W.plate(shape.map(([r,t])=>at(r,t)),M.seal,[0,side,0]);
   }
  }
  if(!far&&cap<.5)for(let j=0;j<bolts;j++){
   const a=j*2*Math.PI/bolts,centre=point(rim*Math.max(cap+.079,.36),dish+.042,a);
   for(const [r,d,m] of [[.061,0,M.seal],[.04,.004,M.chrome]]){
    W.plate(Array.from({length:6},(_,k)=>[centre[0]+rim*r*Math.cos(k*Math.PI/3),centre[1]+side*d,centre[2]+rim*r*Math.sin(k*Math.PI/3)]),m,[0,side,0]);
   }
  }
  parts.push(W.finish());
 }
 return parts;
}
function buildClassic(S,detail){
 const B=builder("body"),polo=S.id==="polonez",L=S.length/2,W=S.width/2,H=S.height,R=S.tireRadius,front=L-S.frontOverhang,rear=front-S.wheelbase,arch=R+.045;
 // Distinct silhouettes: 125p has separate horizontal boot and more upright C pillar;
 // the MR78 has a lower wedge bonnet and a long slanted tailgate.
 const shape=polo?[[-L+.06,.700,.772],[-L+.095,.756,.806],[-2.02,.790,.835],[-1.83,.815,.860],[-1.55,W,.867],[-1.23,W,.859],[-.86,.822,.846],[0,.821,.833],[.75,.821,.817],[1.34,.820,.780],[1.78,.805,.704],[L-.12,.765,.667],[L-.06,.702,.643]]:
 [[-L+.055,.722,.875],[-2.00,.770,.901],[-1.80,.795,.925],[-1.18,.810,.962],[-.90,W,.970],[0,.813,.966],[.82,.807,.960],[1.40,.807,.928],[1.78,.790,.900],[L-.12,.764,.867],[L-.055,.735,.845]];
 const sample=(x,col)=>profileSample(shape,x,col);
 const sill=polo?.205:.245,bottom=x=>{let z=sill;for(const a of [front,rear]){let d=Math.abs(x-a);if(d<arch)z=Math.max(z,R+Math.sqrt(Math.max(0,arch*arch-d*d)));}return Math.min(sample(x,2)-.07,z);};
 const cabinRear=polo?-1.94:-1.18,cabinFront=polo?1.04:.93;
 const xs=new Set([...shape.map(r=>r[0]),cabinRear,cabinFront]),n=detail==="high"?28:detail==="traffic"?12:16;
 for(const a of [front,rear]){for(let j=0;j<=n;j++)xs.add(a+arch*Math.cos(Math.PI*j/n)*.9999);xs.add(a-arch-.003);xs.add(a+arch+.003);}
 densify(xs,shape,detail);
 const sorted=[...xs].filter(x=>x>=shape[0][0]&&x<=shape.at(-1)[0]).sort((a,b)=>a-b);
 const section=pressedWing([front,rear],arch,(x,side)=>{const w=sample(x,1),z=sample(x,2),b=bottom(x),h=z-b;return [[x,side*w*.92,b],[x,side*w*.995,b+h*.13],[x,side*w,b+h*.48],[x,side*w*.995,b+h*.74],[x,side*w*.971,b+h*.93],[x,side*w*.86,z],[x,side*w*.50,z+.017],[x,0,z+.020]];});
 for(let i=0;i<sorted.length-1;i++)for(const side of [-1,1]){
  const a=section(sorted[i],side),b=section(sorted[i+1],side);
  const open=sorted[i]>=cabinRear-1e-8&&sorted[i+1]<=cabinFront+1e-8;
  for(let j=0;j<(open?5:a.length-1);j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,[0,side*(j<5?1:.15),j<3?0:.7]);
 }
 for(const [x,normal] of [[shape[0][0],[-1,0,0]],[shape.at(-1)[0],[1,0,0]]]){
  const a=section(x,-1),b=section(x,1);endPanel(B,a,b,normal[0],a.length-1,detail);
 }
 closeLowerHull(B,sorted,section,S,arch);
 B.box(-L*.83,L*.83,-W*.64,W*.64,.165,.22,M.underbody);
 sideRepeaters(B,S,sample);
 // Six longitudinal stations align separate B pillars, doors and hatch glass.
 const cabin=polo?[[-1.94,.690,.865,-1.04,.570,H-.065],[-1.26,.738,.858,-.98,.619,H-.016],[-.50,.763,.849,-.48,.644,H-.006],[.12,.765,.838,.12,.641,H-.008],[.68,.740,.818,.64,.602,H-.055],[1.04,.708,.817,.47,.586,H-.093]]:
 [[-1.18,.700,.962,-.98,.581,H-.071],[-.88,.742,.970,-.82,.625,H-.014],[-.035,.760,.966,-.035,.646,H-.006],[.035,.762,.966,.035,.646,H-.006],[.77,.744,.961,.52,.637,H-.017],[.93,.707,.957,.62,.596,H-.064]];
 // Keep roof stations monotonically ordered to avoid folded front pillar.
 if(polo){cabin[4][3]=.42;cabin[5][3]=.64;}else{cabin[4][3]=.52;cabin[5][3]=.62;}
 const roofRise=.038,base=(r,s)=>[r[0],s*r[1],r[2]],roof=(r,s)=>roofEdge(r,s,.032);
 function panel(a,b,c,d,normal){
  const p=(u,v)=>curvedPanel(a,b,c,d,normal,u,v,Math.abs(normal[0])>.5?.040:.026,Math.abs(normal[0])>.5?roofRise:0,H);
  function pane(u0,u1,v0,v1,m,eps){surfaceBand(B,(u,v)=>p(u,v).map((x,i)=>x+normal[i]*eps),u0,u1,v0,v1,m,normal,detail);}
  function frame(u0,u1,v0,v1,m,eps){if(u0>0)pane(0,u0,0,1,m,eps);if(u1<1)pane(u1,1,0,1,m,eps);if(v0>0)pane(u0,u1,0,v0,m,eps);if(v1<1)pane(u0,u1,v1,1,m,eps);}
  function glazed(u0,u1,v0,v1,trim,iu0,iu1,iv0,iv1){frame(u0,u1,v0,v1,M.paint,0);pane(u0,iu0,v0,v1,trim,.006);pane(iu1,u1,v0,v1,trim,.006);pane(iu0,iu1,v0,iv0,trim,.006);pane(iu0,iu1,iv1,v1,trim,.006);pane(iu0,iu1,iv0,iv1,M.glass,.010);}
  return {p,pane,glazed};
 }
 for(const side of [-1,1])for(let i=0;i<cabin.length-1;i++){
  const a=cabin[i],b=cabin[i+1],normal=unit([0,side,.23]),P=panel(base(a,side),base(b,side),roof(b,side),roof(a,side),normal);
  if(i===0&&polo){P.pane(0,1,0,1,M.paint,0);P.pane(.30,.92,.08,.87,M.vent,.010);for(let j=1;j<=7;j++){const v=j*.105;B.strip(P.p(.36,v).map((x,a)=>x+normal[a]*.013),P.p(.86,v).map((x,a)=>x+normal[a]*.013),.007,M.steel,normal);}continue;}
  if(!polo&&![1,3].includes(i)){P.pane(0,1,0,1,M.paint,0);continue;}
  const trim=polo?M.seal:M.chrome,u0=i===1||i===3?.08:.012,u1=i===2||i===4?.92:.988;
  P.glazed(u0,u1,.07,.94,trim,u0+.013,u1-.013,.11,.90);
 }
 for(const [r,end] of [[cabin[0],-1],[cabin.at(-1),1]]){
  const normal=unit([end,0,polo?.95:.67]),P=panel(base(r,-1),base(r,1),roof(r,1),roof(r,-1),normal);
  P.glazed(.055,.945,.07,.94,polo?M.seal:M.chrome,.077,.923,.105,.905);
  if(end===1||polo)for(const u of end===1?[.27,.63]:[.42])B.strip(P.p(u,.12).map((x,i)=>x+normal[i]*.016),P.p(u+.23,.22).map((x,i)=>x+normal[i]*.016),.014,M.seal,normal);
 }
 for(let i=0;i<cabin.length-1;i++)for(const side of [-1,1]){
  const a=roof(cabin[i],side),b=roof(cabin[i+1],side),crown=(p,t)=>roofCrown(p,t,H,roofRise),N=detail==="high"?12:detail==="traffic"?4:7;
  for(let j=0;j<N;j++){const t=j/N,u=(j+1)/N;B.quad(crown(a,t),crown(b,t),crown(b,u),crown(a,u),M.paint,[0,side*.20*t,1]);}
 }
 const plate=(x,y0,y1,z0,z1,m,end)=>B.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],m,[end,0,0]);
 // Full-width black grille, four round lamps; different bezels and bumpers.
 const xf=shape.at(-1)[0]+.007,xr=shape[0][0]-.007;
 plate(xf,-.676,.676,polo?.444:.49,polo?.638:.739,M.seal,1);
 for(let j=0;j<6;j++)plate(xf+.004,-.665,.665,(polo?.454:.50)+j*.032,(polo?.454:.50)+j*.032+.008,M.steel,1);
 for(const side of [-1,1])for(const y of [.39,.57]){
  const z=polo?.542:.613,r=polo?.081:.088;
  projector(B,xf+.008,side*y,z,r+.003,detail,polo?M.seal:M.chrome);
 }
 for(const side of [-1,1]){
  const y=side*(polo?.65:.676),z=polo?.510:.568;
  plate(xf+.010,y-.036,y+.036,z-.061,z+.061,M.amber,1);
  if(!polo)plate(xf+.012,y-.033,y+.033,z-.060,z-.010,M.lamp,1);
  const rearY=side*.525,rz=polo?.625:.665,h=polo?.156:.142;
  plate(xr-.002,rearY-.166,rearY+.166,rz-h/2-.009,rz+h/2+.009,M.seal,-1);
  plate(xr-.006,rearY-.156,rearY+.156,rz-h/2,rz-.006,M.red,-1);
  plate(xr-.007,rearY-.156,rearY+.156,rz+.002,rz+h/2,M.amber,-1);
  const inner=rearY-side*.109;plate(xr-.010,inner-.039,inner+.039,rz+.003,rz+h/2,M.lamp,-1);
  // Thin horizontal lens fluting and distinct light chambers.
  for(let k=0;k<6;k++)plate(xr-.010,rearY-.145,rearY+.145,rz-h/2+.010+k*(h*.43/6),rz-h/2+.012+k*(h*.43/6),M.red,-1);
  for(let k=0;k<5;k++){const y=rearY-.142+k*.055;if(Math.abs(y-inner)>.042)plate(xr-.011,y,y+.003,rz+.01,rz+h/2-.005,M.seal,-1);}

 }
 for(const end of [-1,1]){

  const lo=polo?.30:.345,hi=polo?.455:.405;
  bumperBeam(B,end,L,W*.985,lo,hi,polo?.14:.105,polo?M.seal:M.chrome);
  const x=end*(L-.008),z=end===1?(polo?.245:.266):(polo?.533:.568);
  plate(x,-.228,.228,z,z+.092,M.seal,end);

 }
 plate(xf+.020,-.045,.045,polo?.535:.580,polo?.580:.628,M.badge,1);
 if(polo){B.box(-1.98,-1.90,-.73,.73,.850,.876,M.seal);B.box(.78,.91,-.28,.28,.822,.844,M.vent);}
 for(const side of [-1,1]){
  const trim=sideTrim(B,S,section,side,detail);
  for(const x of (polo?[-1.03,-.12,.80]:[-.91,0,.90]))trim.seam(x,polo?.80:.944,polo?.255:.330);
  trim.belt(-L+.23,L-.23,polo?.478:.515,polo?.048:.018,M.seal);
  if(!polo)trim.belt(-L+.25,L-.25,.529,.009,M.chrome);
  trim.belt(rear+arch+.03,front-arch-.03,polo?.266:.321,.018,polo?M.seal:M.chrome);
  const a=side>0?W-.012:-W,b=side>0?W:-W+.012;
  for(const x of (polo?[-.91,.02]:[-.78,.15])){const z=polo?.755:.866;B.box(x-.105,x+.012,a,b,z,z+.030,M.seal);B.box(x-.09,x-.006,a,b,z+.008,z+.022,M.chrome);}
  mirrorShell(B,side,trim.at(.72,polo?.80:.94),.609,W-.063,polo?.926:1.035,.063,.047,polo?M.seal:M.chrome,detail);
  B.box(-1.64,-1.48,a,b,.701,.827,M.badge);
 }
 // Dark floor, seat cushions and backrests are visible through the actual apertures.
 B.box(cabinRear+.16,cabinFront-.08,-W*.80,W*.80,.28,.34,M.interior);
 for(const side of [-1,1]){const y=side*.37;B.box(-.28,.30,y-.19,y+.19,.42,.57,M.interior);B.box(-.38,-.25,y-.18,y+.18,.52,H-.32,M.interior);}
 B.box(-.98,-.46,-W*.68,W*.68,.42,.55,M.interior);B.box(cabinFront-.32,cabinFront-.09,-W*.77,W*.77,.72,Math.min(.90,H-.36),M.seal);
 cabinTrim(B,S,detail);
 const parts=[B.finish(),...roadWheels(S,detail)];
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials,transparentGlass:true};
}
function build125p(detail="high"){return buildClassic(spec125p,detail);}
function buildPolonez(detail="high"){return buildClassic(specPolonez,detail);}


const ladaSpecs=Object.fromEntries([["lada2103",4.12],["lada2104",4.04],["lada2105",4.04],["lada2106",4.11],["lada2107",4.06]].map(([id,length])=>[id,Object.freeze({id,variant:id.replace("lada","VAZ "),length,width:1.60,height:1.40,wheelbase:2.424,frontOverhang:.64,rearOverhang:length-2.424-.64,frontTrack:1.365,rearTrack:1.321,tireWidth:.165,tireRadius:.276,turnCircleM:10.6,reference:"Owner supplied zhigi_pack.fbx; approximate independent body profiles; visual specs only"})]));
function buildLada(S,detail="high"){
 const B=builder("body"),L=S.length/2,W=S.width/2,H=S.height,estate=S.id==="lada2104",early=S.id==="lada2103",six=S.id==="lada2106",round=early||six,lux=S.id==="lada2107",R=S.tireRadius,front=L-S.frontOverhang,rear=front-S.wheelbase,arch=R+.055;
 const stations=[[-L+.055,.70,.75],[-L+.13,.743,.805],[-1.60,.779,.851],[-1.18,.793,.896],[-.82,.8,.921],[0,.8,.924],[.85,.793,.913],[1.43,.781,.87],[L-.12,.746,.808],[L-.055,.713,.782]];
 const sample=(x,i)=>profileSample(stations,x,i);
 const cabin=estate?[[-1.85,.70,.86,-1.52,.55,H-.10],[-1.43,.745,.90,-1.30,.60,H-.043],[-.82,.754,.92,-.81,.617,H-.006],[-.08,.766,.923,-.08,.623,H-.006],[.44,.750,.916,.44,.619,H-.018],[.96,.718,.908,.67,.58,H-.075]]:
 [[-1.22,.72,.895,-.93,.57,H-.073],[-.83,.749,.922,-.79,.610,H-.012],[-.06,.765,.923,-.06,.620,H-.006],[.06,.765,.923,.06,.620,H-.006],[.78,.748,.916,.54,.613,H-.018],[.96,.718,.908,.67,.58,H-.075]];
 const start=cabin[0][0],end=cabin.at(-1)[0],bottom=x=>{let z=.245;for(const a of [front,rear]){const d=Math.abs(a-x);if(d<arch)z=Math.max(z,R+Math.sqrt(arch*arch-d*d));}return Math.min(z,sample(x,2)-.09);};
 const xs=new Set([...stations.map(p=>p[0]),...cabin.map(p=>p[0])]);for(const a of [front,rear]){for(let i=0;i<=16;i++)xs.add(a+arch*Math.cos(i*Math.PI/16)*.9999);xs.add(a-arch-.002);xs.add(a+arch+.002);}
 densify(xs,stations,detail);
 const sorted=[...xs].filter(x=>x>=stations[0][0]&&x<=stations.at(-1)[0]).sort((a,b)=>a-b);
 const section=pressedWing([front,rear],arch,(x,side)=>{const w=sample(x,1),z=sample(x,2),lo=bottom(x),h=z-lo;return [[x,side*w*.91,lo],[x,side*w*.992,lo+h*.13],[x,side*w,lo+h*.48],[x,side*w*.986,lo+h*.74],[x,side*w*.963,lo+h*.93],[x,side*w*.86,z],[x,0,z+.016]];});
 for(let i=1;i<sorted.length;i++)for(const side of [-1,1]){const a=section(sorted[i-1],side),b=section(sorted[i],side),open=sorted[i-1]>=start-1e-8&&sorted[i]<=end+1e-8;
  for(let j=0;j<(open?5:a.length-1);j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,[0,side,j>3?.8:0]);
 }
 for(const [x,dir] of [[stations[0][0],-1],[stations.at(-1)[0],1]]){const a=section(x,-1),b=section(x,1);endPanel(B,a,b,dir,a.length-1,detail);}
 closeLowerHull(B,sorted,section,S,arch);
 B.box(-L*.80,L*.80,-.53,.53,.15,.205,M.underbody);
 B.box(-.95,.79,-.65,.65,.24,.31,M.interior);
 sideRepeaters(B,S,sample);
 const roofRise=.038,base=(p,s)=>[p[0],s*p[1],p[2]],roof=(p,s)=>roofEdge(p,s,.032);
 function panel(a,b,c,d,normal,open=true){
  const at=(u,v,eps=0)=>curvedPanel(a,b,c,d,normal,u,v,Math.abs(normal[0])>.5?.035:.023,Math.abs(normal[0])>.5?roofRise:0,H).map((n,i)=>n+normal[i]*eps);
  const tile=(x,y,z,w,m,eps=0)=>surfaceBand(B,(u,v)=>at(u,v,eps),x,y,z,w,m,normal,detail);
  if(!open){tile(0,1,0,1,M.paint);return;}
  for(const [u,v,lo,hi,mat,off] of [[0,.06,0,1,M.paint,0],[.94,1,0,1,M.paint,0],[.06,.94,0,.11,M.paint,0],[.06,.94,.90,1,M.paint,0],[.06,.085,.11,.90,M.seal,.003],[.915,.94,.11,.90,M.seal,.003],[.085,.915,.11,.143,round?M.chrome:M.seal,.004],[.085,.915,.867,.90,round?M.chrome:M.seal,.004],[.085,.915,.143,.867,M.glass,.002]])tile(u,v,lo,hi,mat,off);
 }
 for(const side of [-1,1])for(let i=0;i<cabin.length-1;i++){const a=cabin[i],b=cabin[i+1];panel(base(a,side),base(b,side),roof(b,side),roof(a,side),unit([0,side,.22]),estate||i===1||i===3);}
 for(const [p,dir] of [[cabin[0],-1],[cabin.at(-1),1]])panel(base(p,-1),base(p,1),roof(p,1),roof(p,-1),unit([dir,0,.6]));
 for(let i=1;i<cabin.length;i++)for(const side of [-1,1]){const N=detail==="high"?12:detail==="traffic"?4:7,a=roof(cabin[i-1],side),b=roof(cabin[i],side),at=(p,t)=>roofCrown(p,t,H,roofRise);for(let j=0;j<N;j++)B.quad(at(a,j/N),at(b,j/N),at(b,(j+1)/N),at(a,(j+1)/N),M.paint,[0,side*.2,1]);}
 const p=(x,y0,y1,z0,z1,m,dir)=>B.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],m,[dir,0,0]);
 const xf=L-.047,xr=-L+.047;
 p(xf,-.69,.69,.49,lux?.755:.725,M.seal,1);
 if(lux){p(xf+.008,-.36,.36,.49,.775,M.chrome,1);p(xf+.01,-.335,.335,.516,.749,M.seal,1);for(let y=-.30;y<.32;y+=.055)p(xf+.014,y,y+.01,.52,.744,M.chrome,1);}
 else for(let z=.51;z<.71;z+=early?.024:.038)p(xf+.006,-.34,.34,z,z+.007,early?M.chrome:M.steel,1);
 for(const side of [-1,1]){
  if(round){if(six)p(xf+.006,side*.49-.19,side*.49+.19,.526,.725,M.seal,1);for(const v of [.41,.57]){projector(B,xf+.009,side*v,.624,.082,detail,early?M.chrome:M.seal);}}
  else{p(xf+.009,side*.40-.115,side*.40+.115,.557,.703,M.chrome,1);p(xf+.012,side*.40-.106,side*.40+.106,.568,.691,M.lamp,1);}
  const turn=side*.63;p(xf+.012,turn-.062,turn+.062,.55,.687,M.amber,1);
  const y=side*.519,base=estate?.53:.555;const half=estate?.15:early?.126:six?.164:.17;
  p(xr-.006,y-half-.012,y+half+.012,base-.01,base+.132,M.seal,-1);
  p(xr-.009,y-half,y+half,base,base+.069,M.red,-1);
  p(xr-.012,y-half,y+half,base+.074,base+.123,M.amber,-1);
  if(six)p(xr-.014,y-.008,y+.008,base+.005,base+.125,M.seal,-1);
  p(xr-.014,y-side*.10-.023,y-side*.10+.023,base+.076,base+.121,M.lamp,-1);
  const trim=sideTrim(B,S,section,side,detail);
  for(const x of [-.80,.02,.85])trim.seam(x,.90,.30);
  trim.belt(-L+.22,L-.24,.54,round?.017:.032,round?M.chrome:M.seal);
  trim.belt(rear+arch+.03,front-arch-.03,.30,.019,round?M.chrome:M.vent);
  if(lux)trim.belt(-L+.22,L-.24,.564,.010,M.chrome);
  for(const x of [-.72,.13])B.box(x-.10,x+.015,side>0?W-.016:-W,side>0?W:-W+.016,.82,.85,M.chrome);
  mirrorShell(B,side,trim.at(.73,.907),.607,W-.060,1.019,.060,.047,round?M.chrome:M.seal,detail);
 }
 for(const dir of [-1,1]){bumperBeam(B,dir,L,W*.96,.335,.445,.105,round?M.chrome:M.seal);p(dir*(L-.012),-.215,.215,.455,.53,M.seal,dir);}
 for(const side of [-1,1]){const y=side*.35;B.box(-.30,.30,y-.19,y+.19,.42,.55,M.interior);B.box(-.38,-.25,y-.19,y+.19,.52,H-.31,M.interior);}
 B.box(-.99,-.46,-.60,.60,.43,.54,M.interior);B.box(.55,.83,-.59,.59,.72,.88,M.seal);
 cabinTrim(B,S,detail);
 const parts=[B.finish(),...roadWheels(S,detail)];
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials,transparentGlass:true};
}


// Original FSC Żuk cargo-furgon body, inspired by the A05/A07 family.
// Existing game dimensions and index remain unchanged; these are visual
// proportions, not a measured factory scan.
const specZuk=Object.freeze({id:"zuk",variant:"FSC Żuk — closed cargo van, period trim",length:4.35,width:1.76,height:2.20,wheelbase:2.70,frontOverhang:.82,rearOverhang:.83,frontTrack:1.43,rearTrack:1.43,tireWidth:.19,tireRadius:.355,turnCircleM:12.5,clearance:.20,estimated:["wheelbase","frontTrack","rearTrack","turnCircleM"],sourceUrls:["https://muzeumskarbnarodu.pl/jak-to-sie-zaczelo-czyli-jak-fsc-zuk-zostal-zukiem/"]});
function buildZuk(detail="high"){
 const S=specZuk,B=builder("body"),L=S.length/2,W=S.width/2,H=S.height,R=S.tireRadius,front=L-S.frontOverhang,rear=front-S.wheelbase,arch=R+.065,high=detail==="high";
 const stations=[[-L+.045,.765,1.24],[-L+.13,.829,1.25],[-L+.28,.871,1.26],[-1.45,.878,1.26],[0,.879,1.26],[.72,.877,1.26],[1.28,.875,1.24],[1.73,.855,1.19],[1.96,.812,1.15],[L-.05,.733,1.10]];
 const sample=(x,i)=>profileSample(stations,x,i),bottom=x=>{let z=.315;for(const a of [front,rear]){const d=Math.abs(x-a);if(d<arch)z=Math.max(z,R+Math.sqrt(Math.max(0,arch*arch-d*d)));}return z;};
 const xs=new Set([...stations.map(p=>p[0]),1.66]);for(const a of [front,rear]){const n=high?28:16;for(let k=0;k<=n;k++)xs.add(a+arch*Math.cos(Math.PI*k/n)*.9999);xs.add(a-arch-.003);xs.add(a+arch+.003);}densify(xs,stations,detail);
 const sorted=[...xs].filter(x=>x>=stations[0][0]&&x<=stations.at(-1)[0]).sort((a,b)=>a-b);
 const section=pressedWing([front,rear],arch,(x,side)=>{const b=bottom(x),z=sample(x,2),w=sample(x,1);return [[x,side*w*.93,b],[x,side*w*.994,b+(z-b)*.18],[x,side*w,b+(z-b)*.66],[x,side*w*.994,z],[x,side*w*.84,z+.017],[x,0,z+.020]];});
 for(let i=1;i<sorted.length;i++)for(const side of [-1,1]){const u=sorted[i-1],v=sorted[i],a=section(u,side),b=section(v,side);for(let j=0;j<3;j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,[0,side,j===2?.16:0]);if(u>=1.66)for(let j=3;j<5;j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,[0,0,1]);}
 for(const [x,sign] of [[stations[0][0],-1],[stations.at(-1)[0],1]]){const a=section(x,-1),b=section(x,1);endPanel(B,a,b,sign,5,detail);}
 closeLowerHull(B,sorted,section,S,arch);
 B.box(-L*.87,L*.87,-.55,.55,.20,.29,M.underbody);
 // Cab and cargo are a continuous roof with distinct upright sides. The front
 // windshield slopes from the raised body to the short engine compartment.
 const cabin=[[-2.13,.761,1.24,-2.02,.68,2.055],[-1.91,.83,1.25,-1.89,.746,2.147],[-1.55,.869,1.26,-1.55,.752,2.181],[.38,.876,1.26,.38,.752,2.181],[.66,.875,1.26,.66,.748,2.181],[1.57,.860,1.23,1.05,.697,2.095],[1.66,.853,1.21,1.12,.676,2.055]];
 const roofRise=.064,base=(r,s)=>[r[0],s*r[1],r[2]],roof=(r,s)=>roofEdge(r,s,.045);
 function panel(a,b,c,d,normal,glass=false,split=false){
  const pt=(u,v,off=0)=>curvedPanel(a,b,c,d,normal,u,v,Math.abs(normal[0])>.5?.042:.016,Math.abs(normal[0])>.5?roofRise:0,H).map((x,i)=>x+normal[i]*off);
  const rect=(u0,u1,v0,v1,m,off=0)=>surfaceBand(B,(u,v)=>pt(u,v,off),u0,u1,v0,v1,m,normal,detail);
  if(!glass){rect(0,1,0,1,M.paint);return pt;}
  rect(0,.06,0,1,M.paint);rect(.94,1,0,1,M.paint);rect(.06,.94,0,.08,M.paint);rect(.06,.94,.94,1,M.paint);
  rect(.06,.085,.08,.94,M.seal,.004);rect(.915,.94,.08,.94,M.seal,.004);rect(.085,.915,.08,.115,M.seal,.004);rect(.085,.915,.905,.94,M.seal,.004);
  rect(.085,.915,.115,.905,M.glass,.003);if(split)rect(.49,.51,.115,.905,M.seal,.010);
  return pt;
 }
 for(const side of [-1,1])for(let i=0;i<cabin.length-1;i++){const a=cabin[i],b=cabin[i+1];panel(base(a,side),base(b,side),roof(b,side),roof(a,side),unit([0,side,.14]),i===4);}
 for(const [r,sign] of [[cabin[0],-1],[cabin.at(-1),1]]){
  const normal=unit([sign,0,sign>0?.65:.10]),p=panel(base(r,-1),base(r,1),roof(r,1),roof(r,-1),normal,true,sign<0);
  if(sign===1){for(const u of [.25,.68]){B.strip(p(u,.13,.015),p(u+.17,.36,.015),.015,M.seal,normal);B.strip(p(u+.035,.28,.016),p(u+.23,.38,.016),.014,M.seal,normal);}}
 }
 for(let i=1;i<cabin.length;i++)for(const side of [-1,1]){const a=roof(cabin[i-1],side),b=roof(cabin[i],side),point=(p,t)=>roofCrown(p,t,H,roofRise),N=detail==="high"?12:detail==="traffic"?4:7;for(let j=0;j<N;j++)B.quad(point(a,j/N),point(b,j/N),point(b,(j+1)/N),point(a,(j+1)/N),M.paint,[0,side*.2,1]);B.strip(a.map((v,k)=>v+(k===1?side*.004:0)),b.map((v,k)=>v+(k===1?side*.004:0)),.019,M.seal,[0,side,0]);}
 // Pressed horizontal reinforcing ribs, cargo door with hinges, and cab doors.
 for(const side of [-1,1]){
  const at=(x,z,off=0)=>[x,side*Math.min(W,sample(x,1)+off),z],normal=[0,side,0];
  const trim=sideTrim(B,S,section,side,detail);
  for(const z of [.81,.93,1.08,1.205])for(let j=0;j<(high?22:10);j++){
   const n=high?22:10,a=-1.95+2.35*j/n,b=-1.95+2.35*(j+1)/n;
   B.quad(at(a,z-.023,-.004),at(b,z-.023,-.004),at(b,z,.003),at(a,z,.003),M.paint,normal);
   B.quad(at(a,z,.003),at(b,z,.003),at(b,z+.019,-.003),at(a,z+.019,-.003),M.paint,normal);
  }
  for(const u of [.59,1.58])trim.seam(u,1.225,.37,.012);
  B.strip(at(.60,1.17,.004),at(1.60,1.17,.004),.009,M.seal,normal);
  B.strip(at(.72,1.115,.005),at(.90,1.115,.005),.032,M.chrome,normal);
  if(side>0){for(const u of [-1.05,.34])trim.seam(u,1.25,.39,.012);
   B.strip(at(-1.0,1.09,.005),at(-.82,1.09,.005),.033,M.chrome,normal);
   for(const z of [.65,1.12])B.strip(at(.32,z,.006),at(.40,z,.006),.055,M.steel,normal);}
  for(const z of [.74,.82])trim.belt(1.65,1.88,z,.025,M.paint);
  mirrorShell(B,side,at(1.34,1.229),1.185,.817,1.565,.062,.117,M.seal,detail);
  const lampX=1.70,lampZ=.93;B.quad(at(lampX-.055,lampZ-.033,.008),at(lampX+.055,lampZ-.033,.008),at(lampX+.055,lampZ+.033,.008),at(lampX-.055,lampZ+.033,.008),M.amber,normal);
 }
 const plate=(x,y0,y1,z0,z1,m,sign)=>B.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],m,[sign,0,0]);
 const xf=L-.045,xr=-L+.036;
 // Distinct grille, inset round lights with chrome rings, amber turn signals,
 // heavy painted bumpers, black period plates and rear double-door latches.
 plate(xf,-.62,.62,.65,1.02,M.seal,1);
 for(let j=0;j<6;j++)plate(xf+.006,-.34,.34,.68+j*.050,.695+j*.050,M.steel,1);
 for(const side of [-1,1]){
  const y=side*.502;
  plate(xf+.007,y-.147,y+.147,.70,1.025,M.seal,1);
  projector(B,xf+.010,y,.86,.137,detail);
  plate(xf+.014,side*.70-.059,side*.70+.059,.53,.64,M.amber,1);
  const yb=side*.665;plate(xr-.006,yb-.105,yb+.105,.49,.86,M.seal,-1);
  plate(xr-.012,yb-.086,yb+.086,.51,.65,M.red,-1);plate(xr-.012,yb-.086,yb+.086,.67,.81,M.amber,-1);
  for(const z of [.56,.60,.71,.75])plate(xr-.015,yb-.079,yb+.079,z,z+.008,z<.65?M.red:M.amber,-1);
  plate(xr-.009,side*.55-.045,side*.55+.045,.39,.45,M.red,-1);
  for(const z of [1.37,1.94])B.box(xr-.012,xr+.006,side*.64-.035,side*.64+.035,z-.045,z+.045,M.steel);
  B.strip([xr-.016,side*.36,.99],[xr-.016,side*.36,1.25],.025,M.chrome,[-1,0,0]);
 }
 B.strip([xr-.013,0,.39],[xr-.013,0,1.25],.015,M.seal,[-1,0,0]);
 for(const sign of [-1,1]){
  bumperBeam(B,sign,L,W*.97,.37,.515,.13,M.paint);
  const x=sign*(L-.014),pz=sign===1?.55:.91;plate(x,-.23,.23,pz,pz+.105,M.seal,sign);
 }
 plate(xf+.022,-.083,.083,.895,.928,M.chrome,1);plate(xf+.025,-.050,.050,.905,.919,M.badge,1);
 // Closed floor, separate cargo bulkhead, cab seats, dashboard and steering wheel.
 B.box(-2.03,1.66,-.69,.69,.38,.46,M.interior);B.box(.40,.47,-.72,.72,.46,1.36,M.interior);
 for(const side of [-1,1]){const y=side*.38;B.box(.65,1.19,y-.205,y+.205,.88,1.12,M.interior);B.box(.62,.74,y-.20,y+.20,1.09,1.67,M.interior);}
 B.box(1.38,1.60,-.69,.69,1.20,1.39,M.seal);B.box(1.32,1.39,-.52,-.24,1.38,1.48,M.interior);
 const hub=[1.28,-.38,1.49],rad=.18,n=high?36:18,p=(a,d)=>[hub[0]-.30*(rad+d)*Math.sin(a),hub[1]+(rad+d)*Math.cos(a),hub[2]+.954*(rad+d)*Math.sin(a)];
 for(let j=0;j<n;j++){const a=j*2*Math.PI/n,b=(j+1)*2*Math.PI/n;B.quad(p(a,-.013),p(a,.013),p(b,.013),p(b,-.013),M.seal,[-1,0,.30]);}
 for(const a of [0,Math.PI,Math.PI*1.5])B.strip(hub,p(a,-.013),.027,M.seal,[-1,0,.30]);
 B.box(1.28,1.50,-.415,-.345,1.45,1.52,M.underbody);
 const body=B.finish();for(let i=0;i<body.vertices.length;i+=7)body.vertices[i+1]=clamp(body.vertices[i+1],-W,W);
 const parts=[body,...roadWheels(S,detail)];
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials,transparentGlass:true};
}
// Independent authored profiles. All stations are in fractions of the half
// length, half width and body height; dimensions remain in metres.
const retroProfiles=[
 {id:"syrena",variant:"FSO Syrena 105 — rounded two-door",length:4.04,width:1.56,height:1.51,wheelbase:2.30,frontOverhang:.83,frontTrack:1.23,rearTrack:1.23,tireWidth:.145,tireRadius:.30,turnCircleM:11.2,shape:"car",seat:[-.12,.33,.62,1.34],stations:[[-.98,.77,.51,.52,.74],[-.87,.93,.55,.59,.86],[-.66,1,.56,.68,.84],[-.45,.99,.58,.92,.77],[-.22,.99,.59,1,.80],[.20,.99,.59,1,.80],[.40,1,.58,.94,.75],[.58,.99,.55,.60,.85],[.83,.95,.51,.53,.87],[.98,.76,.48,.49,.75]],windows:[[-.43,-.20],[-.15,.35]],windFront:[.40,.58],windRear:[-.66,-.45],doors:[-.18,.47],roundLights:true,plateZ:.30},
 {id:"warszawa",variant:"FSO Warszawa M20 — rounded fastback",length:4.66,width:1.70,height:1.65,wheelbase:2.70,frontOverhang:.94,frontTrack:1.36,rearTrack:1.36,tireWidth:.165,tireRadius:.36,turnCircleM:12.0,shape:"car",seat:[.04,.36,.65,1.48],stations:[[-.98,.68,.44,.47,.63],[-.87,.88,.50,.62,.72],[-.62,.97,.55,.81,.78],[-.35,1,.58,.96,.80],[-.12,1,.59,1,.83],[.22,.99,.59,1,.82],[.40,.98,.56,.94,.77],[.58,.99,.54,.63,.87],[.83,.95,.55,.58,.87],[.98,.73,.51,.52,.73]],windows:[[-.47,-.14],[-.08,.37]],windFront:[.40,.58],windRear:[-.70,-.35],doors:[-.50,-.10,.43],roundLights:true,plateZ:.32},
 {id:"nysa",variant:"Nysa 522 — period minibus (1980)",length:4.55,width:1.76,height:2.235,wheelbase:2.70,frontOverhang:1.05,frontTrack:1.43,rearTrack:1.43,tireWidth:.19,tireRadius:.355,turnCircleM:12.5,shape:"van",seat:[.78,.36,1.04,1.96],stations:[[-.98,.78,.49,.81,.73],[-.89,.94,.53,.93,.81],[-.71,1,.54,.99,.83],[-.35,1,.54,1,.87],[.21,1,.54,1,.87],[.43,.98,.53,.97,.82],[.60,.96,.51,.88,.78],[.79,.91,.50,.57,.78],[.98,.72,.47,.49,.70]],windows:[[-.82,-.53],[-.48,-.18],[-.12,.21],[.27,.59]],windFront:[.60,.79],endRear:true,doors:[-.50,.24,.63],roundLights:true,plateZ:.43,sourceUrls:["https://mpk.krakow.pl/artykul/61/nysa-522"]},
 {id:"lublin",variant:"Lublin — early 1990s high-roof cargo van",length:5.10,width:1.98,height:2.30,wheelbase:2.90,frontOverhang:1.10,frontTrack:1.59,rearTrack:1.59,tireWidth:.215,tireRadius:.355,turnCircleM:13.4,shape:"van",seat:[1.05,.42,1.00,1.90],stations:[[-.98,.91,.55,.93,.88],[-.87,1,.56,.99,.92],[-.56,1,.56,1,.92],[.14,1,.56,1,.92],[.39,.99,.54,.96,.90],[.53,.98,.53,.87,.87],[.73,.96,.49,.60,.85],[.90,.92,.46,.49,.89],[.98,.84,.43,.45,.82]],windows:[[.28,.55]],windFront:[.53,.73],endRear:false,doors:[-.85,.18,.60],roundLights:false,plateZ:.40},
 {id:"jelcz043",variant:"Jelcz 043 — Ogórek, rounded coach",length:10.85,width:2.50,height:2.95,wheelbase:5.45,frontOverhang:2.75,frontTrack:1.93,rearTrack:1.88,tireWidth:.28,tireRadius:.50,turnCircleM:21,shape:"bus",seat:[4.24,.58,1.38,2.08],stations:[[-.985,.74,.52,.76,.64],[-.92,.87,.55,.88,.74],[-.79,.98,.58,.98,.83],[-.52,1,.59,1,.88],[.50,1,.59,1,.88],[.78,.98,.58,.97,.83],[.92,.88,.55,.86,.72],[.985,.74,.51,.77,.62]],windows:[[-.82,-.59],[-.56,-.33],[-.30,-.07],[-.04,.19],[.22,.45],[.48,.72],[.75,.947]],windFront:[.825,.985],endFront:true,endRear:true,doors:[-.56,.62,.82],roundLights:true,plateZ:.45},
 {id:"autosan",variant:"Autosan H9 — period bus",length:9.30,width:2.50,height:3.05,wheelbase:4.70,frontOverhang:2.30,frontTrack:1.94,rearTrack:1.90,tireWidth:.28,tireRadius:.50,turnCircleM:18.5,shape:"bus",seat:[3.61,.58,1.39,2.06],stations:[[-.985,.89,.56,.91,.84],[-.89,.99,.56,.99,.92],[-.59,1,.57,1,.93],[.60,1,.57,1,.93],[.88,.98,.56,.98,.89],[.985,.85,.54,.89,.80]],windows:[[-.84,-.61],[-.58,-.33],[-.30,-.05],[-.02,.23],[.26,.50],[.53,.79],[.82,.955]],endFront:true,endRear:true,doors:[-.68,.65,.85],roundLights:false,plateZ:.43}
].map(p=>Object.freeze({...p,profileRevision:"retro-20261207",rearOverhang:p.length-p.frontOverhang-p.wheelbase,clearance:p.shape==="bus"?.34:.20,registrationMount:true}));
const retroSpecs=Object.fromEntries(retroProfiles.map(p=>[p.id,p]));
function buildRetroRoad(S,detail="high"){
 const B=builder("body"),L=S.length/2,W=S.width/2,H=S.height,R=S.tireRadius,high=detail==="high",front=L-S.frontOverhang,rear=front-S.wheelbase,arch=R+.045,van=S.shape==="van",bus=S.shape==="bus";
 const stations=S.stations.map(([x,w,b,z,r])=>[x*L,w*W,b*H,z*H,r*W]);
 const sample=(x,k)=>profileSample(stations,x,k),bottom=x=>{let z=bus?.52:van?.32:.23;for(const axle of [front,rear]){const d=Math.abs(x-axle);if(d<arch)z=Math.max(z,R+Math.sqrt(Math.max(0,arch*arch-d*d)));}return z;};
 const xs=new Set(stations.map(p=>p[0]));
 for(const range of [...S.windows,...[S.windFront,S.windRear].filter(Boolean)])for(const x of range)xs.add(x*L);
 for(const axle of [front,rear]){const N=high?24:14;for(let j=0;j<=N;j++)xs.add(axle+arch*Math.cos(Math.PI*j/N)*.99999);xs.add(axle-arch-.003);xs.add(axle+arch+.003);}
 densify(xs,stations,detail);
 const sorted=[...xs].filter(x=>x>=stations[0][0]&&x<=stations.at(-1)[0]).sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>1e-6);
 const section=pressedWing([front,rear],arch,(x,side)=>{const z=sample(x,2),w=sample(x,1),b=Math.min(z-.04,bottom(x)),h=z-b;return [[x,side*w*.88,b],[x,side*w*.95,b+h*.12],[x,side*w*.988,b+h*.31],[x,side*w,b+h*.62],[x,side*w*.998,b+h*.83],[x,side*w*.992,z]];});
 const roofDrop=bus?.063:van?.055:.045;
 const upper=(x,side,t)=>{const w=sample(x,1)*.992,top=sample(x,4),z=sample(x,2),h=sample(x,3),bow=(bus?.009:van?.015:.033)*Math.sin(Math.PI*t);return [x,side*Math.min(W,mix(w,top,t)+bow),mix(z,h-roofDrop,t)];};
 const roof=(x,side,t)=>[x,side*sample(x,4)*t,sample(x,3)-roofDrop*(1-Math.sqrt(Math.max(0,1-t*t)))];
 const inRange=(x,r)=>r&&x>=r[0]-1e-8&&x<=r[1]+1e-8;
 for(let j=1;j<sorted.length;j++){
  const a=sorted[j-1],b=sorted[j],f=(a+b)/(2*L),wind=(!S.endFront&&inRange(f,S.windFront))||inRange(f,S.windRear),win=S.windows.some(r=>inRange(f,r));
  for(const side of [-1,1]){
   const A=section(a,side),D=section(b,side),normal=[0,side,0];
   for(let i=0;i<A.length-1;i++)B.quad(A[i],D[i],D[i+1],A[i+1],M.paint,normal);
   // Separate pillars, seals and actual window apertures (no overlapping wall).
   const bands=win?[[0,.09,M.paint],[.09,.13,M.seal],[.13,.83,M.glass],[.83,.88,M.seal],[.88,1,M.paint]]:[[0,1,M.paint]];
   for(const [u,v,m] of bands)crossBand(B,(x,t)=>upper(x,side,t),a,b,u,v,m,[0,side,.15],detail);
   const rb=wind?[[0,.88,M.glass],[.88,.94,M.seal],[.94,1,M.paint]]:[[0,1,M.paint]];
   for(const [u,v,m] of rb)crossBand(B,(x,t)=>roof(x,side,t),a,b,u,v,m,[0,0,1],detail);
   if(high&&(bus||van))B.strip(upper(a,side,.025),upper(b,side,.025),.015,M.chrome,[0,side,0]);
  }
 }
 closeLowerHull(B,sorted,section,S,arch);
 for(const [x,sign] of [[sorted[0],-1],[sorted.at(-1),1]]){
  const A=section(x,-1),D=section(x,1);endPanel(B,A,D,sign,A.length-1,detail);
  const p=(u,v)=>lerp(upper(x,-1,v),upper(x,1,v),u),rect=(u0,u1,v0,v1,m)=>B.quad(p(u0,v0),p(u1,v0),p(u1,v1),p(u0,v1),m,[sign,0,0]);
  if(sign>0?S.endFront:S.endRear){rect(0,1,0,.12,M.paint);rect(0,.10,.12,.88,M.paint);rect(.90,1,.12,.88,M.paint);rect(0,1,.88,1,M.paint);rect(.10,.90,.12,.88,M.glass);rect(.48,.52,.12,.88,M.seal);}
  else rect(0,1,0,1,M.paint);
  for(const side of [-1,1])for(let j=0;j<8;j++){const a=roof(x,side,j/8),b=roof(x,side,(j+1)/8),z=upper(x,side,1)[2];B.quad([a[0],a[1],z],[b[0],b[1],z],b,a,M.paint,[sign,0,0]);}
 }
 // Opaque underfloor and enclosed inner cabin, seats and dashboard.
 B.box(-L*.78,L*.78,-W*.67,W*.67,.24,.29,M.interior);
 const [seatX,seatY,hip,head]=S.seat,back=seatX-.19,foot=bus?.86:van?.49:.29;
 B.box(-L*.70,L*.69,-W*.70,W*.70,foot,foot+.055,M.interior);
 for(const side of [-1,1]){const y=side*seatY;B.box(back,seatX+.21,y-.18,y+.18,hip-.18,hip-.02,M.interior);B.box(back-.04,back+.055,y-.19,y+.19,hip,head-.14,M.interior);}
 if(bus)for(let x=-L*.69;x<seatX-1.1;x+=.88)for(const side of [-1,1]){const y=side*W*.56;B.box(x,x+.38,y-.24,y+.24,foot+.39,foot+.54,M.interior);B.box(x-.04,x+.04,y-.24,y+.24,foot+.54,foot+.98,M.interior);}
 if(S.id==="lublin")B.box(seatX-.42,seatX-.36,-W*.72,W*.72,foot+.08,head+.09,M.interior);
 B.box(seatX+.33,seatX+.55,-W*.70,W*.70,head-.48,head-.35,M.seal);
 const wheelHub=[seatX+.32,-seatY,head-.39],wr=bus?.23:.17;
 for(let i=0;i<(high?28:16);i++){const n=high?28:16,a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,p=(t,r)=>[wheelHub[0]-.30*r*Math.sin(t),wheelHub[1]+r*Math.cos(t),wheelHub[2]+.954*r*Math.sin(t)];B.quad(p(a,wr-.011),p(a,wr+.011),p(b,wr+.011),p(b,wr-.011),M.seal,[-1,0,.3]);}
 // Body-specific cut lines, handles, pillars, mirrors, chrome mouldings.
 for(const side of [-1,1]){
  const normal=[0,side,0],at=(x,z,off=.004)=>[x,side*Math.min(W,sample(x,1)*.994+off),z];
  const trim=sideTrim(B,S,section,side,detail);
  for(const f of S.doors){const x=f*L;if(x<sorted[0]||x>sorted.at(-1))continue;const z=sample(x,2);trim.seam(x,z-.035,.32,.012);}
  for(const f of S.doors.slice(0,-1)){const x=(f+.09)*L,z=sample(x,2)-.075;B.strip(at(x,z),at(x+.13,z),.026,M.chrome,normal);}
  if(bus||van)for(const f of S.doors.slice(-2)){const x=f*L;if(x<sorted[0]||x>sorted.at(-1))continue;const z=sample(x,2);trim.seam(x,z,.40,.025);B.strip(upper(x,side,.03),upper(x,side,.86),.020,M.seal,normal);}
  if(high)for(let i=1;i<sorted.length;i++){const x=sorted[i-1],y=sorted[i];B.strip(at(x,sample(x,2)-.045),at(y,sample(y,2)-.045),.015,M.chrome,normal);}
  const x=front-.22,z=sample(x,2)-.15,rx=bus?.11:.062,rz=bus?.055:.034,rep=(u,v)=>[u,side*Math.min(W+.0015,sample(u,1)+.014),v];B.quad(rep(x-rx,z-rz),rep(x+rx,z-rz),rep(x+rx,z+rz),rep(x-rx,z+rz),M.amber,normal);
  const mx=seatX+.22,mz=head-.31,ry=bus?.11:van?.086:.064;
  mirrorShell(B,side,trim.at(mx+.09,sample(mx+.09,2)-.01),mx,W-ry,mz,ry,bus?.166:van?.118:.056,bus||van?M.seal:M.chrome,detail);
 }
 const plate=(x,y0,y1,z0,z1,m,sign)=>B.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],m,[sign,0,0]);
 for(const sign of [-1,1]){
  const endRow=stations.at(sign>0?-1:0);
  const e=sign*L,z=S.plateZ,ex=endRow[0]+sign*.014,endWidth=endRow[1]*.93;
  bumperBeam(B,sign,L,W*.94,z-.035,z+.125,.13,M.chrome);
  plate(e,-.24,.24,z-.005,z+.105,M.seal,sign);
  // Place optical units against the metal end panel. The bumper has
  // its own overhang and is not the plane on which lamps are mounted.
  const lampZ=bus?1.07:van?.82:Math.min(.664,endRow[2]-.106);
  const yl=Math.min(W*.66,endWidth-.139),turnY=yl+.062,grille=Math.min(W*.38,yl-.15);
  const backing=(y,dy,z,dz,m)=>{
   const base=endRow[0]-.004*sign;
   const tip=ex-sign*.001;
   B.box(Math.min(base,tip),Math.max(base,tip),y-dy,y+dy,z-dz,z+dz,m);
  };
  if(sign>0){
   backing(0,grille,lampZ-.015,.115,M.seal);
   plate(ex,-grille,grille,lampZ-.13,lampZ+.10,M.seal,sign);
   for(let j=0;j<5;j++)plate(ex+sign*.003,-grille*.91,grille*.91,lampZ-.10+j*.038,lampZ-.088+j*.038,M.steel,sign);}
  for(const side of [-1,1]){
   const cy=side*yl;
   const round=sign>0&&S.roundLights;
   backing(cy,.132,lampZ,round?.124:.109,M.paint);
   backing(side*turnY,.055,lampZ-.157,.048,M.seal);
   if(round)projector(B,ex-.002,cy,lampZ,.130,detail);
   else{plate(ex,cy-.13,cy+.13,lampZ-.10,lampZ+.10,M.seal,sign);plate(ex+sign*.004,cy-.105,cy+.105,lampZ-.078,lampZ+.078,sign>0?M.lamp:M.red,sign);}
   plate(ex+sign*.006,side*turnY-.047,side*turnY+.047,lampZ-.197,lampZ-.117,M.amber,sign);
   if(sign<0&&van)B.strip([ex,side*.32,1.00],[ex,side*.32,1.22],.027,M.chrome,[-1,0,0]);
  }
 }
 if(van&&S.endRear===false){
  const doorX=stations[0][0]-.006;
  B.strip([doorX,0,.45],[doorX,0,H*.87],.018,M.seal,[-1,0,0]);
  for(const side of [-1,1])for(const z of [.61,1.74])B.box(doorX-.012,doorX+.024,side*.726-.05,side*.726+.05,z,z+.065,M.steel);
 }
 const body=B.finish();for(let i=0;i<body.vertices.length;i+=7){body.vertices[i]=clamp(body.vertices[i],-L,L);const edge=body.vertices[i+6]===M.amber?W+.0015:W;body.vertices[i+1]=clamp(body.vertices[i+1],-edge,edge);body.vertices[i+2]=clamp(body.vertices[i+2],0,H);}
 const parts=[body,...roadWheels(S,detail)];
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials,transparentGlass:true};
}
// Single high-floor 105Na rail car, four axles, 1435 mm gauge; roof
// height excludes the raised pantograph. Not a road vehicle or licence category.
const specKonstal=Object.freeze({id:"konstal105na",variant:"Konstal 105Na (1979–1992)",length:13.50,width:2.40,height:3.06,pantographHeight:4.80,wheelbase:6,frontOverhang:3.75,rearOverhang:3.75,frontTrack:1.435,rearTrack:1.435,railGauge:1.435,bogieWheelbase:1.90,railWheelType:"flanged-steel",tireWidth:.12,tireRadius:.327,turnCircleM:40,trackOnly:true,sourceUrls:["https://kstm.pl/pl/105na-opis.html","https://www.mkm.szczecin.pl/encyklopedia/105na"]});
function buildKonstal105Na(detail="high"){
 const S=specKonstal,L=S.length/2,W=S.width/2,H=S.height,B=builder("body"),high=detail==="high";
 const slices=[[-L+.09,.84],[-L+.34,.96],[-L+.64,1],[-3,1],[3,1],[L-.64,1],[L-.34,.96],[L-.09,.84]];
 const width=x=>profileSample(slices,x,1)*W;
 const sideAt=(x,s,z)=>[x,s*width(x)*(z>2.86?.93:1),z];
 const xs=new Set(slices.map(r=>r[0])),doors=[[-5.75,-4.50],[-2.97,-1.72],[.05,1.30],[4.48,5.73]];
 for(const [a,b] of doors){xs.add(a);xs.add(b);xs.add((a+b)/2);}
 const windows=[[-4.35,-3.13],[-1.55,-.15],[1.47,2.68],[2.84,4.31],[-6.12,-5.89],[5.88,6.13]];
 for(const [a,b] of windows){xs.add(a);xs.add(b);}
 for(let x=-5.9;x<=5.9;x+=.16)xs.add(x);
 const grid=[...xs].sort((a,b)=>a-b);
 for(let i=1;i<grid.length;i++)for(const s of [-1,1]){
  const a=grid[i-1],b=grid[i],mid=(a+b)/2,door=s>0&&doors.some(([u,v])=>mid>u&&mid<v),win=windows.some(([u,v])=>mid>u&&mid<v)||s<0&&Math.abs(mid)<5.6&&Math.floor((mid+5.6)*1.6)%4!==3;
  const quad=(z0,z1,m)=>B.quad(sideAt(a,s,z0),sideAt(b,s,z0),sideAt(b,s,z1),sideAt(a,s,z1),m,[0,s,0]);
  quad(.55,.91,M.paint);quad(.91,1.23,door?M.seal:M.paint);quad(1.23,1.44,M.plate);
  quad(1.44,1.51,M.seal);quad(1.51,2.52,win||door?M.glass:M.plate);quad(2.52,2.59,M.seal);quad(2.59,2.88,M.plate);quad(2.88,H-.025,M.steel);
  const roof=(x,t)=>[x,s*width(x)*.93*t,H-.025*t*t];
  for(let j=0;j<4;j++)B.quad(roof(a,j/4),roof(b,j/4),roof(b,(j+1)/4),roof(a,(j+1)/4),M.steel,[0,0,1]);
 }
 for(const side of [-1,1]){
  const y=side*(W+.001),n=[0,side,0];
  B.strip([-6.1,y,1.195],[6.1,y,1.195],.035,M.steel,n);
  B.strip([-6.1,y,2.224],[6.1,y,2.224],.032,M.seal,n);
  for(const x of [-5.58,-4.42,-3.05,-1.62,-.06,1.38,2.76,4.385,5.80]){
   B.strip([x,y,1.48],[x,y,2.56],.062,M.seal,n);
   if(detail!=="traffic")B.strip([x,y+side*.0004,1.48],[x,y+side*.0004,2.56],.019,M.steel,n);
  }
  for(const x of [-3.65,-.85,2.11,3.58]){
   const u=side*1.201;
   B.strip([x-.46,u,.71],[x+.46,u,.71],.018,M.seal,n);
   for(let j=0;j<4;j++)B.strip([x-.36,y,.805+.057*j],[x+.36,y,.805+.057*j],.024,M.vent,n);
  }
 }
 for(const [a,b] of doors){
  B.box(a,b,W-.12,W,.454,.568,M.underbody);
  for(const z of [.55,.70,.85])B.strip([a,W+.002,z],[b,W+.002,z],.041,M.steel,[0,1,0]);
 }
 for(const [a,b] of doors)for(const x of [a,(a+b)/2,b])B.strip([x,width(x)+.003,.86],[x,width(x)+.003,2.60],.035,M.seal,[0,1,0]);
 for(const s of [-1,1]){
  for(const x of [-L+.42,L-.42])B.box(x-.12,x+.12,s>0?W*.92:-W,s>0?W:-W*.92,.77,.88,M.red);
  for(const x of [-3,3]){
   // Bogie side frame, axleboxes and brake shoes sit behind the skirt, not
   // outside the body like a bus axle. No tyre or bright automotive hubcap.
   B.box(x-1.20,x+1.20,s>0?.72:-.90,s>0?.90:-.72,.31,.60,M.underbody);
   B.box(x-1.27,x+1.27,s>0?.91:-1.04,s>0?1.04:-.91,.48,.72,M.paint);
   for(const u of [-.95,.95]){B.box(x+u-.13,x+u+.13,s>0?.81:-.94,s>0?.94:-.81,.28,.46,M.underbody);
    for(let i=0;i<3;i++)B.box(x+u-.16+i*.10,x+u-.095+i*.10,s>0?.78:-.89,s>0?.89:-.78,.49,.65,M.underbody);}
  }
 }
 const front=(sign,y,z,d=.011)=>[sign*(L-.08+d),y,z];
 const panel=(sign,u,v,a,b,m,d=0)=>B.quad(front(sign,u,a,d),front(sign,v,a,d),front(sign,v,b,d),front(sign,u,b,d),m,[sign,0,0]);
 for(const sign of [-1,1]){
  panel(sign,-W*.83,W*.83,.55,1.37,M.paint);
  panel(sign,-W*.83,W*.83,1.37,1.52,M.plate);panel(sign,-W*.83,W*.83,2.57,H-.025,M.plate);
  for(const side of [-1,1]){const y=side*W*.43;panel(sign,y-W*.39,y+W*.39,1.52,2.57,M.seal);panel(sign,y-W*.35,y+W*.35,1.59,2.50,M.glass,.005);
   panel(sign,side*.70-.151,side*.70+.151,.958,1.22,M.seal,.007);
   if(sign>0)projector(B,L-.065,side*.70,1.09,.122,detail);
   else panel(sign,side*.70-.13,side*.70+.13,.99,1.19,M.red,.010);
   panel(sign,side*.917-.047,side*.917+.047,1.018,1.172,M.amber,.009);
  }
  panel(sign,-.035,.035,1.52,2.57,M.seal);panel(sign,-.35,.35,2.67,2.91,M.seal,.007);
  B.box(sign>0?L-.14:-L,sign>0?L:-L+.14,-W*.84,W*.84,.57,.74,M.underbody);
  B.box(sign>0?L-.12:-L,sign>0?L:-L+.12,-.16,.16,.34,.50,M.steel);
  if(sign===1)for(const side of [-1,1])B.strip(front(sign,side*.45,1.65),front(sign,side*.72,2.10),.024,M.seal,[sign,0,0]);
 }
 B.box(-L*.87,L*.87,-W*.76,W*.76,.72,.91,M.interior);
 // Visible equipment above the steel roof: insulators, diamond pantograph,
 // shoe and base. Three-dimensional bars (not a floating sprite).
 const bar=(a,b,r,m)=>{const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[2])>.9?[0,1,0]:[0,0,1])),v=cross(d,u),p=(o,i)=>o.map((x,k)=>x+r*(u[k]*Math.cos(i*Math.PI/4)+v[k]*Math.sin(i*Math.PI/4)));for(let i=0;i<8;i++)B.quad(p(a,i),p(a,i+1),p(b,i+1),p(b,i),m);};
 B.box(-1.45,-.55,-.40,.40,H,H+.12,M.underbody);
 for(const x of [-1.36,-.64])for(const y of [-.26,.26])B.box(x-.075,x+.075,y-.075,y+.075,H+.12,H+.26,M.plate);
 for(const y of [-.23,.23]){const base=[-1.0,y,H+.24],left=[-2.08,y,3.98],right=[.08,y,3.98],top=[-1.0,y,4.72];for(const [a,b] of [[base,left],[base,right],[left,top],[right,top]])bar(a,b,.034,M.steel);}
 bar([-1.0,-.67,4.76],[-1.0,.67,4.76],.04,M.underbody);
 B.box(1.00,2.45,-.42,.42,H,H+.16,M.steel);
 for(let i=0;i<5;i++)B.box(1.05+i*.26,1.16+i*.26,-.43,.43,H+.16,H+.19,M.vent);
 // Solid steel axles join both wheels. The inner flange follows the rail
 // head, and all wheels remain below and inside the body width.
 for(const truck of [-3,3])for(const axle of [-.95,.95]){
  B.box(truck+axle-.052,truck+axle+.052,-S.railGauge/2,S.railGauge/2,S.tireRadius-.052,S.tireRadius+.052,M.underbody);
 }
 const parts=[B.finish()];
 for(const truck of [-3,3])for(const axle of [-.95,.95])for(const side of [-1,1]){
  const R=S.tireRadius,wheel=builder("rail-wheel",[truck+axle,side*S.railGauge/2,R],{side,front:false,rail:true}),N=high?32:20,p=(r,y,t)=>[r*Math.cos(t),y,r*Math.sin(t)];
  const rings=[[-side*.074,R+.025],[-side*.052,R+.025],[-side*.037,R],[side*.060,R-.007]];
  for(let i=0;i<N;i++){const a=i*Math.PI*2/N,b=(i+1)*Math.PI*2/N;
   for(let j=1;j<rings.length;j++){const [y1,r1]=rings[j-1],[y2,r2]=rings[j];wheel.quad(p(r1,y1,a),p(r2,y2,a),p(r2,y2,b),p(r1,y1,b),j===3?M.steel:M.underbody,[Math.cos(a),0,Math.sin(a)]);}
   for(const q of [-1,1]){const y=q===side?side*.061:-side*.075,r=q===side?R-.007:R+.025;
    wheel.tri([0,y,0],p(r,y,a),p(r,y,b),M.underbody,[0,q,0]);}
  }
  parts.push(wheel.finish());
 }
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials,transparentGlass:false};
}

// A visual model for the category B/B+E tow car. No driving parameters change.
const trainingSpec=Object.freeze({id:"training-car",length:4.6,width:1.9,height:1.55,wheelbase:2.7,frontOverhang:.93,rearOverhang:.97,frontTrack:1.61,rearTrack:1.60,tireWidth:.205,tireRadius:.32,clearance:.16,turnCircleM:10.8,registrationMount:true,plateZ:.445,seat:[-.10,.37,.63,1.36]});
function buildTrainingCar(){
 // This car is shared by the chase, cockpit mirrors and garage. A single
 // mesh keeps the panel gaps, lights and wheel design stable under load.
 const detail="traffic";
 const S=trainingSpec,B=builder("body"),R=S.tireRadius,front=S.length/2-S.frontOverhang,rear=front-S.wheelbase,arch=R+.045;
 // The control stations, pillars and arch outline are shared by every LOD.
 const rows=[
  [-2.30,.72,.793,.675,.827],[-2.254,.787,.858,.699,.906],[-2.142,.874,.91,.775,.93],
  [-1.89,.923,.965,.814,.991],[-1.65,.938,.994,.765,1.191],[-1.36,.946,.995,.705,1.378],
  [-1.18,.950,.988,.687,1.454],[-.81,.944,.957,.698,1.504],[-.20,.931,.937,.715,1.523],
  [.39,.937,.927,.70,1.475],[.66,.942,.919,.717,1.333],[1.13,.946,.902,.80,.972],
  [1.74,.909,.882,.788,.898],[2.15,.814,.80,.723,.83],[2.26,.753,.753,.665,.778],[2.30,.698,.73,.623,.758]
 ];
 const sample=(x,k)=>profileSample(rows,x,k),xs=new Set(rows.map(r=>r[0]));
 // Separate the vertical edges of each wheel opening from the arc. A
 // floating-point ulp at the ends used to decide which corner sank to the sill.
 for(const axle of [front,rear]){
  for(let i=0;i<=10;i++)xs.add(axle+arch*Math.cos(Math.PI*i/10));
  xs.add(axle-arch-.021);xs.add(axle+arch+.021);
 }
 for(const x of [-.15,.80])xs.add(x);
 // Only the lower shell follows the arch. Subdividing the glass at
 // each arch station wastes triangles and puts narrow slivers on the roof.
 const panes=[...rows.map(r=>r[0]),-1.295,-.10,.855].sort((a,b)=>a-b);
 const sorted=[...xs].sort((a,b)=>a-b),bottom=x=>{
  // Kick the overhangs up towards the valances, exposing the tyre
  // contact patches and giving both corners a real departure angle.
  let z=.202+.082*clamp((-x-1.73)/.57,0,1)+.046*clamp((x-1.77)/.53,0,1);
  for(const axle of [front,rear])if(Math.abs(x-axle)<=arch+1e-7)
   z=Math.max(z,R+Math.sqrt(Math.max(0,arch*arch-(x-axle)**2)));
  return z;
 };
 // Both tessellations meet on the same straight edges between rows.
 const edge=(x,k)=>{
  let i=1;while(i<rows.length-1&&x>rows[i][0])i++;
  const a=rows[i-1],b=rows[i];
  return mix(a[k],b[k],(x-a[0])/(b[0]-a[0]));
 };
 // Shape the flared arch and the rocker together. The upper shoulder
 // stays level above the wheel, so the flank never folds across a door.
 const section=(x,side)=>{
  const w=sample(x,1),z=edge(x,2),lo=bottom(x);
  const d=Math.min(Math.abs(x-front),Math.abs(x-rear));
  const t=clamp((arch+.23-d)/.23,0,1),flare=t*t*(3-2*t);
  const sill=w*(.904+.082*flare),lip=lo+mix(.141,.034,flare),crease=Math.max(lip+.025,z-.126);
  // Sweep the ends back around the wheel. Release the taper above
  // the lamps so the shoulder remains exactly joined to the deck.
  const taper=Math.sign(x)*clamp((Math.abs(x)-1.76)/.54,0,1);
  return [[x-.095*taper,side*sill,lo],[x-.028*taper,side*w*(.983+.017*flare),lip],
   [x-.032*taper,side*w,crease],[x,side*edge(x,1)*.938,z],[x,side*edge(x,3),edge(x,4)]];
 };
 const glass=(x)=>x>-.10&&x<.855||x>-1.295&&x<-.20;
 for(let i=1;i<sorted.length;i++)for(const side of [-1,1]){
  const a=section(sorted[i-1],side),b=section(sorted[i],side);
  for(let j=0;j<3;j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,[0,side,0]);
 }
 for(let i=1;i<panes.length;i++)for(const side of [-1,1]){
  const x=panes[i-1],y=panes[i],a=section(x,side),b=section(y,side),mid=(x+y)/2;
  if(mid>-1.36&&mid<.855){
   const p=(r,t)=>{
    const q=lerp(r[3],r[4],t);
    const x=r[3][0];
    if(x>-1.36&&x<.855)q[1]+=side*.019*Math.sin(Math.PI*t);
    // Slanted B-pillar and curved rear quarter-light. Retain exact
    // roof and sill coordinates where the two stampings meet.
    const inset=Math.sin(Math.PI*t);
    if(x===-1.295){q[0]+=.046*inset*(t-.43);q[2]+=.025*inset;}
    else if(x===-.20||x===-.10)q[0]+=.068*inset*(.7-t);
    return q;
   };
   const panel=(u,v,m)=>B.quad(p(a,u),p(b,u),p(b,v),p(a,v),m,[0,side,.3]);
   panel(0,.068,M.paint);
   panel(.068,.113,M.seal);
   const m=glass(mid)?M.glass:M.seal;
   panel(.113,.50,m);panel(.50,.862,m);
   panel(.862,.910,M.seal);
   panel(.910,1,M.paint);
  }else if(x===.855){
   // The corner of the opening sits behind the triangular mirror sail.
   const q=(u,v)=>lerp(lerp(a[3],a[4],v),lerp(b[3],b[4],v),u);
   B.quad(q(0,0),q(1,0),q(.35,.11),q(0,.068),M.paint,[0,side,.3]);
   B.tri(q(0,.068),q(.35,.11),q(0,.91),M.seal,[0,side,.3]);
   B.tri(q(.35,.11),q(1,0),q(0,.91),M.paint,[0,side,.3]);
   B.quad(q(0,.91),q(1,0),q(1,1),q(0,1),M.paint,[0,side,.3]);
  }else B.quad(a[3],b[3],b[4],a[4],M.paint,[0,side,1]);
 }
 // Roof spans follow the actual roof stations. Wheel-arch tessellation only
 // belongs on the flanks. This leaves room for the trim even on mobile.
 const roof=[...rows.map(r=>r[0]),.49].sort((a,b)=>a-b);
 // Bow the glazing both ways. Channel edges stay on the roof rails.
 // Keep the rear defroster, seals, brake lens and wipers on this surface.
 const pane=(x,t,offset=0)=>{
  const rear=x>=-1.89&&x<=-1.18,front=x>=.49&&x<=1.13;
  const bow=rear?.050:front?.043:.027;
  const width=edge(x,3),rise=1-t*t;
  return [x,width*t,Math.min(S.height,edge(x,4)+bow*rise)+offset];
 };
 const cuts=[-1,-.882,-.60,-.31,0,.31,.60,.882,1];
 for(let i=1;i<roof.length;i++){
  const x=roof[i-1],y=roof[i],mid=(x+y)/2,frontGlass=mid>.49&&mid<1.13,rearGlass=mid>-1.89&&mid<-1.18,glazed=frontGlass||rearGlass;
  for(let j=1;j<cuts.length;j++){
   const a=cuts[j-1],b=cuts[j];
   B.quad(pane(x,a),pane(y,a),pane(y,b),pane(x,b),glazed&&j>1&&j<8?M.glass:M.paint,[frontGlass?.6:rearGlass?-.6:0,0,1]);
   if((rearGlass||frontGlass)&&j>1&&j<8){
    const normal=[rearGlass?-.7:.7,0,1];
    if(j===2||j===7){const t=j===2?a:b;B.strip(pane(x,t,.004),pane(y,t,.004),.027,M.seal,normal);}
    if(x===-1.89||y===-1.18||x===.49||y===1.13){
     const edge=x===-1.89||x===.49?x:y;B.strip(pane(edge,a,.005),pane(edge,b,.005),.023,M.seal,normal);
    }
   }

  }
 }
 // High-mounted stop lens follows the curvature of the hatch. Use the
 // same red material as the tail lamps for braking and interrupted power.
 for(let j=-3;j<3;j++){
  const a=j*.093,b=(j+1)*.093;
  B.quad(pane(-1.259,a,.009),pane(-1.259,b,.009),pane(-1.196,b,.009),pane(-1.196,a,.009),M.seal,[-.7,0,1]);
  B.quad(pane(-1.246,a+.003,.014),pane(-1.246,b-.003,.014),pane(-1.214,b-.003,.014),pane(-1.214,a+.003,.014),M.red,[-.7,0,1]);
 }
 // Continue the hatch seam from the rear glass to the lamps. Make the
 // two lines travel all the way around the shoulder, including the rolled edge.
 for(const side of [-1,1])for(const [a,b] of [[-2.30,-2.254],[-2.254,-2.142],[-2.142,-1.89]]){
  const t=x=>side*mix(.756,.882,(x+2.30)/.41);
  B.strip(pane(a,t(a),.004),pane(b,t(b),.004),.008,M.vent,[-.66,0,1]);
 }
 // Heater traces are in the glass and follow its transverse crown.
 for(const x of [-1.79,-1.647,-1.504,-1.361])for(let j=2;j<8;j++)
  B.strip(pane(x,cuts[j-1],.005),pane(x,cuts[j],.005),.0045,M.steel,[-.7,0,1]);
 // Follow the glass rather than projecting the rear wiper onto the screen.
 const rearN=[-.7,0,1];
 B.strip(pane(-1.87,.04,.019),pane(-1.735,-.34,.022),.026,M.seal,rearN);
 for(let i=0;i<3;i++)B.strip(pane(-1.735,-.66+i*.22,.017),pane(-1.735,-.44+i*.22,.017),.021,M.vent,rearN);
 // Pressed gutters on the roof, hatch and bonnet catch a thin highlight
 // above the panel gap. They stop at the seal of each windscreen.
 for(const side of [-1,1])for(let j=1;j<roof.length;j++){
  const a=roof[j-1],b=roof[j];if(a<-1.18||(b>.49&&a<1.13))continue;
  const t=a>=1.13?.78:.924;
  B.strip(pane(a,side*t,.006),pane(b,side*t,.006),.011,M.seal,[0,0,1]);

 }
 for(const end of [-1,1]){
  const x=end*S.length/2,a=section(x,-1),b=section(x,1);
  // Each bank of lights can illuminate just its own end of a panel, also
  // in vertex-lit software mode. Keep the plate proud of the shallow bow.
  const cap=(j,t)=>{
   const p=lerp(a[j],b[j],t);
   const edge=2*t-1;
   const retreat=j===0?.055:0;
   p[0]=mix(x-end*retreat,p[0],edge*edge);
   return p;
  };
  for(let j=1;j<4;j++)for(let k=1;k<cuts.length;k++){
   const u=(1+cuts[k-1])/2,v=(1+cuts[k])/2;
   // Mirror each diagonal across the centreline. A single winding
   // everywhere makes the two curved corners catch light differently.
   const l=u<.5?u:v,r=u<.5?v:u;
   B.quad(cap(j-1,l),cap(j-1,r),cap(j,r),cap(j,l),M.paint,[end,0,0]);
  }
  // Close the swept lower edge onto the transverse undertray.
  const underside=cuts.map(t=>cap(0,(t+1)/2));
  B.plate(underside,M.underbody,[0,0,-1]);
  // Close the transverse crown exactly. A straight edge across a
  // curved deck left a through-hole up to 35 mm high above each end.
  for(let k=1;k<cuts.length;k++){
   const u=cuts[k-1],v=cuts[k];
   const l=u<0?u:v,r=u<0?v:u;
   B.quad(cap(3,(1+l)/2),cap(3,(1+r)/2),pane(x,r),pane(x,l),M.paint,[end,0,.37]);
  }
  // Mount each detail on the same profiled bumper as the body.
  // The lenses sit proud of the stamped recess by only a few mm.
  const n=[end,0,0],point=(y,z,d)=>{
   const j=z<b[1][2]?0:z<b[2][2]?1:2;
   const u=clamp((z-b[j][2])/(b[j+1][2]-b[j][2]),0,1);
   const width=mix(b[j][1],b[j+1][1],u);
   const edge=mix(b[j][0],b[j+1][0],u);
   const mid=x-end*(j===0?.055*(1-u):0);
   return [mix(mid,edge,(y/width)**2)+end*d,y,z];
  };
  const panel=(u,v,z,h,d,m,slope=0)=>B.quad(point(u,z,d),point(v,z+slope,d),point(v,z+h+slope,d),point(u,z+h,d),m,n);
  const shape=(pts,d,m,side=1)=>B.plate(pts.map(([y,z])=>point(side*y,z,d)),m,n);
  const z=S.plateZ;
  // Registration plates remain planar so every glyph stays aligned.
  for(const [w,lo,h,d,m] of [[.275,-.014,.132,.003,M.seal],[.259,-.009,.116,.006,M.plate],[.252,0,.100,.008,M.seal]])
   B.quad([x+end*d,-w,z+lo],[x+end*d,w,z+lo],[x+end*d,w,z+lo+h],[x+end*d,-w,z+lo+h],m,n);
  const crest=(r,d,m,zc)=>B.plate(Array.from({length:10},(_,k)=>point(r*Math.cos(k*Math.PI/5),zc+r*Math.sin(k*Math.PI/5),d)),m,n);
  const zc=end<0?.692:.635;
  if(end<0){
   // Shadow line across the hatch, formed handle and reversing lights.
   panel(-.297,.297,.654,.071,.004,M.seal);
   panel(-.266,.266,.711,.009,.006,M.chrome);
   panel(-.197,.197,.575,.025,.005,M.seal);
   panel(-.226,.226,.599,.012,.006,M.chrome);
  }else{
   // Black grille and three brushed vanes between the headlamps.
   shape([[-.246,.552],[.246,.552],[.355,.704],[-.355,.704]],.004,M.seal);
   for(const [w,h] of [[.25,.574],[.277,.625],[.314,.683]])panel(-w,w,h,.010,.006,M.steel);
  }
  crest(.054,.008,M.chrome,zc);crest(.041,.010,M.badge,zc);
  panel(-.028,.028,zc-.004,.010,.012,M.chrome);
  for(const side of [-1,1]){
   const lens=(a,b,z,h,d,m,slope=0)=>panel(a*side,b*side,z,h,d,m,slope);
   if(end>0){
    // Twin recessed projectors and a hooked daytime-running strip.
    shape([[.257,.693],[.318,.563],[.575,.565],[.668,.622],[.658,.748],[.482,.738]],.006,M.seal,side);
    for(const y of [.386,.514]){
     const p=(k,r,d)=>point(side*y+r*Math.cos(k*Math.PI/4),.636+r*Math.sin(k*Math.PI/4),d);
     for(let k=0;k<8;k++){
      B.quad(p(k,.058,.008),p(k+1,.058,.008),p(k+1,.043,.011),p(k,.043,.011),M.steel,n);
      B.tri(p(k,.043,.011),p(k+1,.043,.011),p(0,0,.013),M.lamp,n);
     }
    }
    shape([[.587,.609],[.656,.63],[.65,.70],[.598,.687]],.009,M.amber,side);
    lens(.301,.66,.677,.018,.011,M.lamp,.041);
    lens(.286,.321,.646,.034,.011,M.lamp,.023);
    // Lower grille is divided at the centre to follow the bowed apron.
    shape([[0,.265],[.395,.273],[.348,.391],[0,.387]],.006,M.seal,side);
    for(const h of [.302,.346])lens(0,.361,h,.008,.008,M.vent);
    shape([[.448,.424],[.464,.316],[.615,.291],[.666,.453]],.006,M.seal,side);
    lens(.494,.609,.349,.036,.009,M.lamp,.009);
    lens(.468,.637,.409,.011,.009,M.chrome,.026);
   }else{
    // Thin wraparound light guides above an opaque smoked centre,
    // an outer turn lens, and a lower segmented red brake diffuser.
    shape([[.172,.711],[.268,.609],[.574,.587],[.683,.619],[.679,.776],[.565,.781],[.259,.738]],.006,M.seal,side);
    shape([[.197,.709],[.246,.688],[.48,.707],[.48,.741]],.011,M.red,side);
    shape([[.48,.707],[.674,.712],[.677,.758],[.569,.764],[.48,.741]],.011,M.red,side);
    shape([[.199,.705],[.246,.691],[.30,.637],[.269,.627]],.010,M.red,side);
    shape([[.269,.627],[.304,.646],[.542,.636],[.542,.603]],.009,M.red,side);
    shape([[.542,.603],[.542,.636],[.667,.646],[.671,.625],[.584,.6]],.009,M.red,side);
    lens(.638,.671,.637,.087,.010,M.red);
    lens(.30,.393,.655,.027,.011,M.lamp,.003);
    lens(.465,.636,.654,.035,.011,M.amber,.008);
    lens(.396,.62,.741,.007,.013,M.chrome,.024);
    lens(.522,.533,.593,.181,.014,M.seal);
    for(let i=0;i<3;i++)lens(.326+i*.06,.34+i*.06,.625,.023,.011,M.seal);
    lens(.121,.195,.566,.012,.006,M.plate);
    lens(.283,.291,.429,.132,.006,M.steel);
    lens(.291,.634,.43,.010,.006,M.vent,.026);
    lens(.29,.624,.56,.009,.005,M.vent,.012);
    // Rolled upper valance and lower diffuser frame the two reflectors.
    shape([[0,.288],[.365,.288],[.365,.365],[0,.353]],.009,M.seal,side);
    shape([[.364,.288],[.551,.288],[.655,.401],[.457,.392],[.364,.365]],.008,M.seal,side);
    lens(.432,.593,.343,.028,.013,M.red,.009);
    lens(0,.398,.306,.011,.009,M.steel);
    for(const cy of [.345,.58])B.plate(Array.from({length:6},(_,k)=>
     point(cy*side+.014*Math.cos(k*Math.PI/3),.486+.014*Math.sin(k*Math.PI/3),.006)),M.steel,n);
   }
   // Include a sample exactly at the corner, then sweep the tapered
   // outer lens along the actual fender profile to its trailing point.
   const wrap=(t,h)=>{
    const q=Math.max(t,0),z=end>0?.614+.114*h+.144*q-.084*h*q:.608+.153*h+.136*q-.068*h*q;
    if(t<0)return point(side*(end>0?.64:.668),z,.008);
    const sample=section(x-end*.21*t,side);
    let k=1;while(k<sample.length-1&&sample[k][2]<z)k++;
    const a=sample[k-1],b=sample[k],p=lerp(a,b,clamp((z-a[2])/(b[2]-a[2]),0,1));
    p[1]+=side*.005;
    p[0]+=end*.006*(1-q);
    return p;
   };
   const bands=end>0?[[-.06,.07,M.seal],[.07,.39,M.amber],[.39,.69,M.seal],[.69,.91,M.lamp],[.91,1,M.seal]]:
    [[-.045,.01,M.seal],[.01,.26,M.red],[.26,.34,M.seal],[.34,.55,M.amber],[.55,.64,M.seal],[.64,.96,M.red],[.96,1.06,M.seal]];
   for(const [a,b] of [[-1,0],[0,.22],[.22,.64],[.64,1]])for(const [u,v,m] of bands)
    B.quad(wrap(a,u),wrap(b,u),wrap(b,v),wrap(a,v),m,[end,side,0]);
   if(end<0){
    B.strip(point(side*.51,.833,.005),point(side*.532,.768,.005),.008,M.vent,n);
    B.strip(point(side*.534,.604,.005),point(side*.519,.577,.005),.008,M.vent,n);
   }
  }
 }
 closeLowerHull(B,sorted,section,S,arch);
 B.quad([-1.18,-.70,.34],[-1.18,.70,.34],[.63,.70,.34],[.63,-.70,.34],M.interior,[0,0,1]);
 B.box(.57,.72,-.68,.68,.77,.91,M.interior);
 for(const side of [-1,1]){
  // Sloped bolsters and tapered head restraints sit directly behind
  // the occupants. Their hip position remains fixed to the vehicle.
  const cushion=(x,z,d,w)=>[[x-d,.37*side-w,z],[x+d,.37*side-w,z],[x+d,.37*side+w,z],[x-d,.37*side+w,z]];
  const seat=(a,b)=>{
   for(let i=0;i<4;i++){const j=(i+1)%4;B.quad(a[i],a[j],b[j],b[i],M.interior);}
   B.quad(...b,M.interior);
  };
  seat(cushion(-.052,.38,.18,.177),cushion(-.052,.574,.232,.19));
  seat(cushion(-.252,.51,.067,.19),cushion(-.311,1.095,.085,.17));
  seat(cushion(-.295,1.095,.068,.118),cushion(-.287,1.245,.057,.095));
  seat(cushion(-1.006,.54,.089,.263),cushion(-1.095,1.023,.063,.21));
  mirrorShell(B,side,[.68,side*.88,.942],.530,.948,1.043,.101,.065,M.paint,detail);
  const trim=sideTrim(B,S,section,side,detail);
  for(const x of [-.15,.80])trim.seam(x,edge(x,2),.28,.012);
  // Follow the shoulder crease on the way down to the wheel arch.
  // Sampling either side of it prevents a door line cutting the metal.
  const seam=[[-1.278,edge(-1.278,2)],[-1.163,edge(-1.163,2)-.126],[-1.048,.725],[-.964,.593],[-.922,.391],[-.898,.28]];
  for(let i=1;i<seam.length;i++)
   B.strip(trim.at(...seam[i-1],.007),trim.at(...seam[i],.007),.011,M.seal,[0,side,0]);
  for(const x of [-.84,.14]){
   const h=x<0?.846:.81;
   B.strip(trim.at(x-.016,h,.006),trim.at(x+.143,h,.006),.036,M.seal,[0,side,0]);
   B.strip(trim.at(x,h+.006,.012),trim.at(x+.13,h+.006,.012),.022,M.chrome,[0,side,0]);
  }
  B.strip(pane(1.083,side*.08,.016),pane(.988,side*.656,.017),.023,M.vent,[.6,0,1]);
  // The skirts fold around the sill and follow the same stations as
  // the rocker panel, so their slim rolled trim stays continuous.
  for(let i=1;i<sorted.length;i++){
   const x=sorted[i-1],y=sorted[i];if(x<rear+arch||y>front-arch)continue;
   const foot=(x,h)=>{
    const p=section(x,side),q=lerp(p[0],p[1],h);
    q[1]+=side*.008;
    return q;
   };
   B.quad(foot(x,0),foot(y,0),foot(y,.38),foot(x,.38),M.seal,[0,side,0]);
   B.quad(foot(x,.38),foot(y,.38),foot(y,.51),foot(x,.51),M.steel,[0,side,0]);
  }
 }
 // A parcel shelf follows the rear seat. The inclined steering rim
 // passes through the driver's two grasp positions on either side.
 B.quad([-1.865,-.67,.945],[-1.865,.67,.945],[-1.089,.64,.942],[-1.089,-.64,.942],M.interior);
 const rim=(j,r)=>{
  const a=Math.PI*j/7,h=r*Math.sin(a);
  return [.38-.31*h,-S.width*.24+r*Math.cos(a),S.height-.47+.95*h];
 };
 for(let j=0;j<14;j++)B.quad(rim(j,.171),rim(j+1,.171),rim(j+1,.14),rim(j,.14),M.seal,[-1,0,.3]);
 for(const j of [0,7,10.5])B.strip(rim(j,0),rim(j,.156),.043,M.seal,[-1,0,.3]);
 B.plate(Array.from({length:8},(_,j)=>rim(j*1.75,.064)),M.interior,[-1,0,.3]);
 const column=j=>[.63,rim(j,.050)[1],rim(j,.050)[2]-.229];
 for(let j=0;j<14;j+=3.5)B.quad(rim(j,.057),rim(j+3.5,.057),column(j+3.5),column(j),M.seal);
 const parts=[B.finish(),...roadWheels(S,detail)];
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials,transparentGlass:true};
}

const plateGlyphs={
 A:"0E11111F111111",B:"1E11111E11111E",C:"0F10101010100F",D:"1E11111111111E",
 E:"1F10101E10101F",G:"0F10101711110F",I:"0E04040404040E",K:"11121418141211",
 L:"1010101010101F",M:"111B1515111111",N:"11191513111111",O:"0E11111111110E",
 P:"1E11111E101010",R:"1E11111E141211",S:"0F10100E01011E",T:"1F040404040404",
 U:"1111111111110E",W:"11111115151B11",Y:"11110A04040404",Z:"1F01020408101F",
 0:"0E11131519110E",1:"040C040404040E",2:"0E11010204081F",3:"1E01010601011E",4:"02060A121F0202",
 5:"1F10101E01011E",6:"0610181E11110E",7:"1F010204080808",8:"0E11110E11110E",9:"0E11110F01020C"};
function registrationFor(id){
 let n=2166136261;for(const ch of String(id))n=Math.imul(n^ch.charCodeAt(0),16777619);n>>>=0;
 const prefixes=["WAR","WAE","KRA","KAT","POZ","LUB","GDA","WRO","SZA","BIA","RZE","LOD","OLS","TAR","RAD","BYD","KIE","ELB"];
 return prefixes[(n>>>16)%prefixes.length]+String(n%10000).padStart(4,"0");
}
function registrationPart(S,id){
 const B=builder("registration");
 if(S.trackOnly){
  const text=String(id).replace(/^line:/,"").match(/^\d{1,2}$/)?.[0]||"1",cell=.024;
  for(const sign of [-1,1])for(const [i,ch] of [...text].entries()){
   const rows=plateGlyphs[ch].match(/../g).map(x=>parseInt(x,16));
   for(const [row,bits] of rows.entries())for(let col=0;col<5;col++)if(bits&(1<<(4-col))){
    const x=sign*(S.length/2-.075),y=-sign*((i-(text.length-1)/2)*6.4*cell+(col-2)*cell),z=2.70+(6-row)*cell,d=cell*.47;
    B.quad([x,y-d,z],[x,y+d,z],[x,y+d,z+cell*.94],[x,y-d,z+cell*.94],M.plate,[sign,0,0]);
   }
  }return B.finish();
 }
 const text=registrationFor(id),small=S.id==="126p",polo=S.id==="polonez",lada=S.id.startsWith("lada");
 for(const sign of [-1,1]){
  const z=S.registrationMount?S.plateZ:S.id==="zuk"?(sign===1?.55:.91):small?(sign===1?.276:.452):lada?.455:sign===1?(polo?.245:.266):(polo?.533:.568);
  const training=S.id==="training-car",x=S.registrationMount?sign*(S.length/2+(training?.011:.002)):small?sign*1.510:sign*(S.length/2-(lada?.007:.004)),cell=training?.0105:lada?.0063:.0072,advance=cell*6.3;
  for(const [i,ch] of [...text].entries()){const rows=plateGlyphs[ch].match(/../g).map(x=>parseInt(x,16));
   for(const [row,bits] of rows.entries())for(let col=0;col<5;col++)if(bits&(1<<(4-col))){
    const y=-sign*((i-3)*advance+(col-2)*cell),lo=z+.014+(6-row)*cell,d=cell*.46;
    B.quad([x,y-d,lo],[x,y+d,lo],[x,y+d,lo+cell*.92],[x,y-d,lo+cell*.92],M.plate,[sign,0,0]);
   }
  }
 }
 return B.finish();
}

// The measured turning diameter constrains an approximate Ackermann geometry.
function steeringFor(s=spec){const outerCenter=s.turnCircleM/2-s.tireWidth/2,radius=Math.sqrt(Math.max(.1,outerCenter**2-s.wheelbase**2))-s.frontTrack/2;return {rearAxleRadius:radius,centerAngle:Math.atan(s.wheelbase/radius),innerAngle:Math.atan(s.wheelbase/(radius-s.frontTrack/2)),outerAngle:Math.atan(s.wheelbase/(radius+s.frontTrack/2))};}

// One local-space deformation for the live view, mirrors and recovery loads.
// +X is the nose, +Y the driver's right. Tyres and cabin occupants stay rigid.
// The signed contact lever is measured in metres on the tangent to the
// collision normal. A glancing blow must not fold the far side of the car.
// Use the same bounded field as the GPU (see driving-authored-renderer.js).
function damageWeight(p,L,W,angle=0,lever=0,severity=0){
 const nx=Math.cos(angle),ny=Math.sin(angle),reach=(Math.abs(nx)*L+Math.abs(ny)*W)*.5;
 const t=Math.max(0,Math.min(1,((p[0]*nx+p[1]*ny)/Math.max(.1,reach)-.15)/.85));
 if(!t)return 0;
 const span=Math.max(.1,(Math.abs(ny)*L+Math.abs(nx)*W)*.5);
 const offset=Math.max(-span,Math.min(span,Number.isFinite(lever)?lever:0));
 const spread=Math.min(1.80,.42+span*.69+.39*severity)*(1-.52*Math.abs(offset)/span);
 const d=Math.min(1,Math.abs(-p[0]*ny+p[1]*nx-offset)/spread);
 return t*(1-.94*d*d*(3-2*d));
}
function deformBody(p,L,W,H,d){
 if(!d?.severity)return p;
 const severity=Math.max(0,Math.min(.98,d.severity)),angle=Number.isFinite(d.angle)?d.angle:0,nx=Math.cos(angle),ny=Math.sin(angle),t=damageWeight(p,L,W,angle,d.lever,severity);
 if(!t)return p;
 const weight=t*t*(3-2*t),z=p[2],height=z/H;
 // A stiff roof rail, lower sill and softer waist keep a recognisable cabin.
 const waist=Math.max(0,1-Math.abs(height-.39)*2.08),rail=Math.min(1,Math.max(0,(height-.59)*2.75));
 const crush=severity*Math.min(1.32,Math.max(.38,(Math.abs(nx)*L+Math.abs(ny)*W)*.22))*weight*(.85+.15*waist-.56*rail);
 const metal=Math.max(0,Math.min(1,(z-.26)/.24));
 const crease=Math.sin(p[0]*8+p[1]*13)+.47*Math.sin(p[0]*15-p[1]*7);
 const hood=Math.max(0,1-Math.abs(height-.54)*4.2)*Math.abs(nx);
 const ridge=Math.sin(weight*Math.PI)*(.07+.09*hood)+weight*(crease*.038+hood*severity*.17);
 const fold=metal*severity*ridge*(1-.82*rail);
 return [p[0]-nx*crush,p[1]-ny*crush,Math.max(.055,z+fold-Math.max(0,severity-.72)*weight*H*.27)];
}
function deformWheel(p,L,W,H,d){
 const q=deformBody(p,L,W,H,d);
 // Suspension yields at a hard hit. The complete tyre moves with its hub.
 const give=.36+.34*Math.min(1,(d?.severity||0)*1.25);
 return [p[0]+(q[0]-p[0])*give,p[1]+(q[1]-p[1])*give,p[2]];
}
function wheelToe(p,L,W,d){
 if(!(d?.severity>.36))return 0;
 const load=damageWeight(p,L,W,d.angle||0,d.lever,d.severity);
 return Math.sign(p[1]||1)*Math.min(.32,load*(d.severity-.36)*.64);
}
const api={spec,materials,trainingSpec,buildTrainingCar,damageWeight,deformBody,deformWheel,wheelToe,build126p,steeringFor,registrationFor,registrationPart,models:{"126p":{spec,build:build126p},"125p":{spec:spec125p,build:build125p},polonez:{spec:specPolonez,build:buildPolonez},zuk:{spec:specZuk,build:buildZuk},...Object.fromEntries(Object.entries(ladaSpecs).map(([id,spec])=>[id,{spec,build:detail=>buildLada(spec,detail)}])),...Object.fromEntries(retroProfiles.map(spec=>[spec.id,{spec,build:detail=>buildRetroRoad(spec,detail)}])),konstal105na:{spec:specKonstal,build:buildKonstal105Na}}};
if(typeof module!=="undefined"&&module.exports)module.exports=api;root.DrivingAuthoredMesh=api;
})(typeof globalThis!=="undefined"?globalThis:this);

