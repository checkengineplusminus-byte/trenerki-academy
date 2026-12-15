import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import Residents from '../public/academy/driving-residents.js';
import worldEngine from '../public/academy/driving-world-engine.js';

// A small authored world checks behavior independently of the large generated map.
const parcel=(id,kind,x=100,y=100)=>({object_id:id,kind:'parcel',label:id,x,y,town:'Testowo',data:{site_kind:kind}});
const building=(id,site,x=100,y=100,shape='gable',extra={})=>({object_id:id,kind:'building',label:id,x,y,town:'Testowo',street:'Domowa',house_number:id,data:{site_id:site,shape,w:20,h:14,height:9,...extra}});
const fixture=[parcel('site:homes','home'),building('building:home','site:homes'),parcel('site:apartments','estate',200,100),building('building:block','site:apartments',200,100,'apartments',{residential_units:4}),parcel('site:school','school',300,100),building('building:school','site:school',300,100),parcel('site:work','retail',400,100),building('building:work','site:work',400,100,'store'),{object_id:'vehicle:test',kind:'parked_vehicle',label:'Samochód',x:110,y:100,town:'Testowo',data:{site_id:'site:homes',model:'126p',color:'#e8b45b',heading:0}}];
const r=Residents.create(fixture);
assert.equal(r.units.length,5,'one house plus four explicitly authored apartments');
assert.equal(r.households.length,5);
assert.ok(r.jobs.length>0,'working adults must link to an actual mapped employer');
assert.ok(r.residents.some(p=>p.school_id),'children link to an actual school');
assert.equal(r.vehicles.length,1,'registration must not invent physical cars for carless households');
assert.equal(r.get(r.vehicles[0].owner_id).id,r.units.find(u=>u.building_id==='building:home').household_id);
assert.equal(r.vehicles[0].owner_kind,'household');
assert.ok(r.residents.filter(p=>p.building_id==='building:home').every(p=>p.vehicle_id==='vehicle:test'));
const digest=registry=>createHash('sha256').update(JSON.stringify([registry.units,registry.households,registry.residents,registry.workplaces,registry.jobs,registry.accounts,registry.vehicles])).digest('hex');
assert.equal(digest(r),digest(Residents.create([...fixture].reverse())),'input order cannot change identities, assignments or appearance');
assert.equal(digest(r),digest(Residents.create(fixture)),'reload reproduces the same finite population');
const extended=Residents.create([...fixture,parcel('site:new','home',10000,10000),building('building:new','site:new',10000,10000)]);
for(const person of r.residents)assert.deepEqual(extended.get(person.id),person,'an unrelated new home does not respawn existing residents');
assert.throws(()=>r.residents.push({}),TypeError);
assert.throws(()=>{r.residents[0].appearance_seed=999;},TypeError);
assert.throws(()=>Residents.create([...fixture,fixture[0]]),/duplicate/i);

const worker=r.residents.find(p=>p.workplace_id),place=r.get(worker.workplace_id),s=worker.schedule;
for(const [time,activity,x,y] of [[0,'home',worker.home.x,worker.home.y],[s.departure_seconds+1,'commute_to_place',worker.home.x,worker.home.y],[s.activity_start_seconds+1,'work',place.x,place.y],[s.activity_end_seconds+1,'commute_home',place.x,place.y],[s.activity_end_seconds+s.commute_seconds+1,'home',worker.home.x,worker.home.y],[5*86400+s.activity_start_seconds+1,'home',worker.home.x,worker.home.y]]){
 const p=r.atTime(worker.id,time);assert.equal(p.activity,activity);assert.equal(p.x,x);assert.equal(p.y,y);assert.equal(p.requires_route,activity.startsWith('commute_'));
}
assert.deepEqual(r.atTime(worker.id,12345),r.atTime(worker.id,7*86400+12345)&&{...r.atTime(worker.id,7*86400+12345),day:0},'weekly activity is independent of client frame count');
assert.equal(r.atTime('unknown'),null);

