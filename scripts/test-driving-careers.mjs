import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const E=require('../public/academy/driving-world-engine.js')({population:false});
const C=require('../public/academy/driving-careers.js');
// This exercises local game accounting, not server verification or real rewards.
E.hasDrivingLicence=(g,cat)=>g.licences?.[cat]?.status==='licensed';
const game=()=>{const g=E.fresh(E.defaultVehicle);g.worldT=100;return g;};
const licence=g=>g.licences={[E.vehicle(g.index).cat]:{status:'licensed'}};
const advance=(g,dt=.1)=>{g.worldT+=dt;return C.tick(E,g,dt);};
const place=(g,t)=>{const r=E.roads[t.road],p=E.lane(r,1,t.u);Object.assign(g,p,{a:r.a,v:0,handbrake:true});};
const hold=g=>{let result;for(let i=0;i<24;i++)result=advance(g);return result;};
const g=game();
assert.equal(C.offers(E,g).length,0,'licence is required');
assert.match(C.available(E,g),/egzamin/);
licence(g);const offers=C.offers(E,g);
g.playerAvatar={outside:true};assert.match(C.available(E,g),/Wróć/);g.playerAvatar.outside=false;
assert.ok(offers.length>0&&offers.length<=4,'reachable bounded dispatch list');
assert.deepEqual(offers,C.offers(E,g),'offers are stable at the same position');
for(const offer of offers){
 assert.notEqual(offer.pickup.site,offer.delivery.site);
 assert.ok(E.roads[offer.pickup.road]&&E.roads[offer.delivery.road]);
 assert.ok(offer.meters>=150&&offer.pay>=30&&offer.pay<=1000);
 assert.ok(E.gpsPlan(E.locate(g.x,g.y,g.a),offer.pickup,g.index));
}
g.v=1;assert.equal(C.accept(E,g,offers[0].id).ok,false,'cannot accept while moving');g.v=0;
assert.equal(C.accept(E,g,'injected').ok,false,'client cannot choose arbitrary dispatch');
const mission={id:2,phase:'drive',target:{road:23,u:4}},bank=g.bank,earned=g.earned;
g.mission=mission;
assert.equal(C.accept(E,g,offers[0].id).ok,true);
assert.equal(C.accept(E,g,offers[0].id).ok,false,'only one active job');
const job=g.career.active;
assert.equal(C.settle(E,g).ok,false,'cannot settle before pickup and trip');
place(g,job.pickup);hold(g);
assert.equal(job.phase,'delivery');
assert.equal(g.mission,mission,'work does not replace the learning mission');
// Teleporting and editing the odometer is not a physical delivery.
place(g,job.delivery);g.dist+=job.meters;hold(g);
assert.equal(job.phase,'delivery');assert.ok(job.distance<10);
assert.equal(C.settle(E,g).ok,false);
// Repeated calls without advancing the simulation do not accrue a stop.
job.dwell=0;for(let i=0;i<100;i++)C.tick(E,g,.1);assert.equal(job.dwell,0);
// Drive the actual directed graph in metre-sized samples (no traffic/rendering).
place(g,job.pickup);advance(g);g.handbrake=false;
const approach=E.gpsPlan(E.locate(g.x,g.y,g.a),job.delivery,g.index);
assert.ok(approach);
for(const leg of approach.legs){
 const r=E.roads[leg.road];
 for(let d=leg.start;d<leg.end;d+=1){
  const u=leg.dir===1?d:r.len-d,p=E.lane(r,leg.dir,u),movement=Math.hypot(g.x-p.x,g.y-p.y);
  Object.assign(g,p,{a:r.a+(leg.dir===-1?Math.PI:0),v:10});g.dist+=movement;advance(g);
 }
}
place(g,job.delivery);hold(g);
assert.ok(job.distance>=job.meters*.7,'counted physical graph traversal');
assert.equal(job.phase,'ready');
const receipt=C.settle(E,g);assert.equal(receipt.ok,true);assert.equal(g.career.balance,offers[0].pay);
assert.equal(C.settle(E,g).ok,false,'settlement is idempotent');
assert.equal(g.career.history.length,1);assert.equal(g.career.history[0].type,'job');
assert.equal(g.bank,bank);assert.equal(g.earned,earned);assert.equal(g.mission,mission);
// Bounded, validated restore preserves a completed ledger without re-awarding.
const loaded=game();licence(loaded);C.restore(E,loaded,JSON.parse(JSON.stringify(g.career)));
assert.equal(loaded.career.balance,g.career.balance);assert.equal(C.settle(E,loaded).ok,false);
assert.equal(loaded.career.history[0].id,receipt.receipt.id);
const progress=game();licence(progress);const open=C.offers(E,progress)[0];C.accept(E,progress,open.id);
const resumed=game();licence(resumed);C.restore(E,resumed,JSON.parse(JSON.stringify(progress.career)));
assert.equal(resumed.career.active.instance,progress.career.active.instance);
assert.equal(resumed.career.active.phase,'pickup');assert.equal(resumed.career.active.dwell,0);
resumed.licences.B.status='revoked';assert.match(C.tick(E,resumed,.1).reason,/egzamin/);
assert.equal(C.cancel(E,resumed).ok,true);assert.equal(resumed.career.balance,0);
// Malformed inputs cannot restore arbitrary GPS points, duplicate receipts or NaN.
const malformed={...g.career,balance:NaN,active:{...progress.career.active,pickup:{site:-100,x:1,y:2}},history:[...g.career.history,...g.career.history,{id:'wrong',type:'repair',amount:10,at:100}]};
C.restore(E,resumed,malformed);assert.equal(resumed.career.balance,0);assert.equal(resumed.career.active,null);assert.equal(resumed.career.history.length,1);
// Workshop quotes target the exact owned car and actual damage revision.
const yard=E.salvageYard;Object.assign(g,{x:yard.x+48,y:yard.y+76,v:0,handbrake:true});
g.damage={severity:.04,angle:.2,side:-1};g.career.balance=300;
const q=C.quoteRepair(E,g);assert.equal(q.ok,true);assert.equal(q.vehicleId,C.vehicleId(E,g));
g.damage.severity=.08;assert.equal(C.repair(E,g,q.id).ok,false,'stale quote cannot repair new damage');
g.suspension={heave:-.3,roll:.2,pitch:.1};g.surfaceContacts=['old'];g.surfaceWarning='Uszkodzone koło';
const q2=C.quoteRepair(E,g),fuel=g.fuel,points=g.score;
assert.equal(C.repair(E,g,q2.id).ok,true);assert.equal(g.damage,null);
assert.equal(g.career.balance,300-q2.amount);assert.equal(g.fuel,fuel);assert.equal(g.score,points);
assert.deepEqual(g.suspension,{heave:0,roll:0,pitch:0});assert.deepEqual(g.surfaceContacts,[]);assert.equal(g.surfaceWarning,'');
assert.equal(g.bank,bank);assert.equal(g.mission,mission);
assert.equal(C.repair(E,g,q2.id).ok,false,'cannot charge the same repaired damage twice');
g.damage={severity:.5};g.career.balance=0;assert.equal(C.quoteRepair(E,g).affordable,false);assert.equal(C.repair(E,g,C.quoteRepair(E,g).id).ok,false);
g.x=100;assert.equal(C.quoteRepair(E,g).ok,false,'repair only inside the workshop');
// Different training models of the same category are distinct vehicles.
const sameCategory=E.R.vehicles.map((v,i)=>({v,i})).filter(x=>x.v.cat==='AM'&&!x.v.model);
assert.notEqual(C.vehicleId(E,{index:sameCategory[0].i}),C.vehicleId(E,{index:sameCategory[1].i}));
assert.equal(C.role(E,{index:E.R.vehicles.findIndex(v=>v.cat==='C')}).id,'freight');
assert.equal(C.role(E,{index:E.R.vehicles.findIndex(v=>v.cat==='D')}).id,'passengers');
assert.equal(C.role(E,{index:E.R.vehicles.findIndex(v=>v.cat==='T')}).id,'farm');
// Tyre repairs and vehicle changes retain the correct individual condition.
Object.assign(g,{x:yard.x+48,y:yard.y+76,damage:null,wheelDamage:[0,.5,0,0],handbrake:true,v:0});g.career.balance=300;
const tyreQuote=C.quoteRepair(E,g);assert.equal(tyreQuote.ok,true);assert.equal(tyreQuote.damage,null);
assert.equal(C.repair(E,g,tyreQuote.id).ok,true);assert.deepEqual(g.wheelDamage,[0,0,0,0]);
g.damage={severity:.2};g.wheelDamage=[.3,0,0,0];const first=C.captureVehicle(E,g),oldIndex=g.index;
g.index=sameCategory[0].i;C.restoreVehicle(E,g);assert.equal(g.damage,null,'unvisited car does not inherit previous damage');assert.deepEqual(g.wheelDamage,[0,0,0,0]);g.damage={severity:.05};C.captureVehicle(E,g);
g.index=oldIndex;C.restoreVehicle(E,g);assert.equal(g.damage.severity,first.damage.severity);assert.deepEqual(g.wheelDamage,first.wheels);
// Saved state stays well below the 60 kB host checkpoint limit.
const history=Array.from({length:100},(_,i)=>({id:'work:'+i,type:'cancelled',title:'Test',amount:0,at:i,vehicleId:'player:training:B:6'}));
C.restore(E,resumed,{version:1,balance:0,sequence:100,history,vehicles:{}});
assert.equal(resumed.career.history.length,C.HISTORY);assert.ok(JSON.stringify(resumed.career).length<16000);
console.log('Driving careers PASS: graph dispatch/pickup/trip/one-time settlement, licence gates, safe reload, workshop identity and bounded local ledger.');
