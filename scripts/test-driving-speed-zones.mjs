import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),g=E.fresh(),counts={};
const same=(name,actual,want)=>{assert.equal(actual,want,name);counts[name]=(counts[name]||0)+1;};
for(const r of E.roads)for(const dir of [1,-1]){
 if(dir===-1&&r.oneway)continue;
 const l=E.drivingLimit({r,u:r.len/2,dir},g.index);
 if(!r.urban&&l===20)assert.ok(r.station||r.feature.parking,'accidental rural 20 at '+r.name+' '+r.id);
 if(r.name==='ul. Łącznik Północny')same('link',l,50);
 if(r.name==='ul. Ślepa')same('dead-end',l,30);
 if(r.feature.homeApproach)same('feeder',l,30);
 else if(r.feature.homeStreet&&r.tag.highway==='living_street')same('residential',l,20);
 if(r.name.startsWith('Dojazd')&&r.feature.coast&&r.width===12&&r.tag.maxspeed==='40')same('coast',l,40);
 if(!r.urban&&!r.station&&!r.feature.parking&&!r.feature.closed&&l>20&&r.len>20){
  for(const frac of [.08,.5,.92]){
   Object.assign(g,E.lane(r,dir,r.len*frac),{a:E.direct(r,dir).a,v:9});
   const loc=E.drivableLocation(g);if(!loc)continue;
   assert.notEqual(E.drivingLimit(loc,g.index),20,r.name+' '+r.id+' selected '+loc.r.name);
  }
 }
}
assert.equal(counts.link+counts['dead-end'],92);assert.equal(counts.feeder,480);
assert.ok(counts.residential&&counts.coast);
console.log('PASS both directions, restrictions on actual residential streets preserved',counts);