// Near is an exact endpoint query when its stated candidate budget is sufficient.
for(const time of [0,s.activity_start_seconds+1,s.activity_end_seconds+1,5*86400+36000]){
 const q=r.near(200,100,120,{time,limit:256});
 const expected=r.residents.map(person=>({id:person.id,pose:r.atTime(person.id,time)})).filter(p=>Math.hypot(p.pose.x-200,p.pose.y-100)<=120).map(p=>p.id).sort();
 assert.deepEqual(q.residents.map(p=>p.resident.id).sort(),expected);
 assert.ok(q.examined<=4096);assert.ok(q.residents.every(p=>p.distance<=120));
}
const crowded=[];for(let i=0;i<200;i++){crowded.push(parcel('site:crowded-'+i,'home'),building('building:crowded-'+i,'site:crowded-'+i));}
const dense=Residents.create(crowded),limited=dense.near(100,100,100,{limit:3,max_candidates:11});
assert.equal(limited.examined,11);assert.equal(limited.residents.length,3);assert.equal(limited.truncated,true);
assert.deepEqual(dense.near(100,100,100,{limit:3,max_candidates:11}),limited,'bounded query is deterministic');
assert.equal(dense.near(9999,9999,100).examined,0,'empty cells do not scan the global population');
for(const args of [[NaN,0,1],[Number.MAX_VALUE,0,1],[0,-Number.MAX_VALUE,1],[0,0,1025],[0,0,-1]])assert.throws(()=>r.near(...args));
assert.throws(()=>r.near(0,0,100,{limit:257}));assert.throws(()=>r.near(0,0,100,{max_candidates:8193}));assert.throws(()=>r.near(0,0,100,{time:-1}));
for(const time of [-1,NaN,Infinity])assert.throws(()=>r.atTime(worker.id,time));

// Only changed technical/account state is persisted, without duplicating the generated population.
const account=worker.account_id,vehicle=r.vehicles[0].id;
assert.ok(JSON.stringify(r.snapshot()).length<200);
r.setAccountBalance(account,123456);
r.setVehicleState(vehicle,{damage:.72,odometer_km:2473.5,fuel_litres:12.4,condition:'in_workshop'});
const saved=JSON.parse(JSON.stringify(r.snapshot())),reloaded=Residents.create(fixture,{snapshot:saved});
assert.equal(reloaded.accountBalance(account),123456);
assert.deepEqual(reloaded.vehicleTechnical(vehicle),r.vehicleTechnical(vehicle));assert.equal(digest(reloaded),digest(r),'technical changes do not alter identities/model/color/ownership');
assert.ok(JSON.stringify(saved).length<600,'single changed NPC + vehicle uses a small sparse checkpoint');
const before=reloaded.snapshot();
assert.throws(()=>reloaded.restore({...saved,vehicle_states:[[vehicle,{damage:NaN}]]}));assert.deepEqual(reloaded.snapshot(),before,'invalid restore rolls back both maps');
assert.throws(()=>reloaded.restore({...saved,account_balances:[[account,1],[account,2]]}));assert.deepEqual(reloaded.snapshot(),before);
assert.throws(()=>reloaded.restore({...saved,schema_version:99}));
assert.throws(()=>reloaded.setVehicleState(vehicle,{model:'changed'}));
assert.throws(()=>reloaded.setAccountBalance(account,-1));assert.throws(()=>reloaded.setAccountBalance('real-player',20));
const migrated=extended.restore({...saved,vehicle_states:[['vehicle:removed',{damage:.5}]]});
assert.equal(migrated.skipped_unknown,1);assert.equal(migrated.catalog_changed,true);assert.equal(extended.accountBalance(account),123456);
const oldCatalog=Residents.create(fixture);
for(const a of oldCatalog.accounts)oldCatalog.setAccountBalance(a.id,765432);
oldCatalog.setVehicleState(vehicle,{damage:.5});
const smaller=Residents.create(fixture.filter(o=>!['site:apartments','building:block',vehicle].includes(o.object_id)));
assert.ok(oldCatalog.snapshot().account_balances.length>smaller.accounts.length,'fixture must exercise a shrinking catalog');
const recovered=smaller.restore(oldCatalog.snapshot());
assert.equal(recovered.restored_accounts,smaller.accounts.length);
assert.equal(recovered.skipped_unknown,oldCatalog.accounts.length-smaller.accounts.length+1);
for(const a of smaller.accounts)assert.equal(smaller.accountBalance(a.id),765432,'removed homes/cars cannot erase surviving account changes');
const context={};vm.runInNewContext(fs.readFileSync(new URL('../public/academy/driving-residents.js',import.meta.url),'utf8'),context);
assert.equal(typeof context.TrenerkiDrivingResidents.create,'function');
assert.equal(context.TrenerkiDrivingResidents.create(fixture).metadata.counts.residents,r.residents.length,'browser and Node module APIs agree');
if(process.argv.includes('--fixtures-only')){console.log('Resident registry fixtures PASS (including shrinking-catalog migration and browser API)');process.exit(0);}

