import assert from 'node:assert/strict';
import fs from 'node:fs';
const E=new Function(fs.readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8')+';return worldEngine({population:false})')();
const group=Number(process.argv.find(x=>x.startsWith('--group='))?.split('=')[1]||0),groups=Number(process.argv.find(x=>x.startsWith('--groups='))?.split('=')[1]||1),report=[];
for(let index=group;index<18;index+=groups){
 const v=E.vehicle(index),row={index,category:v.cat,trailer:v.trailer,directions:0,samples:0,steps:0,restricted:0};
 for(const r of E.roads)for(const dir of r.oneway?[1]:[1,-1]){
  if(!E.gpsAllowed(r,dir,index)){row.restricted++;continue;}row.directions++;
  for(const f of [.25,.5,.75]){
   const d=r.len*f,g=E.fresh(index),ring=E.ringPose(r,d);
   Object.assign(g,ring||E.lane(r,dir,d),{a:ring?.a??E.direct(r,dir).a,v:1,turnHelp:false,practiceExamInside:true});E.restoreTrailer(g,null);
   for(let i=0;i<4;i++){E.step(g,{gas:true},.025,false);row.steps++;assert.ok(!g.off&&!g.done,'road '+r.id+' '+dir+' '+v.cat);assert.ok([g.x,g.y,g.a,g.v].every(Number.isFinite));if(v.trailer){assert.ok(E.playerBodies(g).every(b=>[b.x,b.y,b.a].every(Number.isFinite)));}}
   row.samples++;
  }
 }
 // Every category has its corresponding manoeuvre pad.
 const pad=E.practicePadFor(index);assert.equal(pad?.cat,v.cat);
 report.push(row);console.log('PASS category road survey',JSON.stringify(row));
}
console.log('PASS category survey group',JSON.stringify({group,groups,report,scope:'short physical samples at three positions, not a manual end-to-end drive'}));
