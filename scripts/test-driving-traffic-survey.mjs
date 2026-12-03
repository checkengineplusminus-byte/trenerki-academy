import assert from 'node:assert/strict';
import fs from 'node:fs';
const E=new Function(fs.readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8')+';return worldEngine({population:false})')();
let directions=0,steps=0,actors=0,contacts=0;const contactCases=[];
for(const r of E.roads)for(const dir of r.oneway?[1]:[1,-1]){
 if(!E.gpsAllowed(r,dir,E.defaultVehicle))continue;
 for(const f of [.25,.5,.75]){
  const d=r.len*f,g=E.fresh(),ring=E.ringPose(r,d);
  Object.assign(g,ring||E.lane(r,dir,d),{a:ring?.a??E.direct(r,dir).a,v:1,worldT:.1,emergencyNext:1e12,turnHelp:false,practiceExamInside:true});
  if(r.len>100&&!r.feature.roundabout){
   g.traffic.push({id:'survey-leader',kind:'car',road:r.id,dir,d:Math.min(r.len-8,d+22),v:2,wait:0});
   if(!r.oneway)g.traffic.push({id:'survey-oncoming',kind:'car',road:r.id,dir:-dir,d:r.len-d-20>8?r.len-d-20:r.len-d+20,v:2,wait:0});
  }
  for(let i=0;i<4;i++){
   E.step(g,{gas:true},.025,true);steps++;
   assert.ok([g.x,g.y,g.a,g.v].every(Number.isFinite));
   assert.ok(E.drivableLocation(g),'active-traffic sample must stay on road '+r.id+' '+dir);
   for(const n of g.traffic){const p=E.npcPoint(n);assert.ok([p.x,p.y,E.npcHeading(n),n.v].every(Number.isFinite),'invalid NPC on road '+r.id);actors++;}
  }
  if(E.accidentActive(g)){contacts++;contactCases.push({road:r.id,name:r.name,dir,f,event:g.events.at(-1),victim:g.accident?.victim?.id});}
 }
 directions++;if(directions%5000===0)console.log('Traffic survey progress',JSON.stringify({directions,steps}));
}
console.log('PASS active-traffic samples on every legal B direction:',JSON.stringify({directions,samplePositions:directions*3,physicsSteps:steps,actorSamples:actors,contactResponses:contacts,fullContinuousDrive:false,contactCases}));
