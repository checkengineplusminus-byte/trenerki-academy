import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const chase=new Function(html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' function draw(elapsed='))+';return chaseCamera;')();
// Independent geometric oracle: clip all six faces first to the physical near
// plane, then to the rectangular viewport. Any surviving polygon must be retained.
function intersects(c,x,y,hx,hy,z0,z1){
 const a=[[x-hx,y-hy,z0],[x+hx,y-hy,z0],[x+hx,y+hy,z0],[x-hx,y+hy,z0]],b=a.map(q=>[q[0],q[1],z1]);
 const faces=[a,b,...a.map((q,i)=>[q,a[(i+1)%4],b[(i+1)%4],b[i]])];
 return faces.some(face=>{
  let p=c.groundPolygon(face);
  for(const plane of [q=>q[0],q=>c.width-q[0],q=>q[1],q=>c.height-q[1]]){
   const prev=p;p=[];for(let i=0;i<prev.length;i++){const u=prev[i],v=prev[(i+1)%prev.length],du=plane(u),dv=plane(v);if(du>=0)p.push(u);if((du>=0)!==(dv>=0)){const k=du/(du-dv);p.push([u[0]+(v[0]-u[0])*k,u[1]+(v[1]-u[1])*k]);}}
  }return p.length>=3;
 });
}
const totals={};
for(const [kind,hx,hy,H] of [['person',.45,.45,1.8],['car',2.5,1.05,1.6],['building',7,5,11],['spire',5,5,25]]){
 let seen=0,oldNear=0,rejected=0,tests=0;
 for(const [w,h] of [[390,700],[1280,760],[844,390]])for(const yaw of [0,.8,1.7,2.8]){
  const c=chase(0,0,yaw,w,h,4,{length:4,width:1.8,height:1.5},1,w<900);
  for(let d=-9;d<=100;d+=2)for(let v=-55;v<=55;v+=2){
   const x=c.eye.x+Math.cos(yaw)*d-Math.sin(yaw)*v,y=c.eye.y+Math.sin(yaw)*d+Math.cos(yaw)*v,accepted=c.boundsVisible(x,y,hx,hy,0,H);
   tests++;if(!accepted)rejected++;if(!intersects(c,x,y,hx,hy,0,H))continue;
   seen++;if(c.viewDepth(x,y)<c.near)oldNear++;
   assert.ok(accepted,JSON.stringify({kind,w,h,yaw,d,v}));
  }
  assert.equal(c.boundsVisible(c.eye.x-1000*Math.cos(yaw),c.eye.y-1000*Math.sin(yaw),1,1,0,2),false,'reject fully behind the camera');
  assert.equal(c.boundsVisible(c.eye.x+1000*Math.sin(yaw),c.eye.y-1000*Math.cos(yaw),1,1,0,2),false,'reject fully outside the lateral plane');
  for(const [dx,dy,expected] of [[-3,-3,[1,2]],[3,-3,[2,3]],[3,3,[0,3]],[-3,3,[0,1]]]){
   const x=c.eye.x+dx-1,y=c.eye.y+dy-1;
   assert.deepEqual(c.boxWallOrder(x,y,2,2).sort((a,b)=>a-b),expected,'physical facing sides');
  }
 }
 assert.ok(seen>1000&&oldNear>0&&rejected>1000,kind+' must cover visible, old false-negative, and rejected volumes');
 totals[kind]={tests,seen,oldNear,rejected};
}
assert.ok(html.includes('if(!visiblePedestrian(p)||')&&html.includes('queueObject(p.x,p.y,()=>paintCitizen3D'),'pedestrians use bounded queue');
assert.ok(html.includes('if(visibleVehicle(n,p)||')&&html.includes('if(!visibleBuilding(b))continue;if(oblique)queueObject'),'vehicles and buildings use bounded queue');
console.log('PASS complete model frustum regression '+JSON.stringify(totals));

 
// Generic/Canvas fallback: occupants must not be painted onto the rear window
// or duplicated onto the passenger-side window if the passenger seat is empty.
const windowCode=html.slice(html.indexOf('   function windowPeople('),html.indexOf('   function addRider('));
const paintWindow=new Function('side','front','occupied','passengerHash',`
 let faces=0;
 const oblique=true,sc=12,camera={eye:{x:front?10:-10,y:side<0?-10:10}},x=0,y=0,c=1,s=0,yaw=0,
 actor={id:'qa',steering:0},player=false,g={steering:0},ambient=1,
 citizenHash=()=>passengerHash,citizenProfile=()=>({n:1,cloth:'#112233',skin:'#ccbbaa',hair:'#332211'}),
 shade=col=>col,face=()=>{faces++;};
 `+windowCode+`
 windowPeople((u,v)=>[u,v,1],side,0,1,front);
 return faces;
 `);
