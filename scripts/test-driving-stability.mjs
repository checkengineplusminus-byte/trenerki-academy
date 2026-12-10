
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const html=read('driving-world.html'),E=new Function(read('driving-world-engine.js')+'\nreturn worldEngine({population:false});')(),root={};
new Function('globalThis',read('driving-authored-mesh.js'))(root);
let low=0,traffic=0,models=0,ruralCases=0;
for(const [id,entry] of Object.entries(root.DrivingAuthoredMesh.models)){
 const old=entry.build('low'),light=entry.build('traffic'),tri=m=>m.parts.reduce((n,p)=>n+p.vertices.length/21,0);
 assert.ok(light.parts.every(p=>p.vertices.every(Number.isFinite)),id);
 assert.ok(tri(light)<=tri(old)&&tri(light)>0,id);
 assert.equal(light.parts.filter(p=>p.wheel).length,old.parts.filter(p=>p.wheel).length,id+' wheel count');
 low+=tri(old);traffic+=tri(light);models++;
}
assert.ok(traffic<low*.75);
for(const r of E.roads.filter(r=>E.roadsideProfile(r)?.village)){
 const f=E.roadsideProfile(r);
 for(const t of [0,9,18,27,36,45,54,63,72,81]){
  const g={...E.lane(r,1,(f.start+f.end)/2,0),worldT:t};
  for(const p of E.walkersNear(g,150,true).filter(p=>p.road===r.id&&p.onShoulder)){
   const q=E.projection(r,p.x,p.y);assert.ok(q.side*p.dir<0&&Math.abs(q.side)>r.width/2&&!p.crossing,'walker on road '+r.id);ruralCases++;
  }
 }
}
assert.ok(ruralCases>100);
assert.ok(html.includes('displayCtx.drawImage(frameCanvas,0,0,canvas.width,canvas.height)'),'atomic completed frame');
assert.ok(html.includes('mapTouchSource==="native"'),'actual active input source');
assert.ok(html.includes('g.worldT*1000:Date.now()'),'one world clock');
assert.ok(html.includes('visibleBuilding(b)'),'bounds-based building visibility');
console.log(JSON.stringify({models,lowTriangles:low,trafficTriangles:traffic,reduction:1-traffic/low,ruralCases}));

const mirrorKeySource=html.slice(html.indexOf(' function mirrorActorsKey('),html.indexOf(' function drawMirrors('));
const mirrorKey=new Function('E',mirrorKeySource+'\nreturn mirrorActorsKey;')(E);
let mirrorCases=0;
for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const width of [1.65,1.95,2.55]){
 const pose={x:100,y:100,a},at=(u,v)=>({x:pose.x+u*Math.cos(a)-v*Math.sin(a),y:pose.y+u*Math.sin(a)+v*Math.cos(a),a});
 const left={n:{id:'left',kind:'car',model:'polonez',color:'#ff00ff'},p:at(-1,-4.5)},right={n:{id:'right',kind:'car',model:'polonez',color:'#00ffff'},p:at(-1,4.5)};
 const first=mirrorKey(pose,[left,right],width);assert.ok(first.includes('left')&&first.includes('right'));
 assert.equal(first,mirrorKey(pose,[right,left],width),'actor order does not force redraw');
 assert.equal(first,mirrorKey(pose,[{...left,p:at(-1.05,-4.5)},right],width),'small motion remains throttled');
 assert.notEqual(first,mirrorKey(pose,[{...left,n:{...left.n,color:'#e9d347'}},right],width),'visible color invalidates immediately');
 assert.equal(mirrorKey(pose,[{...left,p:at(18,-4.5)},{...right,p:at(18,4.5)}],width),'','front-only actors cannot retain stale mirror frame');
 mirrorCases+=5;
}
console.log('PASS mirror redraw invalidation: '+mirrorCases+' cases');

 // Independent original five-plane reference: compare every vertex and
 // its order, including near-plane, side-plane and off-screen geometry.
 function referenceMirrorPolygon(pose,side,vehicleWidth,w,h,points){
  const origin=E.orientedPoint(pose.x,pose.y,pose.a,.8,side*(vehicleWidth/2+.12));
  const heading=pose.a+Math.PI-side*(side<0?.65:.63),c=Math.cos(heading),s=Math.sin(heading),tan=Math.tan(side<0?.62:.66),focal=w/(2*tan),near=.35,horizon=h*.31,eye=1.25;
  let out=points.map(([x,y,z=0])=>{const dx=x-origin.x,dy=y-origin.y;return {right:-dx*s+dy*c,depth:dx*c+dy*s,z};});
  for(const distance of [p=>p.depth-near,p=>p.depth*tan-p.right,p=>p.depth*tan+p.right,p=>horizon*p.depth+(eye-p.z)*focal,p=>(h-horizon)*p.depth-(eye-p.z)*focal]){
   const input=out;out=[];if(!input.length)break;
   for(let i=0;i<input.length;i++){
    const a=input[i],b=input[(i+1)%input.length],da=distance(a),db=distance(b);
    if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({right:a.right+(b.right-a.right)*t,depth:a.depth+(b.depth-a.depth)*t,z:a.z+(b.z-a.z)*t});}
   }
  }
  return out.map(p=>[w/2-p.right*focal/p.depth,horizon+(eye-p.z)*focal/p.depth]);
 }
 {
  let seed=377,faces=0,visible=0,rejected=0,changedCount=0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(const side of [-1,1])for(const a of [0,.37,1.57,3.14,5.2])for(const [w,h] of [[94,42],[180,80],[280,120]]){
   const pose={x:50000,y:50000,a},width=1.85,view=E.sideMirror(pose,side,width,w,h);
   for(let i=0;i<600;i++){
    const x=pose.x+rand()*200-100,y=pose.y+rand()*200-100,z=rand()*5-1,size=.05+rand()*35;
    const poly=[[x,y,z],[x+size,y,z],[x+size,y+size,z+size*.1],[x,y+size,z+size*.1]];
    const expected=referenceMirrorPolygon(pose,side,width,w,h,poly),actual=view.polygon(poly);
    assert.deepEqual(actual,expected,'clipping cannot change reflected geometry or vertex order');
    faces++;if(actual.length){visible++;if(actual.length!==poly.length)changedCount++;}else rejected++;
   }
   const at=(d,r,z)=>[view.origin.x+Math.cos(view.heading)*d-Math.sin(view.heading)*r,view.origin.y+Math.sin(view.heading)*d+Math.cos(view.heading)*r,z];
   const nearFace=[at(.1,-.2,1),at(2,-.2,1),at(2,.2,1.4),at(.1,.2,1.4)];
   assert.deepEqual(view.polygon(nearFace),referenceMirrorPolygon(pose,side,width,w,h,nearFace));
   assert.ok(view.polygon(nearFace).length>=3,'near plane must preserve visible geometry');
  }
  assert.equal(faces,18000);assert.ok(visible>4000&&rejected>12000&&changedCount>500);
  console.log('PASS exact mirror clipping equivalence '+JSON.stringify({faces,visible,rejected,changedCount,nearPlaneCases:30}));
 }



