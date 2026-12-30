// Use the renderer's ground-space contour. The lamp and camera must not
// generate an extra floating copy of the body on the player's path.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const fn=html.slice(html.indexOf(' function vehicleShade('),html.indexOf(' function nearestShadowLamps('));
const shade=new Function(fn+';return vehicleShade;')();
let count=0;
for(const [length,width,height] of [[1.8,.65,1.2],[3.05,1.38,1.35],[4.3,1.7,1.65],[11,2.5,3.65]]){
 for(let i=0;i<36;i++)for(const d of [0,.05,1,30]){
  const a=i*Math.PI/18,x=13130,y=24022,body={x,y,a,length,width,height};
  const left=Math.sin(a),front=Math.cos(a),sun=i*.77;
  const dx=d*Math.cos(sun),dy=d*Math.sin(sun),pts=shade(body,dx,dy);
  assert.ok(pts.length>=4);
  const limit=Math.min(1.5,width*(width<=1.05?.84:.53),length*.28);
  for(let k=0;k<pts.length;k++){
   const [px,py,z]=pts[k],[nx,ny]=pts[(k+1)%pts.length];
   assert.ok(z>.001&&z<.03);
   const u=(px-x)*front+(py-y)*left,v=(py-y)*front-(px-x)*left;
   const extra=Math.hypot(Math.max(0,Math.abs(u)-length/2),Math.max(0,Math.abs(v)-width/2));
   assert.ok(extra<=limit+1e-6,'excessive footprint');
   assert.ok((nx-px)*(y-py)-(ny-py)*(x-px)>0,'centre stays inside the ground shadow');
  }
  const moved=shade({...body,x:x+82,y:y-73},dx,dy);
  assert.equal(pts.length,moved.length);
  pts.forEach(([px,py],j)=>assert.ok(Math.hypot(px+82-moved[j][0],py-73-moved[j][1])<1e-7));
  count++;
 }
}
console.log('PASS',count,'poses with bounded world-space ground shadows');