assert.equal(paintWindow(0,false,true,1),0,'no driver/passenger decal on rear glass');
assert.equal(paintWindow(0,true,false,1),0,'no occupants in parked/empty car');
assert.ok(paintWindow(0,true,true,0)>0,'driver stays visible through windshield');
assert.ok(paintWindow(0,true,true,1)>paintWindow(0,true,true,0),'front passenger only when present');
assert.ok(paintWindow(-1,true,true,0)>0,'driver stays visible on left');
assert.equal(paintWindow(1,true,true,0),0,'empty right seat must not duplicate the driver');
assert.ok(paintWindow(1,true,true,1)>0,'occupied right seat');
console.log('PASS seven fallback cabin visibility cases');

 // Roof edges intersecting the near plane must agree with independently clipped
 // world-space endpoints, and fully hidden lines must not be drawn.
 let roofCases=0;
 for(const [w,h] of [[390,700],[1280,760],[844,390]])for(const yaw of [0,.8,1.7,2.8]){
  const c=chase(0,0,yaw,w,h,4,{length:4,width:1.8,height:1.5},1,w<900);
  const point=(d,v,z)=>[c.eye.x+Math.cos(yaw)*d-Math.sin(yaw)*v,c.eye.y+Math.sin(yaw)*d+Math.cos(yaw)*v,z];
  for(const z of [3,6,10])for(const v of [-5,0,5]){
   const a=point(-15,v,z),b=point(30,v+2,z+1);
   const da=c.viewDepth(...a),db=c.viewDepth(...b);
   assert.ok(da<c.near&&db>c.near);
   const t=(c.near-da)/(db-da),p=a.map((x,i)=>x+(b[i]-x)*t);
   const edge=c.groundSegment(a,b),expected=[c.project(...p),c.project(...b)];
   for(let i=0;i<2;i++)for(let k=0;k<2;k++)assert.ok(Math.abs(edge[i][k]-expected[i][k])<1e-6);
   assert.equal(c.groundSegment(a,point(-20,v,z)),null);
   assert.deepEqual(c.groundSegment(b,point(40,v,z)),[c.project(...b),c.project(...point(40,v,z))]);
   roofCases+=3;
  }
 }
 console.log('PASS roof segment clipping: '+roofCases+' cases');


// Independent camera-local polygon oracle. Keep all accepted vertices and
// insert the same near-plane intersections in the original winding order.
// Includes flat road ribbons, vertical facade panels and sloped roof faces.
{
 let seed=1337,faces=0,visible=0,clipped=0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const [w,h] of [[390,700],[1280,760],[844,390]])for(const yaw of [0,.8,1.7,2.8]){
  const c=chase(50000,50000,yaw,w,h,4,{length:4,width:1.8,height:1.5},1,w<900);
  const f=Math.cos(yaw),s=Math.sin(yaw),focal=Math.max(w*.58,h*.86),sin=c.depthSin,cos=c.depthCos;
  function oracle(points){
   if(points.length<3)return [];
   const v=points.map(q=>{const dx=q[0]-c.eye.x,dy=q[1]-c.eye.y,forward=dx*f+dy*s,z=(q[2]||0)-c.eye.z;return [-dx*s+dy*f,forward*sin+z*cos,forward*cos-z*sin];});
   const out=[];
   for(let i=0;i<v.length;i++){
    const p=v[i],q=v[(i+1)%v.length],av=p[2]-c.near,bv=q[2]-c.near;
    if(av>=0)out.push(p);
    if((av>=0)!==(bv>=0)){const t=av/(av-bv);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,c.near]);}
   }
   return out.map(p=>[w*.5+focal*p[0]/Math.max(c.near,p[2]),h*.5-focal*p[1]/Math.max(c.near,p[2])]);
  }
  assert.deepEqual(c.groundPolygon([]),[]);
  for(let k=0;k<2500;k++){
   const x=c.eye.x+(rand()-.4)*120,y=c.eye.y+(rand()-.5)*120,z=rand()*18,L=rand()*14+.05,H=rand()*10+.05;
   const q=k%3===0?[[x,y,z],[x+L,y,z],[x+L,y,z+H],[x,y,z+H]]:k%3===1?[[x,y],[x+L,y],[x+L,y+H],[x,y+H]]:[[x,y,z],[x+L,y+H,z],[x,y+H,z+H]];
   const p=c.groundPolygon(q);
   assert.deepEqual(p,oracle(q),'exact projected vertices and winding');
   faces++;if(p.length)visible++;if(p.length&&q.some(v=>c.viewDepth(...v)<c.near))clipped++;
  }
 }
 assert.equal(faces,30000);assert.ok(visible>10000&&clipped>1000);
 console.log('PASS exact main camera polygon clipping '+JSON.stringify({faces,visible,clipped}));
}