// Full production map: count follows every registered home and apartment, not an old 1000-NPC cap.
const start=performance.now(),E=worldEngine({population:false}),world=E.worldRegistry();
const cached={WORLD_VERSION:E.WORLD_VERSION,worldRegistry:()=>world,classicProfile:E.classicProfile,vehicle:E.vehicle,truckIndex:E.truckIndex,learnerCatalog:E.learnerCatalog,busAt:E.busAt,busRoutes:E.busRoutes,truckAt:E.truckAt,farmPose:E.farmPose,farmSites:E.farmSites};
const creation=performance.now(),full=Residents.create(cached),createdMs=performance.now()-creation;
const siteKinds=new Map(world.filter(o=>o.kind==='parcel').map(o=>[o.object_id,o.data.site_kind]));
const expectedHomes=world.filter(o=>o.kind==='building'&&['gable','apartments'].includes(o.data.shape)&&['home','farmstead','village','estate','centre','panel-estate'].includes(siteKinds.get(o.data.site_id)));
assert.equal(full.metadata.counts.residential_buildings,expectedHomes.length);
assert.equal(new Set(full.units.map(u=>u.building_id)).size,expectedHomes.length);
assert.ok(full.units.length>14000&&full.residents.length>30000,'population is derived from the complete authored housing inventory');
assert.equal(full.units.length,full.households.length);assert.equal(full.residents.length,full.accounts.length);
assert.equal(full.vehicles.length,world.filter(o=>o.kind.endsWith('_vehicle')||o.kind==='school_bus').length,'every mapped vehicle is retained exactly once');
assert.ok(full.jobs.length>5000);
for(const u of full.units){const h=full.get(u.household_id);assert.equal(h.unit_id,u.id);assert.ok(h.member_ids.length>=1&&h.member_ids.length<=5);}
for(const person of full.residents){
 assert.ok(full.get(person.household_id).member_ids.includes(person.id));assert.equal(full.get(person.account_id).resident_id,person.id);
 if(person.job_id){const job=full.get(person.job_id);assert.equal(job.resident_id,person.id);assert.ok(full.get(job.workplace_id).employee_ids.includes(person.id));}
 if(person.vehicle_id)assert.ok(full.get(person.household_id).vehicle_ids.includes(person.vehicle_id));
}
for(const v of full.vehicles){assert.ok(full.get(v.owner_id),'physical fleet must have a known household or employer owner');assert.ok(v.dimensions.length>0&&v.dimensions.width>0&&v.dimensions.height>0);}
for(const n of E.learnerCatalog){const v=full.get('vehicle:'+n.id),profile=E.vehicle(n.trainingIndex);assert.equal(v.model,profile.model||n.model||null);assert.equal(v.dimensions.length,profile.length);assert.equal(v.dimensions.width,profile.width);if(n.color)assert.equal(v.color,n.color);}
for(const site of E.farmSites){const v=full.get('vehicle:farm-'+site.id),n=E.farmPose(site,0);assert.equal(v.color,n.color);assert.equal(v.dimensions.length,E.actorLength(n));assert.equal(v.dimensions.width,E.actorWidth(n));}
for(let n=0;n<50;n++){const v=full.get('vehicle:freight-'+n);assert.equal(v.dimensions.length,E.vehicle(E.truckIndex).length);assert.equal(v.color,E.truckAt(n,0).color);}
const fresh=Residents.create({...cached,worldRegistry:()=>[...world].reverse()});assert.equal(digest(fresh),digest(full),'full-map reload and source reordering retain all identities and links');
const queryStart=performance.now();let examined=0;
for(let n=0;n<64;n++){
 const u=full.units[Math.floor(n*full.units.length/64)],query=full.near(u.x,u.y,300,{time:n%2?36000:0,limit:64,max_candidates:2048});
 assert.ok(query.examined<=2048);assert.ok(query.residents.length<=64);examined+=query.examined;
 for(const p of query.residents)assert.strictEqual(p.resident,full.get(p.resident.id));
}
console.log(JSON.stringify({ok:true,counts:full.metadata.counts,catalog_fingerprint:full.metadata.catalog_fingerprint,creation_ms:Math.round(createdMs),queries:64,query_ms:Math.round(performance.now()-queryStart),examined,total_ms:Math.round(performance.now()-start),sparse_snapshot_bytes:JSON.stringify(saved).length,scope:'simulation/unit tests; no DB writes or production release'},null,2));