assert.ok(html.includes('draw(elapsed||1/60);if(canvas.width!==frameCanvas.width)canvas.width=frameCanvas.width;if(canvas.height!==frameCanvas.height)canvas.height=frameCanvas.height;displayCtx.setTransform'),'resize only after complete frame');
const chase=new Function(html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' function draw(elapsed='))+'\nreturn chaseCamera;')();
function exerciseRaster(source){
 let uploads=0,copies=0,draws=0,images=[];
 const doc={createElement(){const c={width:1,height:1,addEventListener(){},getContext(k){if(k==='webgl2')return null;return {createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(img){uploads++;c.image=img.data.slice();},drawImage(s){copies++;c.image=s.image.slice();}};}};return c;}};
 const R=new Function('document','globalThis',source+';return globalThis.DrivingAuthoredRenderer;')(doc,{DrivingAuthoredMesh:root.DrivingAuthoredMesh});
 const S=root.DrivingAuthoredMesh.models['126p'].spec,camera=chase(0,0,0,1280,760,1,S,0,false),env={ctx:{drawImage(s){draws++;images.push(s.image.slice());}},camera,P:camera.project,oblique:true,ambient:.8,yaw:0,sunlight:{level:1},weather:{rain:0},quality:0},actor={site:'qa-park',id:'qa-park'};
 const q=R.projection(env,30,3,0,S.length,S.width,S.height,actor);
 assert.ok(q&&Math.max(q.w,q.h)<=150&&q.x>4&&q.y>4);
 for(const color of ['#dd5533','#dd5533','#3388cc','#3388cc'])assert.equal(R.draw(env,30,3,0,{id:S.id},S.length,S.width,S.height,color,false,actor),true);
 assert.deepEqual(images[0],images[1]);assert.deepEqual(images[2],images[3]);assert.notDeepEqual(images[0],images[2]);assert.ok(images[0].some((v,i)=>i%4===3&&v===255));
 return {uploads,copies,draws,images};
}
const raster=exerciseRaster(read('driving-authored-renderer.js'));
assert.equal(raster.uploads,2,'two cache misses');assert.equal(raster.copies,0,'no extra canvas-to-canvas cache copy');assert.equal(raster.draws,4,'all four frames drawn');

console.log('PASS cached CPU raster upload and native frame presentation');