// Human and recovery meshes: preserve world-space clipping, reciprocal depth,
// winding, and occluder identity against the original independent algorithm.
{
 const start=html.indexOf(' function citizenProjectedFaces('),end=html.indexOf(' function citizenRaster(',start);
 assert.ok(start>=0&&end>start);
 const project=new Function(html.slice(start,end)+';return citizenProjectedFaces;')();
 function reference(faces,camera){
  const depth=camera.viewDepth||camera.depth,near=(camera.near??.35)+.00001,out=[];
  if(typeof depth!=="function")return out;
  for(const face of faces){
   const verts=face.points.map(q=>({q,d:depth(...q)})),clipped=[];if(verts.some(v=>!Number.isFinite(v.d)))continue;
   for(let i=0;i<verts.length;i++){const a=verts[i],b=verts[(i+1)%verts.length];if(a.d>=near)clipped.push(a);
    if((a.d>=near)!==(b.d>=near)){const t=(near-a.d)/(b.d-a.d);clipped.push({q:a.q.map((v,k)=>v+(b.q[k]-v)*t),d:near});}}
   if(clipped.length<3)continue;
   const points=clipped.map(v=>{const p=camera.project(...v.q);return p&&p.every(Number.isFinite)?[p[0],p[1],1/v.d]:null;});
   if(points.every(Boolean))out.push({points,color:face.color,...(face.occluder?{occluder:true}:{})});
  }return out;
 }
 let seed=1984,count=0,visible=0,clipped=0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const [w,h] of [[390,700],[1280,720],[844,390]])for(const yaw of [0,.8,1.7,2.8]){
  const c=chase(50000,50000,yaw,w,h,4,{length:4,width:1.8,height:1.5},1,w<900),faces=[];
  for(let k=0;k<2500;k++){
   const x=c.eye.x+(rand()-.4)*25,y=c.eye.y+(rand()-.5)*25,z=rand()*2,L=rand()*2+.05,H=rand()*2+.05;
   const points=k%3===0?[[x,y,z],[x+L,y,z],[x+L,y,z+H],[x,y,z+H]]:k%3===1?[[x,y,z],[x+L,y+H,z],[x,y+H,z+H]]:[[x,y,z],[x+L,y,z],[x+L,y+H,z],[x,y+H,z]];
   faces.push({points,color:'#8a7c69',occluder:k%7===0});
  }
  const expected=reference(faces,c);
  assert.deepEqual(project(faces,c),expected,'exact citizen and recovery projection with depth');
  count+=faces.length;visible+=expected.length;
  clipped+=faces.filter(f=>f.points.some(p=>c.viewDepth(...p)<c.near)&&f.points.some(p=>c.viewDepth(...p)>=c.near)).length;
 }
 const malformed=[{points:[],color:'#ffffff'},{points:[[NaN,1,0],[1,2,3],[2,3,4]],color:'#ff0000'},{points:[[.1,0,0],[1,1,0]],color:'#ff0000'}];
 const simple={near:.35,depth:x=>x,project:(x,y,z)=>[y/x,z/x]};
 assert.deepEqual(project(malformed,simple),reference(malformed,simple));
 assert.deepEqual(project(malformed,{}),[]);
 assert.equal(count,30000);assert.ok(visible>10000&&clipped>1000);
 console.log('PASS exact citizen/recovery depth projection '+JSON.stringify({count,visible,clipped}));
}


// The actual authored GPU renderer must retain precisely the old uniform
// values, including invalid/default colors and identity-derived clothing.
{
 const meshSource=readFileSync(new URL('../public/academy/driving-authored-mesh.js',import.meta.url),'utf8');
 const renderer=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
 const root={};new Function('globalThis',meshSource)(root);
 const anchor='root.DrivingAuthoredRenderer={status,draw,projection,wheelRoll};';
 assert.equal(renderer.split(anchor).length,2);
 new Function('globalThis',renderer.replace(anchor,'root.DrivingAuthoredRenderer={vehiclePalette,vehicleGloss,gpuPaletteCache,GPU_PALETTE_LIMIT};'))(root);
 const {vehiclePalette,vehicleGloss,gpuPaletteCache,GPU_PALETTE_LIMIT}=root.DrivingAuthoredRenderer,Mesh=root.DrivingAuthoredMesh;
 const rgb=h=>{const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
 function reference(color,person){
  const skin=["#d2a181","#be8c6e","#e0b49a","#a97c60"][person%4],hair=["#47382c","#696059","#886543","#302f2a"][(person>>>4)%4],coat=["#777961","#806147","#4a5c75","#75464a","#a29886"][(person>>>8)%5];
  return Mesh.materials.flatMap(([key,hex])=>rgb(key==="paint"&&/^#[0-9a-f]{6}$/i.test(color||"")?color:hex)).concat(...[skin,hair,coat,"#ded9d1",["#494235","#324c59","#575d43","#292a29"][(person>>>10)%4],"#986359",["#a97c60","#94674e","#b18b71","#805c45"][person%4]].map(rgb));
 }
 let count=0;
 for(let i=0;i<400;i++){
  const person=Math.imul(i+1,2654435761)>>>0;
  for(const color of [undefined,"invalid","#123abc","#AABBCC","#000000","#ffffff"]){
   const p=vehiclePalette(color,person);
   assert.deepEqual(p,reference(color,person),'exact GPU material uniform values');
   assert.equal(vehiclePalette(color,person),p,'repeat paint and person palette reuse');
   assert.ok(gpuPaletteCache.size<=GPU_PALETTE_LIMIT);count++;
  }
 }
 assert.equal(gpuPaletteCache.size,GPU_PALETTE_LIMIT);
 assert.ok(GPU_PALETTE_LIMIT<=256);
 const first=vehiclePalette('#112233',123);
 for(let i=0;i<=GPU_PALETTE_LIMIT;i++)vehiclePalette('#'+i.toString(16).padStart(6,'0'),123);
 assert.notEqual(vehiclePalette('#112233',123),first,'bounded FIFO evicts old palettes');
 assert.deepEqual(vehiclePalette('#112233',123),first,'eviction never changes colors');
 assert.deepEqual(vehicleGloss(),Mesh.materials.map(v=>v[2]).concat([.12,.06,.08,.15,.20,.08,.08]));
 assert.equal(vehicleGloss(),vehicleGloss());
 console.log('PASS exact authored GPU uniforms: '+count+' palettes, bounded '+GPU_PALETTE_LIMIT+' entries');
}


 // Shared local vertices must preserve the complete articulated mesh, color
 // and painter order, including riders, fallen people and prams. Compare the
 // real generator with a per-face reference, not a simplified test mesh.
 {
  const engine=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
  const gait=engine.slice(engine.indexOf('function gaitFoot('),engine.indexOf('function pedestrianPose('));
  const E=new Function('const mod=(a,b)=>((a%b)+b)%b,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));'+gait+';return {gaitFoot,gaitJoint,roads:[],crossings:[]};')();
  const profile=html.slice(html.indexOf('function citizenHash(id)'),html.indexOf(' // Rendering-only blend: stable appearance'));
  const bicycle=html.slice(html.indexOf('function bicyclePedal('),html.indexOf('  // Every renderer uses the same left/right state',html.indexOf('function bicyclePedal(')));
  const source=html.slice(html.indexOf(' function citizenMesh('),html.indexOf(' function citizenProjectedFaces('));
  // Both variants use the same leg/hem intersections. Replace only
  // the transform and depth cache, leaving local geometry intact.
  const from=source.indexOf('const points=new Array(q.length);let total=0;',source.indexOf('const emit=(q,color,k=1)=>'));
  const to=source.indexOf('  const facets=',from);
  assert.ok(from>=0&&to>from);
  const oldEmit=`const points=q.map(world);if(points.some(v=>!v.every(Number.isFinite)))return;
   const ds=points.map(v=>depth(...v)),d=ds.reduce((s,v)=>s+(Number.isFinite(v)?v:0),0)/points.length;faces.push({points,color:shade(color,ambient*k),d});};\n`;
  let legacy=source.slice(0,from)+oldEmit+source.slice(to);
  for(const [next,old] of [
   ['add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]','add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k)'],
   ['delta=[b[0]-a[0],b[1]-a[1],b[2]-a[2]]','delta=b.map((x,i)=>x-a[i])'],
   ['delta=(a,b)=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]],dot=(a,b)=>((0+a[0]*b[0])+a[1]*b[1])+a[2]*b[2]','delta=(a,b)=>b.map((v,i)=>v-a[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0)'],
   ['const lerp=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];','const lerp=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f);']
  ]){assert.equal(legacy.split(next).length,2);legacy=legacy.replace(next,old);}
  const load=code=>new Function('E',profile+'\n'+bicycle+'\n'+code+'\nreturn citizenMesh;')(E);
  const current=load(source),reference=load(legacy),actors=[];
  for(let i=0;i<24;i++)actors.push({id:'person-'+i,x:50000+i,y:50000-i,a:i*.23,role:['adult','mother','child','elder','service','teen','drunk','woman'][i%8],walking:i%3!==0,v:1.15,walkDistance:i*.7,seated:i%7===0,work:i%8===4?'rake':false,helmet:i%9===0,falling:i%11===0,fallElapsed:.33});
  actors.push({id:'rider',x:10,y:20,a:.4,riding:'cycle',seat:[0,0,.8],bar:[.6,0,1.15],pedal:.3,v:4},{id:'motorcycle',x:10,y:20,a:.7,riding:'motorcycle',seat:[0,0,.8],bar:[.6,0,1.15],v:7});
  function capture(fn,p,scale){
   const out=[];let calls=0;
   fn(p,123.4,scale,(x,y,z)=>{calls++;return x*.8+y*.23+z*.19;},(points,color)=>out.push([points,color]),(c,k)=>c+':'+k,.87);
   return {out:JSON.stringify(out),calls};
  }
  let count=0,before=0,after=0;
  for(const actor of actors)for(const scale of [3,5,12,28]){
   const a=capture(reference,actor,scale),b=capture(current,actor,scale);
   assert.equal(b.out,a.out,'exact faces and painter order '+actor.id+' at '+scale);
   assert.ok(b.calls<a.calls,'shared vertices must reduce depth calls');
   before+=a.calls;after+=b.calls;count++;
  }
  assert.equal(count,104);assert.ok(after<before*.75,'meaningful reduction in depth evaluations');
  console.log('PASS shared articulated vertices '+JSON.stringify({count,before,after}));
 }


 // Real shared-index mesh topology, including near-plane clipping and
 // occluders. Projection reuse must never leak across camera passes.
 {
  const start=html.indexOf(' function citizenProjectedFaces('),end=html.indexOf(' function citizenRaster(',start);
  assert.ok(start>=0&&end>start);
  const project=new Function(html.slice(start,end)+';return citizenProjectedFaces;')();
  const faces=[];
  const vertices=Array.from({length:21},(_,i)=>Array.from({length:17},(_,j)=>[.25+i*.1,j*.13-.9,.15+Math.sin(i*.3+j*.1)*.25]));
  for(let i=0;i<20;i++)for(let j=0;j<16;j++){
   const [a,b,c,d]=[vertices[i][j],vertices[i+1][j],vertices[i+1][j+1],vertices[i][j+1]];
   faces.push({points:[a,b,c],color:'#aabbcc',occluder:i%3===0},{points:[a,c,d],color:'#123456'});
  }
  let dCalls=0,pCalls=0;
  const camera={near:.35,viewDepth:(x,y,z)=>{dCalls++;return x;},project:(x,y,z)=>{pCalls++;return [390+y*400/x,350-z*400/x];}};
  const detached=faces.map(f=>({...f,points:f.points.map(v=>v.slice())}));
  const expected=project(detached,camera),before=[dCalls,pCalls];
  dCalls=pCalls=0;const actual=project(faces,camera),after=[dCalls,pCalls];
  assert.deepEqual(actual,expected,'shared references cannot change projection, clipping or winding');
  assert.ok(after[0]<before[0]*.25&&after[1]<before[1]*.35,'shared vertices eliminate duplicate camera calculations');
  const shifted={...camera,project:(x,y,z)=>[500+y*400/x,320-z*400/x]};
  const second=project(faces,shifted);
  assert.deepEqual(second,project(detached,shifted));
  assert.notDeepEqual(second,actual,'camera change must never reuse previous frame');
  vertices[5][5][2]+=1;
  assert.notDeepEqual(project(faces,camera),actual,'world-space updates must take effect on a new pass');
  console.log('PASS shared camera projection '+JSON.stringify({faces:faces.length,depth:[before[0],after[0]],projection:[before[1],after[1]]}));
 }


 // Independent reference from the pre-optimization rasterizer. The
 // depth-only occluders, shared vertices, clipped triangles, and pixel edge
 // tolerances must produce exactly identical buffers (including invisible depth).
 {
   function referenceRaster(faces,rect,w,h,pixels,zbuf){
  pixels.fill(0);zbuf.fill(-Infinity);const sx=w/rect.w,sy=h/rect.h;
  for(const face of faces){
   if(!/^#[0-9a-f]{6}$/i.test(face.color))continue;
   const c=parseInt(face.color.slice(1),16),rgb=[c>>16&255,c>>8&255,c&255],q=face.points.map(p=>[(p[0]-rect.x)*sx,(p[1]-rect.y)*sy,p[2]]);
   for(let i=1;i<q.length-1;i++){const a=q[0],b=q[i],d=q[i+1],bx=b[0]-a[0],by=b[1]-a[1],dx=d[0]-a[0],dy=d[1]-a[1],det=bx*dy-by*dx;if(Math.abs(det)<1e-8)continue;
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],d[0]))),x1=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],d[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],d[1]))),y1=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],d[1])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const X=x+.5-a[0],Y=y+.5-a[1],u=(X*dy-Y*dx)/det,v=(bx*Y-by*X)/det;if(u<-.00001||v<-.00001||u+v>1.00001)continue;
     const z=a[2]+u*(b[2]-a[2])+v*(d[2]-a[2]),j=y*w+x;if(z<=zbuf[j])continue;zbuf[j]=z;if(face.occluder)continue;const k=j*4;pixels[k]=rgb[0];pixels[k+1]=rgb[1];pixels[k+2]=rgb[2];pixels[k+3]=255;}}
  }
 }

  const start=html.indexOf(' function citizenRaster('),end=html.indexOf(' let citizenSurface=',start);
  assert.ok(start>=0&&end>start);
  const raster=new Function(html.slice(start,end)+';return citizenRaster;')();
  let seed=82317,checkedPixels=0,checkedFaces=0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let k=0;k<18;k++){
   const w=[32,64,112,160,240,320][k%6],h=[48,72,112,180,240,240][k%6],rect={x:17,y:32,w:w*1.4,h:h*.85};
   const points=Array.from({length:160},()=>[rect.x+(rand()*1.5-.25)*rect.w,rect.y+(rand()*1.5-.25)*rect.h,.001+rand()*.8]),faces=[];
   for(let i=0;i<150;i++){
    const p=points[i],size=1+rand()*(i%9===0?120:14),q=[p[0]+size,p[1]+rand()*size,p[2]+rand()*.01],r=[p[0]+rand()*size,p[1]+size,p[2]-rand()*.01];
    faces.push({points:[p,q,r],color:i%19===0?'bad':'#'+((i*58971)&0xffffff).toString(16).padStart(6,'0'),occluder:i%7===0});
    if(i%3===0)faces.push({points:[p,r,points[(i+1)%160],q],color:'#aabbcc',occluder:i%11===0});
   }
   // Coincident edge and degenerate triangle exercise original tolerance.
   const a=[rect.x,rect.y,.5],b=[rect.x+rect.w,rect.y,.5],c=[rect.x,rect.y+rect.h,.5];
   faces.push({points:[a,b,c],color:'#ffeeaa'},{points:[a,c,b],color:'#112233'},{points:[a,a,a],color:'#ffffff'});
   function capture(fn){const pix=new Uint8ClampedArray(w*h*4),z=new Float32Array(w*h);fn(faces,rect,w,h,pix,z);return {pix,z};}
   const expected=capture(referenceRaster),actual=capture(raster);
   assert.deepEqual(actual.pix,expected.pix,'exact RGBA');
   assert.deepEqual(actual.z,expected.z,'exact Float32 depth, including occluders');
   checkedPixels+=w*h;checkedFaces+=faces.length;
  }
  console.log('PASS pixel-exact shared citizen raster '+JSON.stringify({checkedPixels,checkedFaces}));
 }

 // Exact per-camera occluder geometry and projection; no cache across changed poses.
 {
  const start=html.indexOf(' function citizenProjectedFaces('),end=html.indexOf(' function citizenRaster(',start);
  const from=html.indexOf(' function citizenOccluderFaces('),to=html.indexOf(' function paintCitizen3D(',from);
  assert.ok(start>=0&&end>start&&from>=0&&to>from);
  const original=` function citizenOccluderFaces(p,bodies,camera){
  const out=[],depth=camera.viewDepth||camera.depth;
  if(!depth)return out;
  for(const b of bodies||[]){
   if(!Number.isFinite(b.height)||b.height<.55||Math.hypot(p.x-b.x,p.y-b.y)>Math.hypot(b.length,b.width)/2+13)continue;
   const c=Math.cos(b.a),s=Math.sin(b.a),vehicle=b.occluderKind==="vehicle",base=b.towZ||0;
   // Conservative inner solids for vehicles, exact rectangular wall volumes for buildings.
   const L=b.length*(vehicle?.88:1),W=b.width*(vehicle?.90:1),H=b.height*(vehicle?.56:1);
   const box=(length,width,lo,hi)=>{
    const pt=(u,v,z)=>[b.x+c*u-s*v,b.y+s*u+c*v,z],l=length/2,w=width/2;
    const a=[pt(-l,-w,lo),pt(l,-w,lo),pt(l,w,lo),pt(-l,w,lo)],t=[pt(-l,-w,hi),pt(l,-w,hi),pt(l,w,hi),pt(-l,w,hi)];
    for(let i=0;i<4;i++){const j=(i+1)%4;out.push({points:[a[i],a[j],t[j],t[i]],color:"#000000",occluder:true});}
    out.push({points:t,color:"#000000",occluder:true});
   };
   box(L,W,base,base+H);
   if(vehicle&&b.height>1.05&&b.length<6.2)box(L*.52,W*.91,base+H,base+b.height*.94);
  }return out;
 }`;
  const load=s=>new Function(html.slice(start,end)+s+';return {citizenOccluderFaces,citizenProjectedFaces};')();
  const reference=load(original),current=load(html.slice(from,to));
  const bodies=Array.from({length:36},(_,i)=>({x:.5+(i%9)*3.1,y:(Math.floor(i/9)-1.5)*4.8,a:i*.39,length:i%3?4.5:8.2,width:i%3?1.9:5,height:i%3?1.65:4.4,towZ:i%13===0?.7:0,occluderKind:i%3?'vehicle':'building'}));
  const people=Array.from({length:40},(_,i)=>({x:2+(i%10)*1.6,y:(Math.floor(i/10)-1.5)*1.7}));
  let count=0,oldCalls=0,newCalls=0;
  for(const shift of [0,5,13]){
   let dc=0,pc=0;
   const c={near:.35,viewDepth:(x,y,z)=>{dc++;return x-shift;},project:(x,y,z)=>{pc++;return [390+y*280/(x-shift),250-z*280/(x-shift)];}};
   const cache=new WeakMap();
   for(const p of people){
    dc=pc=0;const raw=reference.citizenOccluderFaces(p,bodies,c),expected=reference.citizenProjectedFaces(raw,c);oldCalls+=dc+pc;
    dc=pc=0;const projected=[],actual=current.citizenOccluderFaces(p,bodies,c,cache,projected);newCalls+=dc+pc;
    assert.deepEqual(actual,raw,'exact raw occluder geometry and face order');
    assert.deepEqual(projected,expected,'exact projected depth and face order');count++;
   }
   bodies[0].x+=.4;bodies[0].a+=.2;
  }
  assert.equal(count,120);assert.ok(newCalls<oldCalls*.4,'camera pass eliminates repeated body projection');
  console.log('PASS shared per-camera occluder projection '+JSON.stringify({count,oldCalls,newCalls}));
 }
