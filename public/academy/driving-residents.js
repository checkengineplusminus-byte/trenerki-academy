/* © 2026 TRENERKI. Deterministic, fictional NPC registry; no real account data. */
(function(root,factory){
 'use strict';
 // The registry uses Monday 00:00 as day zero. The UI explicitly converts
 // local game time into this calendar before matching a person to a street.
 function activity(schedule,student,day,s){
  if(!schedule.destination_id||day%7>=5||s<schedule.departure_seconds)return 'home';
  if(s<schedule.activity_start_seconds)return 'commute_to_place';
  if(s<schedule.activity_end_seconds)return student?'school':'work';
  return s<schedule.activity_end_seconds+schedule.commute_seconds?'commute_home':'home';
 }
 // The worker exports a sparse street cast, not the accounts, salaries or
 // 63,000 household records. Both endpoints reference the same resident.
 // Existing pavement actors provide the safe path and collision identity.
 function streetRoster(registry){
  const cells=new Map(),people=new Map(),cellSize=128;
  function include(r,place,away){
   const key=Math.floor(place.x/cellSize)+':'+Math.floor(place.y/cellSize);
   if(!cells.has(key))cells.set(key,[[],[]]);
   const bucket=cells.get(key)[Number(away)];
   if(bucket.length>=6)return;
   if(!people.has(r.id)){
    const address=registry.get(r.unit_id)?.address,work=registry.get(r.schedule.destination_id);
    people.set(r.id,{id:r.id,sex:r.sex,name:r.display_name,student:r.role==='student',
     look:r.age_at_epoch<13?'child':r.age_at_epoch<18?'teen':r.age_at_epoch>=65?'elder':r.sex==='female'?'woman':'adult',
     home:r.home,street:address?.street,town:address?.town,schedule:r.schedule,
     place:work?{label:work.label,x:work.x,y:work.y,sector:work.sector}:null});
   }
   bucket.push(people.get(r.id));
  }
  // Spread the cast over many households instead of choosing the first
  // six people of every apartment block in apartment-number order.
  for(const r of registry.residents.slice().sort((a,b)=>a.appearance_seed-b.appearance_seed)){
   include(r,r.home,false);
   const work=registry.get(r.schedule.destination_id);
   if(work)include(r,work,true);
  }
  return {cells,cellSize};
 }
 const api=Object.freeze({create:(engine,options)=>factory(engine,options,activity),activity,streetRoster,schemaVersion:1,generationVersion:'residents-prl-v1'});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.TrenerkiDrivingResidents=api;
})(typeof globalThis!=='undefined'?globalThis:this,function create(engine,options,scheduledActivity){
 'use strict';
 options=options||{};
 const SCHEMA=1,GENERATION='residents-prl-v1',CELL=128,MAX_RADIUS=1024,MAX_RESULTS=256,MAX_CANDIDATES=8192;
 const HOME_KINDS=new Set(['home','farmstead','village','estate','centre','panel-estate']);
 const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const v of Object.values(value))freeze(v);Object.freeze(value);}return value;};
 const hash=value=>{let h=2166136261;for(const c of String(value))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
 const compare=(a,b)=>a<b?-1:a>b?1:0;
 const finite=(v,name)=>{if(!Number.isFinite(v))throw new TypeError(name+' must be finite');return v;};
 const integer=(v,min,max,name)=>{if(!Number.isSafeInteger(v)||v<min||v>max)throw new RangeError(name+' out of range');return v;};
 const entries=Array.isArray(engine)?engine:engine&&typeof engine.worldRegistry==='function'?engine.worldRegistry():null;
 if(!entries)throw new TypeError('Expected a world engine or worldRegistry entries');
 const objects=new Map();
 for(const o of entries){
  if(!o||typeof o.object_id!=='string'||!o.object_id||objects.has(o.object_id))throw new Error('Invalid or duplicate world object ID');
  objects.set(o.object_id,o);
 }
 const parcels=new Map(entries.filter(o=>['parcel','church','cemetery'].includes(o.kind)).map(o=>[o.object_id,o]));
 const order=entries.slice().sort((a,b)=>compare(a.object_id,b.object_id));
 const units=[],households=[],residents=[],workplaces=[],jobs=[],accounts=[],vehicles=[];
 const byId=new Map(),householdsBySite=new Map(),placesBySite=new Map(),homes=[],placesByTown=new Map();
 const add=(list,item)=>{if(byId.has(item.id))throw new Error('Duplicate resident registry ID '+item.id);list.push(item);byId.set(item.id,item);return item;};
 const address=b=>({building_id:b.object_id,site_id:b.data?.site_id??null,street:b.street??null,house_number:b.house_number??null,town:b.town??null});
 // These are explicit world-authoring assumptions, not a census or imported floor plans.
 function layout(b){
  const d=b.data||{};
  if(Number.isInteger(d.residential_units)&&d.residential_units>0&&d.residential_units<=1000)return {count:d.residential_units,floors:Math.max(1,Math.round((d.height||3)/3.1)),basis:'authored'};
  if(d.shape==='gable')return {count:1,floors:1,basis:'one-household-house-v1'};
  if(d.source_model==='panel-house')return {count:60,floors:5,basis:'panel-six-entrances-two-flats-five-floors-v1'};
  const floors=Math.max(2,Math.min(8,Math.round((d.height||9)/3.1)));
  const perFloor=Math.max(2,Math.min(24,Math.floor((d.w||10)*(d.h||10)*.72/62)));
  return {count:floors*perFloor,floors,basis:'apartments-72-percent-62-square-metres-v1'};
 }
 for(const b of order){
  const site=parcels.get(b.data?.site_id);
  if(b.kind!=='building'||!site||!HOME_KINDS.has(site.data?.site_kind)||!['gable','apartments'].includes(b.data?.shape))continue;
  finite(b.x,'home x');finite(b.y,'home y');
  const plan=layout(b);homes.push({building:b,plan});
  for(let n=1;n<=plan.count;n++){
   const id='unit:'+b.object_id+':'+String(n).padStart(4,'0');
   const u=add(units,{id,kind:'residential_unit',building_id:b.object_id,site_id:site.object_id,number:n,floor:Math.floor((n-1)/(plan.count/plan.floors)),x:b.x,y:b.y,address:address(b),capacity_basis:plan.basis,household_id:'household:'+id});
  }
 }
 const roleFor=kind=>({school:'teacher',clinic:'medical_worker',warehouse:'warehouse_worker',dealer:'mechanic',salvage:'mechanic',farmstead:'farmer',retail:'shop_worker',market:'shop_worker',mall:'shop_worker',airport:'transport_worker',fuel_station:'fuel_attendant',community:'public_worker',church:'public_worker'}[kind]||'service_worker');
 function addPlace(source,kind,siteId){
  finite(source.x,'workplace x');finite(source.y,'workplace y');
  const w=add(workplaces,{id:'workplace:'+source.object_id,kind:'workplace',object_id:source.object_id,site_id:siteId,label:source.label,town:source.town??null,x:source.x,y:source.y,sector:kind,role:roleFor(kind),employee_ids:[],vehicle_ids:[],capacity_basis:'assigned-simulated-positions'});
  if(siteId&&!placesBySite.has(siteId))placesBySite.set(siteId,w);
  const key=w.town||'';if(!placesByTown.has(key))placesByTown.set(key,[]);placesByTown.get(key).push(w);return w;
 }
 for(const b of order){
  if(b.kind==='fuel_station'){addPlace(b,'fuel_station',null);continue;}
  if(b.kind!=='building')continue;
  const site=parcels.get(b.data?.site_id),kind=site?.data?.site_kind;
  if(!site||HOME_KINDS.has(kind)&&kind!=='farmstead'||b.data?.shape==='container')continue;
  addPlace(b,kind||'services',site.object_id);
 }
 // Farmsteads can be a home and workplace. Other residential buildings are not invented employers.
 const candidatePlaces=new Map();
 const choosePlace=(resident,home,sector)=>{
  const key=(home.town||'')+'|'+home.x+'|'+home.y+'|'+(sector||'');
  let pool=candidatePlaces.get(key);
  if(!pool){
   const local=(placesByTown.get(home.town||'')||[]).filter(w=>!sector||w.sector===sector);
   const available=local.length?local:workplaces.filter(w=>!sector||w.sector===sector);
   // All members of an apartment block share the same geometry. Search it once,
   // then hash only a small nearby shortlist instead of every employer per NPC.
   pool=available.map(w=>({w,d:(w.x-home.x)**2+(w.y-home.y)**2})).sort((a,b)=>a.d-b.d||compare(a.w.id,b.w.id)).slice(0,8).map(q=>q.w);
   candidatePlaces.set(key,pool);
  }
  let best=null,score=Infinity;
  for(const w of pool){const distance=(w.x-home.x)**2+(w.y-home.y)**2;
   // A small stable preference distributes residents among genuinely nearby employers.
   const s=distance*(.8+(hash(resident+'|'+w.id)%401)/1000);
   if(s<score||s===score&&compare(w.id,best.id)<0){best=w;score=s;}
  }return best;
 };
 const male=['Jan','Piotr','Andrzej','Tomasz','Marek','Krzysztof','Stanisław','Józef','Paweł','Wojciech'];
 const female=['Anna','Maria','Ewa','Krystyna','Zofia','Barbara','Teresa','Elżbieta','Jadwiga','Danuta'];
 const surnames=['Nowak','Kowalski','Wiśniewski','Wójcik','Kowalczyk','Kamiński','Lewandowski','Zieliński','Szymański','Woźniak'];
 for(const u of units){
  const seed=hash(u.id),memberCount=[1,2,2,3,3,4,4,5][seed%8],family=surnames[hash(u.id+'|family')%surnames.length];
  const h=add(households,{id:u.household_id,kind:'household',unit_id:u.id,building_id:u.building_id,site_id:u.site_id,member_ids:[],vehicle_ids:[],x:u.x,y:u.y,address:u.address});
  if(!householdsBySite.has(u.site_id))householdsBySite.set(u.site_id,[]);householdsBySite.get(u.site_id).push(h);
  for(let n=0;n<memberCount;n++){
   const id='resident:'+u.id+':'+String(n+1).padStart(2,'0'),seed=hash(id),sex=seed%2?'female':'male';
   const age=n===0?22+seed%49:n===1?20+seed%46:n===memberCount-1&&seed%7===0?65+seed%18:6+seed%12;
   const role=age<18?'student':age>=65?'retired':hash(id+'|employed')%10===0?'home_carer':'worker';
   const resident=add(residents,{id,kind:'resident',fictional:true,household_id:h.id,unit_id:u.id,building_id:u.building_id,site_id:u.site_id,account_id:'npc-account:'+id,job_id:null,workplace_id:null,school_id:null,vehicle_id:null,sex,age_at_epoch:age,display_name:(sex==='male'?male:female)[hash(id+'|name')%10]+' '+(sex==='female'?family.replace(/ski$/,'ska'):family),role,appearance_seed:hash(id+'|appearance'),home:{x:u.x,y:u.y},schedule:null});
   const a=add(accounts,{id:resident.account_id,kind:'npc_simulated_account',resident_id:id,currency:'game-credit',opening_balance_minor:age<18?0:100000+hash(id+'|balance')%500001,authority:'simulation_only'});
   if(role==='worker'){
    const w=choosePlace(id,{...u.address,x:u.x,y:u.y}),jobId='job:'+id;
    if(w){resident.job_id=jobId;resident.workplace_id=w.id;w.employee_ids.push(id);add(jobs,{id:jobId,kind:'npc_job',resident_id:id,workplace_id:w.id,role:w.role,shift_wage_minor:3500+hash(id+'|wage')%4501,currency:a.currency,settlement:'external-authority-required'});}
    else resident.role='seeking_work';
   }else if(role==='student')resident.school_id=choosePlace(id,{...u.address,x:u.x,y:u.y},'school')?.id??null;
   const destination=byId.get(resident.workplace_id||resident.school_id),start=role==='student'?8*3600:(6+hash(id+'|shift')%4)*3600;
   const commute=900+hash(id+'|commute')%1801,offset=(hash(id+'|offset')%5)*300;
   resident.schedule={kind:destination?'weekday-place':'home',epoch_day:'Monday',departure_seconds:start+offset-commute,activity_start_seconds:start+offset,activity_end_seconds:start+offset+(role==='student'?6:8)*3600,commute_seconds:commute,destination_id:destination?.id??null,transport:'walk_or_public_transport'};
   h.member_ids.push(id);
  }
 }
 const actorAppearance=new Map();
 if(!Array.isArray(engine)){
  for(const n of engine.learnerCatalog||[])actorAppearance.set('vehicle:'+n.id,n);
  if(typeof engine.busAt==='function')for(const route of engine.busRoutes||[]){const n=engine.busAt(route,0);if(n)actorAppearance.set('vehicle:'+n.id,n);}
  if(typeof engine.truckAt==='function')for(const v of order.filter(v=>v.kind==='freight_vehicle'))actorAppearance.set(v.object_id,engine.truckAt(v.data.fleet,0));
  if(typeof engine.farmPose==='function')for(const site of engine.farmSites||[]){const n=engine.farmPose(site,0);actorAppearance.set('vehicle:'+n.id,n);}
 }
 for(const v of order){
  if(!v.kind.endsWith('_vehicle')&&v.kind!=='school_bus')continue;
  const siteId=v.data?.site_id??null,hh=householdsBySite.get(siteId)||[];
  let owner=null;
  if(v.kind==='parked_vehicle'&&hh.length)owner=hh[hash(v.object_id+'|owner')%hh.length];
  else owner=placesBySite.get(siteId)||choosePlace(v.object_id,{x:v.x,y:v.y,town:v.town});
  const trainingIndex=v.data?.training_index??(v.kind==='freight_vehicle'?engine.truckIndex:null);
  const training=Number.isInteger(trainingIndex)&&typeof engine.vehicle==='function'?engine.vehicle(trainingIndex):null;
  // Generic engine trucks, school buses and farm machines do not acquire a
  // different classic-car body merely because the registry has no model name.
  const appearance=actorAppearance.get(v.object_id),model=v.data?.model||appearance?.model||training?.model||null;
  const spec=typeof engine.classicProfile==='function'?engine.classicProfile(model):null;
  const generic=v.kind==='farm_vehicle'?(v.data?.combine?[8,3,3.5]:[4.6,2.4,2.5]):v.kind==='school_bus'?[11.5,2.55,3.1]:[4.5,1.85,1.6];
  const length=v.data?.length||training?.length||spec?.length||generic[0],width=v.data?.width||training?.width||spec?.width||generic[1],height=v.data?.height||training?.height||spec?.height||generic[2];
  const fleet=add(vehicles,{id:v.object_id,kind:'registered_vehicle',source_kind:v.kind,model,render_profile:model||training?.type||v.kind,training_index:trainingIndex??null,category:v.data?.category||training?.cat||spec?.cat||null,color:v.data?.color||appearance?.color||training?.color||spec?.color||(v.kind==='school_bus'?'#eaab37':'#aab3ba'),dimensions:{length,width,height,unit:'m',basis:spec||training?'engine-model':'engine-footprint-height-estimate'},owner_id:owner?.id??null,owner_kind:owner?.kind??'unassigned',parking:{object_id:v.object_id,site_id:siteId,x:v.x,y:v.y,heading:v.data?.heading??0,reference_only:v.kind!=='parked_vehicle'},technical:{damage:0,odometer_km:0,fuel_litres:null,condition:'operational'},technical_basis:'initial-simulated-state'});
  if(owner){owner.vehicle_ids.push(fleet.id);if(owner.kind==='household')for(const id of owner.member_ids){const r=byId.get(id);if(!r.vehicle_id)r.vehicle_id=fleet.id;}}
 }
 // Build two endpoint indexes once. Queries do not scan the whole population or spawn new identities.
 const cells=new Map();
 function indexResident(r,p){const key=Math.floor(p.x/CELL)+':'+Math.floor(p.y/CELL);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(r.id);}
 for(const r of residents){indexResident(r,r.home);const destination=byId.get(r.schedule.destination_id);if(destination)indexResident(r,destination);}
 for(const [key,list] of cells)cells.set(key,[...new Set(list)].sort(compare));
 for(const r of residents)if(r.vehicle_id)r.schedule.transport='household_vehicle_or_public_transport';
 const fingerprint=hash(homes.map(h=>h.building.object_id+':'+h.plan.count).join('|')).toString(16).padStart(8,'0');
 const counts={residential_buildings:homes.length,units:units.length,households:households.length,residents:residents.length,workplaces:workplaces.length,jobs:jobs.length,accounts:accounts.length,vehicles:vehicles.length};
 const metadata=freeze({schema_version:SCHEMA,generation_version:GENERATION,catalog_fingerprint:fingerprint,world_version:Array.isArray(engine)?null:engine.WORLD_VERSION??null,fictional:true,population_basis:'one-deterministic-household-per-registered-unit',counts,limits:{cell_metres:CELL,max_radius:MAX_RADIUS,max_results:MAX_RESULTS,max_candidates:MAX_CANDIDATES},simulation:{shared_server:false,physical_commute:false,automatic_wages:false,real_player_accounts:false}});
 for(const list of [units,households,residents,workplaces,jobs,accounts,vehicles])freeze(list);
 const accountState=new Map(),vehicleState=new Map();
 function get(id){return byId.get(id)||null;}
 function atTime(id,time=0){
  const r=typeof id==='string'?byId.get(id):id;if(!r||r.kind!=='resident')return null;
  finite(time,'world seconds');if(time<0||time>Number.MAX_SAFE_INTEGER)throw new RangeError('world seconds out of range');
  const day=Math.floor(time/86400),s=time%86400,schedule=r.schedule,destination=byId.get(schedule.destination_id);
  const activity=scheduledActivity(schedule,r.role==='student',day,s),requiresRoute=activity.startsWith('commute_');
  const p=activity==='home'||activity==='commute_to_place'?r.home:destination;
  return {resident_id:r.id,activity,x:p.x,y:p.y,day,seconds:s,destination_id:activity==='commute_home'?r.unit_id:destination?.id??null,requires_route:requiresRoute,position_basis:requiresRoute?'departure-endpoint':'scheduled-endpoint',appearance_seed:r.appearance_seed,vehicle_id:r.vehicle_id};
 }
 function near(x,y,radius=180,query={}){
  finite(x,'x');finite(y,'y');finite(radius,'radius');if(radius<0||radius>MAX_RADIUS)throw new RangeError('radius out of range');
  // Keep cell iteration safe even for hostile finite values near Number.MAX_VALUE.
  if(Math.abs(x)>1e9||Math.abs(y)>1e9)throw new RangeError('coordinates out of range');
  const time=query.time??0,limit=integer(query.limit??64,1,MAX_RESULTS,'limit'),budget=integer(query.max_candidates??4096,1,MAX_CANDIDATES,'max_candidates');
  finite(time,'world seconds');if(time<0||time>Number.MAX_SAFE_INTEGER)throw new RangeError('world seconds out of range');
  const square=(x0,y0)=>Math.max(0,x0-x,x-(x0+CELL))**2+Math.max(0,y0-y,y-(y0+CELL))**2;
  const candidates=[];
  for(let cx=Math.floor((x-radius)/CELL);cx<=Math.floor((x+radius)/CELL);cx++)for(let cy=Math.floor((y-radius)/CELL);cy<=Math.floor((y+radius)/CELL);cy++){
   const distance=square(cx*CELL,cy*CELL),list=cells.get(cx+':'+cy);if(list&&distance<=radius*radius)candidates.push({key:cx+':'+cy,list,distance});
  }
  candidates.sort((a,b)=>a.distance-b.distance||compare(a.key,b.key));
  const found=[],seen=new Set();let examined=0,cellsVisited=0,truncated=false;
  outer:for(const cell of candidates){cellsVisited++;for(const id of cell.list){
   if(seen.has(id))continue;if(examined>=budget){truncated=true;break outer;}seen.add(id);examined++;
   const pose=atTime(id,time),distance=Math.hypot(pose.x-x,pose.y-y);
   if(distance<=radius)found.push({resident:byId.get(id),pose,distance});
  }}
  found.sort((a,b)=>a.distance-b.distance||compare(a.resident.id,b.resident.id));
  return {residents:found.slice(0,limit),truncated:truncated||found.length>limit,examined,cells_visited:cellsVisited,radius,time};
 }
 function setVehicleState(id,patch){
  const v=byId.get(id);if(!v||v.kind!=='registered_vehicle')throw new Error('Unknown vehicle');
  const state={...(vehicleState.get(id)||v.technical)};
  if(!patch||typeof patch!=='object')throw new TypeError('Expected technical state');
  for(const [key,value] of Object.entries(patch)){
   if(key==='damage'){finite(value,key);if(value<0||value>1)throw new RangeError(key);}
   else if(key==='odometer_km'){finite(value,key);if(value<0||value>10000000)throw new RangeError(key);}
   else if(key==='fuel_litres'){if(value!==null){finite(value,key);if(value<0||value>2000)throw new RangeError(key);}}
   else if(key==='condition'){if(!['operational','damaged','in_workshop'].includes(value))throw new RangeError(key);}
   else throw new Error('Unknown technical state field');
   state[key]=value;
  }
  vehicleState.set(id,freeze(state));return state;
 }
 function vehicleTechnical(id){const v=byId.get(id);return v?.kind==='registered_vehicle'?vehicleState.get(id)||v.technical:null;}
 function accountBalance(id){const a=byId.get(id);return a?.kind==='npc_simulated_account'?accountState.get(id)??a.opening_balance_minor:null;}
 function setAccountBalance(id,value){if(byId.get(id)?.kind!=='npc_simulated_account')throw new Error('Unknown NPC account');integer(value,0,1000000000000,'balance_minor');accountState.set(id,value);return value;}
 function snapshot(){return {schema_version:SCHEMA,generation_version:GENERATION,catalog_fingerprint:fingerprint,account_balances:[...accountState].sort((a,b)=>compare(a[0],b[0])),vehicle_states:[...vehicleState].sort((a,b)=>compare(a[0],b[0])).map(([id,state])=>[id,{...state}])};}
 function restore(saved){
  if(!saved||saved.schema_version!==SCHEMA||saved.generation_version!==GENERATION||!Array.isArray(saved.account_balances)||!Array.isArray(saved.vehicle_states))throw new Error('Unsupported NPC snapshot');
  // Limits are independent of the current catalog: removing a building or car
  // must not reject all surviving state before unknown IDs can be skipped.
  if(saved.account_balances.length>250000||saved.vehicle_states.length>100000)throw new Error('Oversized NPC snapshot');
  // Validate into temporary maps first: a damaged or malicious save cannot partly overwrite a valid session.
  const oldA=new Map(accountState),oldV=new Map(vehicleState),seen=new Set();let skipped=0;
  try{
   accountState.clear();vehicleState.clear();
   for(const row of saved.account_balances){if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||seen.has(row[0]))throw new Error('Invalid account snapshot row');seen.add(row[0]);if(byId.get(row[0])?.kind!=='npc_simulated_account'){skipped++;continue;}setAccountBalance(row[0],row[1]);}
   for(const row of saved.vehicle_states){if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||seen.has(row[0]))throw new Error('Invalid vehicle snapshot row');seen.add(row[0]);if(byId.get(row[0])?.kind!=='registered_vehicle'){skipped++;continue;}setVehicleState(row[0],row[1]);}
  }catch(error){accountState.clear();vehicleState.clear();for(const [id,v] of oldA)accountState.set(id,v);for(const [id,v] of oldV)vehicleState.set(id,v);throw error;}
  return {restored_accounts:accountState.size,restored_vehicles:vehicleState.size,skipped_unknown:skipped,catalog_changed:saved.catalog_fingerprint!==fingerprint};
 }
 if(options.snapshot)restore(options.snapshot);
 return Object.freeze({metadata,units,households,residents,workplaces,jobs,accounts,vehicles,get,atTime,near,vehicleTechnical,setVehicleState,accountBalance,setAccountBalance,snapshot,restore});
});

// Street life uses the same local clock, metre coordinates, citizen rigs and
// registered contact paths as the simulator. No worker or wall timers needed.
(function(root){
"use strict";
const PI=Math.PI,TAU=PI*2,mix=(a,b,u)=>a+(b-a)*u,clamp=v=>Math.min(1,Math.max(0,v));
function smooth(a,b,t){const u=clamp((t-a)/(b-a));return u*u*(3-2*u);}
function hash(id){let h=2166136261;for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619);return (h^(h>>>16))>>>0;}
const mod=(x,n)=>(x%n+n)%n;
// Relative in-game clocks are supported alongside local dates in saved drives.
function calendar(t,weather={}){
 const date=new Date(t*1000),hour=date.getHours()+date.getMinutes()/60,month=date.getMonth()+1,
 band=hour<5||hour>=23?8:hour<7?0:hour<9?1:hour<12?2:hour<14?3:hour<16?4:hour<18?5:hour<21?6:7;
 return {hour,band,month,day:date.getDay(),weekend:date.getDay()%6===0,
 winter:[12,1,2].includes(month),wet:weather.wet>.15,rain:weather.rain>.035,hot:month>=5&&month<=9};
}
const sidewalk=[
 [39,39,36,40,41,54,46,47,49],[38,39,40,41,43,46,47,49,54,53],[36,37,38,40,41,42,44,45,46,47,48,49,52,54,52],
 [36,38,40,41,42,43,45,48,49,52,54,64],[36,37,38,39,41,42,43,44,45,46,47,48,49,53,54],
 [36,37,38,39,40,41,43,44,45,46,49,52,54,54],[36,36,37,38,39,39,40,41,42,43,43,46,47,52],
 [36,37,39,40,41,43,43,45,49],[36,40,41,43,49]
];
const shifts=[
 [71,72,73,74,81,84,82],[71,72,73,74,76,81,82,83,84],[71,72,73,74,75,76,77,78,79,80,81,82,83,84,85],
 [71,74,78,79,81,82,82,83,85],[71,72,74,75,76,77,78,79,80,81,82,83,85],[71,72,74,75,76,78,79,80,81,82,85],[71,74,82,82,84],[74,82,84],[74,81,82]
];
function choices(kind,c){
 const i=c.band,day=i>=1&&i<=6,warm=!c.winter&&!c.rain;
 if(kind==='stop')return [56,57,56];
 if(kind==='shore')return day&&warm?[95]:[];
 if(kind==='walk'){
  const list=sidewalk[i];return c.rain?[55,55,55,40,49,54,36]:list;
 }
 if(kind==='work')return shifts[i];
 if(kind==='shop'){
  if(i===0)return [71,74,81,83,84];
  if(i===8)return [60,67,82];
  if(i===7)return [60,61,65,66,67,70,82];
  return [60,61,62,63,65,67,68,69,70,71,82,83,84,85,...(c.hot?[64]:[]),...(i===3||i===6?[65,66,66,66,84]:[])];
 }
 if(kind==='play'){
  if(!day||c.rain)return [];
  if(i<4&&!c.weekend)return [36,38,39,52,68,69];
  return c.winter?[86,89,94,98,99]:[86,87,88,89,90,91,92,93,94];
 }
 if(kind==='garage'){
  // A pump belongs to the forecourt. A private garage must not
  // acquire a temporary charging kiosk when the next shift starts.
  if(i===8)return [27,28];
  return [22,23,24,25,26,27,28,29,28,32,33,35,...(warm?[21,34]:[]),...(i<2?[28,29,24]:[]),...(i===5?[26,27]:[]),...(c.winter?[97,97]:[])];
 }
 if(kind==='station')return [30,30,31,24,32];
 if(i===8)return [7,40];
 if(i===0||i===1)return [7,17,20,71,72,...(c.winter?[96,97]:[])];
 if(i===7)return [7,17,19,20];
 const list=[7,9,10,11,17,19,20,71,72];
 if(!c.rain)list.push(5,6,12,13);
 if(warm)list.push(1,2,3,4,8,14,15,...(c.hot?[18]:[]),...(i===5||i===6?[1,2,16,16,19,86,94]:[]));
 if(c.month===10||c.month===11)list.push(4,4);
 if(c.winter)list.push(96,96,98,99,...(c.month===12?[100,100]:[]));
 return list;
}
// Each address has an offset and its own rotation. Rebuilding the nearby
// list or turning the camera cannot restart a routine.
function yardType(p){
 if(p.kind!=='home')return '';
 if(p.key?.endsWith('-yard')||p.seed%4===0)return 'lawn';
 if(p.seed%4===1)return 'workshop';
 return 'garden';
}
function schedule(place,now,weather,bus=null){
 const {kind,seed}=place,period=kind==='walk'?23+seed%10:kind==='stop'?34:kind==='home'?121:kind==='shop'?46:kind==='garage'?57:kind==='work'?58:51;
 const offset=seed%period,start=now-mod(now+offset,period),index=Math.floor((now+offset)/period);
 const cal=calendar(start,weather),band=cal.band;
 if(kind==='stop'&&bus&&(bus.dwell>0||bus.served))return {id:bus.dwell>0?59:58,u:bus.dwell>0?clamp(bus.dwell/12):clamp(bus.departure/24),duration:12,bus,index};
 // Sparse late shifts. Never run a noisy activity through the night.
 const step=band===8?(kind==='walk'||kind==='work'?3:6):band===7&&kind!=='walk'?2:1;
 if(mod(index+seed,step))return null;
 const yard=yardType(place);
 let list=choices(kind,cal);
 if(yard==='lawn'){
  // A shed and a bench occupy the same ground all day, including the
  // quieter stretches between jobs. Leave time between successive cuts.
  list=band<2||band>6?[17,20]:cal.winter?[20,9,17,19]:cal.rain?[9,20,19]:[1,20,19,9,17,4,20,19,9];
 }else if(yard==='workshop'){
  list=band<2||band>6?[7,20]:cal.rain?[7,9,20]:[5,7,20,12,9,7,13,20];
 }else if(yard==='garden')list=list.filter(id=>![1,5,12,13].includes(id));
 if(!list.length)return null;
 const id=list[mod(Math.floor((index+seed)/step)+Math.floor(seed/53),list.length)];
 const duration=id===1?115:kind==='home'?54+seed%15:period-1.4;
 const t=now-start;
 if(t>duration){
  if(kind!=='home'||t<duration+2||t>period-2)return null;
  const secondary=(band<2||band>=7?[20,7,17,19]:cal.winter?[10,11,19,20,96]:[2,8,9,15,17,19,20]);
  const next=yard==='lawn'?(id===20?9:20):yard==='workshop'?(id===7?20:7):secondary[mod(index+seed,secondary.length)];
  return {id:next,duration:period-4-duration,u:(t-duration-2)/(period-4-duration),index:index+.5};
 }
 return {id,duration,u:t/duration,bus,index};
}
// Regional events share a timeline, poses and collision bodies with daily life.
// Each row is an explicit GPS anchor [road, metres from A, signed lateral offset].
// Never reroll a scene in a render callback or write transient actors to a save.
const polandGroups=['Wieś i gospodarstwa','Pola i sady','Życie na wsi','Miasteczka','Osiedla z wielkiej płyty','Przedmieścia','Kamienice','Targowiska','Sklepy i usługi','Gastronomia','Szkoły','Urzędy i zdrowie','Ruch drogowy','Komunikacja miejska','Kolej i PKS','Motoryzacja','Drogi szybkiego ruchu','Przemysł i logistyka','Budowy','Służby ratunkowe','Sport','Ogrody działkowe','Tradycje','Bałtyk','Mazury i Podlasie','Góry','Śląsk','Polskie miasta','Burze','Polska zima'];
const polandRows=[
["Wiejski dom z czerwonej cegły","gospodarz maluje drewnianą furtkę.","paint","gate",3441,210,12.6],
["Stara drewniana chałupa","starsza kobieta siedzi na ławce przed domem.","sit","bench",3456,210,-9.4],
["Gospodarstwo rolne","rolnik naprawia starego Ursusa.","hammer","tractor",3429,210,12.6],
["Obora","gospodarz wyprowadza krowy na pastwisko.","walk","cow",3446,210,-9.4],
["Kurnik","kury wychodzą przez dziurę w ogrodzeniu.","cross","bird",3419,210,12.6],
["Stodoła","rolnik zrzuca siano z poddasza.","unload","hay",3434,210,-9.4],
["Chlew","gospodarz przewozi paszę taczką.","push","cart",3449,210,12.6],
["Studnia z korbą","kobieta wyciąga wiadro wody.","lift","bucket",3424,210,-9.4],
["Wiejska posesja","pies szczeka i biegnie wzdłuż płotu.","run","dog",3439,210,12.6],
["Podwórko gospodarcze","starszy mężczyzna ostrzy kosę.","swing","tool",3454,210,-9.4],
["Pole pszenicy","kombajn przesypuje zboże na przyczepę.","pour","trailer",2663,770,10.6],
["Pole ziemniaków","rodzina zbiera ziemniaki do worków.","bend","bag",3167,617,-11.2],
["Plantacja truskawek","pracownicy zapełniają łubianki.","bend","food",3196,638,11.2],
["Sad jabłoniowy","skrzynie z jabłkami trafiają na przyczepę.","load","box",3231,617,-11.2],
["Pole kukurydzy","sieczkarnia pracuje obok traktora.","drive","tractor",3263,617,11.2],
["Łąka","prasa formuje okrągłe bele siana.","roll","hay",3279,617,-11.2],
["Plantacja malin","pracownicy zbierają owoce pod foliowymi tunelami.","bend","box",5831,354,8.6],
["Pole rzepaku","fotograf wykonuje sesję zdjęciową.","photo","camera",5867,413,-8.6],
["Zaorane pole","bociany chodzą za traktorem.","walk","bird",5976,402,8.6],
["Droga polna","ciągnik wyjeżdża na asfalt, pozostawiając błoto.","turn","tractor",6034,390,-8.6],
["Remiza OSP","ochotnicy rozwijają węże podczas ćwiczeń.","roll","hose",3429,295,9.4],
["Świetlica wiejska","mieszkańcy przygotowują dekoracje na zabawę.","lift","flag",3444,210,-9.4],
["Sklep GS","kilku mieszkańców rozmawia przed wejściem.","talk","bag",3421,210,12.6],
["Wiejski przystanek","starsza pani czeka z torbami na autobus.","wait","bag",3436,210,-9.4],
["Przydrożny krzyż","mieszkanka wymienia kwiaty.","bend","flower",3449,295,9.4],
["Kapliczka","grupa mieszkańców uczestniczy w nabożeństwie majowym.","crowd","flower",3426,210,-9.4],
["Wiejskie boisko","zawodnicy samodzielnie malują linie.","paint","brush",3441,295,9.4],
["Skup owoców","tworzy się kolejka traktorów.","queue","tractor",3456,295,-9.4],
["Skład opału","ładowarka wsypuje węgiel na przyczepę.","load","loader",3431,210,12.6],
["Wiejski plac","mieszkańcy przygotowują wieniec dożynkowy.","reach","hay",3446,295,-9.4],
["Rynek miejski","kwiaciarka rozstawia sezonowe kwiaty.","lift","flower",333,100,13.8],
["Ratusz","pracownik zawiesza polskie flagi.","reach","flag",233,100,-10.6],
["Dom kultury","dzieci wychodzą z próby tanecznej.","crowd","bag",4498,15,13.8],
["Zabytkowa kamienica","konserwator odnawia fragment elewacji.","paint","ladder",4329,71,-10.6],
["Fontanna na rynku","dzieci biegają wokół strumieni wody.","run","water",957,100,12.3],
["Pomnik historyczny","delegacja składa kwiaty.","bend","flower",1128,100,-11.6],
["Miejska studnia","turysta fotografuje zabytkową konstrukcję.","photo","camera",4381,71,13.8],
["Lokalna piekarnia","mieszkańcy ustawiają się po świeży chleb.","queue","food",1440,100,-8.9],
["Tablica ogłoszeń","mężczyzna przykleja ogłoszenie o sprzedaży samochodu.","reach","paper",1611,100,12.3],
["Mały parking przy rynku","kierowca próbuje wyjechać spomiędzy ciasno zaparkowanych aut.","reverse","car",4295,71,-10.6],
["Dziesięciopiętrowy blok","mieszkaniec podlewa kwiaty na balkonie.","pour","flower",270,127,13.8],
["Trzepak","dwie osoby trzepią duży dywan.","swing","clothes",300,127,-10.6],
["Osiedlowy śmietnik","mieszkaniec wynosi starą szafkę.","carry","box",330,127,13.8],
["Ławka przed blokiem","starsze panie obserwują przechodniów.","sit","bench",97,151,-10.6],
["Wejście do klatki","kurier próbuje dodzwonić się domofonem.","reach","box",109,115,10.6],
["Balkon z zabudową","mieszkaniec otwiera przesuwne szyby.","open","window",122,15,-10.6],
["Osiedlowy parking","kierowca czeka, aż zwolni się miejsce.","wait","car",133,134,-10.6],
["Garaże blaszane","właściciel naprawia motorower.","bend","scooter",14600,15,-10.6],
["Piaskownica między blokami","dzieci budują ogromny zamek.","dig","bucket",55,127,10.6],
["Osiedlowy skwer","sąsiad dokarmia bezdomne koty.","bend","cat",67,151,-10.6],
["Osiedle zamknięte","ochroniarz wpuszcza samochód dostawczy.","open","gate",19729,145,8],
["Dom szeregowy","właściciel uruchamia robota koszącego.","bend","tool",19424,145,-8],
["Nowoczesna willa","automatyczne rolety opuszczają się wieczorem.","open","window",19607,145,8],
["Dom z fotowoltaiką","monter sprawdza instalację na dachu.","climb","ladder",19302,145,-8],
["Garaż dwustanowiskowy","właściciel wyprowadza motocykl.","push","scooter",19485,145,8],
["Przydomowy basen","rodzina rozkłada dmuchane zabawki.","lift","ball",19668,145,-8],
["Taras ogrodowy","mieszkańcy przygotowują grilla.","reach","firepit",19363,145,8],
["Nowa posesja","pracownicy układają kostkę brukową.","hammer","hammer",19546,145,-8],
["Dom z ogrodzeniem panelowym","właściciel montuje maty osłonowe.","reach","fence",19729,60,8],
["Osiedlowa droga wewnętrzna","dziecko uczy się jeździć na rowerze.","ride","bike",19424,60,-8],
["Brama przejazdowa","samochód powoli wyjeżdża z ciemnego podwórka.","drive","car",1289,100,11.8],
["Podwórko studnia","sąsiadki rozmawiają przez otwarte okna.","talk","window",1440,15,-8.9],
["Drewniane komórki","mieszkaniec wyciąga stary rower.","push","bike",4415,71,13.8],
["Kamienica z balkonami","kobieta rozwiesza pościel.","reach","clothes",484,100,-11.6],
["Stara oficyna","robotnicy wynoszą gruz w wiadrach.","carry","bucket",4313,71,13.8],
["Brukowana uliczka","dostawca ciągnie hałasujący wózek.","tow","cart",806,100,-12.1],
["Zaniedbana elewacja","wiatr odrywa fragment starego plakatu.","fly","paper",4347,71,13.8],
["Podwórkowa suszarnia","pranie powiewa między budynkami.","swing","clothes",1118,100,-8.4],
["Stara brama drewniana","mieszkaniec ręcznie otwiera oba skrzydła.","open","gate",273,100,13.8],
["Piwniczne okienko","kot wskakuje do środka.","jump","cat",1450,100,-12.1],
["Bazar miejski","sprzedawca zachwala pomidory.","sell","food",275,15,16.3],
["Stragan warzywny","klient wybiera ziemniaki.","look","food",4293,65,-10.6],
["Stoisko z jajkami","sprzedawca układa wytłaczanki.","lift","box",977,94,-10.6],
["Budka z truskawkami","kierowca zatrzymuje się na szybkie zakupy.","stop","car",4395,65,-10.6],
["Handel przydrożny","rolnik sprzedaje worki cebuli.","sell","bag",264,85,19],
["Pchli targ","klient ogląda stare radio.","look","stand",244,85,-10.6],
["Stoisko odzieżowe","wiatr przewraca stojak z ubraniami.","fall","clothes",335,15,16.3],
["Targ kwiatowy","sprzedawca podlewa sadzonki.","pour","flower",816,94,-10.6],
["Stoisko z choinkami","pracownik pakuje drzewko w siatkę.","load","tree",147,168,10.6],
["Targ staroci","dwóch klientów negocjuje cenę zabytkowej lampy.","talk","light",494,94,-10.6],
["Pod Żabką","klient wychodzi z hot dogiem.","walk","food",234,50,-13.8],
["Biedronka","pracownik zbiera pozostawione wózki.","push","cart",21961,20,-10.6],
["Lidl","klienci czekają przed otwarciem sklepu.","queue","cart",818,100,-13.8],
["Dino","samochód dostawczy blokuje część parkingu.","park","van",1301,100,-13.8],
["Apteka","starsza osoba zakłada okulary i sprawdza receptę.","look","paper",486,100,11.6],
["Zakład fryzjerski","fryzjer zamiata przed wejściem.","sweep","broom",21939,20,-10.6],
["Zakład szewski","klient odbiera naprawione buty.","carry","bag",1452,100,12.1],
["Punkt dorabiania kluczy","pracownik uruchamia szlifierkę.","spin","tool",576,35,-10.6],
["Lombard","klient wnosi telewizor.","carry","box",1175,15,8.8],
["Kantor","pracownik zmienia kursy na tablicy.","reach","sign",1542,35,-10.6],
["Bar mleczny","pracownicy wystawiają tablicę z daniem dnia.","carry","sign",956,100,-9.1],
["Budka z kebabem","nocą tworzy się długa kolejka.","queue","stand",1368,35,-8.9],
["Pizzeria","dostawca umieszcza zamówienie w torbie termicznej.","load","bag",644,100,11.8],
["Cukiernia","klient ostrożnie niesie tort.","carry","food",4365,50,-8.4],
["Lodziarnia","dziecko upuszcza lody.","fall","food",1610,100,12.3],
["Smażalnia ryb","pracownik otwiera okienko sprzedażowe.","open","window",795,100,-8.9],
["Karczma przydrożna","kierowca ciężarówki zatrzymuje się na obiad.","park","truck",1288,100,11.8],
["Budka z zapiekankami","sprzedawca wydaje zamówienie przez okienko.","sell","food",473,100,-8.4],
["Restauracja z ogródkiem","kelner rozkłada parasole.","open","umbrella",966,100,12.3],
["Grill przydrożny","dym z paleniska unosi się nad parkingiem.","smoke","firepit",1439,100,-8.9],
["Szkoła podstawowa","rodzice zatrzymują samochody przed rozpoczęciem lekcji.","stop","car",860,45,9.4],
["Przedszkole","dzieci spacerują parami w kamizelkach odblaskowych.","walk","clothes",4389,71,-10.6],
["Liceum","uczniowie wychodzą po ostatniej lekcji.","crowd","bag",472,85,11.6],
["Technikum samochodowe","uczniowie ćwiczą wymianę kół.","bend","wheel",884,100,-9.1],
["Szkolny Orlik","trener ustawia pachołki.","bend","cone",115,100,10.6],
["Przejście przy szkole","osoba w pomarańczowym stroju zatrzymuje ruch.","wave","sign",49,100,-10.6],
["Szkolny parking","nauczyciel wyciąga materiały z bagażnika.","unload","box",4373,50,10.6],
["Plac zabaw","rodzic pomaga dziecku zejść ze zjeżdżalni.","reach","ladder",1665,45,-9.4],
["Żłobek","rodzice składają wózki przed wejściem.","bend","stroller",794,26,12.1],
["Szkoła muzyczna","uczniowie wychodzą z futerałami instrumentów.","carry","suitcase",1343,45,-9.4],
["Urząd gminy","mieszkańcy czekają przed otwarciem.","queue","paper",4325,71,8.6],
["Urząd skarbowy","klient nerwowo przegląda dokumenty.","look","paper",4377,50,-8.4],
["Starostwo powiatowe","kierowca odbiera tablice rejestracyjne.","carry","sign",1521,100,10.6],
["ZUS","starsza osoba prosi przechodnia o wskazanie wejścia.","talk","sign",60,100,-10.6],
["Poczta Polska","pracownicy ładują przesyłki do samochodu.","load","box",1266,100,10.6],
["Przychodnia","pacjent wychodzi o kulach.","walk","tool",4309,50,-8.4],
["Szpital powiatowy","rodzina pomaga pacjentowi wsiąść do samochodu.","reach","car",72,100,10.6],
["Gabinet weterynaryjny","pies nie chce wejść do środka.","wait","dog",4411,50,-8.9],
["Centrum krwiodawstwa","podjeżdża specjalistyczny autobus.","park","bus",48,100,10.6],
["Sanatorium","grupa kuracjuszy rozpoczyna spacer z kijkami.","walk","tool",1105,100,-10.6],
["Rondo","kierowca objeżdża je ponownie po pomyleniu zjazdu.","turn","car",15527,39,8.9],
["Skrzyżowanie równorzędne","kierowcy wahają się, kto powinien ruszyć.","stop","car",75,168,-10.6],
["Lewoskręt","samochód czeka na lukę w ruchu.","wait","car",117,168,10.6],
["Wąska ulica","dwa auta próbują się minąć.","reverse","car",51,168,-10.6],
["Droga podporządkowana","kierowca zbyt mocno wysuwa przód pojazdu.","stop","van",4367,35,13.8],
["Droga krajowa","samochód wyprzedza wolno jadący traktor.","drive","tractor",332,15,-10.6],
["Parking równoległy","kierowca kilkukrotnie poprawia ustawienie auta.","park","car",64,15,10.6],
["Zatoka postojowa","taksówkarz pomaga klientowi z bagażem.","load","taxi",105,168,-10.6],
["Skrzyżowanie ze światłami","kierowca zagapia się i reaguje na klakson.","stop","car",39,168,10.6],
["Zwężenie jezdni","samochody wpuszczają się na suwak.","turn","car",322,74,-10.6],
["Przystanek autobusowy","pasażer biegnie do zamykających się drzwi.","run","bus",1253,50,13.8],
["Przystanek tramwajowy","tłum wysiada po zakończeniu pracy.","crowd","tram",655,72,-13.8],
["Pętla autobusowa","kierowca robi przerwę i pije kawę.","sit","bus",1092,50,16.3],
["Zajezdnia tramwajowa","technik sprawdza pantograf.","reach","tram",453,100,-13.8],
["Buspas","samochód osobowy próbuje opuścić niewłaściwy pas.","turn","car",15531,51,-13.8],
["Przystanek na żądanie","pasażer sygnalizuje kierowcy chęć wejścia.","wave","bus",4380,86,-11.8],
["Wiata przystankowa","ludzie chowają się przed ulewnym deszczem.","crowd","umbrella",14601,65,10.6],
["Stacja roweru miejskiego","użytkownik wypożycza rower.","push","bike",975,53,-13.8],
["Strefa hulajnóg","pracownik zbiera rozładowane pojazdy.","load","scooter",1421,50,13.8],
["Wejście do metra","pasażerowie znikają na ruchomych schodach.","crowd","bag",15121,53,-13.8],
["Dworzec PKP","podróżni ciągną walizki.","tow","suitcase",118,97,10.6],
["Dworzec PKS","kierowca otwiera boczne luki bagażowe.","open","bus",52,97,-10.6],
["Przejazd kolejowy","zapory opadają przed nadjeżdżającym pociągiem.","swing","barrier",767,67,10.6],
["Niestrzeżony przejazd","kierowca zatrzymuje się i rozgląda.","stop","car",40,97,-10.6],
["Bocznica kolejowa","lokomotywa przetacza wagony.","reverse","train",64,97,10.6],
["Mała stacja kolejowa","pasażerowie wsiadają do szynobusu.","queue","train",106,97,-10.6],
["Wiadukt kolejowy","przejazd ciężkiego pociągu powoduje drgania.","drive","train",232,155,13.8],
["Peron podmiejski","spóźniony pasażer obserwuje odjeżdżający pociąg.","look","train",76,97,-10.6],
["Parking przy dworcu","kierowca odbiera rodzinę z podróży.","park","car",117,45,10.6],
["Myjnia kolejowa","skład powoli przejeżdża między szczotkami.","spray","train",51,45,-10.6],
["Warsztat samochodowy","mechanik wyciąga się spod samochodu.","bend","car",19744,15,8],
["Wulkanizacja","pracownik przetacza komplet opon.","roll","wheel",19317,15,-8],
["Myjnia bezdotykowa","kierowca pokrywa samochód aktywną pianą.","spray","car",19439,15,8],
["Myjnia automatyczna","obracające się szczotki myją nadwozie.","spin","brush",19622,15,-8],
["Stacja kontroli pojazdów","diagnosta sprawdza światła.","look","light",19751,15,8],
["Oględziny auta","klient ogląda nadwozie miernikiem lakieru.","look","car",19324,15,-8],
["Salon samochodowy","pracownik wydaje nowy samochód.","talk","car",19446,15,8],
["Sklep motoryzacyjny","klient montuje nowe wycieraczki.","reach","car",19629,15,-8],
["Warsztat blacharski","pracownik prostuje uszkodzone drzwi.","hammer","car",19752,32,8],
["Lakiernia","lakiernik poleruje świeżo pomalowany błotnik.","polish","car",19302,60,-8],
["MOP","rodzina zatrzymuje się na odpoczynek.","park","car",3368,15,10],
["Parking dla ciężarówek","kierowca gotuje posiłek obok kabiny.","bend","food",3359,15,-10],
["Stacja Orlen","kierowca czyści przednią szybę.","sweep","car",495,15,10.6],
["Stacja LPG","klient tankuje samochód.","reach","hose",656,15,-10.6],
["Ładowarka samochodów elektrycznych","kierowca odpoczywa podczas ładowania.","sit","car",2579,23,10],
["Węzeł drogowy","samochód w ostatniej chwili próbuje zmienić pas.","turn","car",10025,15,-10],
["Pas awaryjny","kierowca ustawia trójkąt ostrzegawczy.","bend","sign",3359,2422,10],
["Punkt poboru opłat","kierowca szuka karty płatniczej.","look","paper",9947,15,-10],
["Pas rozbiegowy","ciężarówka powoli nabiera prędkości.","drive","truck",3368,100,10],
["Punkt kontroli ITD","inspektor kieruje ciężarówkę na wagę.","wave","truck",3359,100,-10],
["Centrum logistyczne","ciężarówka cofa do rampy.","reverse","truck",925,100,13.8],
["Magazyn","operator wózka widłowego układa palety.","lift","loader",442,100,-13.8],
["Fabryka","pracownicy wychodzą po zakończeniu zmiany.","crowd","bag",925,185,10.6],
["Tartak","ładowarka przekłada drewniane bale.","load","log",442,185,10.6],
["Betoniarnia","gruszka ustawia się pod zasobnikiem.","park","truck",925,15,10.6],
["Złomowisko","chwytak podnosi wrak samochodu.","lift","crane",3915,56,-8.8],
["Zakład recyklingu","prasa zgniata kartony.","push","box",15791,15,10.6],
["Skład budowlany","operator HDS rozładowuje pustaki.","unload","crane",3914,38,-8.8],
["Hurtownia napojów","dostawca przetacza skrzynki.","push","cart",21933,15,9.1],
["Sortownia kurierska","kilkanaście busów wyjeżdża kolejno na miasto.","drive","van",14626,26,-10.6],
["Budowa bloku","żuraw przenosi szalunki.","swing","crane",260,139,13.8],
["Budowa domu","murarz układa pustaki.","lift","box",290,127,-10.6],
["Remont elewacji","pracownicy montują styropian.","reach","ladder",74,91,10.6],
["Remont dachu","dekarz podaje dachówki.","climb","ladder",240,127,-10.6],
["Wykop kanalizacyjny","koparka ładuje ziemię na wywrotkę.","dig","loader",270,25,13.8],
["Remont chodnika","brukarz docina kostkę.","bend","tool",1430,168,-10.6],
["Budowa parkingu","walec zagęszcza podbudowę.","roll","loader",330,25,13.8],
["Budowa mostu","pracownicy montują zbrojenie.","hammer","tool",16134,15,-10.6],
["Rozbiórka budynku","koparka burzy fragment ściany.","swing","loader",19088,23,8.5],
["Wylewanie fundamentów","operator steruje pompą do betonu.","pour","hose",121,117,-10.6],
["Komisariat policji","policjanci wybiegają do radiowozu.","run","police",333,15,13.8],
["Kontrola drogowa","funkcjonariusz sprawdza dokumenty kierowcy.","look","paper",474,100,-8.4],
["Miejsce kolizji","policjant wykonuje zdjęcia uszkodzeń.","photo","camera",645,100,11.8],
["Remiza PSP","strażacy wyjeżdżają na sygnale.","drive","fire",293,100,-10.6],
["Pożar śmietnika","strażacy rozwijają linię gaśniczą.","roll","hose",957,15,12.3],
["Wypadek samochodowy","strażacy zabezpieczają miejsce zdarzenia.","reach","cone",1128,15,-8.4],
["Miejsce interwencji pogotowia","ratownicy wyjmują nosze z ambulansu.","unload","stretcher",1289,15,8.6],
["Awaria wodociągu","woda wypływa spod asfaltu.","splash","water",4503,15,-10.6],
["Uszkodzona latarnia","elektryk pracuje na podnośniku.","climb","light",1611,15,9.1],
["Nieprawidłowo zaparkowane auto","straż miejska zakłada blokadę.","bend","wheel",484,15,-8.4],
["Stadion piłkarski","kibice w szalikach idą na mecz.","crowd","flag",42,100,10.6],
["Boisko osiedlowe","piłka przelatuje przez ogrodzenie.","fly","ball",960,100,-9.1],
["Skatepark","młodzież ćwiczy skoki na deskorolce.","jump","scooter",1443,100,12.1],
["Siłownia plenerowa","starszy mężczyzna wykonuje ćwiczenia.","lift","tool",586,100,-10.6],
["Basen miejski","grupa dzieci wychodzi z mokrymi włosami.","crowd","bag",96,100,10.6],
["Kort tenisowy","zawodnik szuka piłki za ogrodzeniem.","look","ball",1552,100,-10.6],
["Hala sportowa","drużyna wysiada z autokaru.","crowd","bus",799,100,12.1],
["Ścieżka rowerowa","grupa kolarzy jedzie w zwartym szyku.","ride","bike",1230,100,-10.6],
["Pumptrack","rowerzysta pokonuje kolejne wzniesienia.","jump","bike",4303,15,13.8],
["Park linowy","instruktor zapina uczestnikowi uprząż.","reach","net",960,15,-9.1],
["Brama ROD","działkowicz otwiera bramę i wjeżdża samochodem.","open","gate",19728,128,8],
["Drewniana altanka","właściciel odnawia zewnętrzne deski.","paint","brush",19423,128,-8],
["Tunel foliowy","działkowiec podlewa pomidory.","spray","hose",19607,60,8],
["Grządki warzywne","starsza kobieta wyrywa chwasty.","bend","flower",19325,32,-8],
["Działkowy kompostownik","właściciel wysypuje skoszoną trawę.","pour","cart",19485,60,8],
["Przyczepa kempingowa na działce","rodzina rozstawia stolik.","lift","table",19668,60,-8],
["Małe oczko wodne","działkowicz karmi ryby.","pour","fish",19363,60,8],
["Drzewo owocowe","mężczyzna zrywa wiśnie z drabiny.","climb","ladder",19546,60,-8],
["Działkowa alejka","starsze małżeństwo prowadzi rowery.","push","bike",3287,1050,11.2],
["Wspólny kran","mieszkańcy napełniają konewki.","pour","bucket",19447,32,-8],
["Kościół parafialny","wierni wychodzą po niedzielnej mszy.","crowd","flower",1430,83,10.6],
["Dom weselny","goście witają młodą parę.","wave","flower",261,100,-10.6],
["Wiejska droga","mieszkańcy organizują bramę weselną.","open","gate",1108,100,10.6],
["Cmentarz","rodzina zapala znicze.","bend","light",16488,15,-10.6],
["Stoisko przy cmentarzu","sprzedawca układa chryzantemy.","reach","flower",4298,41,13.8],
["Rynek w grudniu","pracownicy montują miejską choinkę.","lift","tree",4469,35,-10.6],
["Jarmark bożonarodzeniowy","sprzedawca przygotowuje gorące napoje.","sell","stand",148,50,10.6],
["Ulica podczas Bożego Ciała","procesja czasowo zatrzymuje ruch.","cross","flower",75,83,-10.6],
["Plac dożynkowy","przejeżdżają udekorowane traktory.","drive","tractor",301,100,13.8],
["Centrum miasta 11 listopada","mieszkańcy niosą biało-czerwone flagi.","walk","flag",625,100,-10.6],
["Nadmorski deptak","turyści spacerują z goframi.","walk","food",9819,147,10.6],
["Wejście na plażę","rodzina niesie parawan i dmuchany materac.","carry","umbrella",9818,767,-10.6],
["Port rybacki","rybacy wyciągają sieci.","lift","net",9818,682,10.6],
["Nadmorska smażalnia","mewy krążą nad stolikami.","fly","bird",9818,547,-10.6],
["Molo","turyści robią wspólne zdjęcia.","photo","camera",9819,232,10.6],
["Latarnia morska","grupa turystów czeka na wejście.","queue","camera",9819,367,-10.6],
["Parking przy plaży","rodzina strzepuje piasek z ręczników.","swing","clothes",9818,407,10.6],
["Kemping nad Bałtykiem","wiatr utrudnia rozstawienie namiotu.","swing","net",9818,237,-10.6],
["Stoisko z bursztynami","sprzedawca prezentuje biżuterię.","sell","stand",9819,507,10.6],
["Nadmorski pensjonat","właściciel zmienia tabliczkę „Wolne pokoje”.","reach","sign",9819,677,-10.6],
["Przystań żeglarska","załoga stawia żagle.","lift","boat",12652,15,7.6],
["Pomost nad jeziorem","wędkarz zarzuca wędkę.","swing","tool",6068,319,-7.6],
["Wypożyczalnia kajaków","pracownicy ładują kajaki na przyczepę.","load","boat",12635,15,7.6],
["Leśny camping","turyści rozwieszają hamaki.","reach","net",13835,15,-8.6],
["Drewniana cerkiew","mieszkańcy wychodzą po nabożeństwie.","crowd","flower",13830,270,8.6],
["Łąka pod lasem","żubry pojawiają się w oddali.","walk","cow",12614,378,-8.6],
["Gniazdo bocianie","bocian ląduje na słupie.","fly","bird",12615,339,8.6],
["Droga przez mokradła","żurawie przechodzą po poboczu.","cross","bird",12621,352,-8.6],
["Przeprawa promowa","operator kieruje samochody na pokład.","wave","boat",12625,346,8.6],
["Gospodarstwo agroturystyczne","goście karmią kozy.","bend","goat",12653,105,-7.6],
["Góralska chata","właściciel układa drewno pod zadaszeniem.","lift","log",5043,204,8.8],
["Bacówka","baca przygotowuje oscypki.","reach","food",3304,350,-11.2],
["Górska polana","pasterz przeprowadza owce przez drogę.","cross","sheep",9034,237,10.6],
["Parking przy szlaku","turyści zakładają plecaki.","lift","bag",18434,37,10.6],
["Wyciąg narciarski","narciarze ustawiają się w kolejce.","queue","snow",2035,15,13.8],
["Górska serpentyna","autokar zajmuje część przeciwnego pasa.","turn","bus",19920,53,-8],
["Przydrożny punkt widokowy","kierowca zatrzymuje się zrobić zdjęcie.","photo","camera",3300,1150,11.2],
["Drewniany mostek","rowerzysta powoli przejeżdża nad potokiem.","ride","bike",6575,313,-8.6],
["Górskie schronisko","samochód terenowy dostarcza zaopatrzenie.","unload","car",8165,271,10.6],
["Bieszczadzka droga","jeleń wybiega z lasu.","cross","deer",9540,500,-10.6],
["Familoki","mieszkańcy rozmawiają przy czerwonych ramach okiennych.","talk","window",242,155,13.8],
["Kopalnia","górnicy wychodzą po zakończeniu zmiany.","crowd","tool",272,155,-10.6],
["Hałda","ciężarówki przewożą materiał.","drive","truck",302,155,13.8],
["Szyb kopalniany","obracają się koła maszyny wyciągowej.","spin","wheel",93,100,-10.6],
["Huta","nocą widoczna jest pomarańczowa poświata.","smoke","firepit",105,45,10.6],
["Stara fabryka włókiennicza","fotografowie wykonują sesję zdjęciową.","photo","camera",1441,100,-8.9],
["Robotnicze osiedle","hodowca wypuszcza gołębie.","fly","bird",94,100,10.6],
["Przemysłowa bocznica","przejeżdża skład wagonów z węglem.","drive","train",271,97,-10.6],
["Elektrociepłownia","para unosi się nad instalacjami.","smoke","water",303,50,13.8],
["Zabytkowy kompleks przemysłowy","przewodnik oprowadza wycieczkę.","crowd","flag",241,100,-10.6],
["Warszawska ulica z wieżowcami","pracownicy biurowi wychodzą na lunch.","crowd","food",4504,32,16.3],
["Krakowski Rynek","dorożka przewozi turystów.","ride","horse",474,15,-8.4],
["Wrocławska starówka","dzieci szukają krasnali.","look","camera",645,15,8.6],
["Gdańskie nabrzeże","statek wycieczkowy odpływa od przystani.","drive","boat",9820,15,-10.6],
["Łódzka ulica Piotrkowska","riksza przewozi pasażerów.","ride","bike",4348,32,13.8],
["Poznański rynek","turyści obserwują koziołki.","look","goat",4363,71,-10.6],
["Szczecińskie nabrzeże","żaglowiec przygotowuje się do wypłynięcia.","lift","boat",9772,360,10.6],
["Toruńska starówka","turyści wychodzą ze sklepu z piernikami.","walk","food",4397,71,-10.6],
["Zakopiańskie Krupówki","sprzedawca rozkłada regionalne wyroby.","sell","stand",147,45,10.6],
["Lubelskie Stare Miasto","uliczny artysta rysuje portret turysty.","paint","paper",475,100,-8.4],
["Zalana ulica","samochody tworzą wysokie rozbryzgi wody.","splash","car",635,100,11.8],
["Niedrożna studzienka","pracownik usuwa zalegające liście.","sweep","broom",293,15,-10.6],
["Przystanek podczas burzy","przechodnie stłaczają się pod dachem.","crowd","umbrella",323,100,13.8],
["Parking pod supermarketem","wiatr przesuwa pusty wózek.","roll","cart",1118,15,-8.4],
["Restauracyjny ogródek","kelnerzy szybko składają parasole.","open","umbrella",1279,100,11.8],
["Droga przez las","powalone drzewo blokuje przejazd.","fall","tree",1450,15,-8.9],
["Osiedlowy chodnik","pieszy próbuje naprawić wywinięty parasol.","reach","umbrella",1601,100,12.3],
["Tunel pod wiaduktem","kierowca zawraca przed głęboką wodą.","turn","car",485,100,-8.4],
["Ulica ze starymi drzewami","gałąź spada na zaparkowany samochód.","fall","log",263,83,13.8],
["Skrzyżowanie podczas burzy","awaria zasilania wyłącza sygnalizację.","stop","light",796,100,-8.9],
["Osiedlowy parking","kierowca skrobie zamarznięte szyby.","sweep","car",252,155,13.8],
["Zaśnieżona droga","pług odśnieża jezdnię i wyrzuca śnieg na pobocze.","drive","plow",312,155,-10.6],
["Oblodzona ulica","samochód ma problem z ruszeniem pod górę.","skid","car",148,155,10.6],
["Chodnik przed sklepem","pracownik rozsypuje piasek.","pour","bucket",171,126,-10.6],
["Zasypany podjazd","właściciel odkopuje samochód.","dig","spade",251,135,13.8],
["Górka osiedlowa","dzieci zjeżdżają na sankach.","ride","sled",172,100,-10.6],
["Zamarznięte jezioro","wędkarze siedzą przy przygotowanych przeręblach.","sit","fish",6575,15,8.6],
["Dach kamienicy","pracownicy zabezpieczają chodnik przed usuwaniem sopli.","reach","barrier",311,100,-10.6],
["Przystanek zimą","pasażerowie rozcierają dłonie i przestępują z nogi na nogę.","wait","bench",251,50,13.8],
["Pobocze zaśnieżonej drogi","kilku kierowców pomaga wypchnąć samochód z zaspy.","push","car",2084,126,-8.9]
];
const polandCache=new WeakMap();
function polandSites(E){
 if(polandCache.has(E))return polandCache.get(E);
 const models=Object.fromEntries(['lublin','ursus','syrena','125p','polonez','126p','warszawa','star','zuk','nysa','autosan','jelcz043','konstal105na'].map(id=>{
  const {length,width,height}=E.classicProfile(id);return [id,{length,width,height}];
 }));
 const places=polandRows.map(([label,event,motion,prop,road,d,lateral],i)=>{
  const r=E.roads[road],n=i+1,key='pl-'+n,point=E.lane(r,1,d,lateral);
  // Keep the customer at the storefront. GPS ends at the same lay-by
  // whether the player selected the shop or its street scene.
  const shop=n===81&&E.frogShops?.[0],destination=shop&&E.gpsSiteTarget(shop.id);
  return {...point,a:r.a+(lateral<0?PI:0),key,models,kind:'poland',edge:Math.abs(lateral)-r.width/2,lane:Math.abs(lateral)-r.width/4,seed:hash(key),n,label,event,motion,prop,road,d,lateral,
    target:destination?{...destination,poland:n}:{...E.lane(r,1,d,0),road,u:d,label,poland:n}};
 });
 const grid=new Map();
 for(const o of places){
  const k=Math.floor(o.x/160)*1000+Math.floor(o.y/160);
  if(!grid.has(k))grid.set(k,[]);grid.get(k).push(o);
 }
 const data={places,near(x,y,r=80){
  const result=[];
  for(let i=Math.floor((x-r)/160);i<=Math.floor((x+r)/160);i++)for(let j=Math.floor((y-r)/160);j<=Math.floor((y+r)/160);j++){
   for(const p of grid.get(i*1000+j)||[])if((p.x-x)**2+(p.y-y)**2<r*r)result.push(p);
  }
  return result;
 }};
 polandCache.set(E,data);return data;
}
function polandSchedule(p,now,weather={}){
 const {n,seed}=p,period=34+seed%23,clock=now+seed%71,index=Math.floor(clock/period),seconds=mod(clock,period);
 const variation=hash(seed+'-'+index);
 const duration=period-3-variation%9,storm=n>280&&n<=290;
 const active=seconds<duration&&(!storm||weather.rain>.04||weather.wet>.38||weather.wind>.48);
 return {id:100+n,index,duration,u:Math.min(1,seconds/duration),rest:Math.max(0,seconds-duration),active,variation,storm};
}
// Rounded warning domes. Sector brightness follows the reflector angle,
// so a beacon on the far side turns away before the near one lights up.
function polandBeacon(s,x,y,z,amber,phase,enabled=true){
 if(!s.draw)return;
 const count=s.detail?20:10;
 const profile=s.detail?[[.002,.151],[.047,.15],[.061,.133],[.132,.124],[.164,.112],[.185,.079],[.191,.003]]:[[0,.15],[.05,.15],[.145,.117],[.19,.01]];
 const lens=amber?['#ac550c','#f5971b','#ffd069','#fff3ba']:['#164e9b','#197cdf','#67d2ff','#e1fcff'];
 const ring=([h,r],a)=>[x+r*Math.cos(a),y+r*Math.sin(a),z+h];
 for(let i=0;i<count;i++){
  const a=i*TAU/count,b=(i+1)*TAU/count;
  const facing=Math.cos((a+b)*.5-phase);
  for(let j=1;j<profile.length;j++){
   const bottom=profile[j-1],top=profile[j];
   const level=!enabled?0:facing>.86?3:facing>.59?2:facing>0||j===profile.length-1?1:0;
   s.quad(ring(bottom,a),ring(bottom,b),ring(top,b),ring(top,a),j===1?'#263543':lens[level]);
  }
 }
}
// A two-axle diesel shunter. All dimensions are in metres in the local
// coordinate system of the rails, including the wheel/rail contact plane.
function shunter(s,x,y,length,travel,forward){
 const {box,rod,quad,detail}=s;
 const metal='#89949d',steel='#495361',black='#222932',frame='#283444',navy='#264863',blue='#376887',cream='#efe0b2',red='#a7342a',glass='#203845';
 const k=length/7.2;
 const B=(u,v,z,l,w,h,c)=>box(x+u*k,y+v,z,l*k,w,h,c);
 const R=(u,v,z,U,V,Z,r,c)=>rod([x+u*k,y+v,z],[x+U*k,y+V,Z],r,c);
 const shadow=(u,v)=>[x+u*k,y+v,.128];
 quad(shadow(-3.21,-.99),shadow(3.21,-.99),shadow(3.21,.99),shadow(-3.21,.99),'#343738');
 B(0,0,.68,6.41,1.54,.51,black);
 B(0,0,1,6.66,2.04,.22,frame);
 B(0,0,1.13,6.66,2.06,.08,cream);
 B(.92,0,1.61,4.02,1.52,.92,navy);
 B(.92,0,2.09,4.04,1.54,.08,blue);
 B(-2.45,0,1.54,.92,1.57,.78,navy);
 B(-1.24,0,2.05,1.71,2.03,1.79,blue);
 B(-1.24,0,2.56,1.74,2.05,.73,glass);
 B(-1.24,0,2.99,1.89,2.20,.14,frame);
 B(-1.24,0,3.09,1.76,1.93,.076,metal);
 B(.41,0,2.25,.21,.22,.36,black);
 B(.41,0,2.49,.29,.26,.15,steel);
 for(const j of [-1,1]){
  const u=3.25*j,v=.718*j;
  B(u,0,.77,.19,2,.37,red);
  B(-1.24+j*.883,0,2.56,.055,.062,.73,cream);
  for(const t of [-1,1]){
   R(u,.58*t,.8,j*3.54,.58*t,.8,.091,black);
   R(j*3.53,.58*t,.8,j*3.59,.58*t,.8,.164,steel);
   R(u,.7*t,1.39,j*3.33,.7*t,1.39,.114,frame);
   R(j*3.33,.7*t,1.39,j*3.35,.7*t,1.39,.081,j===forward?'#ffefbc':'#bc3933');
   B(-1.24+t*.84,j*1.017,2.55,.083,.08,.88,cream);
   const ax=1.96*t;
   R(ax,v-.096,.524,ax,v+.096,.524,.399,black);
   R(ax,v,.524,ax,j*.832,.524,.298,steel);
   R(ax,j*.81,.524,ax,j*.872,.524,.14,metal);
   if(detail){
    const a=travel/.399;
    R(ax-.249*Math.cos(a)/k,j*.844,.524-.249*Math.sin(a),ax+.249*Math.cos(a)/k,j*.844,.524+.249*Math.sin(a),.028,frame);
    B(ax,j*.902,.644,.28,.126,.25,frame);
    for(let i=0;i<3;i++)B(ax,j*.908,.79+i*.046,.81-.14*i,.093,.033,steel);
   }
  }
  B(-1.24,1.035*j,2.58,.068,.044,.78,cream);
  B(-1.24,1.035*j,2.81,1.57,.034,.064,'#658898');
  B(-1.24,1.027*j,1.84,1.7,.03,.126,cream);
  B(.92,j*.77,1.84,4.01,.032,.119,cream);
  B(2.23,j*.78,1.51,1,.043,.43,frame);
  if(detail){
   for(let i=0;i<8;i++)B(1.84+i*.114,j*.808,1.51,.035,.034,.41,metal);
   for(let i=0;i<4;i++)B(-.16+i*.45,j*.779,1.49,.029,.027,.51,steel);
   for(const edge of [-1,1])R(3.19*edge,j*.93,1.15,3.19*edge,j*.93,1.94,.025,cream);
   for(const height of [1.56,1.95]){
    R(-.33,j*.93,height,3.19,j*.93,height,.022,cream);
    R(u,-.93,height,u,.93,height,.023,cream);
   }
   for(const z of [.41,.61,.81])B(-2.81,j*.93,z,.64,.21,.049,metal);
  }
 }
}

// Vehicle identity and motion outlive the short activity of the people
// at the same site. Several activities use tools as their primary prop.
const fleetProps=new Set(['car','van','tractor','bus','tram','truck','police','fire','loader','taxi','plow','train']);
const servicePlots=new Set([11,16,19,104,107,115,143,154,155,158,162,164,167,168,174,190,192,193,196,199,200,257,289,295]);
function hasFleet(p){return fleetProps.has(p.prop)||servicePlots.has(p.n);}
// Special equipment keeps its original loading bed, working arms or
// patient access. A ring loft gives each cab a curved nose, inset glass,
// swept A-pillars and a convex roof without changing the working points.
function utilityCab(s,x,y,a,L,W,z,H,body){
 if(!s.draw)return;
 const c=Math.cos(a),d=Math.sin(a),hw=W*.5;
 const at=(f,l,h)=>[x+f*c-l*d,y+f*d+l*c,z+h*H];
 function section(t,nose,rear,k){
  const f=L*nose,r=L*rear,b=k*hw,cut=Math.min(L*.092,b*.18);
  return [[f,-b+cut],[f,b-cut],[f-cut*.34,b-.34*cut],[f-cut,b],[r+cut,b],[r,b-cut],
   [r,-b+cut],[r+cut,-b],[f-cut,-b],[f-cut*.34,-b+.34*cut]].map(([u,v])=>at(u,v,t));
 }
 const dark='#23303a',glass='#476579';
 let prev=section(0,.407,-.46,.90);
 for(const [t,front,rear,width,color] of [[.08,.465,-.48,.98,dark],[.37,.5,-.50,1,body],
  [.46,.488,-.495,.995,body],[.49,.469,-.485,.973,dark],[.79,.365,-.465,.942,glass],
  [.89,.332,-.46,.924,'#88a5b1'],[.93,.323,-.455,.922,dark],[.971,.336,-.481,.95,body],[1,.27,-.406,.881,body]]){
  const ring=section(t,front,rear,width);
  for(let i=0;i<ring.length;i++){
   const j=(i+1)%ring.length;
   const frame=t>=.49&&t<=.89&&i!==0&&i!==3&&i!==5&&i!==7;
   s.quad(prev[i],prev[j],ring[j],ring[i],frame?body:color);
  }
  prev=ring;
 }
 for(let i=1;i<9;i+=2)s.quad(prev[0],prev[i],prev[i+1],prev[i+2],body);
 for(const j of [-1,1]){
  const l=hw*j;
  s.rod(at(-L*.33,l*.968,.428),at(-L*.17,l*.968,.428),.018,dark);
  if(s.detail){
   s.rod(at(L*.31,l*.934,.82),at(L*.29,l*1.12,.798),.019,dark);
   s.rod(at(L*.29,l*1.12,.798),at(L*.29,l*1.12,.672),.039,dark);
   s.rod(at(L*.467,j*hw*.65,.505),at(L*.427,j*hw*.12,.579),.012,dark);
  }
 }
}
function polandEvent(s){
 const {place:p,job,t,person,box,rod,ball,quad,solid,detail,draw}=s;
 const {n,motion:m,prop:k}=p;
 // The full-size paint booth and service apron are drawn once by drivingPaint.
 if(n!==160)polandVenue(s,n,job.active);
 const fleet=hasFleet(p);
 if(!job.active&&!fleet)return;
 const {sin,cos,abs}=Math;
 const clock=fleet?(job.motionTime??(job.index*(34+p.seed%23)+t+(job.rest||0)+p.seed%123*.01)):t+(job.variation%123)*.01;
 const pulse=sin(clock*2.7),w=.5+.5*pulse;
 const cycle=mod(clock,8)/8,traverse=-cos(TAU*cycle),go=sin(TAU*cycle),arc=Math.max(0,sin(cycle*PI));
 const steel='#8999a2',dark='#28343e',light='#f6eee0',red='#be4035',yellow='#e5a436',wood='#915a36',leaf='#40734b',blue='#26557a',ice='#cee3ed',water='#6cb4d1',orange='#e37426';
 const palette=[blue,red,'#447a6d','#735476','#a25236','#4d5969',yellow];
 const paint=palette[(n+p.seed)%palette.length],winter=n>=291||n>=251&&n<=260||[79,226,227,279].includes(n);
 const wheel=(x,y,z,r,turn=0)=>{
  rod([x,y-.07,z],[x,y+.07,z],r,dark);rod([x,y-.084,z],[x,y+.084,z],r*.53,steel);
  if(detail)for(const side of [-1,1])rod([x-r*.45*cos(turn),y+side*.09,z-r*.45*sin(turn)],[x+r*.45*cos(turn),y+side*.09,z+r*.45*sin(turn)],.018,light);
 };
 const mist=(x,y,z,steam=false)=>{
  if(!draw)return;for(let i=0;i<(detail?10:5);i++){
   const q=mod(i*.173+clock*.49,1),r=(steam?.11:.041)*(1+q*1.3);
   ball(x+q*(steam?.78:1.35),y+(n===292?1.96*q:0)+sin(i*4+clock)*q*.39,z+(steam?q*2:1.3*4*q*(1-q)),r,r,r,steam?'#acaeac':winter?'#e6f5fd':water);
  }
 };
 const hands=(x,y,a,extra={})=>person(x,y,a,{role:'adult',color:paint,look:.34*sin(clock*1.2),...extra});
 function vehicle(type,x,y,a=0,code='motor'){
  if(type==='train'){
   const length=n===144?7.2:6.3,body=solid(code,x,y,length,2.2,3.13,a);
   body.motorType=type;body.period=n===144?26:13;body.phase=mod(job.railTime??clock,body.period);
   if(draw)shunter(s,x,y,length,x,job.railDir||1);
   return;
  }
  // A display car, bus or emergency vehicle now uses the same shell, tyre
  // geometry, paint and metric footprint as its moving counterpart. Keep
  // identity independent of the viewer, weather and current animation.
  const motor=code==='motor',index=p.seed+(motor?0:1),regular=['125p','syrena','polonez','126p','warszawa'];
  const model=type==='bus'?(n===142||n===207||n===256?'jelcz043':'autosan'):
   type==='tram'?'konstal105na':type==='truck'?(n===162?'zuk':'star'):
   type==='fire'||type==='plow'?'star':type==='loader'||type==='tractor'?'ursus':
   type==='police'||n===144||n===160?'polonez':type==='van'?(n===180?'nysa':'lublin'):
   type==='taxi'?'125p':regular[index%regular.length];
  const col=type==='taxi'?yellow:type==='tram'?'#a63835':type==='fire'?red:type==='police'?'#3266a4':
   type==='plow'?orange:type==='bus'?(n===119?light:yellow):type==='loader'?'#df9d32':type==='tractor'?'#c0522c':
   motor?paint:palette[(p.seed+3)%palette.length];
  const {length:L,width:W,height:H}=p.models[model];
  const body=solid(code,x,y,L,W,H,a);
  Object.assign(body,{motorType:type,model,kind:type==='tram'||type==='bus'?type:'car',color:col});
  if(type==='police'||type==='fire'){
   body.serviceMark=type==='police'?0:2;
   body.sceneBeacon=job.active!==false;
  }
  const c=cos(a),d=sin(a),part=(u,v,z,l,b,h,color)=>box(x+u*c-v*d,y+d*u+v*c,z,l,b,h,color,a);
  const blade=L*.5+.59;
  if(type==='plow')solid('blade',x+c*blade,y+d*blade,.32,2.84,.72,a+.28);
  if(!draw)return;
  for(const sign of [-1,1]){
   const u=sign*L*.3,v=W*.46;
   const at=(f,l)=>[x+c*(u+f)-d*l,y+d*(u+f)+c*l,.024];
   quad(at(-.12,-v),at(.12,-v),at(.12,v),at(-.12,v),'#454b44');
  }
  if(type==='taxi')part(0,0,H+.08,.31,.52,.15,yellow);
  if(type==='plow'){
   box(x+blade,y,.34,.25,2.8,.62,orange,.28);box(x+blade,y,.08,.3,2.83,.1,dark,.28);
   for(const j of [-1,1])rod([x+L*.5-.08,y+j*.67,.53],[x+blade-j*.19,y+j*.67,.27],.061,steel);
   polandBeacon(s,x+L*.34,y,H+.02,true,clock*10);mist(x+blade,y+.93,.09);
  }
  if(type==='loader'){
   const h=.51+1.64*w;
   for(const side of [-.76,.76]){
    rod([x,y+side,1.09],[x+2.35,y+side,h],.095,yellow);
    rod([x+.12,y+side,.74],[x+1.53,y+side,1.09+(h-1.09)*.63],.064,steel);
   }
   part(2.35,0,h,.71,1.64,.14,steel);
   part(2.04,0,h+.14,.09,1.64,.34,steel);
  }
 }
 function animal(type,x,y,z=0,i=0){
  const bird=type==='bird',big=type==='cow'||type==='horse',scale=bird?.29:big?1.38:type==='cat'?.48:type==='dog'?.63:type==='deer'?1.11:.85;
  const pale=type==='sheep'||bird&&n!==248,fur=pale?light:type==='cow'&&n!==246?'#d9c3a4':n===246?'#493728':'#99623c';
  const cross=n===253||n===260,dir=go<0?-1:1,feet=clock*(cross?10:5)+i;
  const pt=(u,v,h)=>[x+(cross?v:dir*u)*scale,y+(cross?-u:v)*scale,z+h*scale];
  const part=(u,v,h,L,W,H,c)=>ball(...pt(u,v,h),(cross?W:L)*scale,(cross?L:W)*scale,H*scale,c);
  const line=(a,b,r,c=dark)=>rod(pt(...a),pt(...b),r*scale,c);
  part(0,0,.65,.56,.235,.26,fur);part(.54,0,.89+.06*sin(feet),.215,.16,.19,bird?light:dark);
  line([.3,0,.68],[.53,0,.92],.108,fur);
  if(bird){
   line([.64,0,.89],[1.04,0,.86],.048,orange);
   for(const j of [-1,1])line([0,0,.65],[0,.79*j,.71+.43*sin(feet*2)],.11,fur);
  }
  if(type==='deer'||type==='goat')for(const j of [-1,1]){
   line([.53,0,1],[.37,.26*j,1.43],.035,wood);line([.43,.18*j,1.26],[.65,.23*j,1.49],.029,wood);
  }
  if(!bird||z<.3)for(const j of [-1,1])for(const l of bird?[1]:[-1,1])
   line([l*.32,j*.14,.58],[l*.32+.145*sin(feet)*l*j,j*.15,.045],bird?.038:.058,bird?orange:dark);
  if(n===4)part(-.18,-.19,.65,.211,.06,.18,dark);
  if(!bird&&z<.3)solid('pet'+i,x,y,scale*1.17,scale*.45,scale*.9,cross?-PI/2:0);
 }
 // Local trades, harvesting and front yards. All loose produce is decorative.
 if(n<=100){
  const amber='#d6a950',straw='#ebca77',rose='#cf3361',garnet='#941e28';
  function crate(x,y,z,c,id){
   if(id)solid(id,x,y,.72,.57,z+.29);
   box(x,y,z+.13,.72,.57,.26,wood);
   box(x,y-.289,z+.16,.72,.022,.034,straw);
   if(draw)for(let i=0;i<6;i++)ball(x-.213+.21*(i%3),y-.124+.24*Math.floor(i/3),z+.276,.102,.102,.077,c);
  }
  function trailer(x,y,fill){
   solid('wagon',x,y,2.73,1.62,1.49);
   box(x,y,.64,2.73,1.55,.23,dark);
   for(const j of [-1,1]){
    box(x,y+j*.734,1.1,2.67,.09,.76,leaf);
    box(x+j*1.31,y,1.1,.09,1.53,.76,leaf);
    for(const q of [-1,1])wheel(x+q*.89,y+j*.77,.375,.375);
    box(x+j*.62,y-.794,1.1,.082,.047,.76,steel);
   }
   if(fill)box(x,y,1.07+.205*job.u,2.52,1.32,.59+.41*job.u,fill);
  }
  if(n===1){
   const z=.41+.69*w,X=.46*traverse;
   solid('palisade',0,1.17,2.41,.124,1.29);
   for(let i=-6;i<=6;i++)box(i*.187,1.17,.642,.164,.101,1.28,i*.187<X?blue:wood);
   for(const h of [.21,.98])box(0,1.23,h,2.4,.062,.12,wood);
   hands(X,.41,PI/2,{bend:.5*(1-w),right:[.53,.17,z],left:[.25,-.26,.85],walking:true,v:.3});
   rod([X-.17,.94,z],[X-.17,1.09,z+.14],.029,wood);
   box(X-.17,1.08,z+.145,.135,.057,.13,blue);
   rod([1.14,.28,.014],[1.14,.28,.37],.164,steel);
   rod([1.14,.28,.37],[1.14,.28,.39],.143,blue);return;
  }
  if(n===5||n===9){
   for(const j of [-1,1]){
    const x=j*2.15;
    solid('pen'+j,x,1.18,3.62,.13,.98);
    for(const h of [.25,.83])box(x,1.18,h,3.62,.105,.118,wood);
    for(let a=-1;a<=1;a++)box(x+a*1.69,1.18,.52,.13,.14,1.04,wood);
   }
   if(n===5){
    for(let i=0;i<5;i++){
     const q=mod(clock*.115+i/5,1),x=sin(q*7)*Math.max(0,q-.18)*3;
     animal('bird',x,1.75-3.1*q,0,i);
    }
    return;
   }
  }
  if(n===6){
   const q=mod(clock,4.4)/4.4,r=smooth(.23,.85,q);
   const X=-.42+1.96*r,Y=1.88-1.83*r,Z=4.53-4.22*r*r;
   hands(-.79,2.18,-PI/2,{z:4.13,bend:.39+.53*sin(q*PI),right:[.52,.15,.74],left:[.59,-.19,.71]});
   box(-.37,2.24,4.07,2.1,.89,.14,wood);
   box(X,Y,Z,1.19,.66,.53,amber,r*.4);
   for(const j of [-1,1])box(X+.32*j*cos(r*.4),Y+.32*j*sin(r*.4),Z,.056,.68,.55,straw,r*.4);
   if(draw&&q>.8)for(let i=0;i<6;i++)box(1.5+sin(i*4)*.98,cos(5*i)*.5,.063+.31*sin(PI*(q-.8)*5),.17,.069,.05,straw,i);
   if(Z<1)solid('bale',X,Y,1.19,.66,.53,r*.4);return;
  }
  if(n===8){
   const h=1.13+1.13*(.5+.5*sin(clock*1.1)),a=clock*2.56;
   const v=.31*cos(a),u=.31*sin(a);
   rod([-1.15,3.62,1.56],[-1.15,3.62+v,1.56+u],.046,wood);
   rod([-1.15,3.62+v,1.56+u],[-1.55,3.62+v,1.56+u],.046,steel);
   hands(-1.74,3.18,.69,{right:[.44,-v,1.56+u],left:[.37,.19,1.3]});
   rod([0,3.62,2.49],[0,2.98,h],.019,wood);
   rod([0,2.98,h-.34],[0,2.98,h],.205,steel);
   rod([0,2.98,h],[0,2.98,h+.018],.184,water);return;
  }
  if(n===10){
   hands(0,.2,-PI/2,{old:true,bend:.36,right:[.42,.22+pulse*.24,1.03],left:[.41,-.19,.91]});
   rod([-.52,-.25,.1],[-.13,-.25,1.39],.039,wood);
   rod([-.15,-.25,1.03],[.68,-.25,.97],.038,steel);
   rod([.68,-.25,.97],[.97,-.25,.87],.025,steel);
   rod([.22+pulse*.24,-.22,1.04],[.32+pulse*.24,-.33,.97],.045,dark);return;
  }
  if(n===11||n===15||n===29){
   trailer(2.28,.24,n===29?dark:n===15?leaf:amber);
   if(n===29){
    vehicle('loader',-1.55,.24);
    if(w>.72)for(let i=0;i<6;i++){
     const q=mod(i*.17+clock*1.48,1);
     ball(1.15+.42*q,.24+.38*sin(i*2),2.12-.91*q*q,.094,.09,.078,dark);
    }
   }else{
    const x=-2.21;
    vehicle('tractor',x,.06);
    box(x-.48,.06,2.12,2.18,1.84,.79,n===11?red:leaf);
    box(x-.47,.06,2.56,2.29,1.9,.104,amber);
    rod([x-.45,.08,2.37],[-.69,.23,3.39],.18,steel);
    rod([-.69,.23,3.39],[1.99,.23,3.39],.156,steel);
    rod([1.99,.23,3.39],[2.23,.23,3.01],.16,dark);
    for(let j=0;j<(detail?12:6);j++){
     const q=mod(clock*.99+j/(detail?12:6),1);
     box(2.23+q*.24*sin(j),.23+q*.27*cos(j),3.01-(1.61-.41*job.u)*q*q,.095,.12,.13,n===11?straw:leaf);
    }
    rod([-.04,-1.09,.44],[-.04,1.23,.44],.29,dark);
    for(const j of [-1,1])rod([-.61,j*.64,.66],[-.04,j*.64,.44],.05,steel);
    solid('reel',-.04,.07,.6,2.32,.77);
    if(detail)for(let i=0;i<5;i++){
     const a=clock*2+TAU*i/5;
     rod([-.04+.32*cos(a),-1.12,.44+.32*sin(a)],[-.04+.32*cos(a),1.26,.44+.32*sin(a)],.035,amber);
    }
   }
   return;
  }
  if([12,13,14,17].includes(n)){
   const c=n===12?amber:n===17?rose:red;
   if(n===14)trailer(2.93,.49);
   for(let i=0;i<(n===14?2:3);i++){
    const x=-3.13+i*2.48,Y=i%2?.62:-.36;
    const q=.5+.5*sin(i+clock*1.61),h=n===14?.49+q*1.17:.17+.46*q;
    hands(x,Y,0,{color:palette[i],bend:.87*(1-q),crouch:n===14?.3*(1-q):.68-.31*q,right:[.54,.09,h],left:[.46,-.13,h]});
    if(n===12){
     rod([x+.68,Y,.018],[x+.68,Y,.41],.29,straw);
     for(let j=-1;j<=1;j++)ball(x+.66+j*.135,Y,.43,.091,.128,.069,amber);
    }else crate(x+.67,Y,.012,c,'harvest'+i);
    ball(x+.54,Y+.09,h,.088,.092,.071,c);
   }
   if(n===14){
    const x=.77+1.12*traverse;
    hands(x,-1.38,0,{walking:true,v:abs(go)*.88,right:[.52,.24,1.08],left:[.52,-.24,1.08]});
    crate(x+.51,-1.38,.92,c);
    crate(2.47,.49,1.13,c);crate(3.33,.49,1.13,c);
   }
   return;
  }
  if(n===16){
   const q=cycle,X=-1.31-1.55*smooth(.21,.63,q),z=1.05-.41*smooth(.21,.5,q);
   vehicle('tractor',2.34,.25);
   rod([.83,.25,.58],[.25,.25,.58],.08,dark);
   box(-.39,.25,1.22,1.79,1.43,1.61,leaf);
   box(-.39,.25,1.94,1.73,1.46,.21,amber);
   solid('press',-.39,.25,1.79,1.43,2.06);
   wheel(-.22,-.54,.34,.34);wheel(-.22,1.04,.34,.34);
   rod([X,-.49,z],[X,1,z],.624,straw);
   rod([X,-.51,z],[X,-.484,z],.49,amber);
   solid('hay',X,.26,1.25,1.5,1.29);return;
  }
  if(n===18)hands(1.31,1.17,-PI/2,{color:light,right:[.07,.49,1.03],left:[.05,-.49,1.02]});
  if(n===19){
   const x=traverse*1.35;
   vehicle('tractor',x+1.57,.57);
   for(let i=0;i<3;i++){
    const X=x-.61-.75*i,y=-.4+.58*sin(i*3+clock*.6);
    for(const j of [-1,1])rod([X+.085*j,y,.61],[X+.085*j+.097*sin(clock*4)*j,y,.015],.021,orange);
    ball(X,y,.694,.31,.135,.182,light);
    rod([X+.17,y,.74],[X+.28,y,1.12+.25*pulse],.057,light);
    rod([X+.28,y,1.12+.25*pulse],[X+.59,y,1.08+.32*pulse],.032,orange);
   }
   return;
  }
  if(n===21){
   for(const j of [-1,1])hands(j*1.52,.16,PI/2,{color:dark,bend:.41,right:[.41,.19,.71],left:[.42,-.19,.74]});
   for(let i=-6;i<6;i++)rod([i*.25,.56,.71-.66*sin(PI*(i+6)/12)],[(i+1)*.25,.56,.71-.66*sin(PI*(i+7)/12)],.059,red);
   mist(1.52,.57,.72);return;
  }
  if(n===27){
   const x=2.82*traverse;
   hands(x,.18,0,{bend:.51,walking:true,v:abs(go)*2,right:[.44,.21,.83],left:[.41,-.21,.84]});
   rod([x+.41,.21,.81],[x+.79,.21,.16],.032,steel);
   wheel(x+.79,.21,.15,.15,clock*4);
   box((x-2.02)/2,.21,.021,Math.max(.01,x+3.62),.14,.033,light);return;
  }
  if(n===28){vehicle('tractor',-2.1+.16*traverse,.47,0,'first');vehicle('tractor',1.87+.16*traverse,.47,0,'second');return;}
  if(n===30){
   const q=clock*.71;
   for(let j=0;j<14;j++){
    const a=j*TAU/14+q;
    ball(.57*cos(a),.41,1.13+.57*sin(a),.146,.109,.16,j%3?straw:rose);
   }
   for(const d of [-1,1])hands(d*1.04,.4,d>0?PI:0,{right:[.44,.15,1.2+.16*pulse],left:[.47,-.13,.92]});
   return;
  }
  if(n===33||n===35){
   for(let i=0;i<4;i++){
    const a=clock*(n===35?1.37:.69)+i*PI/2,x=1.81*cos(a),y=.65+sin(a)*.94;
    hands(x,y,a+PI/2,{color:palette[i],child:true,walking:true,jogging:n===35,v:1.84,z:n===33?.12*abs(sin(a*2)):0});
   }
   if(n===35)mist(0,1.23,.08);return;
  }
  if(n===39||n===90){
   const Y=n===39?2.53:1.08;
   hands(0,Y,PI/2,{right:[.53,.19,1.52+.21*pulse],left:[.53,-.2,1.63]});
   if(n===90){box(0,Y+.62,1.02,1.69,.14,2.02,dark);solid('rates',0,Y+.62,1.71,.15,2.04);}
   box(0,Y+.53,1.52,.75,.04,.81,n===39?light:dark);
   for(let i=0;i<4;i++)box(.012,Y+.49,1.27+i*.17,.48+.11*sin(i),.03,.064,n===39?blue:i%2?red:leaf);
   return;
  }
  if(n===41||n===46){
   const x=-2.05;
   box(x,1.84,3.09,3.79,1.43,.16,steel);
   hands(x,1.69,-PI/2,{z:3.19,bend:.34,right:[.47,.23,1.06+.11*pulse],left:[.44,-.21,1.13]});
   for(let j=-3;j<=3;j++)box(x+j*.6,1.19,3.66,.045,.06,1.02,dark);
   box(x,1.19,4.15,3.67,.07,.064,dark);
   if(n===41){
    box(x,1.04,3.86,1.85,.31,.31,wood);
    for(let j=-3;j<=3;j++)ball(x+j*.24,1.02,4.04,.14,.11,.113,j%2?red:rose);
    rod([x+.22,1.22,4.11],[x+.22,1.22,4.39],.136,leaf);
    rod([x+.22,1.22,4.23],[x+.61,.94,4.41+.12*pulse],.037,leaf);
    for(let i=0;i<5;i++)ball(x+.63,.95,4.43-.34*mod(i*.2+t*2.3,1),.022,.019,.033,water);
   }else{
    box(x-1.17,1.21,4.68,1.24,.07,1.05,blue);
    box(x+.29-1.34*w,1.08,4.68,1.36,.07,1.05,'#87a4b4');
    box(x,1.19,5.23,3.67,.09,.09,dark);
   }return;
  }
  if(n===42){
   box(0,3.12,1.46,3.94,.083,2.03,garnet);
   for(const j of [-1,1]){
    const x=j*.93,z=1.29+.36*sin(clock*5+j),y=2.75+.29*cos(clock*5+j);
    hands(x,2.12,PI/2,{bend:.18,right:[.45,.18,z-.24],left:[.39,-.15,1.15]});
    rod([x-.18,2.57,z-.24],[x-.18,y,z+.12],.035,wood);
    rod([x-.18,y-.017,z+.12],[x-.18,y+.017,z+.12],.14,straw);
    box(j*1.71,3.044,1.46,.13,.03,1.91,amber);
    box(0,3.044,1.46+j*.86,3.52,.03,.11,amber);
   }return;
  }
  if(n===44)hands(-.61,.22,-PI/2,{old:true,seated:true,color:rose,look:.49*pulse});
  if(n===48||n===55){
   const X=n===48?0:1.93*traverse;
   for(const j of [-1,1])wheel(X+j*.69,.11,.323,.323,n===48?0:clock*4);
   rod([X-.68,.11,.32],[X+.36,.11,.62],.099,dark);
   rod([X+.69,.11,.32],[X+.45,.11,1.11],.054,steel);
   box(X-.28,.11,.77,.81,.39,.113,dark);ball(X+.17,.11,.75,.32,.201,.193,red);
   rod([X+.45,-.23,1.08],[X+.45,.43,1.08],.032,dark);
   solid('motorbike',X,.11,2.01,.43,.96);
   hands(X,-.56,n===48?PI/2:0,{walking:n===55,v:.88,bend:n===48?.62:.17,crouch:n===48?.82:0,right:n===48?[.51,.19,.39+.079*pulse]:[.47,.37,1.08]});
   return;
  }
  if(n===49){
   solid('sandcastle',0,.17,1.17,.88,.71);
   box(0,.17,.217,1.13,.86,.43,amber);
   for(const i of [-1,1])for(const j of [-1,1])rod([i*.46,.17+j*.29,.02],[i*.46,.17+j*.29,.67],.17,straw);
   rod([0,.17,.42],[0,.17,1.09],.018,wood);
   box(.134,.17,1.01,.26,.038,.14,red);
   for(const i of [-1,1]){
    hands(i*1.07,.16,i>0?PI:0,{child:true,color:i>0?rose:blue,crouch:.66,bend:.43,right:[.39,.14,.45+.12*sin(i+clock*3)]});
    rod([i*1.19,-.37,.02],[i*1.19,-.37,.33],.176,i>0?blue:red);
   }
   return;
  }
  if(n===50){
   for(let i=0;i<3;i++)animal('cat',i*.75-.81,.54-.45*(i%2),0,i);
   hands(.11,-.77,PI/2,{crouch:.76,bend:.68,right:[.47,.094,.32+.119*pulse]});
   rod([.11,-.3,.015],[.11,-.3,.117],.19,red);return;
  }
  if(n===52){
   hands(-2.72,.75,-PI/2,{right:[.36,.11,1.1],look:.74*traverse});
   const x=2.73*traverse;
   box(x,-.41,.21,.69,.55,.28,red);box(x,-.41,.358,.43,.42,.078,dark);
   for(const j of [-1,1])wheel(x-.18,-.41+j*.245,.133,.133,clock*6);
   solid('mower',x,-.41,.71,.58,.41);return;
  }
  if(n===53)return;
  if(n===56){
   const x=1.38*traverse;
   for(let i=0;i<10;i++)ball(x+.51*cos(TAU*i/10),3.74+.51*sin(TAU*i/10),.22+.046*sin(t*2.13),.223,.224,.163,i%2?yellow:rose);
   hands(-1.17,1.52,PI/2,{child:true,right:[.34,.21,1.02],left:[.34,-.21,1.02]});
   ball(-1.15,1.88,1.18+arc**5*1.08,.25,.25,.25,orange);return;
  }
  if(n===58){
   const x=.32*traverse;
   for(let j=0;j<4;j++)for(let i=0;i<9;i++)box((i-4)*.41+.2*(j%2),j*.26,.043,.396,.251,.084,(i+j)%3?steel:'#957665');
   hands(x,-.56,PI/2,{bend:.74,crouch:.91,right:[.51,.14,.26+.16*pulse],left:[.48,-.2,.16]});
   rod([x-.14,-.05,.26+.16*pulse],[x-.14,.11,.12+.085*pulse],.028,wood);
   box(x-.14,.11,.12+.085*pulse,.217,.099,.105,dark);return;
  }
  if(n===60)hands(2.36*traverse-.89,.86,go>0?0:PI,{walking:true,jogging:true,v:1.86,bend:.24});
  if(n===67){
   const f=mod(clock,6)/6,x=.58+f*2.92,y=2.92-3*f,z=1.92-1.32*f+.35*sin(f*9);
   quad([x-.24,y,z],[x+.24,y+.21*pulse,z-.03],[x+.26,y+.24*pulse,z-.71],[x-.21,y,z-.72],light);return;
  }
  if(n===71||n===72||n===73||n===75||n===76||n===80){
   const color=n===71?red:n===73?light:n===75?amber:wood;
   box(0,.63,.85,2.94,.95,.13,wood);
   for(const j of [-1,1])box(j*1.19,.63,.421,.12,.77,.84,dark);
   solid('vendor',0,.63,2.94,.95,.91);
   hands(.29,1.45,-PI/2,{right:[.49,.16,1.11+.19*pulse],left:[.46,-.11,1.19]});
   hands(-.11,-.37,PI/2,{bend:.2+.21*w,right:[.51,.17,1.29],left:[.42,-.15,1.18]});
   if(n===76){
    box(0,.57,1.24,1.11,.41,.66,wood);box(-.17,.35,1.26,.49,.034,.47,dark);
    for(let j=0;j<2;j++)rod([.18+j*.19,.34,1.12],[.18+j*.19,.39,1.12],.066,steel);
   }else if(n===80){
    rod([0,.58,.91],[0,.58,1.65],.04,amber);
    rod([0,.58,.92],[0,.58,.97],.232,amber);rod([0,.58,1.49],[0,.58,1.84],.34,rose);
   }else for(let j=-1;j<=1;j++)crate(.85*j,.63,.91,color);
   return;
  }
  if(n===77){
   const q=smooth(.11,.41,cycle),a=q*1.52,x=1.8*sin(a),z=1.8*cos(a)+.07;
   for(const j of [-1,1])rod([-1,.71+j*.71,.07],[x-1,.71+j*.71,z],.043,steel);
   rod([x-1,0,z],[x-1,1.42,z],.04,steel);
   for(let j=0;j<5;j++)box(x*.72-1,.16+j*.3,.65*z,.36,.15,z*.53,palette[j]);
   solid('rack',x*.5-1,.71,.28+x,1.53,z);
   hands(-1.76,.5,0,{right:[.41,.17,1.29+.26*q],left:[.41,-.19,1.31+.27*q]});return;
  }
  if(n===82){
   for(let j=0;j<2;j++){
    const x=1.7*traverse+.86+j*.58;
    box(x,0,.67,.77,.588,.41,steel);
    for(const d of [-1,1])wheel(x+d*.24,-.26,.14,.14,clock*6);
    solid('stack'+j,x,0,.69,.61,.91);
   }
  }
  if(n===88){
   box(0,.67,.51,1.62,.84,1.02,wood);solid('workbench',0,.67,1.62,.84,1.03);
   wheel(.21,.59,1.31,.29,.29,clock*14);
   hands(-.51,-.07,PI/2,{right:[.41,-.47,1.32],left:[.43,-.17,1.34]});
   for(let i=0;i<7;i++){
    const q=mod(t*2.38+i*.141,1);
    box(-.04-.58*q,.48+.13*sin(i),1.34-.25*q*q,.077,.021,.024,i%2?yellow:orange);
   }return;
  }
  if(n===95){
   const q=mod(t,5),d=smooth(.92,1.42,q),h=.99-.91*d;
   hands(-.32,.14,0,{child:true,bend:.44*d,right:[.38,.18,.87-.17*d]});
   rod([.061,.31,h-.077],[.061,.31,h+.076],.048,amber);
   ball(.06,.31,h+.108-.1*d,.106+.116*d,.09+.11*d,.11-.077*d,rose);return;
  }
  if(n===99){
   const h=1.97+.22*w,r=.31+.87*w;
   solid('canopy',0,.17,.11,.11,2.32);
   rod([0,.17,.015],[0,.17,2.47],.047,steel);
   for(let i=0;i<8;i++){
    const pt=j=>[r*cos(j*PI/4),.17+r*sin(j*PI/4),h];
    quad(pt(i),pt(i+1),[.026,.17,2.47],[-.026,.17,2.47],i%2?red:light);
   }
   hands(-.54,.19,0,{right:[.46,.12,1.27+.42*w],left:[.45,-.15,1.18+.3*w]});return;
  }
 }


 // Equipment and people on the school, service and emergency forecourts.
 if(n>=101&&n<=200){
  const rise=.5+.5*traverse,uniform='#253c59',hiVis='#d4e550',flash=sin(13*clock)>0;
  const cone=(i,x,y)=>{
   solid('marker'+i,x,y,.36,.36,.54);
   box(x,y,.05,.37,.37,.09,dark);box(x,y,.27,.18,.18,.46,orange);box(x,y,.36,.19,.19,.08,light);
  };
  const patrol=(x,y)=>{
   vehicle('police',x,y,0,'patrol');
  };
  const cable=(a,b,h,r,c)=>{
   const middle=[(a[0]+b[0])*.5,(a[1]+b[1])*.5,h];
   rod(a,middle,r,c);rod(middle,b,r,c);
  };
  if(n===101||n===161||n===149||n===117){
   const x=(n===101?1.67:1.35)*smooth(0,.48,rise)-.5;
   vehicle('car',x,.64);
   const u=smooth(.42,.91,rise);
   for(let i=0;i<2;i++)hands(x-.8+i*.83,-.67-.95*u,i?-.99:-1.88,{child:i===1&&n!==117,old:n===117&&i===1,walking:true,v:abs(go),bend:n===117?.24:0,color:i?yellow:paint});
   if(n===101)box(x+.11,-.54-.95*u,.83,.32,.22,.47,red);
   return;
  }
  if(n===104||n===200){
   vehicle('car',0,.48);
   const x=1.215,y=-.48-.29*(1-w);
   hands(x,-1.22,PI/2,{color:n===200?uniform:blue,bend:.71,crouch:.88,right:[.62,.19,.34+.12*pulse],left:[.53,-.2,.42]});
   if(n===200){
    for(let j=0;j<3;j++){
     const a=j*TAU/3+w*.55;
     rod([x,y,.34],[x+.35*cos(a),y,.34+.35*sin(a)],.056,yellow);
    }
    box(x,y-.038,.34,.23,.12,.24,yellow);box(x,y-.11,.34,.079,.033,.094,dark);
   }else{
    wheel(-.24,-.86,.33,.33);solid('spare',-.24,-.86,.66,.21,.68);
    rod([x,y,.36],[x+.27*pulse,-.76,.58],.032,steel);
    box(.41,-.37,.16,.4,.33,.3,red);
   }
   return;
  }
  if(n===106){
   const z=1.48+.29*w;
   hands(0,.28,-PI/2,{color:orange,right:[.39,.48,z],left:[.12,-.66,1+.23*pulse]});
   rod([.48,-.11,z-.16],[.48,-.11,z+.51],.025,steel);
   rod([.48,-.15,z+.41],[.48,-.09,z+.41],.24,light);
   rod([.48,-.18,z+.41],[.48,-.155,z+.41],.193,red);
   for(let i=0;i<3;i++)hands(-1.7+i*1.12,2.38+2.2*rise,go>=0?PI/2:-PI/2,{child:true,walking:true,v:abs(go),color:palette[i]});
   return;
  }
  if([107,115,128].includes(n)){
   const van=n===115,x=van?.83:.34,h=.64+.49*rise;
   vehicle(van?'van':n===128?'taxi':'car',x,.2);
   const y=.2,tail=x-(van?2.45:1.96),u=tail-.67-.69*(1-rise);
   if(!van)rod([tail+.47,y,1],[tail-.21,y,1.62],.092,paint);
   hands(u,y,0,{color:blue,bend:.53*(1-rise),right:[.46,.24,h],left:[.46,-.24,h]});
   box(u+.46,y,h,.38,.52,.36,n===128?blue:wood);box(u+.46,y,h+.19,.38,.07,.03,light);
   if(n===128)hands(u+.25,-1.06,PI/2,{color:red});
   if(n===115)for(let i=0;i<3;i++)box(-3.48,.45,.2+i*.4,.65,.66,.39,wood);
   return;
  }
  if(n===108){
   const q=smooth(.14,.88,cycle),x=-1.43+2.93*q;
   quad([-1.55,-.36,1.82],[1.61,-.36,.18],[1.61,.36,.18],[-1.55,.36,1.82],yellow);
   for(const j of [-1,1]){
    rod([-1.55,.4*j,1.95],[1.61,.4*j,.31],.094,red);
    rod([-1.55,.4*j,1.95],[-1.55,.4*j,.07],.066,blue);
   }
   solid('slide',0,0,3.16,.9,1.87);
   hands(x,0,0,{child:true,seated:true,z:1.5-1.51*q,color:blue});
   hands(1.98,0,PI,{bend:.55*q,right:[.57,.22,1.25-.48*q],left:[.57,-.22,1.25-.48*q]});
   return;
  }
  if(n===116||n===120){
   for(let i=0;i<(n===116?1:3);i++){
    const x=1.82*traverse+i-1,beat=sin(clock*5+i),off=n===116?.15:.4;
    const P=hands(x,i*.69-.27,go>=0?0:PI,{walking:true,old:true,v:.78,bend:.18,color:palette[i],right:[.21+off*beat,.34,.97],left:[.21-off*beat,-.34,.97]});
    for(const j of [-1,1]){
     const a=off*j*beat;
     rod(P(n===116?.14:.21+a,.34*j,n===116?1.33:.98),P(a+.28,.42*j,.048),.024,steel);
     rod(P(.16+a,.34*j,.97),P(.31+a,.34*j,.97),.038,dark);
    }
   }return;
  }
  if(n===119){
   const x=1.55*traverse;vehicle('bus',x,.23);
   box(x,-1.03,1.13,3.6,.032,.91,light);box(x,-1.06,1.13,.79,.034,.23,red);box(x,-1.06,1.13,.23,.034,.79,red);return;
  }
  if(n===123){
   const x=.57*rise;
   vehicle('car',x,.16,-.09*rise);
   box(x+1.95,-.64,.76,.09,.23,.16,sin(clock*6)>0?yellow:dark);
   vehicle('car',-2.76*traverse,2.94,PI,'opposing');return;
  }
  if(n===132||n===134){
   // The tram already has its own pantograph. Run the overhead line and
   // both steel rails along its actual wheel centres.
   for(const j of [-1,1]){
    box(0,.05+j*.718,.016,16.2,.086,.032,steel);
    if(detail)for(let i=-10;i<=10;i++)box(i*.74,.05+j*.59,.006,.21,1.17,.012,'#675b4c');
   }
   rod([-8.1,.05,4.8],[8.1,.05,4.8],.014,wood);
  }
  if(n===142){
   for(const j of [-1,1]){
    box(j*.8,-1.208,.67,1.33,.08,.62,dark);
    const a=rise*1.49;
    quad([j*.8-.66,-1.244,.98],[j*.8+.66,-1.244,.98],[j*.8+.66,-1.244-.61*sin(a),.98-.61*cos(a)],[j*.8-.66,-1.244-.61*sin(a),.98-.61*cos(a)],yellow);
    box(j*.8,-1.241,.53,.69,.09,.31,j<0?red:blue);
   }
  }
  if(n===150||n===154){
   const rail=n===150,y=rail?3.23:.12,z=rail?3.58:2.17,b=rail?1.41:1.24;
   if(!rail)vehicle('car',1.22*traverse,y);
   for(const j of [-1,1]){
    const v=y+j*b;
    solid('brush'+j,0,v,.77,.77,z);
    rod([0,v,.16],[0,v,z],.34,blue);
    for(let i=0;i<4;i++)box(0,v,.29+(z-.5)*(i+.5)/4,.87,.19,(z-.54)/4,i%2?water:blue,clock*7*j+i*.54);
   }
   box(0,y,z,.54,2*b+.4,.23,steel);
   rod([0,y-b,z-.35],[0,y+b,z-.35],.27,blue);
   mist(-.64,y-b,.33);
   if(!rail)return;
  }
  if(n===152){
   const x=1.46*traverse;
   for(let i=0;i<4;i++)wheel(x,-.54+i*.36,.36,.36,x/.36);
   solid('tyres',x,0,.76,1.32,.72);
   hands(x-.77,0,0,{walking:true,bend:.49,v:1.15*abs(go),right:[.5,.27,.65],left:[.5,-.27,.65]});
   return;
  }
  if(n===153){
   for(let i=0;i<8;i++)ball(-1.46+.39*i,-.82,1.03+.08*sin(i+clock),.32,.129,.17+.05*sin(i*.8+clock),light);
  }
  if(n===155){
   vehicle('car',-.73,0);
   const h=flash?light:yellow;
   for(const j of [-1,1]){
    box(1.25,j*.59,.74,.058,.34,.21,h);
    box(1.81,j*.59,.38,.13,.11,.76,dark);
    solid('tester'+j,1.81,j*.59,.36,.4,.91);
    box(1.81,j*.59,.74,.32,.41,.33,blue);box(1.63,j*.59,.74,.04,.32,.24,h);
   }
   hands(2.36,.49*traverse,PI,{bend:.4,right:[.45,.23,1+.13*pulse]});return;
  }
  if(n===157){
   hands(-.62,-1.4,0,{color:dark,right:[.48,.23,1.02+.17*w]});
   hands(.46,-1.36,PI,{right:[.52,-.19,1+.18*w]});
   box(-.08,-1.16,1+.17*w,.11,.055,.16,dark);return;
  }
  if(n===158||n===163){
   const v=.56*traverse;
   rod([1.01,-.55,1.01],[1.064,v,1.46],.033,dark);
   rod([1.067,v-.21,1.46],[1.067,v+.21,1.46],.034,n===163?water:steel);
  }
  if(n===160){
   // North-facing display bay to the right of the two working doors.
   // Both the bay and the service lane are independent of the animation.
   vehicle('car',8.5,2.8,-PI/2);
   {
    const v=1.53+.20*sin(clock*2.78),z=.92+.09*cos(clock*2.78);
    const hand=hands(7.12,1.52,0,{role:'service',color:'#366580',bend:.32,
     right:[.48,v-1.52,z],left:[.43,v-1.65,z+.1]});
    rod([7.61,v,z],[7.696,v,z],.088,'#f1d599');
    rod(hand(.38,-.04,z),[7.622,v,z],.051,'#284253');
   }
   return;
  }
  if(n===162){
   vehicle('truck',-.62,.49);
   box(2.89,.07,.37,.83,.64,.75,steel);solid('stove',2.89,.07,.83,.64,.75);
   rod([2.89,.07,.77],[2.89,.07,1.06],.26,dark);mist(2.8,.07,1.05,true);
   hands(2.89,-.67,PI/2,{bend:.28,right:[.49,.21,1.26]});rod([2.68,-.18,1.26],[2.89+.16*pulse,.07,.93],.032,wood);return;
  }
  if(n===164||n===165){
   const ev=n===165;
   vehicle('car',0,.06);
   const tip=[-1.29,.97,.75];
   cable([-2.68,2.25,1.34],tip,.18,.044,dark);
   box(...tip,.17,.21,.16,ev?leaf:orange);
   for(let i=0;i<5;i++)box(-2.96+.15*i,2.245,1.35,.11,.06,.17,i<1+4*rise?hiVis:steel);
   if(ev){
    box(2.82,.3,.44,.69,.8,.12,wood);solid('seat',2.82,.3,.69,.8,.47,0,true);
    hands(2.82,.33,-PI/2,{seated:true,right:[.36,.12,.97],look:.21*pulse});
   }else hands(-1.11,1.58,-PI/2,{bend:.41,right:[.52,-.19,.79]});
   return;
  }
  if(n===167){
   vehicle('car',1.16,.4);
   const x=-2.36,h=.07+.41*(1-w);
   for(const j of [-1,1])rod([x+j*.39,0,h],[x,0,h+.63],.059,red);
   rod([x-.41,0,h],[x+.41,0,h],.061,red);
   hands(x,.58,-PI/2,{color:hiVis,bend:.69,crouch:.85*w,right:[.57,.34,h+.09],left:[.57,-.34,h+.09]});
   solid('triangle',x,0,.86,.15,h+.68);return;
  }
  if(n===168){
   vehicle('car',0,.17);hands(-.38,1.56,-PI/2,{right:[.44,.12,1+.23*w]});
   box(-.26,1.12,1+.23*w,.11,.037,.075,blue);
   const a=1.48*smooth(.45,.82,rise);
   box(2.65,1.45,.55,.23,.22,1.1,red);solid('pivot',2.65,1.45,.24,.24,1.16);
   for(let i=0;i<8;i++)rod([2.65,1.45-i*.39*cos(a),1+i*.39*sin(a)],[2.65,1.45-(i+1)*.39*cos(a),1+(i+1)*.39*sin(a)],.069,i%2?red:light);
   return;
  }
  if(n===170){
   box(0,0,.046,6.29,2.42,.09,steel);vehicle('truck',1.17*traverse,0);
   hands(2.82,-1.56,PI,{color:hiVis,right:[.26,.29,1.19+.51*pulse]});return;
  }
  if(n===172||n===174||n===185||n===189){
   const z=.51+1.64*w;
   vehicle('loader',-1.88,0);
   solid('bucket',.47,0,.74,1.67,z+.16);
   if(n===174)for(let i=0;i<3;i++)rod([.35,-1.16,z+.31+.29*i],[.35,1.16,z+.31+.29*i],.156,wood);
   if(n===172){
    box(.47,0,z+.22,.91,1.36,.16,wood);
    for(const j of [-1,1])box(.47,j*.33,z+.58,.85,.61,.56,'#c49155');
   }
   if(n===185){
    box(2.61,0,.76,2.77,1.77,1.17,orange);solid('skip',2.61,0,2.77,1.77,1.36);
    for(const j of [-1,1])wheel(2.61,.88*j,.35,.35);
    if(w>.6)for(let i=0;i<8;i++){const q=mod(i/8+clock*1.56,1);ball(.62+1.5*q,cos(i)*.5,z+.21-.73*q*q,.15,.14,.11,wood);}
   }
   if(n===189){
    const f=smooth(.56,1,w);
    for(let i=0;i<5;i++)for(let j=-1;j<2;j++){
     const d=i*f*.41;
     box(1.1+d,j*.76,.21+i*.43*(1-f*.81),.43,.73,.41,red,.21*f*j);
    }
    solid('wall',1.1+f*.81,0,.43+f*1.64,2.24,2.13-1.39*f);
   }
   return;
  }
  if(n===176||n===178||n===181){
   const b=sin(clock*.65)*2,z=1.09+2.52*w;
   if(n===176){
    box(b,0,z+.38,.92,.76,.39,steel);box(b,0,z,2.17,.92,.33,red);
    for(const j of [-1,1])wheel(b+j*.71,-.41,z-.17,.24);
   }else if(n===178)for(let i=-1;i<=1;i++)box(b+.44*i,0,z+.41,.41,.77,.33,steel);
   else for(let i=0;i<4;i++)box(b,0,z+.25+.11*i,2.6,1.12,.09,wood);
  }
  if(n===177){
   box(0,0,.17,2.45,1.52,.34,steel);solid('press',0,0,2.45,1.52,2.88);
   for(const j of [-1,1])box(j*1.14,0,1.57,.18,1.21,2.72,blue);
   const h=.53+1.38*rise;
   box(0,0,2.92,2.51,1.21,.24,blue);rod([0,0,h],[0,0,2.86],.18,dark);
   box(0,0,h+.09,2.01,1.3,.18,yellow);
   for(let i=0;i<5;i++)box(0,0,.34+(i+.5)*(h-.34)/5,1.72,1.08,(h-.34)*.18,i%2?wood:'#cb9855');
   return;
  }
  if(n===182||n===183||n===184){
   const c=n===182?steel:n===183?light:red,z=n===182?.93+.41*w:1.51+1.27*w;
   hands(.35,.49,PI/2,{color:orange,z:n===182?0:z-1.42,right:[.48,.26,n===182?z:1.44],left:[.48,-.26,n===182?z:1.44]});
   box(.35,1.05,z,.71,.31,n===183?.68:.19,c);
   for(let j=0;j<4;j++)for(let i=0;i<6;i++)box(-1.95+i*.71,1.53,.11+j*.23,.68,.34,.21,c);
   solid('bricks',-.17,1.53,4.25,.34,.93);
   if(n!==182)for(const j of [-1,1])rod([.35+j*.69,.21,.09],[.35+j*.69,1.43,3.94],.061,steel);
   return;
  }
  if(n===187){
   const x=2.06*traverse;
   for(const j of [-1,1]){
    rod([x+j*.99,-.88,.53],[x+j*.99,.88,.53],.53,steel);
    rod([x+j*.99,-.91,.53],[x+j*.99,.91,.53],.29,yellow);
    rod([x+j*.99,-.94,.53],[x+j*.99+.22*cos(2*x),-.94,.53+.22*sin(2*x)],.046,dark);
   }
   box(x,0,1.09,2.59,1.65,.44,yellow);
   utilityCab(s,x-.17,0,0,1.47,1.48,1.15,1.49,yellow);
   for(const j of [-1,1])rod([x+j*.97,-.935,.53],[x+j*.83,-.85,1.17],.092,yellow);
   polandBeacon(s,x-.48,0,2.663,true,clock*8);
   solid('roller',x,0,3.05,1.88,2.87);return;
  }
  if(n===188)for(let j=0;j<8;j++){
   rod([-3,.69+j*.15,.48],[3,.69+j*.15,.48],.028,steel);
   rod([-2.8+j*.8,.64,.52],[-2.8+j*.8,1.8,.52],.029,dark);
  }
  if(n===190){
   vehicle('truck',-2.14,.63);rod([-1.86,.6,1.94],[-.7,.6,4.13],.124,red);
   rod([-.7,.6,4.13],[2.63,.6,3.32],.12,red);
   rod([2.63,.6,3.32],[2.63,go*.55,.51],.084,dark);
   box(2.62,0,.14,2.8,2.34,.28,steel);solid('slab',2.62,0,2.8,2.34,.28);
   hands(1.37,-1.51,1.04,{color:orange,bend:.31});return;
  }
  if(n===191){
   patrol(1.62,.31);
   for(let i=0;i<2;i++)hands(-3.24+2.31*rise,-.98+i*1.63,go>=0?0:PI,{color:uniform,walking:true,jogging:true,v:2.6*abs(go)});
   return;
  }
  if(n===192||n===193){
   patrol(-2.46,.03);vehicle('car',2.48,.17,n===193?.22:0);
   const z=n===193?1.47+.07*pulse:1.04+.09*pulse;
   hands(1.08,-1.37,PI/2,{color:uniform,bend:.16,right:[.43,.18,z],left:[.47,-.12,z]});
   box(1.07,-.94,z,.32,.14,n===193?.18:.26,n===193?dark:light);
   if(n===193){
    rod([1.07,-.85,z],[1.07,-.73,z],.066,steel);
    for(let i=0;i<7;i++)box(.29+i*.18,-.99+.09*cos(i),.041,.15,.08,.056,i%2?dark:steel);
   }return;
  }
  if(n===195||n===196){
   if(n===196){
    vehicle('car',.72,.61,.25);for(let i=0;i<4;i++)cone(i,-2.81+1.41*i,-1.29);
    hands(-2.37,-.64,-PI/2,{color:orange,bend:.38+.4*w,crouch:.51*w});return;
   }
   box(2.1,.58,.54,1.61,1.04,1.08,leaf);solid('bin',2.1,.58,1.61,1.04,1.08);
   for(let i=0;i<4;i++)ball(1.63+.29*i,.53,1.18,.23,.31,.31+.21*sin(clock*9+i),i%2?yellow:orange);
   mist(2.1,.5,1.32,true);
   hands(-1.46,.48,0,{color:uniform,bend:.41,right:[.59,.25,.98],left:[.55,-.18,.93]});
   cable([-4,.34,.08],[-.92,.47,.92],.06,.059,red);
   for(let i=0;i<12;i++){const q=mod(i/12+clock*1.29,1);ball(-.92+2.95*q,.48+.13*sin(clock*2),.92+1.44*q-1.17*q*q,.087,.059,.073,water);}
   return;
  }
  if(n===198){for(let i of [-1,1])cone(i,1.69*i,-.52);}
  if(n===199){
   vehicle('truck',-.66,.12);
   const z=1.58+.74*rise;
   rod([-1.72,.08,2.11],[.18,2.56,3.27],.142,yellow);rod([.18,2.56,3.27],[2.69,3.79,z],.114,yellow);
   box(2.69,3.79,z,1.31,1.06,.23,orange);
   for(const j of [-1,1]){
    for(const i of [-1,1])rod([2.69+i*.58,3.79+j*.45,z],[2.69+i*.58,3.79+j*.45,z+.92],.039,steel);
    box(2.69,3.79+j*.45,z+.92,1.21,.09,.09,orange);
   }
   hands(2.69,3.79,PI/2,{z:z+.11,color:orange,right:[.62,.16,1.65],left:[.56,-.23,1.54]});
   return;
  }
 }

 // The whole procession clears the road once per event. Each participant is
 // a pedestrian in the physics snapshot, including those under the canopy.
 if(n===228){
  const distance=2*abs(p.lateral)+5.4,y=1.4-job.u*distance,speed=distance/job.duration;
  hands(0,y,-PI/2,{color:light,walking:true,v:speed,right:[.35,.15,1.18]});
  rod([.15,y-.35,.25],[.15,y-.35,2.91],.04,wood);
  rod([-.2,y-.35,2.56],[.5,y-.35,2.56],.045,wood);
  for(const i of [-1,1])for(const j of [1,2,3]){
   const Y=y+1.14*j,X=i*.79;
   hands(X,Y,-PI/2,{walking:true,v:speed,color:j===3?palette[i+3]:light,right:[.29,.13,1.15]});
   if(j!==3)rod([X+.13,Y-.29,.84],[X+.13,Y-.29,2.41],.026,wood);
  }
  hands(.1,y+1.4,-PI/2,{color:yellow,walking:true,v:speed});
  box(.13,y+1.42,2.44,1.83,1.45,.12,light);
  for(const i of [-1,1])box(.13+i*.89,y+1.42,2.33,.05,1.46,.14,red);
  box(.13,y+.72,2.33,1.84,.05,.14,yellow);
  return;
 }
 if(n===230||n===201){
  for(let i=0;i<5;i++){
   const x=-3.3+6.6*cycle+(i%2)*.25,y=-1.1+i*.61;
   const P=hands(x,y,0,{walking:true,v:.83,color:palette[i],right:[.31,.21,1.18]});
   if(n===201){
    box(...P(0,0,1.43),.35,.47,.085,red);
    box(...P(.17,.12,1.27),.06,.13,.33,light);
   }else if(i%2===0){
    rod(...[P(.31,.21,.65),P(.31,.21,2.55)],.025,wood);
    for(let j=0;j<2;j++){
     const z=2.55-.29*j,Y=.21+.19*sin(clock*4+i);
     quad(P(.31,.21,z),P(-.69,Y,z-.09),P(-.69,Y,z-.38),P(.31,.21,z-.29),j?red:light);
    }
   }
  }return;
 }
 if(n===224){
  for(let i=0;i<3;i++){
   const x=(i-1)*.88;
   hands(x,.37,PI/2,{color:palette[i],crouch:.81,bend:.67,right:[.48,.15,.33]});
   rod([x-.15,.86,.01],[x-.15,.86,.24],.097,i===1?orange:red);
   ball(x-.15,.86,.28,.049,.049,.066+.03*sin(7*clock+i),'#ffe197');
  }return;
 }
 if(n===252){
  // Fresh cheeses are turned on a worktop next to the steaming copper pot.
  solid('cheese-table',0,.27,2.42,.76,.91);
  box(0,.27,.87,2.42,.76,.08,wood);
  for(const i of [-1,1])for(const j of [-1,1])box(i*1.07,.27+j*.29,.43,.08,.08,.86,wood);
  hands(0,1.05,-PI/2,{old:true,bend:.36,color:'#d2b58a',right:[.49,.13,1.08+.14*w],left:[.49,-.13,1.08+.14*w]});
  box(0,1.05,1.67,.55,.45,.059,dark);box(0,1.05,1.76,.33,.32,.17,dark);
  for(let i=0;i<7;i++){
   const x=i===6?0:-1.03+.28*(i%3),y=i===6?.54:.07+.34*Math.floor(i/3),h=i===6?1.05+.14*w:1;
   ball(x,y,h,.106,.179,.087,'#eaaa4e');
   if(detail)for(let j=-1;j<=1;j++)rod([x,y+.046*j-.009,h],[x,y+.046*j+.009,h],.092,'#b87331');
  }
  rod([.79,.32,.91],[.79,.32,1.32],.28,'#9f5935');
  rod([.79,.32,1.32],[.79,.32,1.36],.31,dark);mist(.76,.25,1.38,true);
  return;
 }
 if(n===254){
  for(let i=-1;i<=1;i++){
   const h=.28+.88*smooth(.12,.61,mod(clock/6+i*.21,1)),x=i*1.22;
   hands(x,0,PI/2,{bend:.56*(1.16-h),right:[.07,.28,h],left:[.07,-.28,h],color:palette[i+2]});
   box(x,-.24,h,.44,.28,.66,i===1?yellow:blue);
   box(x,-.41,h-.1,.34,.12,.27,wood);
   for(const j of [-1,1])rod([x+.16*j,-.23,h+.29],[x+.22*j,.12,h+.23],.038,dark);
  }return;
 }
 if(n===257)vehicle('car',-2.58,.61,0,'tourist');
 if(n===259){
  vehicle('car',1.13,.46);
  for(const side of [-1,1])box(1.13,.46+.54*side,1.62,1.8,.08,.13,dark);
  for(const i of [0,1])box(.75+.74*i,.46,1.83,.64,1.08,.36,leaf);
  for(const i of [-1,1])box(1.13+i*.76,.46,1.64,.09,1.33,.08,steel);
  const r=.5-.5*cos(clock*1.1),x=-1.62-1.17*r,h=.92-.39*r;
  hands(x,.47,PI,{walking:true,v:.6,bend:.55*r,left:[.47,-.26,h],right:[.47,.26,h]});
  box(x-.46,.47,h,.51,.51,.42,wood);
  box(x-.46,.47,h+.21,.11,.52,.018,light);
  solid('supply',-3.18,1.28,1.17,.66,.72);
  for(let i=0;i<4;i++)box(-3.46+i%2*.58,1.28,.18+.36*Math.floor(i/2),.56,.63,.34,i%2?wood:yellow);
  return;
 }
 if(n===289){
  vehicle('car',.5,.27);
  solid('old-tree',-2.67,.75,.48,.46,5.31);
  rod([-2.67,.75,0],[-2.67,.75,5.54],.235,wood);
  ball(-2.67,.75,5.48,1.57,1.18,1.46,leaf);
  const fall=smooth(.26,.36,job.u),z=3.72-2.06*fall;
  rod([-2.67,.75,3.78],[-1.46,.61,3.72],.126,wood);
  rod([-1.46,.61,z],[1.61,.29,z+.38*(1-fall)],.101,wood);
  for(let j=-1;j<=1;j++){
   const x=.93+.54*j;
   rod([x,.4,z],[x+.31,.39+j*.65,z+.38],.051,wood);
   ball(x+.33,.39+j*.65,z+.47,.49,.38,.42,leaf);
  }
  return;
 }
 if(n===295){
  vehicle('car',0,.68);
  box(-.1,.68,1.62,2.42,1.76,.17,'#edf7ff');
  box(1.49,.68,1.08,.93,1.71,.16,ice);
  for(let j=-4;j<=4;j++)ball(.52*j,-.26,.12,.59,.41,.24+.29*abs(j)/4,ice);
  const lift=smooth(.28,.82,w),x=.63*pulse,z=.62+.38*lift;
  hands(x,-1.44,PI/2,{bend:.83-.55*lift,crouch:.42*(1-lift),right:[.41,.13,z],left:[.58,-.04,z-.31]});
  const X=x+.71*lift,Y=-.52-.23*lift,Z=.15+.53*lift;
  rod([x-.18,-1.16,z+.16],[X,Y,Z],.034,wood);
  box(X,Y,Z,.56,.27,.19,red);
  if(lift>.48)mist(X,Y,Z+.11);
  return;
 }
 if(n===298){
  for(const side of [-1,1]){
   const x=2.31*side;
   solid('cordon'+side,x,.18,.44,.44,1.04);
   box(x,.18,.06,.5,.45,.12,dark);box(x,.18,.58,.11,.12,1.06,orange);
   hands(x,.76,-PI/2,{helmet:true,color:orange,right:[.47,.06,.91+.13*pulse],bend:.43});
  }
  for(let j=0;j<16;j++)box(-2.31+(j+.5)*4.62/16,.18,.91+.13*pulse,4.62/16,.048,.112,j%2?red:light);
  solid('rail',0,.18,4.62,.08,.98);
  for(const i of [-1,1])rod([1.21+i*.33,.97,0],[1.21+i*.33,2.41,5.74],.049,steel);
  for(let j=1;j<=16;j++)rod([.88,.97+.086*j,.34*j],[1.54,.97+.086*j,.34*j],.031,steel);
  solid('ladder',1.21,.97,.76,.24,1.82);
  return;
 }
 if(n===299||n===283){
  for(let i=0;i<(n===299?4:6);i++){
   const x=(i%4-1.5)*.93+.06*sin(clock*3+i),y=2.56-.72*Math.floor(i/4),h=1.24+.07*cos(clock*9+i);
   hands(x,y,-PI/2,{color:palette[i],walking:n===299,v:.22,bend:.15,right:[.27,.042,h],left:[.29,-.035,2.49-h]});
   if(n===299){
    ball(x,y,1.71,.17,.17,.125,palette[i+1]);
    box(x,y,1.44,.36,.39,.1,i%2?red:yellow);
    if(detail&&sin(clock*1.78+i)>.3)ball(x,y-.26-.13*w,1.54+.1*w,.11,.14,.085,'#e1ecf3');
   }
  }return;
 }

 // Railway movements, the lowering gates and the warning lamps use one clock.
 if(n>=143&&n<=150||n===268){
  const railClock=job.railTime??clock;
  const f=mod(railClock,13);
  if(n===143||n===144){
   const lift=1-smooth(0,2,f)+smooth(10,12,f);
   if(n===143){
    solid('pivot',-2,1,.32,.32,1.3);
    box(-2,1,.58,.32,.32,1.16,dark);
    for(let i=0;i<10;i++)rod([-2+.4*i*cos(lift*1.46),1,1+.4*i*sin(lift*1.46)],[-2+.4*(i+1)*cos(lift*1.46),1,1+.4*(i+1)*sin(lift*1.46)],.07,i%2?red:light);
    ball(-2,.78,1.12,.11,.10,.11,f<10&&sin(f*11)>0?'#ff3e1a':'#5b211e');
   }
  }
  // The shunter brakes before the physical buffers. The wheelsets
  // remain on the rails across the whole cycle, including quiet periods.
  const phase=mod(railClock,n===144?26:13)/(n===144?13:6.5);
  const u=smooth(.11,.89,phase<1?phase:2-phase);
  const span=n===144?6.4:n===146?.56:n===150?1:1.44;
  const direction=n===145?-1:1;
  vehicle('train',direction*span*(2*u-1),3.2,0,'rail');
  if(n===144){
   // The approach is perpendicular to the track. Leave a safety margin
   // between the bonnet and the nearest step of the shunter.
   vehicle('car',0,-.78,PI/2);
   return;
  }
  if(n===150)mist(-2,1.5,.7);
  if([143,145,147,150,268].includes(n))return;
 }
 const motor=['car','van','tractor','bus','tram','truck','police','fire','loader','taxi','plow'].includes(k);
 if(motor){
  let x=0,y=.05,a=0;
  if(['drive','reverse','skid','splash','roll'].includes(m))x=(m==='reverse'?-1:1)*traverse*(k==='bus'?1.22:2.5);
  if(['turn','park','stop'].includes(m)){x=traverse*1.55;y=.47*go;a=.32*go;}
  if(n===292){x=(job.u-.5)*108;y=-p.lane;}
  if(n===129){x=-1.3+.11*traverse+3.9*smooth(.12,2.65,job.hornAge??-1);a=0;y=0;}
  if(n===293){x=traverse*1.5+.17*sin(clock*6);a=.17*pulse;y=.26*pulse;}
  if(n===300)x=.52+.44*traverse;
  if([121,122,124,126,130].includes(n)){y=-1.27;vehicle('car',-x*.91,1.28,PI,'other');}
  if(n===121){a=.15*go;x=-2.26*go;}
  // A full-length coach sweeps a much wider arc than a small car.
  // Turn on a gentler tangent past the mountain marker posts.
  if(n===256){a=.109*go;y=-.10+.12*go;}
  vehicle(k,x,y,a);
  if(n===281)mist(x+1.24,y-.94,.15);
  if(n===20)for(let i=0;i<5;i++)box(-3+i*.47,-.69,.041,.38,.245,.06,'#775439');
  if(n===129)box(3.4,1,1.99,.34,.31,.7,job.hornAge!=null||go>0?leaf:red);
  if(n===300){
   for(const side of [-.49,.49])hands(x-2.54,side,0,{walking:true,bend:.87,right:[.61,.21,.88],left:[.61,-.21,.88],v:.4});
   for(let j=0;j<5;j++)ball(2.8,j*.47-1,.15,.45,.41,.34,ice);
   return;
  }
  if([151,153,156,157,158,159,163,291,3,48].includes(n)){
   const h=n===151?.38:1.17+.2*pulse;
   hands(x+.31,-1.44,PI/2,{bend:.66,crouch:n===151?.95:0,right:[.63,.18,h],left:[.46,-.19,h]});
   if(n===153)mist(x-.4,-1.24,.95);
   else rod([x+.13,-.95,h],[x+.13,-.45,h+.1],.04,n===291?red:steel);
   if(n===291)box(x-.41,0,1.58,1.52,1.45,.08,ice);
   return;
  }
  if(['drive','reverse','skid','turn','park','stop','roll','splash'].includes(m)||k==='loader')return;
 }
 if(['dog','cat','sheep','goat','horse','deer','cow','bird'].includes(k)){
  const moving=![118,250,276,50].includes(n),stride=moving?2.7*traverse:0;
  const count=n===253?5:k==='bird'?3:[246,4,276].includes(n)?2:1;
  for(let i=0;i<count;i++){
   const flight=m==='fly'?1.58+sin(clock*1.4+i)*.52:n===70?arc**6*1.1:0;
   if(n===253||n===260){
    const q=clamp((cycle-.05-i*.05)/.69),y=1.25-q*(2*abs(p.lateral)+2.5);
    if(q>0&&q<1)animal(k,(i%3-1)*1.3,y,0,i);
   }else animal(k,stride+(i-(count-1)/2)*(k==='bird'?.76:1.73),i%2*.87-.51,flight,i);
  }
  if(k==='horse'){
   box(stride-1.63,0,.75,1.38,1.12,.69,wood);for(const j of [-1,1])wheel(stride-1.61,.57*j,.43,.43,clock);
   hands(stride-1.46,0,0,{seated:true,z:.62});
  }
  if(moving&&![4,253,19].includes(n))return;
 }
 if(k==='sled'){
  const x=-3.3+6.6*cycle,h=.96*(1-cycle);
  box(0,0,.03,7.6,2,.08,ice);
  quad([-3.9,-.94,1.14],[3.9,-.94,.02],[3.9,.94,.02],[-3.9,.94,1.14],ice);
  for(const v of [-.19,.19])rod([x-.54,v,h+.11],[x+.57,v,h+.11],.036,red);
  box(x,0,h+.19,1.04,.52,.09,wood);
  hands(x,0,0,{child:true,seated:true,z:h+.05,bend:.35});return;
 }
 if(k==='bike'||k==='scooter'){
  const x=2.39*traverse,h=m==='jump'?.67*arc**9:.0;
  for(const j of [-1,1])wheel(x+.61*j,0,h+.3,.3,clock*5);
  for(const [a,b] of [[[x-.61,0,h+.3],[x,0,h+.31]],[[x,0,h+.31],[x+.56,0,h+.78]],[[x+.61,0,h+.3],[x+.53,0,h+1.08]],[[x,0,h+.31],[x-.16,0,h+.91]],[[x-.16,0,h+.78],[x+.56,0,h+.78]]])rod(a,b,.038,red);
  rod([x+.53,-.26,h+1.08],[x+.53,.26,h+1.08],.029,dark);box(x-.15,0,h+.93,.34,.16,.09,dark);
  if(m==='ride'||m==='jump'){hands(x-.1,0,0,{riding:true,z:h+.12,bend:.37,right:[.6,.23,.98],left:[.6,-.23,.98],child:n===60});return;}
  hands(x,-.52,0,{walking:true,v:abs(go)*1.8,left:[.45,.36,1.06]});return;
 }
 if(k==='crane'){
  const lift=1.09+2.52*w,b=sin(clock*.65)*2;
  box(-2.8,0,2.41,.45,.45,4.82,yellow);solid('tower',-2.8,0,.49,.49,4.92);
  box(0,0,4.92,7.63,.34,.38,yellow);box(b,0,4.66,.62,.55,.21,steel);
  for(const j of [-1,1])rod([b,0,4.6],[b+j*.56,0,lift],.029,dark);
  box(b,0,lift,1.46,.82,.49,n===176?red:wood);
 }
 if(k==='boat'){
  const x=1.1*traverse;
  box(0,0,.044,9,3.68,.08,water);
  box(x,0,.43,4.7,1.65,.62,light);box(x,0,.66,4.81,1.72,.13,blue);
  rod([x,0,.69],[x,0,4.28],.064,steel);const z=1.7+2.46*w;
  quad([x,0,z],[x,0,.93],[x+1.7,pulse*.26,.91],[x+.94,pulse*.24,z*.66],light);
  if(n===274||n===249)box(x-.6,0,1.24,1.7,1.17,.99,light);
  solid('boat',x,0,4.68,1.65,.71);
 }
 if(k==='gate'||k==='fence'||k==='window'){
  const h=k==='window'?1.31:.72,half=k==='window'?.69:1.17,opening=m==='open'?1.3*w:0;
  for(const side of [-1,1]){
   const a=side*opening,x=side*half*(2-cos(a)),y=1.54-half*sin(opening);
   box(x,y,h,2*half,.11,1.31,k==='window'?'#5d8ca4':wood,a);
   if(detail)for(let j=-3;j<=3;j++)box(x+cos(a)*j*half*.3,y+sin(a)*j*half*.3-.09,h,.048,.045,1.36,light,a);
   solid('gate'+side,x,y,2*half,.15,h+.66,a);
  }
 }
 if(n===286){
  // A short-lived obstruction projects from the verge into one lane.
  const q=smooth(.04,.19,job.u),a=1.48*q+.009*pulse;
  const root=-p.edge+.85,h=4.74,Y=root-h*sin(a),Z=.21+h*cos(a);
  rod([0,root,.21],[0,Y,Z],.215,wood);
  for(let i=0;i<3;i++)ball(.09*pulse,Y+i*.76*sin(a),Z-i*.76*cos(a),.68+i*.24,.74,.85,leaf);
  solid('fallen-tree',0,(root+Y)/2,.71,.46+h*abs(sin(a)),.46+h*cos(a));
  return;
 }
 if(k==='tree'||k==='log'){
  const a=m==='fall'?1.43*smooth(2,3.2,mod(clock,10)):0;
  if(k==='log'&&m!=='fall'){
   for(let i=0;i<7;i++)rod([-2.6,.85+i%3*.27,.19+Math.floor(i/3)*.29],[-.68,.85+i%3*.27,.19+Math.floor(i/3)*.29],.15,wood);
   solid('wood',-1.66,1.1,1.95,.86,.95);
  }else{
   const end=[-1.5+3.75*sin(a),.7,.12+3.75*cos(a)];
   rod([-1.5,.7,.08],end,.12,wood);
   for(let j=0;j<3;j++)ball(end[0]-j*.63*sin(a),.7,end[2]-j*.63*cos(a),.45+j*.18,.54+j*.15,.95,leaf);
   solid('pine',-1.5+1.86*sin(a),.7,.31+3.75*sin(a),.49,3.83*cos(a));

  }
 }
 if(k==='firepit'||k==='water'){
  if(k==='firepit'){
   box(0,.58,.39,1.03,.7,.66,dark);solid('stove',0,.58,1.03,.7,.72);
   for(let i=-1;i<=1;i++)ball(.23*i,.57,.76,.12,.17,.15+.09*sin(clock*9+i),orange);
  }
  if(n===35||n===198)box(0,.54,.04,2.55,1.76,.06,water);
  mist(0,.59,k==='firepit'?.83:.1,k==='firepit'||n===269);
  if(m==='smoke'||n===198)return;
 }
 if(k==='ladder'){
  for(const j of [-1,1])rod([j*.38,.64,0],[j*.38,1.82,3.8],.052,steel);
  for(let i=1;i<=11;i++)rod([-.38,.64+i*.099,i*.32],[.38,.64+i*.099,i*.32],.033,steel);
  solid('base',0,.66,.85,.23,1.2);
 }
 if(k==='bench'){
  box(0,.31,.45,2,.6,.128,wood);box(0,.64,.79,2,.09,.52,wood);
  for(const side of [-1,1])box(side*.65,.32,.225,.07,.44,.45,dark);
  solid('seat',0,.31,2,.68,.98,0,true);
 }
 if(k==='stretcher'){
  const y=1.12-2.49*smooth(.04,.81,1-abs(2*cycle-1));
  box(0,y,.83,.71,2.07,.18,orange);box(0,y,.96,.65,1.9,.085,light);
  for(const j of [-1,1]){
   rod([0,y-j*.84,.82],[0,y+j*.78,.16],.05,steel);
   for(const side of [-1,1])rod([side*.31,y+j*.78,.13],[side*.22,y+j*.78,.13],.13,dark);
   hands(j*.81,y,-j>0?0:PI,{color:orange,bend:.47,walking:true,v:.76,right:[.48,.23,.85],left:[.48,-.23,.85]});
  }
  solid('bed',0,y,.74,2.1,.94);return;
 }
 const walk=['walk','run','cross','carry','tow','push','ride'].includes(m),line=m==='queue',group=m==='crowd';
 const qty=line||group?4+(job.variation%3):m==='talk'||m==='sell'||[42,44,102,297].includes(n)?2:1;
 for(let i=0;i<qty;i++){
  const seated=m==='sit',lift=m==='climb'?1.72*w:0;
  let x=line||group?(i-(qty-1)/2)*.97:qty===2?(i?-.67:.67):0;
  let y=seated&&k==='bench'?.22:motor?-1.54:0,a=seated?-PI/2:PI/2;
  if(walk){x+=2.56*traverse;a=go>=0?0:PI;}
  if(line){x+=.16*pulse;a=0;}
  if(group){y+=.44*sin(i+clock);a=-1.72+.41*sin(clock+i);}
  if(m==='talk'||m==='sell')a=x<0?0:PI;
  if(m==='climb')y=.32+lift*.31;
  if(k==='cart')x=1.7*traverse-.82;
  if(n===253||n===4||n===19){x=2.45;y=-1.5;a=PI/2;}
  if(n===228)y=1-cycle*(2*abs(p.lateral)+2);
  const low=['dig','bend'].includes(m),swing=m==='swing'||m==='hammer';
  let z=low?.35+.36*w:m==='wave'||m==='reach'?1.56+.24*w:m==='photo'?1.53:m==='lift'||m==='load'||m==='unload'?.68+.64*w:m==='sweep'?.94+.16*pulse:swing?1.17+.34*pulse:1.03+.048*pulse;
  const right=[swing?.48+.22*go:.42,m==='sweep'?.36*pulse:.17,z],left=[.38,-.18,z-.034];
  const options={color:i?palette[(n+i)%palette.length]:n===106||n===195?orange:paint,
   z:lift,old:[2,10,24,44,85,114,204,214,219].includes(n),seated,walking:walk||group||n===228,v:walk?abs(go)*2.02:.63,jogging:m==='run',
   child:[33,35,49,60,95,102,108,205,273].includes(n),bend:low?.43*w+.28:m==='sweep'?.32:0,crouch:low?.31+.42*(1-w):0};
  if(!group&&!seated&&(!walk||m!=='run')){options.right=right;if(!['wave','talk'].includes(m))options.left=left;}
  const P=hands(x,y,a,options);
  if(i&&![230,102,201,255,297].includes(n))continue;
  const hand=P(...right),B=(d,l,h,L,W,H,color)=>box(...P(d,l,h),L,W,H,color,a);
  const stick=(q,v,r,c)=>rod(P(...q),P(...v),r,c);
  switch(k){
   case 'bag':case 'box':case 'food':case 'suitcase':case 'stand':case 'paper':case 'sign':case 'camera':case 'log':{
    if(k==='food'){
     if(n===95)z*=1-smooth(1.1,1.65,mod(clock,5));
     B(.47,0,z,.19,.37,.08,n===94?light:yellow);ball(...P(.47,0,z+.084),.09,.13,.074,red);
    }else if(k==='camera'){B(.45,0,z,.16,.31,.19,dark);stick([.52,0,z],[.67,0,z],.081,steel);}
    else if(k==='log')stick([.43,-.46,z],[.43,.49,z],.108,wood);
    else if(k==='sign'||k==='paper'){
     B(.47,0,z,.035,k==='paper'?.32:.65,k==='paper'?.39:.48,light);
     for(let j=0;j<3;j++)B(.493,0,z+.092*(j-1),.018,.27,.022,j?dark:red);
    }else if(k==='box'){B(.55,0,z,.5,.59,.39,'#ae7745');B(.55,0,z+.201,.48,.09,.016,light);}
    else if(k==='stand'){box(-1.65,.71,.58,1.46,.78,1.16,wood);solid('stall',-1.65,.71,1.46,.78,1.16);for(let j=-1;j<=1;j++)ball(-1.65+j*.33,.73,1.24,.15,.13,.12,yellow);}
    else{B(.42,.21,z-.32,.35,.29,.44,k==='bag'?yellow:blue);stick([.44,.21,z-.14],right,.021,dark);}
    break;
   }
   case 'flag':{
    stick([.46,.12,.64],[.46,.12,2.71],.024,wood);
    for(let j=0;j<2;j++)for(let l=0;l<4;l++){
     const q=(i,r)=>P(.46+.09*sin(clock*4+i),.12+i*.215,2.68-r*.257);
     quad(q(l,j),q(l+1,j),q(l+1,j+1),q(l,j+1),j?'#cf243e':light);
    }break;
   }
   case 'cart':case 'stroller':{
    const q=P(.99,0,.59);box(...q,.88,.67,.55,k==='stroller'?blue:steel,a);solid('cart',q[0],q[1],.93,.71,.86,a);
    for(const j of [-1,1]){stick([.64,j*.28,.71],[.37,j*.28,z],.033,steel);for(const l of [-1,1])wheel(q[0]+.29*l,q[1]+.25*j,.17,.17,clock*6);}
    break;
   }
   case 'bucket':case 'flower':{
    stick([.51,0,z-.27],[.51,0,z],.146,k==='flower'?wood:steel);
    if(k==='flower')for(let j=-2;j<=2;j++){stick([.51,0,z],[.51,j*.085,z+.37],.017,leaf);ball(...P(.51,j*.085,z+.37),.081,.08,.078,j%2?red:yellow);}
    if(m==='pour')for(let j=0;j<9;j++){const f=mod(j/9+clock*1.75,1);ball(...P(.62+f*.7,.23*sin(j),z*(1-f)),.035,.032,.027,n===294?wood:water);}
    break;
   }
   case 'brush':case 'ladder':case 'gate':case 'hammer':case 'tool':case 'spade':case 'broom':{
    const sweep=k==='spade'||k==='broom',end=sweep?[.87,.42*pulse,.08]:[.73,.09,z+.27];
    stick(right,end,.032,wood);B(...end,.11,sweep?.51:.23,k==='spade'?.26:.12,k==='broom'?yellow:steel);
    if(k==='spade'&&w>.54)mist(.32,.79,.09);
    if(n===154){rod([1,.73,0],[1,.73,2.1],.36,blue);box(1,.73,1,.91,.1,1.89,water,clock*6);}
    break;
   }
   case 'umbrella':{
    const r=n===285?.95-.71*w:.69;
    stick(right,[.41,.17,2.14],.022,steel);ball(...P(.41,.17,2.1),r,r,.24,red);break;
   }
   case 'clothes':case 'net':{
    if(n===102){B(.17,0,.87,.14,.43,.43,yellow);break;}
    for(const j of [-1,1]){box(2*j,1.45,1,.061,.071,2,steel);solid('end'+j,2*j,1.45,.08,.08,2);}
    rod([-2,1.45,1.95],[2,1.45,1.95],.014,dark);
    for(let j=-1;j<=1;j++)box(j*1.1,1.41+.13*sin(clock*3+j),1.4,.94,.041,1.1,palette[(n+j)%7],.19*pulse);
    break;
   }
   case 'wheel':wheel(1.12*traverse,1,.39,.39,clock*4);break;
   case 'hay':case 'trailer':{
    rod([1.53*traverse,.21,.61],[1.53*traverse,1.4,.61],.59,'#c79e4c');
    if(n===11){box(-1.74,.65,.83,2.18,1.2,.91,leaf);wheel(-1.73,.03,.33,.33);mist(-2,.62,1.04);}
    break;
   }
   case 'ball':ball(3.1*traverse,.62,.2+arc**4*2.55,.22,.22,.22,light);break;
   case 'hose':for(let j=0;j<12;j++)rod([j*.22,.79+.24*sin(j+clock),.06],[(j+1)*.22,.79+.24*sin(j+1+clock),.06],.05,red);mist(.47,.38,.39);break;
   case 'cone':for(let j=-1;j<2;j++){box(j,1,.093,.39,.39,.11,dark);box(j,1,.35,.19,.19,.52,orange);box(j,1,.47,.22,.22,.09,light);solid('cone'+j,j,1,.39,.39,.65);}break;
   case 'snow':for(const side of [-1,1]){box(x+.14*side,y+.3,.067,.091,1.71,.043,red);rod([x+.36*side,y,.06],[x+.18*side,y+.37,1.21],.022,steel);}break;
   case 'fish':box(0,1,.08,4.2,1.82,.13,n===297?ice:water);ball(x,1,.16,.24,.19,.03,dark);stick(right,[1,.17,.32+w*.42],.021,wood);break;
   case 'light':case 'barrier':box(1,1,1,.12,.12,2,dark);solid('pole',1,1,.16,.16,2);if(k==='barrier')box(0,1,1.19,2.34,.12,.23,red);else ball(1,1,2,.21,.21,.27,n===290&&w<.8?dark:yellow);break;
   case 'table':box(0,.98,.72,1.45,.75,.09,wood);solid('picnic',0,.98,1.45,.75,.74);for(const j of [-1,1])box(j*.55,.98,.37,.13,.46,.74,steel);break;
   case 'tree':if(n===79)stick(right,[.75,.17,1.89],.019,light);break;
  }
 }
}
// The courtyard is viewed from local −Y. Use a single planar face for paint,
// glazing and trim. The ground obstacles stay identical in every LOD and
// during the intervals between two performances.
function polandVenue(s,n,active){
 const {box,quad,rod,solid,draw,detail,t}=s, fine=detail&&draw;
 const type=[
  'brick cabin barn barn coop barn barn well cottage shed',
  'crop crop crop orchard crop crop tunnel crop crop verge',
  'depot hall shop shelter cross chapel pitch silo yard square',
  'market hall hall historic fountain statue well shop board carpark',
  'block rack bins block block block carpark shed play green',
  'gate villa villa solar garage pool terrace works fence lane',
  'arch historic shed historic brick lane board rack gate brick',
  'market market market market market market market market market market',
  'shop shop shop shop shop shop shop shop shop shop',
  'shop market shop shop shop market cottage market terrace terrace',
  'school school school garage pitch crossing carpark play school school',
  'hall hall hall hall depot clinic clinic clinic clinic villa',
  'lane lane lane lane lane verge carpark carpark lights lane',
  'shelter tram shelter depot lane shelter shelter rack rack metro',
  'station station rail rail rail station rail rail station rail',
  'garage garage garage garage garage carpark shop shop garage garage',
  'terrace carpark fuel fuel fuel verge verge toll verge toll',
  'depot depot mill yard silo yard depot yard depot depot',
  'works works works works works works works works works works',
  'depot verge verge depot bins verge ambulance lane lights carpark',
  'pitch pitch ramp play pool pitch hall lane ramp green',
  'gate cabin tunnel crop bins caravan pond orchard fence pump',
  'church hall gate cemetery market square market church crop square',
  'quay beach quay terrace quay beacon beach camp market villa',
  'quay quay quay camp church green green pond quay barn',
  'alpine alpine pine pine lift pine lookout bridge alpine pine',
  'brick mine yard mine mill mill brick rail mill mill',
  'glass historic historic quay historic hall quay historic alpine historic',
  'flood flood shelter carpark terrace green lane arch green lights',
  'carpark pine pine shop alpine slope pond historic shelter pine'
 ][Math.floor((n-1)/10)].split(' ')[(n-1)%10];
 const ink='#323f48',metal='#8e9ca2',glass='#547482',ivory='#fff1ce',wood='#896044',beam='#5b3d31',
  brick='#aa5841',snow='#eef7ff',ice='#b3cedf',fir='#255b49',red='#cf3536',gold='#f4bd46',blue='#236294',
  water='#428c9f',leaf='#527b43',lime='#7cab51',dark='#222c33',white='#f4f0e6',
  accent=[brick,blue,red,fir,'#d98232','#97597c'][n%6],plaster=['#dbcfb5','#e2b581','#e1d4bd','#b9c8ba','#d38971','#d7be92'][n%6],
  cold=n>=291||n===279||n===226||n===227||n===79||n>=251&&n<=260;
 let count=0;
 function block(x,y,w,d,h,c){
  solid('venue'+count++,x,y,w,d,h);
  box(x,y,h/2,w,d,h,c);
 }
 function post(x,y,h,c=metal,w=.11){block(x,y,w,w,h,c);}
 function face(x,y,z,w,h,c){
  if(draw)quad([x-w/2,y,z-h/2],[x+w/2,y,z-h/2],[x+w/2,y,z+h/2],[x-w/2,y,z+h/2],c);
 }
 function floor(x,y,z,w,d,c){
  if(draw)quad([x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z],c);
 }
 // Front-facing gable. The pale boards under the verge remain visible below the snow.
 function roof(x,y,z,w,d,h,c,g=wood){
  if(!draw)return;
  const l=x-w/2,r=x+w/2,a=y-d/2,b=y+d/2,k=z+h;
  quad([l,a+.08,z],[r,a+.08,z],[x+.02,a+.08,k],[x-.02,a+.08,k],g);
  quad([r,b-.08,z],[l,b-.08,z],[x-.02,b-.08,k],[x+.02,b-.08,k],g);
  quad([l,a,z],[x,a,k],[x,b,k],[l,b,z],c);
  quad([x,a,k],[r,a,z],[r,b,z],[x,b,k],cold?ice:ink);
  if(fine)for(const u of [l,r])rod([u,a,z],[x,a,k],.066,cold?white:beam);
 }
 function tree(x,y,h,win=cold){
  post(x,y,h*.72,beam,.17);
  if(!draw)return;
  // Two tiers of low-poly branches with staggered snowy caps.
  for(let j=0;j<2;j++){
   const z=h*(.20+.32*j),r=Math.min(.78,h*(.21-j*.055)),k=z+h*.47;
   const layer=(a,R,c)=>{
    const p=[[x-R,y-R,a],[x+R,y-R,a],[x+R,y+R,a],[x-R,y+R,a]];
    for(let i=0;i<4;i++)quad(p[i],p[(i+1)%4],[x+.01,y,k],[x-.01,y,k],i===1?(c===snow?ice:'#244c40'):c);
   };
   layer(z,r,j?fir:'#2c604a');
   if(win)layer(z+h*.075,r*.88,snow);
  }
 }
 function flag(x,y,z){
  if(!draw)return;
  const a=.19*Math.sin(t*2.8+n);
  for(let j=0;j<2;j++){
   const h=z-.31*j;
   quad([x,y,h],[x+1.23,y+a,h-.07],[x+1.23,y+a,h-.38],[x,y,h-.31],j?red:white);
  }
 }
 function cross(x,y,z,k=1){
  box(x,y,z+.59*k,.10*k,.12*k,1.18*k,beam);
  box(x,y,z+.79*k,.76*k,.13*k,.1*k,beam);
 }
 function fence(y=3.15,w=8,h=1,c=wood){
  solid('venue'+count++,0,y,w,.14,h);
  if(!draw)return;
  for(let i=-2;i<=2;i++)box(i*(w-.1)/4,y,h/2,.10,.11,h,c);
  for(const z of [.33,.79])box(0,y-.05,z*h,w,.08,.14,c);
 }
 function stripes(x,y,z,w,d,c){
  if(!draw)return;
  const m=fine?13:5;
  for(let j=0;j<m;j++){
   const a=x+w*(j/m-.5),b=a+w/m+.002,col=j%2?ivory:c;
   quad([a,y,z],[b,y,z],[b,y+d,z+.42],[a,y+d,z+.42],col);
   face((a+b)/2,y,z-.09,b-a,.18,col);
  }
 }
 function windowPane(x,y,z,w,h,trim=ivory,c=glass){
  if(fine)face(x,y-.02,z,w+.15,h+.16,trim);
  face(x,y-.034,z,w,h,c);
  if(fine){
   face(x,y-.046,z,.056,h,trim);
   face(x,y-.046,z+h*.19,w,.048,trim);
  }
 }
 function cottage(x=0,w=6.9,stone=plaster,alpine=false){
  const h=alpine?3.25:2.75;
  block(x,3.86,w,2.38,h,stone);
  roof(x,3.72,h,w+.55,3.09,alpine?3.26:1.61,cold?snow:brick,alpine?wood:stone);
  if(!draw)return;
  const trim=alpine?ivory:stone===brick?red:white;
  if(fine&&(alpine||stone===wood))for(let j=1;j<h/.24;j++)face(x,2.656,j*.24,w,.024,beam);
  face(x,2.633,1.07,1.08,2.14,beam);
  face(x,2.62,1.54,.71,.79,alpine?gold:glass);
  for(const d of [-1,1])windowPane(x+d*w*.31,2.638,1.48,w*.17,1.22,trim,alpine?'#f4c879':glass);
  box(x+w*.29,4.45,h+1,.57,.5,2.65,brick);
  if(alpine){
   windowPane(x,2.21,h+.96,1.13,1.14,ivory,gold);
   box(x,2.34,h-.02,3.28,.81,.14,beam);
   box(x,1.97,h+.6,3.25,.09,.11,beam);
   if(fine)for(let j=-4;j<=4;j++)box(x+j*.38,1.97,h+.29,.074,.074,.6,wood);
   box(x,1.97,h+.68,3.28,.12,.065,snow);
  }
 }
 function shelter(x=0,w=4.9){
  for(const i of [-1,1])post(x+i*(w/2-.14),3.94,2.55,metal);
  block(x,4,w-.26,.08,2.35,'#8ab0b6');
  block(x,3.39,w*.68,.46,.45,wood);
  box(x,3.43,2.57,w,1.93,.16,n===132?red:blue);
  if(cold)box(x,3.43,2.715,w,1.93,.14,snow);
  face(x-w*.27,3.946,1.5,.72,.89,ivory);
  if(fine)for(let i=0;i<5;i++)face(x-w*.27,3.908,1.69-i*.10,.53,.022,metal);
  post(x+w*.5+.51,2.48,2.9);
  face(x+w*.5+.51,2.40,2.56,.61,.7,blue);
  face(x+w*.5+.51,2.38,2.56,.49,.5,white);
  face(x+w*.5+.51,2.36,2.55,.32,.18,ink);
 }
 function facades(x,w,levels,c,trim,classic=false){
  const h=levels*2.65+.24;
  block(x,3.84,w,2.62,h,c);
  if(!draw)return;
  box(x,3.84,h+.08,w+.18,2.77,.16,classic?ivory:ink);
  if(classic)roof(x,3.83,h+.16,w+.22,2.9,1.52,cold?snow:brick,c);
  if(n===298&&fine)for(let j=-4;j<=4;j++){
   const X=x+j*.474,z=h+.071;
   quad([X-.058,2.42,z],[X+.058,2.42,z],[X+.009,2.42,z-.49+.19*Math.cos(j)],[X-.009,2.42,z-.49+.19*Math.cos(j)],ice);
  }
  const columns=w>5?4:2;
  for(let j=0;j<levels;j++){
   for(let i=0;i<columns;i++){
    const X=x+w*((i+.5)/columns-.5),z=j*2.65+1.52;
    if(i===1&&j===0){face(X,2.505,1.12,1.24,2.24,beam);face(X,2.49,1.76,.98,.56,glass);continue;}
    if(fine&&levels<6)windowPane(X,2.53,z,1.10,1.28,trim);
    else face(X,2.50,z,1.16,1.33,glass);
   }
   if(classic||type==='block'&&j>0){
    box(x,2.4,j*2.65+.48,w+.06,.30,.11,trim);
    if(!classic)face(x-w*.24,2.21,j*2.65+.82,w*.44,.62,j%2?metal:ivory);
   }
  }
 }
 if(cold)floor(0,3.64,.019,9.54,3.24,snow);
 switch(type){
 case 'cottage':case 'cabin':case 'alpine':case 'brick':
  if(n===261||n===65||n===70)facades(0,8.42,n===70?2:3,brick,n===261?red:ivory);
  else cottage(0,n===1?6.5:n===251?7.76:6.69,type==='brick'?brick:type==='cottage'?plaster:wood,type==='alpine');
  if(n===212||n===251||n===295)tree(n===251?-4.31:-4.04,3.33,n===251?2.05:2.4);
  if(n===252||n===259){post(-4.19,2.56,3.65,wood);flag(-4.19,2.56,3.56);}

  break;
 case 'barn':case 'shed':case 'coop':{
  const h=n===5?1.69:n===6?4.35:2.83,w=n===5?3.8:n===48?8.45:n===63?4.32:n===250?7.06:n===10?5.54:6.45,c=n===48?metal:n===4?ivory:wood;
  block(0,3.87,w,2.32,h,c);
  roof(0,3.76,h,w+.44,2.93,.75+.23*h,n===48?ink:brick,c);
  const k=h*.88;
  for(const d of [-1,1]){
   const x=d*w*.187;
   face(x,2.688,k*.5,w*.365,k,n===48?glass:beam);
   if(fine)for(const j of [-1,1])rod([x-j*w*.17,2.65,.1],[x+j*w*.17,2.65,k-.1],.052,wood);
  }
  if(n===6)face(0,2.35,h+.35,1.25,1.11,dark);
  if(n===5)face(.46,2.625,.33,.63,.66,dark);
  if(n===4||n===7)fence(2.1,8.52,.83);
  break;
 }
 case 'well':
  block(0,3.62,1.85,1.65,.86,metal);
  for(const i of [-1,1])post(i*.85,3.62,2.32,wood);
  roof(0,3.62,2.32,2.72,2.15,.86,brick);
  rod([-1.15,3.62,1.56],[1.15,3.62,1.56],.13,wood);
  rod([0,3.62,1.56],[0,3.62,.87],.026,beam);
  if(n===8)tree(-3.71,4.34,2.84,false);else fence(4.93,8.36,.63,metal);break;
 case 'crop':case 'orchard':case 'tunnel':{
  const c=n===18?gold:n===11||n===16||n===229?'#cb9f46':n===19?wood:leaf;
  floor(0,3.52,.028,9.5,3.18,beam);
  if(n===214)fence(5.15,8.88,.72);if(n===218)fence(2.05,8.89,.67);
  if(type==='orchard'){
   for(let i=-1;i<=1;i++){
    const x=3*i;
    post(x,3.73,2.27,wood,.24);
    if(draw){
     s.ball(x,3.73,2.46,1.34,1.25,1.28,leaf);
     if(fine)for(let k=0;k<7;k++)face(x+.95*Math.cos(k*1.83),2.5,2.44+.77*Math.sin(k*2.93),.152,.164,red);
    }
   }
  }else{
   for(let i=-4;i<=4;i++){
    const h=n===15?1.87:n===19?.094:n===229?.22:n===11?.94:n===18?1.24:.40;
    box(i,3.54,h*.5,.73,3.02,h,c);
    if(fine&&n!==19)for(let j=0;j<4;j++)face(i-.31+j*.196,2.016,h+.03*Math.sin(i+j),.124,.12,n===13||n===17?red:n===18?ivory:lime);
   }
   if(type==='tunnel'){
    for(let i=-1;i<=1;i++){
     const x=i*3.08;
     for(const d of [-1,1]){
      post(x+d*1.39,2.14,1.38);
      post(x+d*1.39,4.84,1.38);
      quad([x+d*1.39,2.14,1.38],[x,2.14,2.32],[x,4.84,2.32],[x+d*1.39,4.84,1.38],d>0?ice:white);
     }
    }
   }
   if(n===16||n===229)for(const i of [-1,1]){
    solid('venue'+count++,i*2.22,3.64,1.61,1.46,1.62);
    rod([i*2.22,2.91,.81],[i*2.22,4.37,.81],.81,'#dfb750');
   }
  }
  break;
 }
 case 'church':case 'chapel':case 'cross':case 'cemetery':{
  if(type==='cross'||type==='cemetery'){
   for(let i=type==='cross'?0:-2;i<=(type==='cross'?0:2);i++){
    block(i*1.81,3.62,1.25,1.82,.43,metal);
    cross(i*1.81,4.15,.43,n===25?2.45:1.19);
    box(i*1.81+.19,3.17,.56,.12,.12,.25,red);
   }
  }else{
   const h=n===26?1.69:4.93,w=n===26?2.87:6.96,c=n===245?wood:ivory;
   block(0,3.97,w,2.21,h,c);roof(0,3.84,h,w+.34,2.8,w*.31,brick,c);
   block(0,2.67,w*.32,1.24,h*1.69,c);
   face(0,2.032,Math.min(1.46,h/2),w*.21,Math.min(2.92,h),beam);
   face(0,2.029,h*1.38,w*.11,h*.36,ink);
   const z=h*1.69;
   if(n===228){post(-4.12,2.57,3.72);flag(-4.12,2.57,3.68);}
   if(n===245)s.ball(0,2.68,z+1,1.31,.72,1.13,'#ba8a3a');
   else roof(0,2.68,z,w*.34,1.48,h*.46,ink,ink);
   cross(0,2.68,z+(n===245?1.95:h*.46),n===26?.67:1);
   for(const j of [-1,1])windowPane(w*.33*j,2.86,h*.51,w*.11,h*.55,brick);
  }
  break;
 }
 case 'board':case 'rack':case 'bins':case 'gate':case 'fence':{
  const width=type==='board'?(n===67?4.36:3.32):n===68?7.57:n===139?5.68:6.81;
  if(type==='bins'){
   if(n===195)fence(4.92,7.1,1.52,metal);
   if(n===215)tree(-3.74,3.62,3.57,false);
   for(let i=-1;i<=1;i++){
    block(i*2,3.88,1.51,1.05,1.21,[blue,fir,gold][i+1]);
    box(i*2,3.88,1.23,1.59,1.16,.12,ink);
    face(i*2,3.33,.74,.61,.35,white);
   }
  }else if(type==='fence')fence(3.54,8.76,n===219?.93:1.53,n===219?wood:metal);
  else{
   for(const j of [-1,1])post(j*width*.5,3.26,2.56,type==='gate'?brick:metal,type==='gate'?.44:.14);
   box(0,3.26,2.48,width+.28,.14,.15,metal);
   if(type==='board'){
    block(0,3.26,width,.14,2.36,wood);
    for(let i=-2;i<=2;i++)face(i*.59,3.16,1.53+.24*Math.sin(i),.51,.77,i===1?gold:ivory);
   }else if(type==='rack'){
    if(n===138||n===139)for(let i=-3;i<=3;i++)post(i*.83,2.94,.83,fir,.18);
    else box(0,3.26,1.42,width,.11,.11,metal);
   }else if(n===223)for(let i=0;i<9;i++)face(-3.04+i*.76,3.07,2.36,.61,.4,i%2?red:ivory);
   if(n===51||n===211)face(0,3.12,2.39,3.82,.58,n===211?fir:blue);
  }
  break;
 }
 case 'villa':case 'solar':case 'block':case 'historic':case 'hall':case 'school':case 'clinic':case 'glass':{
  if(type==='historic'){
   if(n===272||n===280)stripes(-2.19,1.91,2.14,3.74,.66,n===272?brick:blue);
   else if(n===64||n===62)fence(2.14,7.48,.94,ink);
   facades(-2.13,4.19,n%2?3:2,plaster,ivory,true);
   facades(2.13,4.19,n%2?2:3,n===274?brick:'#89a69b',ivory,true);
  }else if(type==='glass'){
   for(let i=-1;i<=1;i++){
    const h=i===0?37:i<0?21:26;
    block(i*3,3.8,2.87,2.67,h,i===0?glass:'#7798aa');
    for(let z=2.52;z<h;z+=2.74)face(i*3,2.45,z,2.87,.24,ink);
    if(fine)for(const j of [-1,1])face(i*3+.55*j,2.43,h*.5,.072,h,metal);
   }
  }else{
   const levels=type==='block'?(n===41?10:4+(n%2)):type==='hall'||type==='school'?3:2;
   facades(0,8.39,levels,type==='clinic'?white:type==='villa'?ivory:plaster,type==='clinic'?fir:ivory,type==='hall');
   if(n===117||n===119)box(0,2.23,2.75,n===117?5.96:3.82,.64,.21,n===117?red:fir);
   if(n===120||n===240)stripes(.65,1.96,2.17,4.62,.55,n===120?fir:blue);
   if(type==='clinic'){
    face(0,2.36,3.65,1.19,.36,n===118?fir:red);
    face(0,2.34,3.65,.36,1.19,n===118?fir:red);
   }else if(type==='hall'||type==='school'){
    post(-4.36,2.33,4.95);flag(-4.36,2.33,4.88);
    face(.62,2.16,2.15,.56,.69,red);
   }else if(n===54){
    for(let i=-2;i<=2;i++)quad([1.45*i-.68,2.56,5.89],[1.45*i+.68,2.56,5.89],[1.45*i+.68,4.64,6.85],[1.45*i-.68,4.64,6.85],'#253f58');
   }else if(n===53&&active)for(let i=0;i<4;i++){
    const h=1.34*s.u;
    if(h>.02)face((i-1.5)*2.0975,2.46,4.86-h*.5,1.17,h,metal);
   }
  }
  break;
 }
 case 'arch':
  for(const i of [-1,1])block(i*3.16,3.84,2.82,2.56,6.64,n===288?metal:brick);
  box(0,3.84,5.15,3.52,2.56,2.98,n===288?metal:brick);
  if(n===288)floor(0,3.84,.03,3.50,2.82,water);
  else for(let i=-1;i<=1;i++)windowPane(i*3.16,2.56,5.27,1.21,1.61);
  break;
 case 'market':case 'shop':case 'terrace':{
  // The enterable Owidz shop now owns this facade and its physical walls.
  // Leave a flush strip at the kerb for the existing customer's walk.
  if(n===81){floor(.5,1.12,.05,4.4,1.35,"#c7c1b0");break;}
  const c=({23:'#bd4f34',86:'#48464d',87:'#90563d',89:'#ae8035',157:'#536679',81:'#108b4e',82:red,83:blue,84:red,85:fir,91:blue,96:blue,227:fir,279:brick})[n]||accent;
  if(type==='shop'){
   block(0,3.98,8.22,2.51,3.68,n===84?brick:ivory);
   box(0,3.98,3.72,8.43,2.62,.16,ink);
   box(0,2.63,3.04,8.33,.33,.86,c);
   face(0,2.448,2.75,8.33,.11,n===82||n===83?gold:white);
   for(const i of [-1,1])windowPane(i*2.41,2.722,1.37,2.51,1.84,white);
   windowPane(0,2.722,1.27,1.51,2.38,ink,'#364f59');
   if(n===85){face(0,2.44,3.12,.49,.14,white);face(0,2.427,3.12,.14,.49,white);}
   if(n>=91||[81,86,87].includes(n))stripes(0,2.04,2.28,4.62,.68,c);
   if(cold)box(0,3.98,3.88,8.38,2.59,.16,snow);
  }else if(type==='market'){
   const c2=({71:red,72:wood,73:ivory,74:red,75:'#cba25d',78:'#bd5793',79:leaf,80:metal,92:wood,96:ice,98:ivory,225:gold,227:red,239:'#cb8445'})[n]||c;
   for(const i of [-1,1])post(i*2.69,4.41,2.76,beam,.12);
   block(0,3.06,5.54,1.21,.92,wood);
   stripes(0,2.28,2.32,6.06,2.26,c);
   for(let i=-2;i<=2;i++){
    box(i*1.03,3.06,1.01,.96,.86,.23,beam);
    box(i*1.03,3.06,1.19,.84,.79,.21,i===-1?lime:c2);
    if(fine)for(const j of [-1,1])box(i*1.03+j*.21,3.06,1.37,.30,.41,.16,c2);
   }
   if(cold)tree(3.95,3.54,3.24,true);
  }else{
   for(const j of [-1,1]){
    const x=j*(n===57?1.78:n===285?2.76:2.19);
    block(x,3.69,1.27,.84,.86,wood);
    post(x,3.69,2.81,beam);
    if(!draw)continue;
    for(let k=0;k<8;k++){
     const pt=i=>[x+1.47*Math.sin(i*Math.PI/4),3.69+1.47*Math.cos(i*Math.PI/4),2.29];
     quad(pt(k),pt(k+1),[x+.03,3.69,2.83],[x-.03,3.69,2.83],k%2?white:c);
    }
   }
  }
  break;
 }
 case 'shelter':case 'tram':
  shelter(0,n===24?3.32:n===133?6.92:n===136?3.94:n===137?5.83:4.9);
  if(n===283)floor(0,3.61,.04,9.42,3.19,water);
  break;
 case 'metro':
  for(const j of [-1,1])block(j*1.86,3.51,.24,3.1,1.01,metal);
  for(let j=0;j<8;j++)box(0,2.19+j*.376,.53-.064*j,3.48,.38,1.04-.128*j,ink);
  post(-2.85,2.47,3.88,ink);face(-2.85,2.39,3.51,1,1,gold);
  for(const j of [-1,1]){
   rod([-2.85+j*.32,2.37,3.21],[-2.85+j*.32,2.37,3.81],.064,red);
   rod([-2.85+j*.32,2.37,3.81],[-2.85,2.37,3.53],.064,red);
  }
  break;
 case 'rail':case 'station':{
  const railLength=n===144?22:9.6,ends=n===144?17:7;
  if(n===144){
   floor(0,1.4,.012,3.9,10.8,'#88847a');
   floor(0,1.4,.014,3.46,10.8,'#656866');
   floor(0,1.63,.021,3.38,.16,white);
   for(const end of [-1,1]){
    const pos=end*10.62;
    for(const side of [-1,1])box(pos,3.2+side*.718,.48,.24,.18,.96,ink);
    box(pos,3.2,.95,.24,2.23,.26,red);
    box(pos,3.2,.95,.252,.91,.27,white);
    solid('buffer'+end,pos,3.2,.28,2.24,1.09);
   }
  }
  floor(0,3.2,.016,railLength,2.46,'#686764');
  if(fine||n===144)for(let j=-ends;j<=ends;j++)floor(j*.61,3.2,.029,.21,2.31,beam);
  for(const j of [-1,1])box(0,3.2+j*.718,.064,railLength,.089,.12,metal);
  if(n===144)for(const j of [-1,0,1])floor(0,3.2+j*.975,.116,3.62,j?.41:1.22,'#888684');
  if(n===143||n===144){
   if(n===143)box(-3.85,4.68,1.88,.66,.22,.43,ink);
   const sx=n===144?1.99:-3.85,sy=n===144?1.65:4.8;
   post(sx,sy,3.16,white,.16);
   for(const j of [-1,1]){
    rod([sx-.78,sy-.08,2.89-j*.32],[sx+.78,sy-.08,2.89+j*.32],.105,white);
    for(const d of [-1,1])rod([sx+d*.41,sy-.103,2.89+j*d*.17],[sx+d*.64,sy-.103,2.89+j*d*.26],.108,red);
   }
  }else if(n===147){
   for(const i of [-1,1]){
    post(i*4.15,4.89,4.88,ink,.38);
    post(i*4.15,2.06,4.88,ink,.22);
   }
   box(0,3.55,4.84,9.4,3.24,.66,ink);
  }else{
   for(const i of [-1,1])post(i*3.74,4.87,4.67,metal,.15);
   if(n===150)for(const side of [-1,1])rod([side*2.57,4.62,.24],[side*2.57,4.62,3.28],.38,blue);
   if(n===149){face(-2.64,4.76,3.72,.78,.81,blue);face(-2.64,4.74,3.72,.54,.33,white);}
   if(n===145||n===268)box(0,4.84,4.6,9.58,.09,.09,n===268?brick:ink);
   else{
    box(0,3.70,4.73,n===146?7.95:8.48,2.99,.16,n===150?blue:n===142?red:n===148?metal:ink);
    face(0,4.74,4.18,2.52,.72,blue);
    for(let i=0;i<3;i++)face(i*.57-.57,4.72,4.17,.44,.12,white);
   }
  }
  break;
 }
 case 'garage':case 'depot':case 'mill':{
  const colour=({21:red,151:'#49677e',152:'#2e3639',134:'#af885b',177:'#3c8658',115:red,191:blue,194:red,153:blue,154:blue})[n]||accent,
   h=type==='mill'?6.15:type==='depot'?4.95:3.82;
  block(0,3.94,8.43,2.55,h,type==='mill'?brick:'#aeb2ad');
  box(0,3.83,h-.08,8.71,2.82,.34,colour);
  for(const j of [-1,1]){
   const x=j*2.09;
   face(x,2.64,(h-.77)/2,3.44,h-.77,n===265?'#f28839':ink);
   if(n===153||n===154)for(const i of [-1,1])rod([x+i*1.24,2.44,.26],[x+i*1.24,2.44,h-.91],.32,blue);
   else{
    face(x,2.612,(h-.67)/2,3.18,h-.96,n===265?'#ffc764':[21,194].includes(n)?red:metal);
    if(fine)for(let z=.65;z<h-.81;z+=.45)face(x,2.58,z,3.21,.033,ink);
    for(let i=-1;i<=1;i++)face(x+i*.92,2.55,h-1.76,.76,.47,glass);
   }
  }
  if(n===21||n===194){post(-4.48,2.34,n===21?5.61:6.76,metal);flag(-4.48,2.34,n===21?5.55:6.69);}
  if(n===154)box(0,2.29,h-.44,8.56,.65,.24,blue);
  if(type==='mill'&&n!==270){
   for(const i of [-1,1]){
    const H=9.25+i*1.43;
    rod([i*2.76,4.42,h],[i*2.76,4.42,H],.49,brick);
    for(let j=0;j<2;j++)rod([i*2.76,4.42,H-.48-j*.98],[i*2.76,4.42,H-.91-j*.98],.51,ivory);
    if(n===269&&active&&draw)for(let j=0;j<4;j++){
     const q=(j/4+t*.28)%1;
     s.ball(i*2.76+q,4.42,H+q*2.9,.36+q*.34,.32+q*.38,.47+q*.32,'#dce3e7');
    }
   }
  }
  break;
 }
 case 'works':case 'yard':case 'silo':case 'mine':{
  if(type==='mine'){
   const z=n===264?7.75:6.25;
   for(const j of [-1,1]){
    post(j*1.31,3.1,z,ink,.23);
    post(j*3.33,4.32,.4,ink,.45);
    rod([j*3.33,4.32,.20],[j*1.19,3.1,z-.4],.149,ink);
    if(fine)for(let i=0;i<3;i++)rod([j*1.31,3.1,z*i/3],[-j*1.31,3.1,z*(i+1)/3],.063,metal);
   }
   box(0,3.14,z,3.68,1.99,.34,ink);
   box(0,3.14,z+2.22,3.73,1.99,.16,brick);
   for(const j of [-1,1]){
    const x=j*.84;
    rod([x,2.51,z+1.09],[x,3.25,z+1.09],.84,red);
    rod([x,2.47,z+1.09],[x,2.50,z+1.09],.69,dark);
    if(fine)for(let k=0;k<3;k++){
     const a=k*Math.PI/3+(active?t*1.87:0),dx=Math.cos(a)*.72,dz=Math.sin(a)*.72;
     rod([x-dx,2.44,z+1.09-dz],[x+dx,2.44,z+1.09+dz],.059,red);
    }
   }
  }else if(type==='silo'){
   for(let i=-1;i<=1;i++){
    const x=i*2.46,h=(n===28?4.25:5.84)-i*.45;
    solid('venue'+count++,x,3.82,2.30,2.30,h);
    rod([x,3.82,0],[x,3.82,h],1.15,metal);
    rod([x,3.82,h-.58],[x,3.82,h-.23],1.16,blue);
    roof(x,3.82,h,2.42,2.39,.94,ink,ink);
   }
  }else if(type==='works'&&![185,186,187,190].includes(n)){
   const h=n===181?8.68:n===189?2.84:n===58?2.78:n===188?4.78:5.66;
   block(0,4.11,7.82,2.13,h,n===183?ivory:brick);
   for(let f=.48;f<h;f+=2.64){
    box(0,3.68,f,8.18,2.94,.14,metal);
    for(let i=-1;i<=1;i++)face(i*2.34,3.01,f+1.16,1.46,1.58,dark);
   }
   for(let i=-2;i<=2;i++)post(i*1.99,2.23,h+.7,metal,.11);
   if(n===184)roof(0,4.04,h,8.43,2.36,2.48,brick);
  }else{
   const lay=n===174||n===29||n===263;
   if(lay)for(let j=0;j<5;j++){
    const x=j*1.63-3.26,h=1.21+Math.cos(n+j)*.54;
    if(n===174){
     solid('venue'+count++,x,3.45,1.48,2.49,1.47);
     for(const i of [-1,1])for(let k=0;k<2;k++)rod([x+i*.37,2.21,.37+k*.735],[x+i*.37,4.7,.37+k*.735],.37,wood);
    }else block(x,3.45,1.62,2.54,h,ink);
   }
   else{
    for(let j=-1;j<=1;j++){
     block(j*2.98,3.09,2.81,.22,1.09,white);
     for(let k=-1;k<=1;k++)face(j*2.98+k*.93,2.96,.58,.51,.91,red);
    }
    if(n===185||n===190)floor(0,4.17,.06,7.01,1.76,n===185?beam:metal);
    else for(const j of [-1,1])block(j*2.40,4.15,2.16,1.67,n===176?1.02:n===178?2.12:n===186?.76:1.73,metal);
   }
  }
  break;
 }
 case 'ambulance':{
  // Rear access faces the stretcher and remains free of door colliders.
  solid('venue'+count++,0,3.76,2.24,2.98,2.91);
  // Cab and forward axle behind the medical compartment.
  solid('venue'+count++,0,6.41,2.16,2.32,2.48);
  utilityCab(s,0,6.41,PI/2,2.32,2.14,.46,1.99,'#efc648');
  box(0,5.48,.52,2.06,3.95,.31,dark);
  box(0,3.76,1.65,2.24,2.98,2.51,'#efc648');
  box(0,3.76,1.17,2.27,2.99,.24,red);
  box(0,3.76,2.925,1.62,.23,.053,dark);
  for(const j of [-1,1])polandBeacon(s,j*.69,3.76,2.951,false,t*10+j*1.57,active);
  face(0,2.23,1.68,1.98,2.17,dark);
  face(0,2.214,1.77,1.78,1.75,'#6f8a8e');
  box(0,2.19,.61,1.96,.40,.08,metal);
  for(const i of [-1,1]){
   for(const axle of [3.31,6.65]){
    rod([i*.93,axle,.39],[i*1.15,axle,.39],.39,dark);
    rod([i*1.13,axle,.39],[i*1.159,axle,.39],.214,metal);
    rod([i*1.157,axle,.39],[i*1.175,axle,.39],.093,ink);
   }
   box(i*1.128,3.76,1.16,.032,2.97,.26,red);
   box(i*1.128,3.64,2.05,.029,.78,.19,blue);
   box(i*1.128,3.64,2.05,.031,.19,.78,blue);
   solid('venue'+count++,i*1.59,2.24,.94,.11,2.76);
   box(i*1.59,2.24,1.63,.94,.11,2.26,'#e8eaec');
   face(i*1.59,2.162,2.07,.73,.79,glass);
   face(i*1.59,2.142,1.24,.93,.24,red);
   box(i*.91,2.28,2.85,.32,.18,.21,active&&Math.sin(12*t)*i>0?'#9adfff':blue);
  }
  break;
 }
 case 'fuel':case 'toll':{
  const c=n===165?fir:n===163?red:n===170?leaf:blue;
  box(0,3.65,4.02,8.77,3.21,.43,c);
  face(0,2.02,3.87,8.76,.07,white);
  for(const i of [-1,1]){
   const x=i*(type==='toll'?3.48:2.66);
   block(x,3.56,.34,.51,3.81,metal);
   block(x,2.98,1.34,1.33,type==='toll'?2.60:1.89,white);
   face(x,2.30,1.36,1.02,.66,ink);
   face(x,2.27,.62,1.01,.67,c);
   if(type==='fuel')rod([x+.77,2.41,.11],[x+.77,2.41,1.65],.053,ink);
  }
  break;
 }
 case 'carpark':case 'lane':case 'crossing':case 'lights':case 'verge':case 'flood':{
  floor(0,3.59,.044,9.57,3.16,type==='flood'?water:cold?ice:'#636c70');
  if(type==='carpark'){
   const step=n===40?2.02:n===162?3.45:2.28;
   if(n===127)floor(0,4.48,.07,9.36,.089,white);
   else for(let i=n===162?-1:-2;i<=(n===162?1:2);i++)floor(i*step,3.57,.07,.082,3.15,white);
   if(n===47){
    for(const d of [-1,1])tree(d*3.31,4.29,2.93,false);
   }else if(n===107||n===200){
    for(const d of [-1,1]){
     const x=3.39*d;
     post(x,4.62,1.16,n===107?gold:metal,.152);
     box(x,4.62,.71,.172,.172,.22,n===107?red:white);
    }
   }else if(n===128||n===156){
    post(3.51,4.51,2.96);
    face(3.51,4.42,2.7,1.55,.49,n===128?gold:red);
    if(n===128)for(let i=0;i<6;i++)face(2.97+.21*i,4.40,2.7+.064*(i%2?1:-1),.2,.138,dark);
    else flag(3.51,4.51,2.25);
   }else if(n===284){
    for(const d of [-1,1])post(d*2.76,4.86,2.32);
    box(0,4.13,2.41,5.85,2.05,.19,red);
    fence(4.84,5.56,.93,metal);
   }
   post(-4.42,4.79,2.84);
   face(-4.42,4.71,2.62,.71,.71,blue);
   face(-4.55,4.69,2.61,.086,.51,white);
   face(-4.40,4.69,2.71,.31,.27,white);face(-4.37,4.68,2.71,.16,.105,blue);
  }else if(type==='crossing'){
   for(let j=-3;j<=3;j++)floor(0,3.58+j*.43,.065,4.04,.22,white);
   post(-2.63,4.73,3.12);face(-2.63,4.62,2.72,.83,.83,blue);
   quad([-2.98,4.60,2.39],[-2.28,4.60,2.39],[-2.62,4.60,3.06],[-2.64,4.60,3.06],white);
  }else if(type==='lights'){
   for(const i of [-1,1]){
    const x=i*3.74;
    post(x,4.82,3.37);
    if(n===199){
     rod([x,4.82,3.37],[x-i*.86,4.82,3.78],.084,metal);
     box(x-i*.86,4.82,3.69,.57,.31,.16,ivory);
    }else{
     box(x,4.82,2.94,.52,.54,1.48,dark);
     for(let j=0;j<3;j++)rod([x,4.50,3.4-.46*j],[x,4.55,3.4-.46*j],.168,n===290&&active||j!==0?ink:red);
    }
   }
  }else{
   if(type==='verge'){
    if(n===20){
     floor(0,3.56,.065,9.44,3.03,'#927359');
     for(const d of [-1,1])floor(0,3.56+d*.94,.083,9.44,.35,'#6d5948');
    }else{
     fence(4.97,9.4,.89,metal);
     if(n===166||n===169){
      const x=n===166?-2.16:2.16;
      post(x,4.74,3.28,metal);
      face(x,4.654,2.81,3.45,1.22,fir);
      for(const d of [-1,1])face(x+d*.76,4.63,2.82,.96,.11,white);
     }else if(n===167||n===192||n===193||n===196){
      for(let i=0;i<(n===167?1:n===192?2:n===193?3:4);i++){
       const x=-3.79+2.52*i;
       post(x,4.31,.61,n===192?blue:'#e17634',.24);
       box(x,4.31,.38,.26,.26,.105,white);
       box(x,4.31,.051,.39,.39,.10,ink);
      }
     }
    }
   }
   if(n===198||n===282){
    for(let i=-4;i<=4;i++)floor(i*.14,3.62,.075,.074,.87,ink);
    if(n===282)for(let i=0;i<10;i++)floor(.54*Math.cos(i*1.9),3.6+.42*Math.sin(i),.091,.19,.126,i%2?wood:gold);
   }else if(n===121){
    solid('venue'+count++,0,3.66,2.97,2.97,.32);
    rod([0,3.66,.05],[0,3.66,.26],1.48,metal);
    rod([0,3.66,.26],[0,3.66,.32],1.31,leaf);
    post(0,3.66,2.36);
    rod([0,3.56,2.19],[0,3.61,2.19],.37,blue);
    for(let i=0;i<3;i++)face(.196*Math.sin(2.095*i),3.53,2.19+.196*Math.cos(2.095*i),.125,.104,white);
   }else if(n===66||n===287){
    if(n===287)tree(3.37,4.36,3.73,false);
    for(let i=-5;i<=5;i++)floor(i*.86,3.43,.075,.82,2.84,n===66?'#989387':'#8e9491');
    for(let j=-2;j<=2;j++)floor(0,3.43+j*.55,.089,9.42,.037,ink);
   }else if(n===208||n===135){
    floor(0,3.49,.066,9.47,2.74,n===135?'#965448':'#94544c');
    floor(0,4.83,.081,9.47,.092,white);
    if(n===208)for(let i=-2;i<=2;i++)floor(i*2.09,3.49,.079,.923,.073,white);
    else for(let j=-4;j<=4;j++)floor(j,2.16,.077,.56,.085,white);
   }else if(n===130||n===123||n===125){
    const x=n===130?1:n===123?-1:0;
    if(n===125)floor(0,3.47,.067,.31,2.96,white);
    else for(let j=-4;j<=4;j++)floor(j,3.53+j*.23*x,.077,.72,.116,white);
   }else if(n===60||n===124){
    if(n===60)for(let j=-3;j<=3;j++)floor(.43*j,3.56,.064,.232,2.61,white);
    if(n===124)fence(4.77,9.07,1.27,wood);
   }else if(n!==20)for(let j=-2;j<=2;j++)floor(j*2.03,3.59,.063,1.13,.082,type==='flood'?ice:ivory);
   if(type==='lane')box(0,4.97,.075,9.55,.19,.15,metal);
  }
  break;
 }
 case 'pine':case 'green':case 'lookout':case 'bridge':case 'lift':case 'slope':{
  if(type==='lift'){
   // Chairlift. Two counter-moving runs share supports. Seats return
   // beyond the frame of this small installation.
   for(const i of [-1,1]){
    const x=i*3.94,h=5.69+i*.94;
    post(x,3.62,h,metal,.30);
    box(x,3.62,h,.35,2.75,.22,ink);
    for(const d of [-1,1])box(x,3.62+d*1.12,h+.14,.63,.35,.15,metal);
    box(x,3.62,.68,.71,.71,1.36,red);
   }
   for(const j of [-1,1]){
    const y=3.62+j*1.12;
    rod([-4.79,y,4.76],[4.79,y,7.04],.047,ink);
    if(draw)for(let i=0;i<2;i++){
     const x=((t*.96+i*4.46)%8.92-4.46)*j,z=5.9+x*.238;
     rod([x,y,z-.02],[x,y,z-1.52],.048,ink);
     box(x,y,z-1.56,.59,1.07,.15,j>0?red:blue);
     box(x-.26*j,y,z-1.26,.085,1.07,.57,ink);
    }
   }
   break;
  }
  if(type==='slope'){
   solid('venue'+count++,0,3.68,8.84,2.97,1.61);
   quad([-4.42,2.2,1.61],[4.42,2.2,.06],[4.42,5.16,.06],[-4.42,5.16,1.61],snow);
   quad([-4.42,2.2,1.61],[4.42,2.2,.06],[4.42,2.2,.01],[-4.42,2.2,.01],ice);
   quad([-4.42,5.16,1.61],[4.42,5.16,.06],[4.42,5.16,.01],[-4.42,5.16,.01],ice);
   quad([-4.42,2.2,0],[-4.42,5.16,0],[-4.42,5.16,1.61],[-4.42,2.2,1.61],ice);
   break;
  }
  if(type==='bridge'||type==='lookout'){
   if(type==='bridge'){
    floor(0,3.68,.052,9.57,2.92,water);
    box(0,2.65,.135,9.35,1.37,.18,wood);
    if(fine)for(let j=-10;j<=10;j++)floor(j*.46,2.65,.235,.032,1.37,beam);
   }
   fence(3.27,9.27,1.13,wood);
   tree(-3.96,4.42,3.82);
   tree(4,4.37,2.98);
   break;
  }
  if(type==='green')floor(0,3.64,.021,9.56,3.21,leaf);
  for(let i=-2;i<=2;i++){
   if(i===0&&n%2)continue;
   tree(i*1.94,3.62+.65*Math.sin(i*3.74+n),2.92+((n+2*i)%6)*.51);
  }
  if(n===247){
   post(0,2.41,4.88,wood,.21);
   rod([0,2.41,4.77],[0,2.41,5.16],.51,beam);
  }
  if([254,256,292,293,300].includes(n)){
   for(const d of [-1,1]){
    const x=d*4.26;
    post(x,2.24,1.73,red,.085);
    box(x,2.24,1.34,.095,.095,.38,white);
   }
   if(n===256||n===293){
    post(-2.49,2.41,2.76,metal);
    face(-2.49,2.31,2.49,1.50,.81,white);
    for(let j=0;j<2;j++)for(let k=0;k<2;k++){
     const x=-3.15+j*.67,z=2.49;
     quad([x,2.28,z+(k-.5)*.69],[x+.29,2.28,z+(k-.5)*.69],[x+.66,2.28,z],[x+.37,2.28,z],red);
    }
   }
  }
  break;
 }
 case 'quay':case 'beach':case 'beacon':case 'pond':case 'pool':case 'camp':case 'caravan':{
  if(type==='caravan'){
   solid('venue'+count++,0,3.65,5.05,2.22,2.5);
   box(0,3.65,1.58,5.05,2.22,1.98,ivory);
   box(0,3.65,2.62,4.76,2.14,.16,white);
   face(0,2.52,1.19,5.03,.22,blue);
   windowPane(-1.09,2.52,1.87,1.81,.71,metal);
   face(1.24,2.51,1.56,.95,1.82,white);
   windowPane(1.24,2.5,1.93,.53,.56,metal);
   rod([-.27,2.44,.38],[-.27,2.77,.38],.39,ink);
   rod([-.27,2.42,.38],[-.27,2.45,.38],.21,metal);
   rod([2.51,3.63,.69],[3.71,3.63,.69],.08,metal);
   post(3.32,3.63,.69,metal);tree(-3.96,3.23,3.85,false);
   break;
  }
  if(type==='camp'){
   for(const d of [-1,1]){
    const x=d*1.94;
    solid('venue'+count++,x,3.82,2.89,2.56,1.65);
    roof(x,3.82,.026,2.89,2.56,1.65,d<0?fir:gold,d<0?leaf:'#c76d37');
    quad([x-.62,2.581,.03],[x+.62,2.581,.03],[x+.024,2.581,1.34],[x-.024,2.581,1.34],dark);
   }
   tree(-4,4.16,n===238?2.55:3.42,false);
   break;
  }
  floor(0,3.61,.054,9.54,3.21,cold?ice:water);
  if(fine)for(let j=0;j<12;j++)floor(Math.sin(4.57*j+t*.26)*4.23,2.25+(j%6)*.51,.068,.64+.27*Math.cos(j),.052,ice);
  if(type==='beacon'){
   solid('venue'+count++,0,3.64,2.27,2.27,8.93);
   for(let j=0;j<5;j++)rod([0,3.64,1.4*j],[0,3.64,1.4*(j+1)],1.135-j*.085,j%2?white:red);
   rod([0,3.64,7],[0,3.64,7.24],1.22,ink);
   rod([0,3.64,7.24],[0,3.64,8.47],.77,glass);
   rod([0,3.64,8.47],[0,3.64,8.92],.96,red);
   s.ball(.76*Math.sin(t),3.64+.76*Math.cos(t),7.86,.24,.24,.29,ivory);
   face(0,2.49,1.03,.91,2.06,beam);
  }else if(type==='beach'){
   floor(0,2.97,.08,9.54,1.93,'#e7cf9b');
   for(const j of [-1,1]){
    const x=j*(n===237?2.23:3.08);
    for(const i of [-1,1])post(x+i,3.11,1.13,wood,.052);
    for(let i=-2;i<=2;i++)face(x+i*.4,3.09,.54,.41,1.02,i%2?white:j>0?blue:red);
   }
  }else if(type==='pond'){
   if(cold)for(let i=-1;i<=1;i++)rod([i*2.54,3.28,.06],[i*2.54,3.28,.086],.32,ink);
   else for(const j of [-1,1])tree(j*3.93,4.32,n===248?2.78:3.53,false);
  }else if(type==='pool'){
   if(n===205)for(let i=-3;i<=3;i++)floor(i,3.64,.089,.069,2.62,red);
   for(const d of [-1,1]){
    block(d*4.24,3.66,.34,3.12,.29,white);
    block(0,3.66+d*1.45,8.14,.21,.29,white);
   }
  }else{
   box(0,2.51,.16,9.45,1.06,.32,wood);
   for(let i=-2;i<=2;i++)post(i*2.21,2.88,n===235?1.26:n===242?.61:.92,beam,.24);
   if(n===231)fence(2.94,9.33,1.17,metal);
   if(n===233)for(let i=-1;i<=1;i++)block(i*1.22,2.46,.87,.76,.74,blue);
   if(n===243)for(let i=0;i<3;i++)box(.51,3.89+i*.47,.24,4.18,.41,.37,[gold,red,leaf][i]);
   if(n===249)box(.31,4.12,.31,4.96,2.18,.49,metal);
   if(n===241||n===277||n===274){
    const x=n===274?.53:n===277?-.72:1.58;
    solid('venue'+count++,x,4.23,5.07,1.48,.84);
    box(x,4.23,.54,5.07,1.48,.61,white);
    face(x,3.47,.38,5.08,.17,blue);
    post(x,4.23,5.63,beam,.097);
    quad([x,4.2,1],[x+2.33,4.2,1],[x+.22,4.2,5.26],[x+.05,4.2,5.26],ivory);
    quad([x-2.23,4.2,1],[x-.16,4.2,1],[x-.16,4.2,4.67],[x-.27,4.2,4.67],red);
   }
  }
  break;
 }
 case 'pitch':case 'play':case 'ramp':case 'pump':{
  if(type==='pitch'){
   if(n===201){post(-4.32,4.76,3.74);flag(-4.32,4.76,3.69);}
   if(n===202)fence(5.16,9.36,1.56,metal);
   if(n===105)floor(0,4.51,.062,8.98,.12,white);
   floor(0,3.59,.025,9.47,3.21,n===206?'#be774e':leaf);
   for(const d of [-1,1]){
    post(3.17*d,3.62,2.41,white,.11);
    rod([3.17*d,3.62,2.41],[3.17*d,4.88,.18],.045,white);
   }
   box(0,3.62,2.41,6.44,.11,.11,white);
   floor(0,3.62,.048,9.47,.105,white);
   if(fine){
    for(let i=-7;i<=7;i++)rod([i*.42,3.62,2.41],[i*.42,4.88,.18],.012,ivory);
    for(let i=1;i<=4;i++)rod([-3.17,3.62+i*.252,2.41-i*.446],[3.17,3.62+i*.252,2.41-i*.446],.012,ivory);
   }
  }else if(type==='play'){
   if(n===108)floor(0,3.47,.035,7.91,2.87,'#a86543');
   if(n===49)floor(0,3.47,.034,7.91,2.87,'#d9b980');
   for(const d of [-1,1])post(d*1.82,3.73,2.61,red,.16);
   box(0,3.73,2.66,4.18,.16,.19,blue);
   for(const d of [-1,1]){
    const x=.89*d,z=.61+.09*d,ang=.35*Math.sin(t*1.83+d);
    const y=3.73+Math.sin(ang)*1.77,k=z+(1-Math.cos(ang))*1.77;
    for(const j of [-1,1])rod([x+.31*j,3.73,2.64],[x+.31*j,y,k],.023,ink);
    box(x,y,k,.75,.42,.086,gold);
   }
  }else if(type==='ramp'){
   for(const d of [-1,1]){
    solid('venue'+count++,d*2.87,3.67,3.14,2.83,1.52);
    quad([d*1.3,2.26,.075],[d*4.44,2.26,1.52],[d*4.44,5.08,1.52],[d*1.3,5.08,.075],metal);
    quad([d*1.3,2.26,.075],[d*4.44,2.26,1.52],[d*4.44,2.26,0],[d*1.3,2.26,0],ink);
    box(d*4.48,3.67,.76,.12,2.82,1.52,ink);
    if(n===209)face(d*4.13,2.24,1.07,.45,.33,gold);
   }
  }else{
   post(0,3.54,1.43,fir,.29);
   box(0,3.11,1.23,.12,.86,.12,metal);
   if(active)rod([0,2.68,1.23],[0,2.68,.13],.033,ice);
   block(0,2.7,1.42,.88,.14,metal);
  }
  break;
 }
 case 'square':case 'statue':case 'fountain':{
  floor(0,3.64,.023,9.52,3.2,'#b6ada0');
  if(type==='fountain'){
   solid('venue'+count++,0,3.55,3.33,2.88,.64);
   rod([0,3.55,.03],[0,3.55,.61],1.44,metal);
   rod([0,3.55,.61],[0,3.55,.63],1.29,water);
   if(draw)for(let i=-2;i<=2;i++){
    const z=1.94+.53*Math.sin(3.17*t+i);
    rod([i*.45,3.5,.64],[i*.45,3.5,z],.052,ice);
   }
  }else if(n===226){
   tree(0,3.66,5.59,true);
   if(fine)for(let j=0;j<15;j++)face(.72*Math.sin(1.98*j),2.86,1.42+j*.21,.146,.14,j%2?red:gold);
  }else{
   block(0,3.88,2.14,2.09,.46,metal);
   box(0,3.88,1.42,1.49,1.43,1.91,ink);
   face(0,3.15,1.44,1.09,.61,gold);
   if(n===36)box(0,3.88,3.61,.87,.87,2.56,metal);
   else{box(0,3.88,3.41,.13,.13,2.52,white);flag(0,3.88,4.62);}
  }
  break;
 }
 }
}


function perform(s){
 if(s.place.kind==='poland')return polandEvent(s);
 if(s.id<=35)dailyHome(s);
 else if(s.id<=70)dailyStreet(s);
 else dailyWork(s);
}
// Build a common list of world-space solid faces. The pedestrian depth
// rasterizer then resolves fingers, tools and props together in both cameras.
function scene(place,job,detail=true,draw=true,profile=null,poses=null){
 const {x,y,a,seed}=place,{id,duration,u}=job,t=duration*u,ca=Math.cos(a),sa=Math.sin(a);
 const coord=(f,l,z=0)=>[x+ca*f-sa*l,y+sa*f+ca*l,z],people=[],cars=[],faces=[],solids=[];
 const key='daily-'+place.key;
 function person(f,l,angle,opt={}){
  // The same corrected root transforms the graphics for bikes, parcels,
  // hands and tools, so the prop doesn't continue through a stopped walker.
  const root=poses?.find(p=>p.id===key+'-'+people.length);
  if(root?.avoiding){
   const dx=root.x-x,dy=root.y-y;
   f=ca*dx+sa*dy;l=ca*dy-sa*dx;angle=root.a-a;
  }
  const [px,py]=coord(f,l),r=a+angle,c=Math.cos(angle),s=Math.sin(angle);
  const world=(forward,side,z=0)=>[f+c*forward-s*side,l+s*forward+c*side,z+(opt.z||0)];
  const identity=key+'-'+people.length;
  Object.assign(opt,{id:identity,residentId:place.kind==='home'||place.kind==='poland'?identity:identity+'-'+job.index,x:px,y:py,a:r,daily:id,scene:key});
  opt.outfitId??=opt.residentId;people.push(opt);
  world.angle=angle;
  world.height=profile&&!opt.dog?profile(opt).height:opt.child?1.24:1.72;
  return world;
 }
 function car(f,l,angle,model='125p',color='#6c7c83'){
  const [px,py]=coord(f,l);cars.push({id:key+'-vehicle-'+cars.length,site:key,x:px,y:py,a:a+angle,kind:'car',color,model,daily:id});
 }
 // Ground footprints share the prop transform and exist even on a physics-only
 // frame. Leave the space under elevated objects open and model individual
 // walls instead of blocking an entire courtyard or the open side of a shelter.
 function solid(name,f,l,length,width,height,angle=0,seat=false){
  const [px,py]=coord(f,l);
  const body={id:key+'-fixture-'+name,site:key,x:px,y:py,a:a+angle,length,width,height,v:0,seat,occluderKind:'fixture',dailyProp:true};
  solids.push(body);return body;
 }
 function poly(points,color,k=1){faces.push({points:points.map(v=>coord(...v)),color,k});}
 function quad(a,b,c,d,col){poly([a,b,c,d],col);}
 function hull(A,B,color){
  for(let i=0;i<A.length;i++){const j=(i+1)%A.length;poly([A[i],A[j],B[j],B[i]],color,.8+.16*Math.cos(i*TAU/A.length-.75+a));}
  poly(A,color,.69);poly(B,color,1.04);
 }
 function box(cx,cy,cz,len,w,h,color,ang=0){
  const c=Math.cos(ang)*len*.5,s=Math.sin(ang)*len*.5,v=Math.sin(ang)*w*.5,b=Math.cos(ang)*w*.5;
  const ring=z=>[[cx+c-v,cy+s+b,z],[cx-c-v,cy-s+b,z],[cx-c+v,cy-s-b,z],[cx+c+v,cy+s-b,z]];
  hull(ring(cz-h*.5),ring(cz+h*.5),color);
 }
 function rod(A,B,r,color){
  const [dx,dy,dz]=B.map((v,i)=>v-A[i]),L=Math.hypot(dx,dy,dz);if(L<.0001)return;
  const horizontal=Math.hypot(dx,dy),x=horizontal>.000001?-dy/horizontal:1,y=horizontal>.000001?dx/horizontal:0;
  const U=[x*r,y*r,0],V=[-dz*y*r/L,dz*x*r/L,(dx*y-dy*x)*r/L];
  // Round tyre and drum sections even on constrained phone displays.
  // Small rails and vertical poles retain the economical tessellation.
  const circular=r>=.11&&Math.abs(dz)<.001&&L<Math.max(.65,r*4.2);
  const count=circular?(detail?18:12):detail&&r>.035?7:4;
  const ring=p=>Array.from({length:count},(_,i)=>p.map((v,j)=>v+U[j]*Math.cos(TAU*i/count)+V[j]*Math.sin(TAU*i/count)));
  hull(ring(A),ring(B),color);
 }
 function ball(cx,cy,cz,rx,ry,rz,color){
  const count=detail&&Math.max(rx,ry,rz)>.055?8:5;
  const ring=(z,k)=>Array.from({length:count},(_,i)=>[cx+k*rx*Math.cos(i*TAU/count),cy+k*ry*Math.sin(i*TAU/count),cz+rz*z]);
  const mid=ring(0,1),top=ring(.83,.52),low=ring(-.83,.52);
  for(let i=0;i<count;i++){const j=(i+1)%count;poly([low[i],low[j],mid[j],mid[i]],color,.76);poly([mid[i],mid[j],top[j],top[i]],color,.96+.1*Math.sin(i));}
  poly(low,color,.7);poly(top,color,1.08);
 }
 const nil=()=>{};
 perform({id,t,u,seed,place,job,duration,yard:yardType(place),bus:job.bus,person,car,solid,draw,detail,smooth,mix,box:draw?box:nil,rod:draw?rod:nil,ball:draw?ball:nil,quad:draw?quad:nil});
 return {people,cars,faces,place,job,solids};
}
// A yard is eight metres along the street and five metres deep. Object
// references, hand grips and body travel all use that same metric frame.
function dailyHome(s){
 const {id,u,t,duration,seed,person,box,rod,ball,quad,car,draw,detail,smooth:S,mix}=s;
 const pi=Math.PI,N=pi/2,clamp=v=>Math.max(0,Math.min(1,v)),wave=(f,off=0)=>.5+.5*Math.sin(t*f+off);
 const steel="#a5aba8",iron="#454d4e",black="#272e30",wood="#976c46",pale="#c49a6a",cream="#ebe3cc",leaf="#497244",red="#ba4c36",blue="#38697a";
 const fine=draw&&detail;
 const turn=(x,y,a)=>(f,l,z)=>[x+Math.cos(a)*f-Math.sin(a)*l,y+Math.sin(a)*f+Math.cos(a)*l,z];
 const post=(x,y,h,r,c=wood,z=0)=>rod([x,y,z],[x,y,z+h],r,c);
 const segment=(a,b,c)=>a.map((k,i)=>mix(k,b[i],c));
 function arc(a,b,h,c,r=.013,n=fine?7:3){
  if(!draw)return;
  let last=a;
  for(let i=1;i<=n;i++){const v=i/n,p=segment(a,b,v);p[2]+=4*h*v*(1-v);rod(last,p,r,c);last=p;}
 }
 function wheel(x,y,z,r,w,angle=0){
  const at=turn(x,y,angle);
  rod(at(0,-w/2,z),at(0,w/2,z),r,black);
  if(fine)rod(at(0,-w/2-.009,z),at(0,w/2+.009,z),r*.54,steel);
 }
 // Path knots carry time, position and unwrapped heading. Ease the short
 // ends of each leg only, leaving the stride rate constant on the straight.
 function path(knots,tt){
  let k=1;while(k<knots.length-1&&knots[k][0]<tt)k++;
  const [a,x,y,h]=knots[k-1],[b,X,Y,H]=knots[k],dt=Math.max(.001,b-a),r=clamp((tt-a)/dt),q=Math.min(.19,.32/dt);
  const v=(r<q?r*r/(2*q):r>1-q?1-q-(1-r)**2/(2*q):r-q/2)/(1-q);
  return [mix(x,X,v),mix(y,Y,v),mix(h,H,S(0,1,r)),Math.hypot(X-x,Y-y)/(dt*(1-q))*Math.min(1,r/q,(1-r)/q)];
 }
 function walker(p,opts){return person(p[0],p[1],p[2],{walking:p[3]>.06,v:p[3],...opts});}
 function shed(x,open,window=false){
  s.solid('shed',x,1.79,3.12,1.39,2.09);
  if(!draw)return;
  box(x,2.43,1,3.12,.12,2,"#866c51");
  for(const k of [-1,1])box(x+k*1.5,1.81,1,.1,1.34,2,"#957358");
  box(x,1.78,2.04,3.27,1.44,.1,"#635e57");
  box(x,1.06,1.99,3.25,.07,.12,iron);
  for(const k of [-1,1])box(x+k*1.17,1.14,1,.68,.1,2,"#a27d54");
  if(window){
   box(x,1.14,1,1.68,.12,2,"#af835d");box(x,1.06,1.22,1.46,.055,1.10,cream);
   for(const k of [-1,1])box(x+k*.343,1.02,1.22,.627,.036,.962,"#6a8890");
   box(x,1.02,.65,1.6,.23,.07,pale);
  }else{
   const low=1.87*open;
   box(x,1.14,1+low/2,1.68,.095,2-low,"#668283");
   box(x,1.07,.055+low,1.66,.04,.061,iron);
   if(fine)for(let z=low+.32;z<1.97;z+=.32)box(x,1.082,z,1.65,.02,.018,"#a7b1ab");
  }
 }
 // Keep structures fixed after putting the mower away, across other
 // daytime chores, in mirrors and throughout the overnight quiet period.
 if(s.yard==="lawn"){
  s.solid('bench',3.57,2.065,.68,.45,.47,0,true);
  s.solid('rail',1.575,1.02,2.56,.082,.98);
  if(id!==1){
   shed(-2.22,0);
   box(3.57,2.065,.42,.68,.45,.09,wood);
   for(const k of [-1,1])box(3.57+k*.24,2.065,.20,.08,.37,.4,iron);
   for(let i=0;i<4;i++)box(0,-1.25+i*.54,.012,4.88,.538,.013,i%2?"#96ad68":"#8ca660");
  }
  // A railing separates the neighbouring bench from the lawn.
  for(const x of [.33,1.56,2.79])box(x,1.02,.49,.066,.081,.98,wood);
  for(const z of [.36,.82])box(1.575,1.02,z,2.56,.066,.105,pale);
  if(fine)for(const x of [-3.39,-3.18,-.96,-.77])box(x,1.069,.98,.023,.03,1.77,"#855f43");
 }
 if(s.yard==="workshop"&&![5,12,13].includes(id))shed(0,0,true);
 if(!id)return;
 if(id===1){
  // Open the roller door, back out, pull the starter, push four strips,
  // stop for a break with a neighbour, restart, then park and close up.
  const sec=u*115,roll=S(5.5,8,sec)-S(106.11,108.89,sec),x0=-2.22,step=.54,y0=-1.25;
  shed(x0,roll);
  const active=sec>=17&&sec<45||sec>=60&&sec<98;
  // Freeze the blade exactly while chatting, including at either end.
  const clock=clamp((sec-19-Math.min(15,Math.max(0,sec-45)))/68)*68;
  const row=Math.min(3,Math.floor(clock/17)),d=clock-row*17,dir=row%2?-1:1;
  const cut=clamp(d/13),pivot=S(13,17,d);
  let mx=dir*mix(x0,-x0,cut),my=y0+(row+(row===3?0:pivot))*step,ma;
  // At either end of a row the handle arcs around the mower axis.
  ma=(row%2?pi:0)+(row===3?-N:dir*pi)*pivot;
  if(sec<19){mx=x0;my=mix(1.82,y0,S(9,14,sec));ma=N*(1-S(14,16.7,sec));}
  if(sec>102){mx=x0;my=mix(y0+3*step,1.82,S(102,105,sec));ma=N;}
  const g=turn(mx,my,ma),[gx,gy]=g(-.98,0,0);
  const greeting=S(49,51,sec)-S(55,57,sec),wipe=S(45,46,sec)-S(48,49,sec);
  const starter=Math.max(S(16,16.6,sec)-S(17,18,sec),S(58,58.6,sec)-S(59,60,sec));
  let body=[gx,gy,ma,sec>9&&sec<14?.72:sec>14&&sec<16.7?.64:sec>=19&&sec<102&&(sec>60||sec<45)?(d>13?.79:.35):sec>102&&sec<105?.51:0];
  let right=[.39,.21,.95],left=[.39,-.21,.95],bend=.1,crouch=0;
  if(sec<9||sec>=105){
   const local=sec<9?sec:Math.max(0,9-(sec-105)*.9);
   body=path([[0,-.24,2.16,-N],[2,-.24,.59,-N],[2.6,-.27,.56,-pi],[4.4,x0,.56,-pi],[5.2,x0,.56,-3*N],[8,x0,.56,-3*N],[9,x0,.84,-3*N]],local);
   crouch=(S(5,5.5,local)-S(6.1,7,local))*.94;
   const grip=S(4.62,5.39,local)-S(8,8.88,local);
   left=segment(left,[.42,-.23,.21+roll*1.65],grip);
   right=segment(right,[.42,.23,.21+roll*1.65],grip);
   if(local<4.62)left=right=null;
  }else if(wipe>0){right=segment(right,[.12,.19-.35*S(46,48,sec),1.64],wipe);}
  else if(greeting>0){right=segment(right,[.27,.27,1.29+.19*Math.sin(sec*4)],greeting);body[2]-=N*.87*greeting;left=null;}
  else if(starter>0){
   crouch=.62*starter;
   const pull=S(16.31,17,sec%42);
   right=segment(right,[.63-.38*pull,.16,.42+.65*pull],starter);
  }
  const at=walker(body,{left,right,bend,crouch,look:-.48*greeting});
  const visitor=path([[0,3.58,2.105,-N],[40,3.58,2.105,-N],[44,3.4,1.57,-N],[47,.7,1.49,-pi],[48,.62,1.41,-1.92],[56,.62,1.41,-1.92],[57,.62,1.41,0],[61,3.58,1.57,0],[62,3.65,1.57,N],[65,3.58,2.105,N],[67,3.58,2.105,-N],[115,3.58,2.105,-N]],sec);
  const seated=sec<39||sec>67;
  const sip=seated?Math.max(0,Math.sin(sec*.71))**5:0;
  const cup=[.31-.18*sip,.19-.12*sip,(seated?.72:1.13)+.47*sip+.21*greeting*wave(4)];
  const guest=walker(visitor,{role:"woman",right:cup,look:-.4*greeting,seated});
  box(3.57,2.065,.42,.68,.45,.09,wood);
  for(const k of [-1,1])box(3.57+k*.24,2.065,.20,.08,.37,.4,iron);
  rod(guest(...cup),guest(cup[0],cup[1],cup[2]+.1),.057,cream);
  if(!draw)return;
  box(0,y0+step*1.5,.005,4.98,step*4,.01,"#779558");
  for(let i=0;i<4;i++){
   const progress=i<row?1:i===row?cut:0;
   if(progress>.001)box((i%2?-1:1)*x0*(1-progress),y0+i*step,.015,-2*x0*progress+.43,.538,.012,i%2?"#96ad68":"#8ca660");
  }
  const rattle=active?.005*Math.sin(sec*51):0;
  box(mx,my,.132,.67,.51,.104,red,ma);
  box(...g(-.265,0,.215),.36,.40,.21,"#314841",ma);
  box(...g(.076,0,.25+rattle),.30,.34,.19,iron,ma);
  box(...g(.076,0,.35+rattle),.316,.344,.046,red,ma);
  for(const i of [-1,1]){
   for(const j of [-1,1])wheel(...g(j*.23,i*.254,.093),.093,.066,ma);
   rod(g(-.19,i*.21,.13),g(-.59,i*.21,.95),.02,steel);
  }
  rod(g(-.59,-.24,.95),g(-.59,.24,.95),.032,black);
  if(starter>0)rod(g(.11,.13,.37),at(...right),.007,cream);
  if(fine&&active){for(let i=0;i<4;i++){const q=(sec*2.4+i*.2)%1;ball(...g(-.1-.24*q,.24+.28*q,.07+.17*4*q*(1-q)),.024,.014,.011,leaf);}}
  return;
 }
 // The first and last steps are part of the chore. A carried object stays
 // in the hand on the way in/out; a fixture stays at its work station.
 const w=clamp((u-.13)/.74),progress=S(.025,.97,w);
 const lift=S(.105,.16,u)-S(.841,.895,u),sw=Math.sin(t*2.8),brush=wave(2.37),reach=wave(1.07);
 const series=(n)=>[Math.min(n-1,Math.floor(w*n)),w===1?1:w*n%1];
 function chore(x,y,a,opts={},carry=false,origin=[-2.68,-1.59]){
  const enter=u<=.5?u:1-u,back=u>.5,move=clamp(enter/.115),walk=S(0,1,move);
  const [ox,oy]=origin,d=Math.hypot(x-ox,y-oy);
  const facing=Math.atan2(y-oy,x-ox)+(back?pi:0);
  const blendAngle=facing+Math.atan2(Math.sin(a-facing),Math.cos(a-facing))*S(.07,.128,enter);
  const elevation=opts.z??0,at=turn(x,y,a);
  const awake={...opts,z:elevation*lift,seated:opts.seated&&lift>.98,
   crouch:(opts.crouch||0)*lift,bend:(opts.bend||0)*lift,
   walking:move<1||!!opts.walking,v:move<1?6*move*(1-move)*d/(.115*duration):opts.v||0};
  for(const [key,side] of [["left",-1],["right",1]])if(opts[key]&&!carry)
   awake[key]=segment([.08,side*.28,.91],opts[key],lift);
  const loc=person(mix(ox,x,walk),mix(oy,y,walk),blendAngle,awake);
  return carry?loc:(f,l,z)=>at(f,l,z+elevation);
 }
 function fence(x,y,done=0,count=11){
  const span=count*.294;
  s.solid('fence',x,y-.024,span+.10,.157,1.21);
  for(const side of [-1,1])box(x+side*span/2,y,.607,.102,.116,1.21,"#795e44");
  for(const z of [.26,.82])box(x,y,z,span,.058,.121,wood);
  for(let i=0;i<count;i++)box(x+(i-(count-1)/2)*.294,y-.073,.604,.244,.064,1.116,i<done?"#f2ead5":"#b99164");
 }
 function shrub(x,y,size=.5){
  post(x,y,size*.58,.048,wood);
  ball(x,y,size*.85,size*.58,size*.49,size*.63,leaf);
  if(fine)ball(x+size*.17,y+.034,size*1.24,size*.35,size*.35,size*.32,"#72934e");
 }
 function chair(x,y){
  box(x,y,.458,.49,.46,.066,pale);box(x,y-.219,.75,.47,.061,.54,wood);
  for(const a of [-1,1])box(x+a*.185,y,.213,.055,.39,.426,iron);
 }
 function rag(x,y,z,c=cream){box(x,y,z,.16,.075,.16,c,.32*sw);}
 function plank(A,B,W,colour){const v=[0,W/2,0],up=(p,f)=>p.map((n,i)=>n+v[i]*f);quad(up(A,-1),up(A,1),up(B,1),up(B,-1),colour);}
 switch(id){
 case 2:{ // Water three beds in turn; the spray leaves the moving spout.
  const [i,v]=series(3),x=-1.62+(i+S(.76,1,v)*(i<2?1:0))*1.62;
  const tip=(S(.08,.34,v)-S(.57,.73,v))*lift,h=[.32,.18,.84+.10*tip];
  const g=chore(x+.281,-.14,N+.42,{right:h,left:[.39,-.12,1.01],walking:v>.76&&i<2,v:.62,bend:tip*.27},true);
  for(let j=0;j<3;j++){
   const xx=1.62*(j-1);box(xx,1.02,.094,1.38,.81,.178,"#694834");
   for(let k=-1;k<=1;k++){const p=xx+k*.4;post(p,1,.39,.019,leaf,.165);ball(p,1,.59,.119,.105,.115,[red,"#f2bc50","#ce7691"][k+1]);}
  }
  const nose=g(.78,.12,1.11-.32*tip);
  ball(...g(.424,.14,.78+.06*tip),.17,.15,.19,blue);
  rod(g(.45,.14,.78+.06*tip),nose,.036,blue);
  rod(g(.3,.16,.93),g(.49,.16,.98),.021,steel);
  if(tip>.87)for(let j=-1;j<=1;j++){const target=[x+j*.3+.114*sw,1,.19];arc(nose,target,.064,"#8ac4dd",.011,3);}
  break;
 }
 case 3:{ // Two blades rotate about the same rivet.
  s.solid('hedge',0,1.07,3.98,.61,1.1);
  const x=mix(-1.65,1.63,progress),cut=wave(5.2)*lift;
  const h=.96+.07*sw,g=chore(x,-.08,N,{left:[.4,-.19+.115*cut,h],right:[.4,.19-.115*cut,h],walking:w>0&&w<1,v:.16,look:-.24},true);
  for(let j=-4;j<=4;j++){
   const z=j*.44<x?.93:1.21;
   box(j*.44,1.07,z*.41,.46,.61,z*.82,leaf);
   ball(j*.44,1.06,z*.84,.302,.334,z*.22,"#658748");
  }
  const joint=g(.63,0,h);for(const k of [-1,1]){
   rod(g(.34,k*(.19-.115*cut),h),joint,.024,red);
   rod(joint,g(.944,-k*(.163-.155*cut),h),.022,steel);
  }
  if(fine&&cut>.76)ball(x,.69,.92*(1-((t*1.27)%1)),.067,.035,.05,leaf);
  break;
 }
 case 4:case 9:case 15:{
  const rake=id===4,dig=id===15,pull=.5-.5*Math.cos(t*(dig?2.86:2.16));
  const x=mix(-1.61,1.64,progress),deep=dig?.12+.5*pull:.11+.16*pull;
  const h1=[.32,.11,1.18-deep*.79],h2=[.48,-.03,.96-deep*.86];
  const g=chore(x+.27,-.45,N+.54,{right:h1,left:h2,bend:.22+.23*pull,crouch:deep,walking:w>0&&w<1,v:.16},true);
  const end=g(.92-.39*pull,-.09+.166*sw,.086+(dig?.38*wave(2.86)*lift:0));
  rod(g(...h1),g(...h2),.022,wood);rod(g(...h2),end,.024,wood);
  box(end[0],end[1],end[2],dig?.22:.59,dig?.157:.083,dig?.12:.089,rake?iron:dig?steel:pale);
  if(fine&&!dig)for(let j=-3;j<=3;j++)rod([end[0]+j*.081,end[1],end[2]],[end[0]+j*.081,end[1]-.097,.016],.014,rake?iron:wood);
  if(!rake)box(0,.39,.011,4.3,1.36,.021,dig?"#684b38":"#acaa9b");
  for(let i=0;i<14;i++){
   const k=(i+seed%5)%14,p=(k-6.5)*.27,f=S(p-.25,p+.25,x);
   if(dig)ball(p,.33+.2*Math.sin(i),.056+.09*f,.18,.185,.064+f*.107,f>.5?"#816046":"#5c4534");
   else ball(mix(p,2.07+(i%3)*.12,f),mix(.28+(i%4)*.142,.02+(i%5)*.076,f),.042+f*(i%3)*.024,.089,.055,.03,rake?["#ae572b","#af8724","#956432"][i%3]:"#6e6558");
  }
  break;
 }
 case 5:{
  shed(0,0,true);
  const x=mix(-.48,.48,progress),h=[.448,.128*sw,.848+.72*brush];
  const g=chore(x,.49,N,{right:h,left:[.11,-.24,.84],bend:.26*(1-brush),walking:w>0&&w<1,v:.072});
  rag(...g(...h),cream);
  for(let j=0;j<6;j++)if(j/6>progress)box(-.56+j*.219,.991,1.26,.137,.012,.69,"#90a5a3");
  rod([1,.45,.02],[1,.45,.32],.175,blue);break;
 }
 case 6:{
  const [j,q]=series(11),x=(j-5+S(.79,1,q)*(j<10?1:0))*.294,z=.28+.82*(.5+.5*Math.cos(4*pi*q));
  const g=chore(x,.11,N,{right:[.32,.08,z+.12],bend:.52*(1-z*.77),crouch:.69*(1-z*.85),walking:q>.79&&j<10,v:.32});
  fence(0,.77,j);
  const y=.647;
  box((j-5)*.294,y,1.16-.49*S(0,.27,q),.239,.012,.04+.98*S(0,.27,q),cream);
  rod(g(.32,.08,z+.12),[x,y-.05,z],.021,wood);box(x,y-.044,z,.159,.083,.08,cream);
  rod([1.92,.19,.005],[1.92,.19,.241],.13,red);rod([1.92,.19,.238],[1.92,.19,.25],.125,cream);
  break;
 }
 case 7:{
  s.solid('bin',2.72,-1,.696,.75,.9);
  const flip=S(.57,.64,u)-S(.77,.86,u),drop=S(.58,.655,u);
  const p=path([[0,-3.4,1.94,-N],[.17,-3.4,-1,0],[.5,1.97,-1,0],[.72,1.97,-1,0],[.77,1.97,-1,pi],[.91,-3.4,-1,pi],[1,-3.4,1.94,N]],u);
  p[3]/=duration;
  const h=[.21+.25*flip,.29,.77+.50*flip],g=walker(p,{right:drop<1?h:null,left:flip>.1?[.44,-.21,1.05+.28*flip]:null,bend:flip*.19});
  box(2.72,-1,.44,.696,.75,.846,"#344f47");
  for(const side of [-1,1])wheel(2.96,-1+side*.341,.11,.11,.07);
  const lidAngle=flip*1.32;plank([3.081,-1,.89],[3.081-.75*Math.cos(lidAngle),-1,.89+.75*Math.sin(lidAngle)],.777,"#587369");
  if(drop<.98){const bag=segment(g(...h),[2.72,-1,.759],drop);bag[2]+=.33*Math.sin(pi*drop);ball(bag[0],bag[1],bag[2]-.221,.18,.177,.211,black);ball(...bag,.052,.06,.067,iron);}
  break;
 }
 case 8:{
  const [j,q]=series(5),x=-1.8+.90*(j+(j<4?S(.72,1,q):0)),up=S(.04,.42,q)-S(.67,.93,q);
  const g=chore(x,.19,N,{left:[.32,-.21,.72+.86*up],right:[.32,.21,.72+.86*up],crouch:.38*(1-up),walking:q>.72&&j<4,v:.43});
  for(const k of [-1,1])post(k*2.51,.57,1.77,.041);
  rod([-2.51,.57,1.61],[2.51,.57,1.61],.012,iron);
  box(-2.28,.15,.17,.56,.38,.34,pale);
  for(let i=0;i<=j;i++){
   const raised=i<j||q>.6,c=raised?[i*.9-1.8,.57,1.61]:g(.32,0,.72+.86*up);
   const [xx,yy,z]=c,flutter=.086*Math.sin(3*t+i*2),shade=[cream,blue,"#d5775c","#a6bbba","#dfc26e"][i];
   quad([xx-.287,yy,z],[xx+.287,yy,z],[xx+.29,yy+flutter,z-.58],[xx-.287,yy+flutter,z-.56],shade);
   if(raised)for(const a of [-1,1])box(xx+a*.22,yy,1.606,.025,.042,.095,pale);
  }
  break;
 }
 case 10:case 11:{
  const chop=id===10,[j,q]=series(chop?9:5);
  if(chop)s.solid('stump',0,.634,.47,.47,.36);
  else s.solid('woodwall',0,1.34,4.72,.146,1.28);
  const stack=(x,count)=>{s.solid('logs'+x,x+.424,.815,1.04,.71,.52);for(let i=0;i<count;i++)rod([x+(i%5)*.212,.46,.107+.207*Math.floor(i/5)],[x+(i%5)*.212,1.17,.107+.207*Math.floor(i/5)],.106,i%2?wood:pale);};
  if(chop){
   post(0,.634,.358,.27,"#745539");if(q<.43)post(0,.634,.338,.102,pale,.358);
   const drop=S(.26,.43,q)-S(.58,.95,q),swing=.13+2.15*drop;
   const hands=[.18+.33*drop,0,1.48-.67*drop],end=[hands[0]+.54*Math.sin(swing),0,hands[2]+.54*Math.cos(swing)];
   const g=chore(.39,-.238,N+.454,{right:[hands[0]-.05,.052,hands[2]-.063],left:hands,crouch:drop*.31,bend:drop*.42},true);
   rod(g(...hands),g(...end),.024,wood);box(...g(...end),.13,.203,.175,iron);
   for(const k of [-1,1]){const f=S(.43,.76,q);if(f>.01){const X=k*(.05+.379*f);rod([X,.536,.448-.36*f],[X+k*.15*f,.57+.226*f,.70-.61*f],.064,pale);}}
   stack(1.1,j+3);
  }else{
   box(0,1.34,.64,4.72,.146,1.28,"#95775f");
   const trip=S(.073,.45,q)-S(.565,.945,q),crouch=.91*(1-S(.058,.18,q)+S(.41,.499,q)-S(.54,.655,q)+S(.865,.998,q));
   const x=mix(-1.13+(j+(j<4?S(.818,1,q):0))*.20,1+j*.202,trip);
   const g=chore(x,-.15,N,{left:[.39,-.135,.86-.47*crouch],right:[.39,.135,.86-.47*crouch],crouch,bend:.3,walking:trip>.01&&trip<.99,v:.97});
   stack(-1.13,5);stack(.996,5+j+(q>.505?1:0));
   for(let i=j+(q>.091?1:0);i<5;i++)rod([-1.13+i*.202,.46,.312],[-1.13+i*.202,1.17,.312],.099,pale);
   if(q>.091&&q<.505)rod(g(.26,0,.935-.47*crouch),g(.91,0,.935-.47*crouch),.102,pale);
  }
  break;
 }
 case 12:case 13:{
  // Ladder rests on both feet and on the lip of the small workshop.
  const roof=id===12;
  shed(0,0,true);
  for(const k of [-1,1])rod([.267*k,-.11,.021],[.267*k,1.032,2.75],.035,pale);
  for(let i=1;i<12;i++)rod([-.258,-.11+.095*i,.229*i],[.258,-.11+.095*i,.229*i],.029,wood);
  const r=S(.113,.274,u)-S(.713,.872,u),z=r*(roof?2.09:1.14),move=roof?S(.268,.327,u)-S(.66,.716,u):0;
  const work=S(.294,.333,u)-S(.64,.693,u),stride=Math.sin(2*pi*z/.458),climb=(1-work)*Math.sin(pi*r)**.36;
  const y=-.31+z*.417+move*.94;
  const hand=[.465,.152,1.1+.17*stride*climb];
  const tap=.5+.5*Math.cos(7*t),g=chore(0,y,N,{
   z,role:"worker",helmet:true,walking:climb>.03,v:.51*climb,
   left:segment([.33,-.223,1.24-.16*stride],roof?[.44,-.172,.25]:[.41,-.231,.93],work),
   right:segment(hand,roof?[.445,.146,.19+.35*tap]:[.459,.19+.17*sw,.90+.24*brush],work),
   crouch:work*(roof?.986:.36),bend:work*(roof?.79:.23)
  },false,[-2.83,-1.35]);
  if(roof){
   for(let j=0;j<3;j++)box(-.66+j*.37,2.014,2.115,.35,.43,.05,j<Math.floor(w*4)?"#827c71":"#9a674a");
   if(work>.02){const H=g(.445,.146,.19+.35*tap),tip=g(.628,.146,.069+.39*tap);rod(H,tip,.019,wood);rod([tip[0]-.097,tip[1],tip[2]],[tip[0]+.097,tip[1],tip[2]],.035,iron);}
  }else{
   rod([-1.61,1.002,1.967],[1.61,1.002,1.967],.084,steel);post(-1.48,.978,1.97,.06,steel);
   for(let i=0;i<8;i++){
    const f=S(.27+i*.052,.34+i*.052,w);ball(.44-.115*i,.964-.38*f,2.063-2*f*f,.084,.068,.047,"#a17a3b");
   }
  }
  break;
 }
 case 14:{
  const settle=S(.215,.49,w),water=S(.59,.7,w)-S(.83,.93,w),dig=1-S(.06,.22,w);
  const bent=.76*(S(.15,.34,w)-S(.50,.6,w))+.44*dig;
  const g=chore(0,-.21,N,{left:[.421,-.125,1.05-.52*bent],right:[.436,.08,1.074-bent*.34-.17*water],crouch:bent,bend:bent*.57},true);
  const base=segment(g(.52,0,.51-.39*bent),[0,.484,.015],settle);
  ball(0,.484,.058,.517,.47,.066,"#6e5038");
  rod(base,[base[0]+.083,base[1],base[2]+1.17],.036,wood);
  for(const k of [-1,1]){rod([base[0],base[1],base[2]+.62],[base[0]+k*.236,base[1],base[2]+.97],.021,wood);ball(base[0]+k*.222,base[1],base[2]+1.097,.268,.222,.31,leaf);}
  ball(base[0]+.086,base[1],base[2]+1.37,.263,.264,.329,"#7b9b54");
  if(water>.12){
   const p=g(.43,.19,.84);ball(...p,.14,.116,.169,blue);rod(p,g(.602,.157,.984-.361*water),.032,blue);
   if(water>.73)arc(g(.602,.157,.984-.361*water),[-.14,.45,.104],.019,"#98c2d9",.021);
  }
  for(let k=0;k<4;k++)ball(.46-.191*k,.408+.074*k,.057,.124,.13,.067,"#896347");
  break;
 }
 case 16:{
  s.solid('grill',0,.524,.86,.45,.94);
  const flip=wave(2.74),h=[.358,.133,.997+.102*flip],g=chore(.22,-.22,N,{right:h,left:[.16,-.22,1.026],bend:.14*flip,look:.49*Math.sin(t*.71)});
  for(const k of [-1,1])for(const l of [-1,1])rod([k*.38,.524+l*.223,.006],[k*.25,.524+l*.146,.79],.022,iron);
  box(0,.524,.758,.856,.387,.257,iron);box(0,.524,.894,.76,.337,.038,"#c5662f");
  for(let i=0;i<6;i++)rod([-.34+i*.139,.33,.927],[-.34+i*.139,.718,.927],.013,steel);
  for(let i=0;i<3;i++)rod([-.254+i*.239,.411,.971],[-.254+i*.239,.615,.971],.041,i/4>progress?"#c47047":"#883d26");
  rod(g(...h),[.119+.14*sw,.482,.959+.165*flip],.016,iron);box(.119+.14*sw,.482,.959+.165*flip,.105,.15,.023,steel);
  if(fine)for(let i=0;i<3;i++){const f=(t*.53+i/3)%1;ball(.076+.176*f+.064*sw,.657+.084*f,.995+.682*f,.076-.049*f,.05,.068,"#bfbcae");}
  const talk=wave(1.67);
  person(1.68,-.13,pi,{family:true,role:"woman",right:[.248,.204,.76+.546*talk],look:.56*Math.sin(t*.65)});
  person(2.46,.703,pi+.75,{family:true,role:"child",child:true,right:[.19,.129,.62+.236*wave(3)],look:sw*.27});
  s.solid('table',1.67,1.25,1.01,.676,.78);
  box(1.67,1.25,.737,1.01,.676,.067,pale);post(1.67,1.25,.72,.085,iron);
  for(const i of [-1,1])post(1.67+i*.248,1.25,.038,.16,cream,.772);
  break;
 }
 case 17:case 18:{
  const sun=id===18,seat=S(.126,.17,u)-S(.825,.868,u),sip=Math.max(0,Math.cos(t*1.12))**4;
  const h=sun?[.331,.212,.657+.137*reach]:[.303-.142*sip,.189-.09*sip,.826+.297*sip];
  const p=path([[0,-2.83,-1.47,0],[.083,0,-.11,0],[.121,0,-.11,N],[.163,0,.34,N],[.839,0,.34,N],[.881,0,-.11,N],[.92,0,-.11,-pi],[1,-2.83,-1.47,-pi]],u);
  p[3]/=duration;
  const g=walker(p,{seated:seat>.64,crouch:.47*Math.min(seat,1-seat)*2,right:seat>.64?h:[.208,.211,.964],left:seat>.64?[.31,-.21,.673]:null,look:.76*Math.sin(t*.39)});
  box(0,.55,.014,3.29,2.93,.028,"#b5906b");
  s.solid('chair',0,sun?.43:.34,sun?.78:.42,sun?1.76:.4,sun?1.1:.79,0,true);
  if(sun){
   for(const k of [-1,1]){
    rod([k*.392,-.378,.034],[k*.392,1.314,.53],.028,pale);
    rod([k*.392,1.216,.034],[k*.392,-.451,1.076],.032,pale);
   }
   for(let i=0;i<7;i++){
    const a=-.368+i*.106,b=a+.106,c=i%2?"#e7d8b3":"#6494a1";
    quad([a,-.433,1.058],[b,-.433,1.058],[b,.342,.39],[a,.342,.39],c);
    quad([a,.342,.39],[b,.342,.39],[b,1.29,.52],[a,1.29,.52],c);
   }
   post(1.09,.71,1.996,.023,iron);
   for(let i=0;i<8;i++){
    const tip=a=>[1.09+1.13*Math.cos(a),.71+1.13*Math.sin(a),1.823];
    const A=tip(i*pi/4),B=tip((i+1)*pi/4);quad(A,B,[1.102,.71,2.208],[1.078,.71,2.208],i%2?cream:blue);
   }
  }else{
   s.solid('garden-table',-.718,.77,.72,.72,.77);
   chair(0,.34);post(-.718,.77,.72,.041,iron);post(-.718,.77,.054,.414,pale,.72);
   post(-.726,.81,.019,.144,cream,.776);
   const hand=seat>.64?h:[.208,.211,.964];
   rod(g(...hand),g(hand[0],hand[1],hand[2]+.103),.053,cream);
   rod(g(hand[0],hand[1],hand[2]+.101),g(hand[0],hand[1],hand[2]+.105),.044,"#553d2e");
  }
  shrub(1.261,-.641,.61);break;
 }
 case 19:{
  if(s.yard!=="lawn")fence(0,.46,0,16);
  const utterance=wave(1.236),speak=S(.364,.74,utterance),lean=.096+.081*sw;
  chore(s.yard==="lawn"?.666:0,s.yard==="lawn"?.53:-.174,N,{bend:lean,right:[.34,.193,1.04+.347*speak],left:[.393,-.176,1.158],look:.21*sw},false,[-3.36,-.803]);
  const mate=path([[0,3.21,1.737,pi],[.13,.226,1.154,pi],[.173,.226,1.154,1.5*pi],[.81,.226,1.154,1.5*pi],[.874,.226,1.154,2*pi],[1,3.21,1.737,2*pi]],u);
  if(s.yard==="lawn"){mate[0]=.64+mate[0]*.73;mate[1]=1.46+.22*(mate[1]-1.154);}
  mate[3]/=duration;
  walker(mate,{role:"woman",look:-.26*sw,left:lift>.95?[.288,-.202,1.028+.419*(1-speak)]:null});
  shrub(2.92,.41,.81);break;
 }
 case 20:{
  s.solid('mail',0,.537,.492,.367,1.29);
  const open=S(.06,.17,w)-S(.69,.79,w),take=S(.22,.32,w),read=S(.335,.46,w)-S(.747,.96,w);
  const h=[.479-.248*take,.116+.052*sw,1.02+.209*read];
  const g=chore(.03,-.184,N,{right:h,left:[.368,-.184,1.058+.241*open],look:-.135*sw},true);
  post(0,.537,.93,.056,wood);box(0,.537,1.09,.492,.367,.386,blue);box(0,.521,1.29,.516,.402,.042,iron);
  box(0,.337,1.204,.301,.041,.054,black);box(0,.335,1.019,.382,.04,.19,iron);
  const y=.313-.111*Math.sin(open*N),z=.932+.099*Math.cos(open*N);
  rod([-.206,y,z],[.206,y,z],.047,steel);
  const letter=segment([0,.329,1.017],g(...h),take);box(...letter,.209,.027,.119,cream);
  break;
 }
 default:{
  // 125p in its own bay. Axles follow wheelbase/overhang, not a fraction
  // of the bounding box. The side adjacent to the pavement is -Y.
  const X=id===35?1.29:0,Y=.493,side=Y-.815,front=X+2.113,rear=X-2.113;
  const frontWheel=front-.67,rearWheel=rear+1.05,open=S(.043,.21,w)-S(.794,.96,w);
  const paint=["#476b80","#a65343","#b39b76","#7b8a68","#7796a4"][seed%5];
  if(id!==33)car(X,Y,0,"125p",paint);
  const washer=(A,B,c="#9abfd0")=>{
   if(!draw)return;
   for(let k=-1;k<=1;k++){
    const end=[B[0]+k*.094,B[1],B[2]+k*.04];
    rod(A,end,.009,c);
    if(fine)for(let i=0;i<3;i++){
     const q=(t*3.6+k*.04+i*.33+1)%1;
     ball(end[0]+q*k*.074,end[1]-.21*q,Math.max(.022,end[2]-.29*q*q),.019,.033,.022,"#d3e1e5");
    }
   }
  };
  const hose=(source,end,c=black)=>{
   const A=[source[0]+.072,source[1]-.27,.038],B=[end[0]-.36,end[1]-.32,.038],C=segment(A,B,.5);
   C[1]=Math.max(-2.3,Math.min(C[1]-.39,-1.55));
   rod(source,A,.029,c);rod(A,C,.027,c);rod(C,B,.026,c);arc(B,end,.104,c,.026,4);
  };
  function door(hinge,f){
   if(!draw||f<.008)return;
   const h=[hinge,side-.04,.272],A=1.07*f,at=turn(h[0],h[1],A);
   box(...at(-.471,0,.554),.943,.064,.566,paint,A);
   const a=at(-.939,0,.811),b=at(-.024,0,.811),c=at(-.12,.006,1.276),d=at(-.929,.006,1.303);
   quad(a,b,c,d,"#55727c");
   rod(a,d,.026,iron);rod(c,d,.024,steel);rod(b,c,.028,iron);rod(a,b,.022,steel);
   rod(at(-.85,-.039,.758),at(-.728,-.039,.758),.016,steel);
  }
  function lid(frontEnd,f){
   if(!draw||f<.006)return;
   const sign=frontEnd?1:-1,hinge=frontEnd?X+.921:X-1.288;
   const len=frontEnd?1.099:.785,angle=f*(frontEnd?1.11:1.28);
   const a=[hinge,Y,.909],b=[hinge+sign*len*Math.cos(angle),Y,.907+len*Math.sin(angle)];
   box(hinge+len*.5*sign,Y,.903,len,1.23,.088,black);
   plank(a,b,1.334,paint);
   for(const j of [-1,1]){
    const U=[a[0],Y+j*.662,a[2]],V=[b[0],Y+j*.662,b[2]];
    rod(U,V,.036,paint);
    if(fine)rod([U[0]+sign*.29,U[1],.904],segment(U,V,.594),.014,steel);
   }
   rod([b[0],Y-.66,b[2]],[b[0],Y+.66,b[2]],.032,paint);
   if(frontEnd){
    box(X+1.412,Y,.964,.588,.473,.109,iron);
    post(X+1.38,Y,.097,.177,steel,1.011);
    box(X+1.537,Y-.455,.997,.332,.198,.146,"#5d6770");
    if(fine)for(let j=0;j<4;j++)arc([X+1.355+.062*j,Y+.298,1.008],[X+1.44+j*.063,Y+.433,.967],.067,black,.018,3);
   }
  }
  function cycle(x,y,z,motor=false){
   const dist=motor?.695:.545,R=motor?.308:.313;
   if(!motor&&fine)z+=.014;
   for(const i of [-1,1]){
    const wx=x+i*dist;
    if(motor||!fine)wheel(wx,y,z+R,R,motor?.17:.054);
    else for(let j=0;j<10;j++){
     const p=a=>[wx+R*Math.cos(a),y,z+R+R*Math.sin(a)];
     rod(p(j*pi/5),p((j+1)*pi/5),.025,black);
     if(j%2===0)rod(p(j*pi/5),[wx,y,z+R],.006,steel);
    }
   }
   const A=[x-dist,y,z+R],B=[x,y,z+.307],C=[x-.141,y,z+.821],D=[x+.338,y,z+.795],F=[x+dist,y,z+R],H=[x+.249,y,z+1.064];
   for(const [a,b] of [[A,B],[A,C],[B,C],[C,D],[B,D],[F,H]])rod(a,b,motor?.041:.024,red);
   rod(H,[H[0],y-.267,H[2]],.022,iron);rod(H,[H[0],y+.267,H[2]],.022,iron);
   box(C[0]-(motor?.178:0),y,z+.858,motor?.592:.221,motor?.294:.14,.071,black);
   if(motor){
    ball(x+.149,y,z+.754,.286,.188,.172,red);ball(x+.386,y,z+.894,.124,.135,.135,cream);
    box(x-.06,y,z+.484,.418,.274,.356,iron);
    for(let j=0;j<3;j++)box(x+.028,y,z+.431+.067*j,.234,.334,.032,steel);
    rod([x-.73,y-.209,z+.224],[x+.19,y-.209,z+.293],.055,steel);
    rod([x,y,z+.324],[x-.063,y-.261,z+.014],.021,iron);
   }
  }
  switch(id){
  case 21:{
   const along=-1.42+2.9*(.5-.5*Math.cos(4*pi*progress)),height=.637+.282*sw;
   const reach=[.243,.063,.842+.171*sw],grip=[.395,-.071,.807+.197*sw];
   const g=chore(along+.23,-1.646,N+.34,{right:reach,left:grip,walking:lift>.8,v:.61,bend:.26*(1-brush)},true);
   const A=g(...reach),B=g(.828,-.076,height);
   box(-2.897,-1.433,.319,.562,.441,.583,red);
   for(const i of [-1,1])wheel(-2.944,-1.433+i*.225,.136,.129,.058);
   hose([-2.733,-1.433,.389],A);
   rod(A,g(...grip),.044,black);rod(g(...grip),B,.023,steel);
   if(open>.25)washer(B,[along-.285+.13*reach[0],side-.014,.72+.386*sw]);
   break;
  }
  case 22:{
   door(.803,open);
   const p=.275+.245*brush*open,h=[p,.056,.899-.164*reach];
   const g=chore(-.126,-1.003,N,{right:h,left:[.41,-.239,1.068],bend:.42*open,crouch:.314*open},true);
   post(-1.635,-1.551,.491,.211,red);post(-1.635,-1.551,.082,.235,iron,.493);
   for(let k of [-1,1])wheel(-1.635+k*.179,-1.681,.065,.065,.057);
   hose([-1.635,-1.551,.493],g(...h),iron);
   const spot=g(p+.29*open,.113,.766-.189*reach*open);
   rod(g(...h),spot,.043,iron);box(...spot,.187,.109,.058,black);
   break;
  }
  case 23:case 24:{
   const wheelX=id===23?frontWheel:rearWheel;
   const pump=id===24,stroke=pump?.171*sw:0;
   const crank=t*4.11,tool=[.427,.117*Math.cos(crank),.321+.105*Math.sin(crank)];
   const near=[.346,.162,.704+stroke],far=[.346,-.162,.704+stroke];
   const g=chore(wheelX+(pump?.296:.108),pump?-.853:-.954,N+(pump?.912:.165),{crouch:pump?.462-.225*sw:.957,bend:pump?.39:.62,
    right:pump?near:tool,left:pump?far:[.39,-.161,.407]});
   if(pump){
    box(wheelX,-.653,.043,.314,.197,.061,iron);
    post(wheelX,-.653,.366,.053,red);post(wheelX,-.653,.345+stroke,.021,steel,.359);
    rod(g(...near),g(...far),.031,black);arc([wheelX,-.653,.218],[wheelX-.18,side,.357],.119,black,.019);
    rod([wheelX,-.701,.478],[wheelX,-.722,.478],.065,cream);rod([wheelX,-.73,.478],[wheelX+.042*Math.sin(progress*3.8-1.85),-.73,.52],.007,red);
   }else{
    const jack=1-S(.68,.934,w),x=wheelX-.635;
    box(x,side-.049,.038,.421,.264,.063,iron);
    for(const i of [-1,1])rod([x-.159*i,side-.106,.048],[x+.159*i,side-.106,.111+.151*jack],.025,red);
    rod([x,side-.106,.226],[x-.358,side-.504,.126+.049*sw],.021,iron);
    const hub=[wheelX,side-.095,.315];rod(hub,g(...tool),.023,steel);rod(hub,[wheelX,side-.281,.315],.026,steel);
    const roll=S(.313,.461,w),fit=S(.51,.626,w),tyre=roll-fit;
    wheel(wheelX-.584+.584*tyre,-.838+.369*tyre,.302+.102*Math.sin(pi*tyre),.302,.187);
    box(wheelX+.604,-1.287,.09,.409,.282,.18,red);
   }
   break;
  }
  case 25:{
   lid(true,open);
   const g=chore(2.521,Y-.16,pi,{bend:.763*open,crouch:.212*open,right:[.35+.24*open,.03+.18*sw,.984+.122*brush],left:[.451,-.312,.902]},false,[3.48,-1.69]);
   const hand=g(.35+.24*open,.03+.18*sw,.984+.122*brush);
   if(open>.31){rod(hand,[1.719,Y-.184,.964],.024,steel);ball(...hand,.048,.04,.031,red);}
   box(2.713,Y-.709,.124,.542,.351,.247,blue);
   break;
  }
  case 26:case 27:{
   const bags=id===26;lid(false,open);
   // Two trips between the loading sill and the shopping bags. Ease
   // the load vertically before carrying it over the edge of the boot.
   const cycle=clamp((w-.13)/.746)*2,j=Math.min(1,Math.floor(cycle)),q=cycle-j;
   const load=(i,v)=>{
    const p=bags?v:1-v,up=S(.134,.319,p),across=S(.303,.548,p),down=S(.472,.604,p);
    return [mix(-2.795,-1.882,across),mix(Y-1.103-i*.447,Y+(i-.5)*.564,across),.217+1.047*up-.238*down];
   };
   const m0=load(j,q),m1=load(Math.min(j+1,1),0),next=S(.64,.968,q);
   const m=segment(m0,m1,next),support=clamp((m[2]-.217)/.744);
   const bend=.833-.422*support,crouch=.892*(1-support);
   const h=[.494+.102*support,-.069,m[2]+.237];
   chore(m[0]-h[0],m[1],0,{right:[h[0],.091,h[2]],left:h,bend,crouch,
    walking:q>.302&&q<.56||q>.64&&q<.968,v:.66},false,[-3.546,-1.898]);
   for(let i=0;i<2;i++){
    const m=load(i,i===j?q:i<j?1:0);
    if(m[0]>rear&&open<.18)continue;
    const c=bags?(i?pale:cream):(i?iron:"#914943");
    box(m[0],m[1],m[2],.349,.387,.409,c);
    for(const k of [-1,1])rod([m[0]+k*.068,m[1],m[2]+.191],[m[0]+k*.068,m[1],m[2]+.294],.016,wood);
    rod([m[0]-.068,m[1],m[2]+.294],[m[0]+.068,m[1],m[2]+.294],.017,wood);
    if(bags)for(const k of [-1,1])ball(m[0]+k*.093,m[1],m[2]+.197,.079,.072,.083,k===1?red:leaf);
    else for(let k of [-1,1])box(m[0]+k*.091,m[1],m[2],.031,.402,.419,pale);
   }
   break;
  }
  case 28:case 29:{
   const strap=id===29,insert=S(.242,.431,w),buckle=S(.514,.678,w);
   door(-.235,open);
   const h=[.373+.173*open,.127,.933-.216*buckle+.041*sw];
   const g=chore(-.922+.165*(strap?Math.sin(pi*insert):0),-.991,N,{family:strap,bend:.67*open,crouch:.32*open,right:h,left:[h[0],-.139,.881+.088*brush]},true);
   const c=strap?[-.829,-.228,.65]:segment(g(.509,0,.72),[-.829,-.228,.65],insert);
   box(c[0],c[1],c[2],.44,.418,.14,blue);box(c[0]-.153,c[1],c[2]+.254,.127,.413,.531,blue);
   for(const k of [-1,1])box(c[0],c[1]+k*.18,c[2]+.142,.326,.057,.242,iron);
   if(strap){
    // Walk alongside the parent, then settle into the rear seat. Both
    // shoulder straps run over the lap once the buckle is clicked in.
    const arrive=S(0,.125,u),x=mix(mix(-3.36,-1.528,arrive),-.837,S(.36,1,insert)),y=mix(-1.62,-.272,insert);
    person(x,y,N*(1-insert),{role:"child",child:true,family:true,inCar:insert>.68,seated:insert>.49,z:.323*S(.18,.74,insert),walking:arrive<1||insert>.004&&insert<.47,v:.51,look:.34*sw});
    if(insert>.63){
     for(const k of [-1,1])rod([-.96,-.214+.126*k,1.196],[-.659,-.232+k*.173*(1-buckle),.789],.024,black);
     box(-.657,-.227,.803,.056,.069,.071,red);
    }
   }else if(insert>.93)rod(g(...h),[-.865,-.338,.739],.027,iron);
   break;
  }
  case 30:case 31:{
   const electric=id===31,plug=S(.203,.32,w)-S(.667,.752,w);
   s.solid('pump',-2.68,-1.08,.548,.493,1.66);
   const station=-2.68,y=-1.08;
   box(station,y,.818,.548,.493,1.603,electric?"#59777c":"#ac5741");
   box(station,y,1.62,.639,.556,.084,cream);box(station,y-.248,1.224,.425,.039,.288,black);
   box(station,y-.275,1.218,.332,.024,.146,"#b9c6b2");
   if(electric)for(let j=0;j<4;j++)box(station+(j-1.5)*.075,y-.288,1.22,.052,.024,.092,j/5<progress?"#3e905f":iron);
   else if(fine)for(let j=-2;j<=2;j++)box(station+j*.059,y-.292,1.208,.026,.015,.072,iron);
   const phase=S(.033,.195,w)-S(.774,.95,w);
   const x=mix(-2.126,-1.234,phase),a=mix(pi,N+.51,phase);
   const h=[.341,.079,.983-.291*plug],g=chore(x,-1.024,a,{right:h,left:[.179,-.246,.921],bend:.207*plug,look:-.564*wave(1)},true,[-2.002,-2.06]);
   const grip=segment([station+.303,y,.957],g(...h),S(.056,.09,w)-S(.907,.971,w));
   const tip=segment([grip[0],grip[1]+.074,grip[2]+.093],[-1.63,side-.026,.744],plug);
   hose([station-.172,y-.26,.735],grip,black);
   rod(grip,tip,.064,electric?"#4eae8c":"#37744a");rod(tip,[tip[0],tip[1]+.088,tip[2]],.024,steel);
   break;
  }
  case 32:{
   const x=mix(-.971,.566,.5-.5*Math.cos(4*pi*w)),h=[.51,.117*sw,1.062+.192*brush],g=chore(x,-.864,N,{right:h,left:[.19,-.27,.943],bend:.165,walking:lift>.8,v:.229},true);
   rag(...g(...h),"#e5c46b");
   const bottle=g(.187,-.253,.949);
   rod(bottle,g(.187,-.253,1.126),.068,blue);rod(g(.18,-.253,1.141),g(.298,-.261,1.141),.026,cream);
   if(fine&&Math.sin(t*1.35)>.83&&lift>.89)washer(g(.298,-.261,1.141),[x+.21,side+.074,1.196]);
   break;
  }
  case 33:{
   s.solid('motorcycle',0,.272,1.93,.54,1.15);
   cycle(0,.272,0,true);
   const x=.144+.32*S(.524,.792,w),h=[.414,.084*sw,.294+.179*brush],g=chore(x,-.464,N,{right:h,left:[.41,-.216,.626],crouch:.941,bend:.535});
   const p=[.129+.453*S(.524,.792,w),.076,.418];
   rod(g(...h),p,.022,steel);
   box(1.477,-.684,.09,.444,.32,.181,red);
   for(let j=0;j<3;j++)rod([1.36+.079*j,-.74,.195],[1.36+.079*j,-.616,.195],.019,steel);
   break;
  }
  case 34:{
   const liftBike=S(.154,.409,w),slide=S(.292,.553,w),fasten=S(.581,.725,w);
   const x=-.106;
   for(const i of [-1,1]){
    box(x+i*.443,Y,1.506,.065,1.306,.051,iron);
    for(const j of [-1,1])post(x+i*.443,Y+j*.551,.128,.033,steel,1.365);
   }
   box(x,Y-.344,1.565,1.843,.087,.049,steel);
   const y=mix(-.82,Y-.344,slide),z=1.602*liftBike;
   cycle(x,y,z);
   const hands=.65+1.204*liftBike-.36*fasten;
   chore(x,-1.28+.427*slide,N,{left:[.436,-.245,hands],right:[.422,.214,hands+.102*sw],crouch:.46*(1-liftBike),bend:.192,walking:slide>.009&&slide<.99,v:.23});
   if(fasten>.14)for(const i of [-1,1]){
    const base=[x+.551*i,Y-.344,1.566],above=[base[0],base[1],1.791];
    rod([base[0],base[1]+.104,base[2]],above,.016,red);rod(above,[base[0],base[1]-.087,base[2]],.016,red);
   }
   break;
  }
  case 35:{
   // Roll the single-axle trailer on its tyres, lower the jockey wheel
   // and close the coupling, then run the safety lead to the towbar.
   const roll=S(.094,.459,w),drop=S(.494,.621,w),lock=S(.673,.782,w);
   const x=mix(-3.148,-2.491,roll),join=[x+1.576,Y,.497-.136*drop];
   s.solid('trailer',x,Y,1.57,1.426,.84);
   const h=[.41,.071,.76-.33*drop];
   const g=chore(x+1.244,Y-1.036,N,{left:[.416,-.147,.579],right:h,bend:.45,crouch:.337+.437*drop,walking:roll>.02&&roll<.98,v:.137},true,[-2.96,-1.67]);
   for(const j of [-1,1]){
    wheel(x,Y+j*.694,.273,.273,.143);
    box(x,Y+j*.627,.644,1.538,.061,.405,"#638087");
    box(x,Y+j*.689,.572,.796,.19,.052,iron);
    rod([x+.598,Y+j*.527,.393],join,.05,steel);
   }
   box(x,Y,.412,1.57,1.366,.098,iron);
   for(const j of [-1,1])box(x+j*.749,Y,.631,.059,1.216,.353,"#6d8990");
   for(const j of [-1,1])box(x-.793,Y+j*.466,.481,.035,.19,.09,red);
   rod([rear+.074,Y,.299],[rear-.116,Y,.369],.042,iron);
   ball(rear-.111,Y,.371,.064,.069,.068,steel);
   ball(...join,.094,.068,.058,steel);
   rod(join,[join[0]-.162*lock,Y,join[2]+.194-.141*lock],.024,red);
   const pin=[x+1.133,Y-.137,.081+.188*lock];
   rod(pin,[x+1.133,Y-.137,.56],.04,steel);wheel(...pin,.081,.087);
   if(lock>.06)arc([x+1.246,Y+.08,.4],[rear-.027,Y+.188,.312],-.148,black,.019);
   if(lock>.16)rod(g(...h),[join[0]-.161,Y,.433],.021,iron);
   break;
  }
  }
 }
 }
}
// Local X follows the pavement, positive Y points away from the kerb.
// The same trajectories run for the collision pass and for both cameras.
function dailyStreet(s){
 const {id,u,t,duration,box,rod,ball,quad,draw,detail,smooth,mix}=s;
 const person=(x,y,a,o={})=>{if(!o.role)o.role='adult';return s.person(x,y,a,o);};
 const {PI:P,sin,cos}=Math,turn=P/2,cl=x=>Math.max(0,Math.min(1,x)),r=(a,b)=>smooth(a,b,t),gate=(a,b,c,d)=>r(a,b)*(1-r(c,d));
 const metal='#a5a8a1',rim='#353d42',linen='#e5dfcb',wood='#8f6040',blue='#34627e',rust='#a64235';
 // Constant-speed straights and tangent half circles. Two people on a
 // bend cover different distances while their joined hands stay together.
 function lap(v,offset=0,half=3.22,radius=.62){
  const a=half*2,b=radius*P,d=(t*v)%(2*(a+b));let x,y,h,j=0;
  if(d<a){x=d-half;y=-radius;h=0;}
  else if(d<a+b){h=(d-a)/radius;x=half+radius*sin(h);y=-radius*cos(h);j=1;}
  else if(d<2*a+b){x=3*half+b-d;y=radius;h=P;}
  else{h=P+(d-2*a-b)/radius;x=-half+radius*sin(h);y=-radius*cos(h);j=1;}
  return [x-sin(h)*offset,y+cos(h)*offset,h,{walking:true,v:v*(1-j*offset/radius)}];
 }
 // Approach, settle, perform the action, then walk on. h is the angle of
 // the shopfront / other person relative to the direction of travel.
 const T=Math.min(5,duration*.219),A=r(0,T),D=r(duration-T,duration),focus=gate(T-.75,T+.15,duration-T-.15,duration-T+.75);
 const span=id>=60?3.56:4.4;
 const path=(target=0,left=-span,right=span)=>mix(mix(left,target,A),right,D);
 function motion(x0=0,left=-span,right=span){
  const q=cl(t/T),p=cl((t-duration+T)/T),v=6*(q*(1-q)*Math.abs(x0-left)+p*(1-p)*Math.abs(right-x0))/T;
  return {v,walking:v>.04};
 }
 function pause(opts={},x=0,y=0,angle=0){
  return person(path(x),y,angle*focus,Object.assign(opts,motion(x)));
 }
 const pose=(p,o={})=>person(p[0],p[1],p[2],Object.assign(o,p[3])),height=w=>w.height||1.7;
 function phone(w,a,h,sideways=false,awake=true){
  if(!draw)return;
  const [x,y,z]=w(...h),L=sideways?.147:.074,H=sideways?.074:.147;
  box(x,y,z,.022,L,H,rim,a);
  if(detail){
   box(...w(h[0]-.012,h[1],h[2]),.005,L*.87,H*.84,awake?'#86bacc':'#4a555e',a);
   ball(...w(h[0]+.012,h[1]+L*.28,h[2]+H*.28),.009,.012,.012,'#1d2227');
  }
 }
 // Inventory belongs to the person, so the two camera views and a
 // redirected witness can attach the handles to the current palm bones.
 function bags(w,o,a,side){
  (o.bags??=[]).push(side);
 }
 if(id===36||id===37){
  const tidy=id===37?gate(T+.4,T+1.55,T+3.1,T+4.3):0;
  const leash=[.19+.19*tidy,.28,.93-.37*tidy],o={hasDog:true,right:leash,crouch:tidy,bend:.76*tidy,look:.46*focus};
  const w=person(path(0,-4.27,3.77),-.32,0,Object.assign(o,motion(0,-4.27,3.77)));
  const sniff=focus*(.5+.5*sin(t*1.7)),x=path(0,-4.27,3.77)+.91+.14*sin(3*t)*(1-focus)+sniff*.16,y=.22+.12*sniff;
  const dog=person(x,y,.37*sniff,{...motion(0,-4.27,3.77),role:'dog',dog:true,look:.41*sniff});
  if(id===37){
   o.left=[.12+.28*tidy,-.16,.88-.71*tidy];
   const pick=r(T+1.9,T+2.35),bag=w(...o.left);
   ball(bag[0],bag[1],bag[2]-.055,.064,.064,.043+.033*pick,'#396c5b');
   if(pick<1)ball(.40,-.48,.038,.068*(1-pick),.042,.036,'#604733');
  }
  if(draw){
   const h=w(...leash),neck=dog(.15,0,.48),slack=h.map((v,i)=>(v+neck[i])*.5);
   slack[2]-=.15+.09*tidy;
   rod(h,slack,.012,rust);rod(slack,neck,.012,rust);
  }
  return;
 }
 if(id===38){
  // The shared mother rig supplies the cart, rims, bonnet and handle.
  const v=motion(),sway=focus*.115*sin(t*2.6);
  person(path()-.47+sway,.04,0,{...v,role:'mother',sex:'female',bend:.13*focus,look:.16*sin(t)*focus,walkDistance:4.4+path()+sway});return;
 }
 if(id===39){
  const p=lap(2.59,0,3.33,.78),o={jogging:true},w=pose(p,o);
  if(draw){
   const z=height(w)*.92-.018;
   for(const j of [-1,1]){
    ball(...w(.16,j*.098,z),.057,.036,.065,'#31373e');
    rod(w(.16,j*.109,z+.02),w(.15,j*.046,z+.128),.017,'#38363a');
   }
   rod(w(.15,-.05,z+.128),w(.15,.05,z+.128),.017,'#38363a');
  }
  return;
 }
 if(id>=40&&id<=42||id===49){
  const walk=id===41,photo=id===42,call=id===40;
  const p=walk?lap(1.02):[path(),.06,photo?-turn*focus+.19*focus*sin(t*.83):.27*focus*sin(t),motion()];
  const up=walk?gate(.5,2,duration-2,duration-.5):gate(T-.56,T+.6,duration-T-.55,duration-T+.43);
  const o={bend:walk||id===49?.13*up:0,look:id===49?.92*sin(1.24*t)*focus:call?-.17*up:0};
  const w=pose(p,o),z=height(w)*.917;
  if(up>0){
   const h=[mix(.1,call?.066:photo?.418:.324,up),mix(.24,call?.124:photo?.02:.014,up),mix(.907,call?z:photo?z-.045:z-.29,up)];
   o.right=h;
   if(!call)o.left=[h[0]-.023,h[1]-(photo?.083:.048),h[2]-.022+.014*sin(t*7)];
   else if(up>.9)o.left=[.19+.11*cos(t*2.8),-.31,1.038+.097*sin(t*3.2)];
   phone(w,p[2]+(call?turn:0),h,photo,!call);
   if(photo&&focus>.95&&(t-T)%4<.13)ball(...w(h[0]+.022,h[1]-.052,h[2]+.02),.026,.033,.03,'#fff8d5');
  }
  return;
 }
 if(id===43){
  for(const i of [-1,1]){
   const p=lap(1.07,i*.33),o={role:i<0?'adult':'woman',look:-.36*i*Math.max(0,sin(t*.93))};
   o[i<0?'right':'left']=[.08*sin(t*3.7),-i*.33,.935+.036*cos(t*3.7)];
   pose(p,o);
  }
  return;
 }
 if(id===44||id===45){
  const hug=id===45,close=hug?gate(T+.22,T+1.68,T+4.29,T+5.78):0;
  const part=hug?r(T+5.9,T+6.8):r(duration-T-.66,duration-T+.23);
  // Friends pass one another after greeting. The argument instead ends
  // with the two people turning their backs and walking separate ways.
  for(const i of [-1,1]){
   const fv=motion(.63),step=hug?r(T+6.8,duration):D,off=i*(.61-.39*close),x=mix(i*4.34,off,A)*(1-step)+(hug?-i:i)*4.34*step,y=i*(hug?.31-.184*close:.12);
   const g=cl((t-T-6.8)/(duration-T-6.8)),v=hug&&t>T?6*g*(1-g)*4.95/(duration-T-6.8)+(close>0&&close<1?.36:0):fv.v;
   const a=(i<0?0:P)+(hug?-.27*i*focus*(1-part)*(1-close):i*P*part);
   const o={role:i<0?'woman':'adult',v,walking:v>.05,look:i*.23*sin(t*1.47)*focus};
   if(!hug){
    const agitated=focus*(.5+.5*sin(2.31*t+i*1.5));o.bend=.21*agitated;
    if(focus>.05){
     o.left=[.21+.22*agitated,-.34,.98+.53*agitated];
     o.right=[.24+.11*cos(t*4.4),.21+.13*agitated,.96+.29*(1-agitated)];
    }
   }else if(close>0){
    o.left=[.08+.29*close,-.33+.344*close,.90+.38*close];
    o.right=[.08+.27*close,.26+.181*close,.91+.31*close];
   }
   person(x,y,a,o);
  }
  return;
 }
 if(id===46){
  const o={look:-.36*focus},w=pause(o,0,0,-turn),q=gate(T,T+.84,T+4.7,T+5.48);
  if(q>0)o.right=[.15,.32+.16*q*sin(6*t),mix(.925,height(w)*1.02,q)];return;
 }
 if(id===47||id===48){
  const ties=id===47,start=T+(ties?.16:1.29),other=ties?gate(duration-T-5.97,duration-T-4.41,duration-T-1.84,duration-T-.38):0;
  const low=Math.max(other,gate(start,start+1.56,start+4.72,start+6.10));
  const o={bend:.58*low,crouch:low},w=pause(o),h=[.145+low*(ties?.028*sin(8*t):.196),.136-.201*other,.91-.717*low];
  if(ties){
   if(low>0){o.right=h;o.left=[.186-.036*sin(t*8),-.153+low*.226-other*.205,h[2]+.019];}
   if(detail&&low>.86)rod(w(...h),w(.095,.119-.238*other,.081),.006,linen);
  }else{
   const time=t-T,drop=cl(time/.422),pickup=r(start+2.1,start+2.62);
   const check=gate(start+6.16,start+7.08,duration-T-1,duration-T-.09);
   h[0]+=.176*check;h[1]-=.091*check;h[2]+=.265*check;if(check>0)o.left=[h[0]-.014,h[1]-.11+.017*sin(t*7),h[2]-.013];
   if(time<=0||time>start-T-.25)o.right=h;
   const a=w(...h);
   const p=time<=0?a:time<start-T+2.1?[.145+.196*drop,.136,.91-.878*drop*drop]:[mix(.341,a[0],pickup),mix(.136,a[1],pickup),mix(.032,a[2],pickup)];
   box(...p,.119,.089,.047,'#925435',.46*drop*(1-pickup));
  }
  return;
 }
 if(id>=50&&id<=54){
  if(id===52||id===54){
   const p=lap(id===52?.72:.93),o={role:id===52?'elder':'adult',bend:id===54?.174:.052},w=pose(p,o);
   // The elder rig builds the shaft from the palm down to ground.
   if(id===52){const a=.11+.10*cos(t*3.9);o.right=[a,.29,.928+.032*sin(t*3.9)];rod(w(a-.049,.29,o.right[2]),w(a+.074,.29,o.right[2]),.025,wood);}
   else for(const i of [-1,1])bags(w,o,p[2],i);
   return;
  }
  // Crossing a pedestrianised lane. Live road crossings retain the engine's
  // own right-of-way, pedestrian timing and collision positions.
  const pair=id===53,run=id===51,wait=T+(run?.85:2.72),cross=r(wait,wait+(run?1.9:pair?5.7:3.8)),x=-4.45+2.61*A+3.68*cross+D*2.61;
  const progress=t>=wait&&cross<1,speed=progress?(run?2.3:pair?.76:1.17):motion(-1.84,-4.45,.77).v;
  const sideLook=gate(T-.22,T+.27,wait-.16,wait+.13)*sin((t-T)*(run?7:3.1));
  const o={v:speed,walking:speed>.04,jogging:run,look:sideLook};
  if(pair){
   o.right=[.11,.31,.985];person(x,.31,0,{...o,role:'elder',right:undefined,left:[.11,-.31,.985]});
  }
  person(x,pair?-.31:0,0,o);return;
 }
 if(id===55){
  const p=lap(1.16,0,3.5,.46),o={right:[.24,.21,1.26]},w=pose(p,o);
  if(draw){
   const z=height(w)+.28+.028*cos(t*3.71),top=w(.1,.12,z),n=detail?8:6;
   rod(w(.256,.22,1.09),top,.016,rim);
   const corner=(k,r,d)=>w(.10+r*cos(k*2*P/n),.12+r*sin(k*2*P/n),z-d);
   for(let k=0;k<n;k++){
    const q=corner(k,.637,.212),b=corner(k+1,.637,.212),lo=corner(k,.314,.047),hi=corner(k+1,.314,.047),color=k%2?'#285575':'#3f7f98';
    quad(corner(k,.025,0),lo,hi,corner(k+1,.025,0),color);quad(lo,q,b,hi,color);
    if(detail)rod(top,q,.007,rim);
   }
   ball(...top,.034,.034,.04,rim);
  }
  return;
 }
 if(id>=56&&id<=59){
  // Uses the stop's real shelter frame. The platform is 2.35 m to the
  // right of the standing coach's centre, 1.1 m from its door plane.
  const b=s.bus;
  if(id===58&&b){
   const distance=b===true?24*u:Math.max(0,b.departure??((b.d||0)-(s.stop?.d??s.stopD??(b.d||0)-24*u)));
   const q=cl(distance/9.8),give=smooth(9.8,15,distance),v=(1-smooth(8,10,distance))*Math.min(2.74,(b.v||2.3)*.565);
   person(mix(-2.68,2.68,q),-.47,-.45*give,{jogging:true,v,walking:v>.05,backpack:true,
    bend:give*.38,left:give<.68?[.23,-.34,1.62+.13*sin(t*8)]:[.24,-.15,.92],look:-.5});return;
  }
  const board=id===59&&b,age=b===true?u*12:Math.max(0,b?.dwell||0);
  // One commuter stays inside the shelter. Passengers enter outside
  // the glazed end panels, using the front and back doors separately.
  if(id===57){
   const into=gate(T-.48,T+.82,duration-T-.82,duration-T+.48);
   const x=path(2.29,-2.68,2.68),o={...motion(2.29,-2.68,2.68),bend:.25*focus,look:.21*focus*sin(t*1.23)};
   person(x,mix(-.37,.42,into),turn*focus,o);
   if(focus>.2)o.right=[.43,.04+.121*sin(t*1.06),1.64-.43*((t-T+9)%8)/8];
  }else{
   const y=-.35+.052*focus*sin(t*1.14),check=focus*(.5+.5*cos(t*1.60));
   const o={look:board?.82:-.86*check};
   if(check>.64&&!board)o.left=[.27,-.073,1.18];
   const x=board?-.73:path(-.73,-2.68,2.68);
   person(x,y,board?-turn:-turn*focus,board?o:Object.assign(o,motion(-.73,-2.68,2.68)));
  }
  const front=b?.model==='jelcz043'?3.91:3.59,back=b?.model==='jelcz043'?-3.54:-3.43;
  if(!board||age<8.18){
   const q=board?smooth(3.18,5.48,age):0,reach=board?smooth(5.52,8.18,age):0;
   const f=board?0:1-A;
   person(mix(4.33,front,q)+.45*f,mix(.223,-1.17,reach),-turn-turn*smooth(2.86,3.58,age)*(1-smooth(4.82,5.73,age))*(board?1:0),{
    walking:q>0||f>0&&f<1,v:q>0?.56:.22,look:.6*(1-q),backpack:true,
    z:.185*smooth(7.14,7.57,age)+.167*smooth(7.68,8.18,age),left:reach>.35?[.34,-.23,1.11]:undefined});
  }
  if(board&&age>.8&&age<7.55){
   const q=smooth(.8,3.42,age),walk=smooth(3.06,7.55,age);
   const o={walking:true,v:.60,z:.29*(1-smooth(.8,1.9,age)),role:'woman'};
   const a=turn+turn*smooth(2.7,3.86,age),w=person(mix(back,-4.64,walk),mix(-1.16,.18,q),a,o);
   bags(w,o,a,-1);
  }
  return;
 }
 if(id===60){
  const q=gate(T,T+.59,duration-T-1.02,duration-T-.2),out=duration-T-8.1,cash=r(out,out+.61);
  const swipe=gate(T+.15,T+1.08,T+1.52,T+2.19),keys=gate(T+2,T+2.65,out-2.54,out-1.61)*(.46+.54*Math.min(1,(1+sin(t*1.39))*1.24)),take=gate(out+.51,out+1.19,out+1.55,out+2.31);
  const o={bend:.25*q,look:-.09*keys},w=pause(o,0,.075,turn);
  s.solid('atm',0,.826,.87,.45,2);
  box(0,.826,1,.87,.45,2,'#52697a');box(0,.578,1.87,.95,.094,.243,blue);
  box(0,.591,1.486,.58,.067,.407,rim);box(0,.551,1.486,.518,.018,.33,q>.5?'#9dc6b3':'#3d5556');
  box(0,.524,1.017,.663,.208,.106,metal);box(0,.405,1.145,.367,.039,.045,rim);
  box(-.251,.501,1.298,.114,.026,.029,rim);
  if(detail){
   for(let i=0;i<3;i++)box(-.053,.537,1.55-i*.071,.31-.04*i,.015,.018,blue);
   for(let i=-1;i<=1;i++)for(let j=0;j<3;j++)box(.051*i,.464+.042*j,1.078,.035,.032,.021,'#353638');
  }
  if(q>.01){
   const h=[.143+.28*swipe+.26*keys+.19*take,.147+.106*swipe-.15*keys-.14*take,.925+.375*swipe+(.16+.019*cos(t*13))*keys+.22*take];
   const count=gate(out+2.22,out+3.01,out+5.92,out+6.77);
   h[0]+=.14*count;h[1]-=.11*count;h[2]+=.23*count;
   o.right=h;if(count>0)o.left=[h[0]-.04,h[1]-.097+.021*sin(t*8),h[2]+.018*sin(t*9)];
   if(t<T+1.23)box(...w(...h),.085,.055,.008,rust,turn);
   if(cash>0&&t<out+6.78){
    const pull=r(out+1.42,out+1.91),a=w(...h);
    box(mix(0,a[0],pull),mix(.409-cash*.046,a[1],pull),mix(1.145,a[2],pull),.148,.079,.013,'#99b57b');
   }
  }
  return;
 }
 if(id===61){
  const q=cl((t-duration*.5+1.92)/3.84),at=q*q*(3-2*q),x=mix(mix(-3.76,-1.17,A),1.17,at)*(1-D)+3.76*D;
  const v=motion(-1.17,-3.76,1.42).v+2.34*6*q*(1-q)/3.84;
  person(x,-.032,turn*focus*(.87-.77*gate(duration*.5-2.27,duration*.5-1.46,duration*.5+1.46,duration*.5+2.27)),{walking:v>.03,v,role:'woman',look:.62*focus*sin(t*.98),bend:.16*focus});
  s.solid('window',0,.792,3.72,.52,2.44);
  box(0,.98,1.22,3.69,.14,2.44,'#34495a');
  for(const h of [.27,1.045])box(0,.762,h,3.72,.467,.101,wood);
  for(const j of [-1,1])box(1.79*j,.762,1.24,.108,.474,2.44,wood);
  for(let i=-2;i<=2;i++){
   const color=[rust,linen,'#cd9a5b',blue,'#4f9383'][i+2],x=i*.675,z=1.21;
   box(x,.74,z,.365,.234,.23,color);
   rod([x-.11,.74,z+.088],[x,.74,z+.251],.018,linen);rod([x,.74,z+.251],[x+.11,.74,z+.088],.018,linen);
   if(detail){box(x,.77,.54,.466,.243,.42,i%2?metal:linen);box(x,.65,.54,.063,.03,.43,rust);}
  }
  box(0,.673,2.43,3.8,.72,.119,rust);
  if(detail)for(let i=-3;i<=3;i++)box(i*.517,.300,2.374,.234,.04,.168,linen);
  return;
 }
 if(id===62||id===63){
  const park=id===63,settle=r(T+1,T+2.22),x=park?mix(-3.81,.13,A):path(-.65,-3.81,2.68),y=.04;
  const h=park?settle:0;
  const o={left:[.408,-.22,.974],right:[.408,.22,.974],bend:.25+.14*h};
  if(park&&t>T+2.23){delete o.left;delete o.right;o.bend=0;}
  const f=park?r(T+2.1,T+3.32):0,go=park?r(duration-T,duration):0;
  const moving=park?motion(.13,-3.81,.13):motion(-.65,-3.81,2.68);
  const step=cl((t-duration+T)/T),speed=6*step*(1-step)*3.89/T;
  const actor={...o,...moving,...(go>0?{walking:speed>.07,v:speed}:{})};
  const w=person(mix(x,-3.76,go),y,P*f,actor);
  if(park){
   const check=gate(T+3.64,T+4.41,duration-T-3,duration-T-1.5);
   if(check>.02){const h=[.298,.059,1.27+.063*cos(t*1.77)];actor.right=h;actor.left=[.281,-.044,h[2]+.012*cos(t*8)];phone(w,P,h);}
  }else{
   const check=gate(T+1.13,T+2.65,duration-T-2,duration-T-.73);
   if(check>.01){
    const h=[.334,.09,1.28+.055*sin(t*1.29)];actor.right=h;actor.look=.11*sin(t*1.65);
    phone(w,0,h);
   }
  }
  function cart(x,y,accent,lod){
   const hand=x+.42;
   for(const i of [-1,1]){
    const q=y+i*.237;
    rod([hand,q,.95],[x+.65,q,.162],.026,metal);
    rod([x+.615,q,.16],[x+1.242,q,.16],.024,metal);
    for(const ax of [.634,1.186])rod([x+ax,q-.027,.083],[x+ax,q+.027,.083],.083,rim);
    rod([x+.55,q,.788],[x+1.327,q,.788],.021,metal);
    if(lod)for(let j=0;j<=4;j++)rod([x+.56+j*.19,q,.78],[x+.64+j*.16,q,.4],.01,metal);
   }
   rod([hand,y-.251,.95],[hand,y+.251,.95],.029,accent);
   rod([x+1.322,y-.243,.788],[x+1.322,y+.243,.788],.018,metal);
   box(x+.944,y,.395,.659,.488,.034,metal);
   if(!park){
    box(x+.824,y,.626,.363,.371,.434,'#c69e67');
    ball(x+1.139,y,.58,.135,.184,.181,'#689957');
   }
  }
  if(draw){
   cart(x,y,rust,detail);
   if(park){
    // The front of the returning trolley nests below the first basket.
    cart(.948,y,blue,false);
    for(const i of [-1,1]){box(1.59,y+.487*i,.32,2.37,.067,.079,blue);rod([.43,y+.487*i,0],[.43,y+.487*i,.35],.04,metal);}
   }
  }
  return;
 }
 if(id===64||id===67){
  const ice=id===64,p=ice?lap(1.12):[path(),.07,-turn*focus*.71,motion()],o={role:ice?'woman':'adult'},w=pose(p,o);
  const z=.921*height(w),period=ice?4.48:7.41,a=t%period;
  const q=smooth(.7,1.57,a)*(1-smooth(2.21,3.14,a))*(ice?1:focus);
  const h=[mix(.285,ice?.171:.211,q),mix(.18,.051,q),mix(1.04,z-(ice?.205:.049),q)];o.right=h;
  if(ice){
   rod(w(...h),w(h[0],h[1],h[2]+.123),.044,'#cc9755');
   ball(...w(h[0],h[1],h[2]+.145),.061,.061,.067,'#f2d9b5');
   if(detail)ball(...w(h[0]-.015,h[1],h[2]+.188),.047,.048,.045,'#ce8378');
  }else if(draw){
   const tip=w(h[0]-.077,h[1],h[2]+.014);
   rod(w(...h),tip,.007,linen);
   if(a>2.25&&a<4.7&&focus>.1){
    const rise=(a-2.25)/2.45;
    for(let i=0;i<3;i++){
     const radius=(.016+.037*rise)*sin(P*rise);
     ball(...w(.20+.31*rise,.11*rise*cos(t*3+i),z+.58*rise+i*.049),radius,radius,radius,'#a5a9a4');
    }
   }
  }
  return;
 }
 if(id===65||id===66||id===68){
  const news=id===68,coffee=id===65,down=gate(T-.5,T+.6,duration-T-.66,duration-T+.5);
  const o={seated:down>.75,role:news?'elder':coffee?'woman':'adult',crouch:down>.75?0:.98*down,bend:down>.75?.11:.41*down};
  // Walk around the furniture, then back into the seat rather than
  // crossing the tabletop or walking through a bench.
  const arrival=r(0,T-.72),leave=r(duration-T+.72,duration),into=gate(T-1,T+.18,duration-T-.18,duration-T+1);
  const x=mix(mix(-3.77,0,arrival),3.77,leave),y=mix(-.77,.17,into),a=news?-turn*focus:0;
  const walk=motion(),w=person(x,y,a,Object.assign(o,walk));
  const z=.48+.436*height(w);
  if(news){
   s.solid('newsbench',0,.235,2.13,.542,1.04,0,true);
   box(0,.208,.449,2.13,.487,.09,wood);
   for(const i of [-1,1]){
    box(i*.71,.196,.225,.12,.391,.45,rim);box(i*.71,.493,.703,.077,.067,.644,rim);
   }
   for(const k of [0,1])box(0,.483,.79+k*.177,2.135,.067,.134,'#a27346');
   if(o.seated){
    const q=cl((t-T-.71)/1.2)*cl((duration-T-.71-t)/1.2),sheet=.322*q,z=.658+.204*q;
    o.look=.14*sin(t*1.55);
    const mid=w(.39,0,z),top=w(.45,0,z+sheet);
    for(const i of [-1,1]){
     const flap=i>0?.14*q*Math.max(0,sin(t*1.18))**5:0;
     const h=[.28+flap,.245*i,z+.057];o[i<0?'left':'right']=h;
     if(q>.024){
      quad(mid,top,w(.332+flap,.248*i,z+sheet),w(.28+flap,.245*i,z),linen);
      if(detail)for(let j=1;j<5;j++){
       const p=j*.2;
       rod(w(.38+.06*p,.029*i,z+p*sheet),w(.297+flap+.048*p,.224*i,z+p*sheet),j===4?.017:.007,'#736f65');
      }
     }
    }
   }
  }else{
   s.solid('cafe-chair',0,.177,.44,.439,.96,0,true);
   box(0,.177,.442,.44,.439,.087,wood);
   for(const i of [-1,1])for(const j of [-1,1])rod([i*.172,.17+j*.173,0],[i*.172,.17+j*.173,.451],.022,rim);
   box(-.213,.177,.715,.045,.41,.487,wood);
   rod([.83,.167,0],[.83,.167,.749],.052,rim);
   box(.83,.167,.043,.395,.39,.074,rim);
   s.solid('cafe-table',.83,.167,.746,.754,.78);
   box(.83,.167,.744,.746,.754,.063,'#ac8055');
   if(detail)box(.83,.167,.779,.544,.73,.013,linen);
   const dt=t-T,ready=gate(T+.81,T+1.29,duration-T-1.29,duration-T-.81),cycle=dt%(coffee?5.75:3.95);
   const up=ready*smooth(.51,1.72,cycle)*(1-smooth(2.35,3.36,cycle));
   const h=[mix(.487,.17,up),mix(.097,.055,up),mix(.847,z-(coffee?.103:.094),up)];
   const tip=w(...h);
   if(o.seated){o.right=h;o.left=[.455,-.143,.811];}
   if(coffee){
    const cx=mix(.59,tip[0],ready),cy=mix(.267,tip[1],ready),cz=mix(.842,tip[2],ready);
    rod([.61,.267,.78],[.61,.267,.795],.109,linen);
    rod([cx,cy,cz-.045],[cx,cy,cz+.043],.064,'#dcceaf');rod([cx,cy,cz+.043],[cx,cy,cz+.047],.054,'#4a3323');
    if(detail)ball(cx,cy+.067,cz,.026,.029,.029,'#dcceaf');
   }else{
    rod([.685,.163,.78],[.685,.163,.809],.147,linen);ball(.691,.18,.83,.089,.071,.038,'#b6582e');
    ball(.635,.117,.843,.052,.044,.042,'#6e924a');
    if(o.seated){
     const end=w(mix(.651,.127,up),.02,mix(.857,z-.063,up));
     rod(tip,end,.009,metal);ball(...end,.034,.021,.01,metal);
     if(cycle<1.91&&up>.02)ball(end[0],end[1],end[2]+.014,.021,.019,.019,'#ba713a');
    }
   }
  }
  return;
 }
 if(id===69){
  const q=(t+1)%3.6,throwing=focus*smooth(.36,.86,q)*(1-smooth(1.09,1.73,q));
  const o={left:[.27,-.159,.99],right:[.108+.391*throwing,.135,.86+.307*throwing],bend:.191*focus};
  const w=pause(o,-1,.066);
  if(draw){
   box(...w(.272,-.16,.873),.134,.147,.224,'#ba9361');
   if(q>.84&&q<1.35&&focus>.8){
    const h=(q-.84)/.51;
    for(let i=-1;i<=1;i++)ball(-.51+.841*h,.115+i*.34*h,1.15*(1-h*h)+.1*h,.019,.016,.014,'#d8ba79');
   }
   for(let i=0;i<(detail?4:2);i++){
    const c=smooth(T-2,T+2.7+i,t)*(1-smooth(duration-T-2,duration-T+1,t));
    const x=.325+.362*i+1.74*(1-c)+.068*sin(t*2.1+i),y=(i%2?-.43:.368)+.159*sin(t+i);
    const peck=.5+.5*cos(t*5.4+i*1.37),lift=(1-c)**2*(1.09+i*.22),z=.118+lift;
    ball(x,y,z,.159,.071,.078,i%2?'#757b83':'#9a9d9b');
    ball(x-.126,y,z+.105-.152*peck,.048,.049,.054,'#4d7172');
    for(const j of [-1,1]){
     const tip=[x+.069,y+j*(.094+.137*(1-c)),z+.047+.227*(1-c)*cos(t*13+i)];
     quad([x-.082,y,z+.04],[x+.158,y,z+.053],tip,[x-.031,y+j*.074,z+.011],'#555d69');
    }
    if(detail)rod([x-.167,y,z+.08-.152*peck],[x-.213,y,z+.065-.152*peck],.012,'#d0915e');
   }
  }
  return;
 }
 if(id===70){
  // Unamplified visual performance. The player brings the instrument up
  // from the strap and uses a changing fret position in the left hand.
  const play=gate(T-.36,T+1.33,duration-T-1.41,duration-T+.28),a=-turn*focus;
  const o={look:.33*play*sin(1.71*t),bend:.093*play},w=pause(o,0,.29,-turn);
  const angle=mix(1.27,.414,play)+.061*play*cos(2.52*t),C=cos(angle),S=sin(angle),b=height(w)*.554+.101*play;
  const at=(l,h,f=0)=>[.225+f,.11-l*C+h*S,b+l*S+h*C],g=(...q)=>w(...at(...q));
  o.left=at(.52+.122*play*sin(2.06*t),0,-.011);
  o.right=at(.065,.092*play*sin(12*t),.136);
  if(draw){
   rod(w(-.071,-.139,height(w)*.77),g(.275,.034),.022,'#704636');
   rod(w(-.071,-.139,height(w)*.77),g(-.178,0),.022,'#704636');
   ball(...g(-.066,0),.154,.137,.184,'#b8793b');ball(...g(.137,0),.123,.122,.149,'#c78942');
   rod(g(.209,0),g(.747,0),.037,'#594434');rod(g(.734,0),g(.862,0),.053,'#87502c');
   rod(g(.065,0,.059),g(.065,0,.145),.054,'#3c2e29');
   if(detail){
    for(const j of [-1,1])rod(g(-.124,.015*j,.146),g(.815,.015*j,.044),.003,'#d9c5a3');
    for(let i=0;i<3;i++)rod(g(.764+.031*i,-.063),g(.764+.031*i,.063),.011,metal);
   }
   // The open instrument case remains on the pavement.
   box(.41,-.769,.059,1.1,.362,.109,'#44352a');box(.41,-.769,.119,1.012,.294,.033,'#743746');
   if(detail)for(let i=0;i<4;i++)ball(.29+i*.141,-.751+.054*sin(i*6.7),.149,.037,.037,.011,'#c5ad73');
  }
 }
}
 // Local +x follows the frontage. Tools and carried objects use the same
 // metre-scale targets as the actor's hands, even when the actor turns.
 function dailyWork(s){
  const {id,u,t,duration,seed,person,box,rod,ball,quad,car,draw,detail,smooth,mix}=s;
  const {sin,cos,PI:P,abs,max,min,floor}=Math,T=P*2,Q=P*.5;
  const iron='#536168',steel='#acb9b9',black='#2d3439',red='#c14635',blue='#39678e',yellow='#e6ae3c',white='#eee9d9',snow='#e5f0f7',wood='#af784b',orange='#d87732';
  const f=(lo,hi)=>smooth(lo,hi,u),windowAt=(lo,hi,r=.045)=>f(lo,lo+r)*(1-f(hi-r,hi));
  const moving=v=>({v:abs(v),walking:abs(v)>.055});
  // Velocity of a smooth approach/departure in metres per second.
  const speed=(length,a,b)=>{const q=(u-a)/(b-a);return q>0&&q<1?6*q*(1-q)*length/((b-a)*duration):0;};
  const work=(x,y,a,opts)=>person(x,y,a,{role:'service',color:orange,reflective:true,...opts});
  const at=(x,y,z,a)=>(dx,dy,dz)=>[x+dx*cos(a)-dy*sin(a),y+dy*cos(a)+dx*sin(a),z+dz];
  const carry=(d,y,z)=>({left:[d,-y,z],right:[d,y,z]});
  const carton=(x,y,z,a=0)=>{
   box(x,y,z,.39,.37,.32,'#b68148',a);box(x,y,z+.163,.40,.061,.009,'#e8c48b',a);
   if(detail)box(x-.186*sin(a),y+.186*cos(a),z+.042,.15,.009,.09,white,a);
  };
  const wheel=(x,y,z,r,width=.15)=>{
   rod([x,y-width*.5,z],[x,y+width*.5,z],r,black);
   if(detail)rod([x,y-width*.52,z],[x,y+width*.52,z],r*.53,steel);
  };
  // Compact cab and bed share the same load height and rear opening.
  function lorry(waste=false){
   s.solid('lorry',-1.59,.86,4.48,1.83,2.16);
   if(!draw)return;
   box(-1.59,.86,.59,4.48,1.75,.24,iron);
   utilityCab(s,-3.05,.86,P,1.46,1.81,.64,1.46,waste?orange:blue);
   box(-3.77,.86,.68,.17,1.86,.14,steel);
   for(const x of [-3.04,-.35])for(const y of [.05,1.67])wheel(x,y,.36,.36,.24);
   const col=waste?'#4e8564':'#78858c';
   box(-.81,.86,.76,2.90,1.83,.11,col);
   box(-.81,1.74,1.16,2.90,.06,.78,col);
   box(-.81,-.02,.99,2.90,.06,.37,col);
   if(waste){
    box(-1.03,.86,1.51,2.45,1.83,1.39,col);
    box(.22,.86,1.57,.07,1.39,.87,black);
    box(.43,.86,.95,.49,1.64,.14,iron);
    box(-2.98,.86,2.19,.18,.46,.16,yellow);
   }
   if(detail){
    for(const y of [-.009,1.729]){
     box(-2.56,y,1.68,.059,.031,.73,col);
     box(.622,y,.73,.081,.15,.13,red);
    }
    box(-3.794,.86,1.05,.044,1.48,.27,black);
    for(const j of [-1,1]){
     box(-3.8,.86+.623*j,1.015,.028,.201,.15,white);
     box(-3.81,.86+.78*j,1.018,.028,.086,.15,yellow);
     box(-3.28,.86+.87*j,.823,.52,.036,.051,white);
     box(-1.17,.86+.92*j,.96,1.83,.026,.051,yellow);
    }
   }
  }
  // The pedal, handlebar and saddle coordinates mirror bicycleLeg().
  function bicycle(x,y,a,v,phase,child){
   const size=child?.77:1,rig=person(x,y,a,{role:child?'child':'service',child,bikeScale:size,color:child?blue:orange,riding:'cycle',column:true,seat:[-.18,0,.87],bar:[.405,0,1.035],pedal:phase,v});
   if(!draw)return;
   const p=(f,l,z)=>rig(size*f,size*l,size*z),shade=child?red:blue,N=detail?12:7;
   for(const h of [-.54,.54]){
    const rim=i=>p(h+.32*cos(T*i/N),0,.34+.32*sin(T*i/N));
    for(let i=0;i<N;i++)rod(rim(i),rim(i+1),.021,black);
    if(detail)for(let j=0;j<3;j++){
     const rot=j*P/3+phase*3.375;
     rod(p(h-.31*cos(rot),0,.34-.31*sin(rot)),p(h+.31*cos(rot),0,.34+.31*sin(rot)),.008,steel);
    }
   }
   const back=p(-.54,0,.34),crank=p(-.04,0,.39),front=p(.54,0,.34),seat=p(-.18,0,.87),head=p(.405,0,.81);
   for(const [A,B] of [[front,head],[head,seat],[seat,back],[back,crank],[crank,seat],[head,crank]])rod(A,B,.024,shade);
   rod(p(-.28,0,.875),p(-.085,0,.875),.042,black);
   rod(head,p(.405,0,1.035),.02,steel);rod(p(.405,-.25,1.035),p(.405,.25,1.035),.016,iron);
   for(const k of [-1,1]){
    const h=phase+(k>0?P:0),q=p(-.04+.16*cos(h),k*.13,.39+.16*sin(h));
    rod(crank,q,.015,steel);box(...q,.095,.085,.022,black,a);
   }
   if(!child){
    for(const k of [-1,1])rod(p(-.54,.027*k,.34),p(-.68,.123*k,.774),.021,iron);
    rod(p(-.18,0,.79),p(-.54,0,.775),.022,iron);
    box(...p(-.55,0,.79),.42,.38,.055,iron,a);box(...p(-.55,0,1.02),.46,.42,.41,'#bb4433',a);box(...p(-.55,0,1.17),.47,.43,.058,white,a);
   }
  }
  switch(id){
   case 71:{ // Deliver, ring the bell, hand off and walk back to the van.
    const approach=f(.02,.23),leave=f(.70,.96),x=-3+4.5*(approach-leave),a=P*f(.63,.70);
    const take=f(.42,.55),reach=.34+.09*take,drop=.052*f(.56,.62),ring=windowAt(.238,.345,.023);
    const p=work(x,.12,a,{color:blue,reflective:false,...moving(speed(4.5,.02,.23)+speed(4.5,.70,.96)),
      ...u<.63?{left:[reach,-.185,1-drop],right:[reach+.055*ring,.185+.015*ring,1-drop+.31*ring]}:{},look:.35*sin(t*2)*windowAt(.22,.4)});
    const y=.12+1.62*(1-f(.28,.43)+f(.68,.91)),b=P+Q*(1-f(.28,.43)-f(.60,.68));
    const r=person(2.34,y,b,{role:'woman',...moving(speed(1.62,.28,.43)+speed(1.62,.68,.91)),...u>.4?carry(.41,.165,1.04):{}});
    carton(...(u<.55?p(reach,0,1.06):r(.41,0,1.06)),u<.55?0:b-P);
    box(1.96,.38,.606,.099,.099,1.21,iron);box(1.96,.38,1.31,.139,.188,.27,blue);box(1.887,.38,1.31,.016,.081,.071,ring>.83?yellow:white);
    break;
   }
   case 72:{ // Individual drops along a row of letterboxes.
    const k=min(2,floor(u*3)),h=u*3-k,z=smooth(.03,.41,h),x=-3.6+2.4*(k+z);
    const a=Q*(smooth(.28,.44,h)-smooth(.81,.98,h)),r=smooth(.42,.6,h)-smooth(.74,.87,h);
    const p=work(x,.3,a,{color:'#41628a',reflective:false,...moving(speed(2.4,(k+.03)/3,(k+.41)/3)),right:[.09+.38*r,.26*(1-r),.87+.25*r]});
    box(...p(0,.25,.86),.37,.14,.34,'#8a5a34',a);rod(p(.02,-.17,1.38),p(0,.24,1),.027,wood);
    if(h>.4&&h<.69)box(...p(.12+.38*r,.26*(1-r),.87+.25*r),.18,.21,.018,white,a);
    for(let i=0;i<3;i++){
     const X=-1.2+2.4*i;rod([X,.98,0],[X,.98,1.21],.046,iron);box(X,.98,1.11,.39,.26,.37,red);
     box(X,.841,1.12,.28,.024,.045,i<k||i===k&&h>.68?white:black);
     box(X,.98,1.309,.45,.31,.038,iron);
    }
    break;
   }
   case 73:{ // Bin rolls in, pivots on the lift and comes back down.
    lorry(true);
    const q=f(.05,.25)-f(.74,.95),lift=f(.26,.36)-f(.62,.73),a=2.35*(f(.34,.47)-f(.55,.65));
    const x=2.84-1.91*q,z=.95+lift*.60;
    const p=(dx,dy,dz)=>[x+dx*cos(a)-dz*sin(a),.87+dy,z+dx*sin(a)+dz*cos(a)];
    const right=[.34,.18,.95],left=[.34,-.18,.95];
    work(x+.64+.31*lift,.87,P,{...moving(speed(1.91,.05,.25)+speed(1.91,.74,.95)),...lift<.1?{left,right}:{},look:lift*.48});
    if(draw){
     for(const k of [-1,1]){
      const A=p(-.30,k*.3,-.84),B=p(.30,k*.3,-.84),C=p(.33,k*.3,.04),D=p(-.33,k*.3,.04);
      quad(A,B,C,D,'#3e785b');if(k>0)quad(p(.3,-.3,-.84),p(.3,.3,-.84),p(.33,.3,.04),p(.33,-.3,.04),'#448862');
      wheel(...p(.21,.29*k,-.85),.10,.06);rod([.54,.87+.35*k,.89],q>=1?D:[.59,.87+.35*k,.99],.046,steel);
     }
     quad(p(-.3,-.3,-.84),p(-.3,.3,-.84),p(-.33,.3,.04),p(-.33,-.3,.04),'#447052');
     quad(p(-.3,-.3,-.84),p(-.3,.3,-.84),p(.3,.3,-.84),p(.3,-.3,-.84),iron);
     rod(p(.33,-.35,.02),p(.33,.35,.02),.024,black);
     const lid=1.54*lift;
     quad(p(-.33,-.32,.05),p(-.33,.32,.05),p(-.33+.68*cos(lid),.32,.05+.68*sin(lid)),p(-.33+.68*cos(lid),-.32,.05+.68*sin(lid)),black);
    }
    break;
   }
   case 74:case 96:{ // Sweep a kerb or shovel fresh snow clear in short passes.
    const ice=id===96,k=min(6,floor(7*u)),h=u*7-k,x=-2.85+.85*(k+smooth(.75,1,h));
    const push=smooth(.08,.4,h)-smooth(.56,.83,h),lift=ice?smooth(.32,.52,h)-smooth(.62,.79,h):.08*abs(sin(P*h));
    const reach=.28+.14*push,tip=.53+.49*push,H=.04+.65*lift;
    const p=work(x,.16,-Q,{...moving(speed(.85,(k+.75)/7,(k+1)/7)),crouch:.28*(1-lift),left:[reach,-.07,.73+.31*lift],right:[.20,.14,1.06+.22*lift]});
    const b=p(tip,-.16,H+.03),c=p(.20,.14,1.06+.22*lift);
    rod(b,c,.023,wood);if(ice)rod(p(.20,.07,1.06+.22*lift),p(.20,.21,1.06+.22*lift),.022,black);
    box(...b,ice?.47:.53,ice?.32:.115,.10,ice?blue:wood);
    if(!ice)box(...p(tip,-.16,H-.005),.51,.09,.07,black);
    for(let j=0;j<7;j++){
     const z=j===k?lift:0,w=j<k||j===k&&h>.55,tx=-3.01+.85*j;
     if(ice){
      if(!w)box(tx,-.75,.037,.84,.84,.074,snow);
      if(w||j===k){
       const fall=j===k?smooth(.51,.653,h):1;
       ball(tx,mix(.16-tip,-1.45,fall),.175+(1-fall)*.60*z,.39,.27,.09+.07*fall,snow);
      }
     }else for(let i=0;i<(detail?3:1);i++){
      const advance=j===k?smooth(.1,.47,h):j<k?1:0;
      box(tx+.22*sin(i*15+j),mix(-.72+.25*cos(i),-1.39,advance),.019+.08*z,.123,.065,.027,i%2?'#bd8734':'#865028',cos(j*11+i));
     }
    }
    break;
   }
   case 75:{ // Painted vertical bands accumulate across a scaffold bay.
    const k=min(7,floor(u*8)),h=u*8-k,x=-1.75+.50*(k+smooth(.82,1,h)),stroke=sin(P*h)**2;
    const p=work(x,1.18,Q,{helmet:true,z:1.81,left:[.29,-.055,.99+.32*stroke],right:[.416,.034,1.03+.54*stroke],...moving(speed(.5,(k+.82)/8,(k+1)/8))});
    s.solid('wall',0,2.18,4.45,.12,4.44);
    box(0,2.18,2.22,4.45,.12,4.44,'#afa799');box(0,1.19,1.75,4.50,1.12,.12,wood);
    s.solid('scaffold',0,1.19,4.5,1.12,1.8);
    for(const i of [-2.18,2.18])for(const j of [.67,1.72])rod([i,j,0],[i,j,3.04],.041,iron);
    for(const H of [2.29,2.85])rod([-2.18,.67,H],[2.18,.67,H],.03,iron);
    for(const i of [-1,1])rod([2.18*i,.67,0],[-2.18*i,.67,1.71],.026,iron);
    const z=2.84+1.32*stroke,w=k+Number(h>=.5);
    if(w)box(-2+.25*w,2.108,3.5,.50*w,.013,1.38,'#f0d5a3');
    if(h<.5&&stroke>.001)box(x,2.108,2.81+stroke*.66,.5,.013,1.32*stroke,'#f0d5a3');
    rod(p(.29,-.055,.99+.32*stroke),[x,2.04,z],.024,steel);rod([x-.23,2.04,z],[x+.23,2.04,z],.076,'#f3d9a5');
    break;
   }
   case 76:case 81:{ // Collect a load, transfer it and set it on the stack.
    const cargo=id===81;
    if(cargo)lorry();
    const start=cargo?.995:-2.48,end=cargo?2.56:2.42,y=cargo?.82:0;
    const grab=f(.07,.17),put=f(.73,.86),x=mix(start,end,f(.26,.71)),a=P*(1-f(.16,.26)),crouch=(cargo?.15:.86)*(1-grab)+.83*put;
    const lift=1.05-crouch*.746;
    const p=work(x,y,a,{crouch,...carry(.40,cargo?.19:.25,lift),...moving(speed(end-start,.26,.71)),helmet:true});
    const A=u<.07?[start-.40,y,cargo?.98:.41]:u>.86?[end+.4,y,.43]:p(.40,0,lift);
    if(cargo){
     carton(...A,a);carton(-.26,.57,.98);carton(-.28,1.11,.98);
    }else{
     box(...A,.29,1.78,.15,wood,a);box(...A.slice(0,2),A[2]+.139,.27,1.72,.12,'#d09d5e',a);
     box(start-.4,y,.16,.56,2.01,.32,wood);
    }
    for(const side of [-1,1])box(end+.4,y+side*.21,.13,.63,.15,.26,wood);
    break;
   }
   case 77:{ // Jackhammer with sprung handles, bit, supply hose and broken stone.
    const amp=windowAt(.10,.86)*(.53+.47*cos(t*1.7)),vib=amp*.023*sin(t*38),x=-1.45+2.9*f(.09,.92);
    const p=work(x,.08,-Q,{helmet:true,crouch:.25+.14*amp,...carry(.39,.20,.9+vib),...moving(speed(2.9,.09,.92))});
    rod(p(.39,-.26,.9+vib),p(.39,.26,.9+vib),.036,iron);
    rod(p(.39,0,.22+vib),p(.39,0,.895+vib),.094,yellow);rod(p(.39,0,.26+vib),p(.39,0,.024+vib),.031,black);
    box(x,-.31,.74+vib,.27,.23,.19,iron);
    rod(p(.39,.08,.72),[x+.39,.11,.03],.021,black);rod([x+.39,.11,.03],[2.51,.82,.04],.021,black);
    box(2.93,.82,.26,.92,.59,.44,yellow);
    if(detail)for(let j=0;j<17;j++)box(-1.44+j*.17,-.31+.13*sin(j*13),.026,.147,.162,.047,x>-1.44+j*.17?iron:steel,sin(j*9)*.25);
    for(let j=0;j<5&&amp>.1;j++){const r=(t*4+j*.23)%1;ball(x+.21*sin(38*j)*r,-.29-.22*r,.045+amp*.49*r*(1-r),.032,.035,.033,steel);}
    break;
   }
   case 78:{ // Pavers move from the pallet to individual courses.
    const k=min(14,floor(u*15)),h=15*u-k;
    const brick=i=>[-.72+.36*(floor(i/5)%2?4-i%5:i%5),-.95+.21*floor(i/5)];
    const [xx,yy]=brick(k),[nextX,nextY]=brick(min(14,k+1)),step=smooth(.768,1,h);
    const grab=smooth(.09,.5,h),returning=smooth(.56,.79,h),a=-Q+1.48*(1-grab+returning);
    const handZ=.258+.147*sin(P*grab)+.075*(1-grab);
    const p=work(mix(xx,nextX,step),mix(yy,nextY,step)+.405,a,{crouch:1-.12*sin(P*grab),...carry(.388,.117,handZ),...moving(speed(Math.hypot(nextX-xx,nextY-yy),(k+.768)/15,(k+1)/15))});
    if(draw){
     const resting=p(.388,0,handZ);
     if(k<14)box(1.48,-.26,.15,.68,.83,.30,'#907d72');
     for(let j=0;j<k;j++)box(...brick(j),.046,.351,.202,.091,j%3?'#95877d':'#b69b87');
     // The final hand release and the paver settling are distinct motions.
     const fall=smooth(.456,.52,h);
     if(fall<1)box(mix(resting[0],xx,fall),mix(resting[1],yy,fall),mix(handZ,.046,fall),.2,.35,.092,'#b69b87',a);
     else box(xx,yy,.046,.35,.20,.09,'#b69b87');
    }
    break;
   }
   case 79:{ // Alternating traffic under the marshal's paddle.
    const pass=f(.18,.28)-f(.66,.78),a=-Q-1.08+2.16*pass,wave=pass*.17*sin(t*3.4);
    const p=work(0,-.43,a,{helmet:true,look:.7*sin(t*.92),left:[.32,-.22,1.49-.38*pass],right:[.35,.31,1.39+wave]});
    rod(p(.32,-.22,1.49-.38*pass),p(.32,-.22,1.94-.38*pass),.025,wood);
    rod(p(.28,-.22,1.94-.38*pass),p(.36,-.22,1.94-.38*pass),.158,white);
    rod(p(.274,-.22,1.94-.38*pass),p(.366,-.22,1.94-.38*pass),.13,pass>.6?'#39805a':red);
    for(const x of [-2.3,2.3]){
     box(x,-.68,.033,.34,.34,.066,black);
     for(let i=0;i<4;i++)rod([x,-.68,.055+i*.11],[x,-.68,.165+i*.11],.133-i*.027,i===2?white:orange);
    }
    break;
   }
   case 80:{ // Scissor lift: four crossed arms meet at each pin.
    const raised=f(.05,.30)-f(.69,.94),H=.67+2.12*raised;
    const fix=windowAt(.30,.69),twist=sin(t*4.2)*.042*fix;
    s.solid('lift',-.23,.02,2.17,1.13,1.05);
    box(-.23,.02,.28,2.17,1.13,.38,yellow);
    for(const x of [-.94,.48])for(const y of [-.53,.57])wheel(x,y,.22,.22,.15);
    const span=.5*Math.sqrt(1.76**2-((H-.53)/2)**2);
    for(const y of [-.361,.401])for(const side of [-1,1])for(let j=0;j<2;j++)
     rod([-.23+span*side,y+.03*side,.49+j*(H-.49)*.5],[-.23-span*side,y+.03*side,.49+(j+1)*(H-.49)*.5],.051,iron);
    box(-.23,.02,H-.05,2.06,1.13,.1,orange);
    for(const y of [-.525,.565]){
     for(const x of [-1.23,.77])rod([x,y,H],[x,y,H+1.02],.031,orange);
     rod([-1.23,y,H+1.02],[.77,y,H+1.02],.032,orange);
    }
    for(const x of [-1.23,.77])rod([x,-.525,H+1.02],[x,.565,H+1.02],.03,orange);
    s.solid('pole',1.41,.01,.15,.15,4.72);
    rod([1.41,.01,0],[1.41,.01,4.72],.071,iron);rod([1.41,.01,4.72],[.43,.01,4.72],.055,iron);
    box(.53,.01,4.648,.53,.32,.13,steel);ball(.53,.01,4.564,.21,.146,.072,u>.634?'#fff2bc':'#9ea5a3');
    const p=work(.22,.02,0,{z:H,helmet:true,left:[.25,-.1,1.02+fix*.71],right:[.35,.10,1.05+fix*.55+twist]});
    rod(p(.35,.1,1.05+fix*.55+twist),p(.32,.1,1.23+fix*.50),.025,red);
    break;
   }
   case 82:case 87:case 88:case 89:{ // Closed route with tangent bends at each end.
    const training=id===89,cycle=training||id===82,skate=id===87;
    const R=1.32,L=2.24,lap=4*L+T*R,loops=max(1,Math.round(duration*(training?1.05:cycle?2.47:1.70)/lap));
    // Start slowly, coast at constant speed and brake at the end.
    const ramp=.072,run=(u<ramp?u*u/(2*ramp):u>1-ramp?1-ramp-(1-u)**2/(2*ramp):u-ramp*.5)/(1-ramp);
    const travel=run*loops*lap,v=loops*lap/(duration*(1-ramp))*min(1,u/ramp,(1-u)/ramp);
    let d=travel%lap,x,y,a,turn=false;
    if(d<2*L){x=d-L;y=-R;a=0;}
    else if(d<2*L+P*R){a=(d-2*L)/R;x=L+R*sin(a);y=-R*cos(a);turn=true;}
    else if(d<4*L+P*R){x=3*L+P*R-d;y=R;a=P;}
    else{a=P+(d-4*L-P*R)/R;x=-L+R*sin(a);y=-R*cos(a);turn=true;}
    if(cycle){
     if(training){
      const hand=windowAt(.1,.4)+windowAt(.7,.96),D=.59+.23*(1-hand);
      person(x-D*sin(a),y+D*cos(a),a,{role:'adult',family:true,...moving(v*(turn?1-D/R:1)),look:-.75,left:[.039,-.24-.197*hand,1.038]});
     }
     bicycle(x,y,a,v,-travel/((training?.77:1)*.34*3.375),training);
    }else{
     const hop=skate&&!turn?max(0,1-((abs(x)-.66)/.43)**2)*.133:0;
     const kick=max(0,sin(travel*2.91))*min(1,v),z=hop+.12;
     const rig=person(x,y,a,{role:'teen',z,helmet:true,crouch:.12+kick*.18,
      ...skate?{left:[.03,-.55,1.21+hop],right:[-.084,.53,1.1+hop]}:carry(.39,.19,.88),
      ankles:[[-.151-.15*kick,-.079,.074],[.149,.054,.074]]});
     [x,y]=rig(0,0);a=rig.angle;
     const p=at(x,y,0,a);
     box(x,y,z-.025,.76,.235,.055,skate?blue:red,a);
     for(const k of [-1,1]){
      const end=.30*k;
      if(skate){
       rod(p(end,-.13,hop+.048),p(end,.13,hop+.048),.016,steel);
       for(const j of [-1,1])rod(p(end,.084*j,hop+.048),p(end,.124*j,hop+.048),.048,black);
      }else rod(p(end,-.03,.075),p(end,.03,.075),.075,black);
     }
     if(!skate){
      rod(p(.31,0,.076),p(.39,0,z+.88),.021,steel);
      rod(p(.39,-.23,z+.88),p(.39,.23,z+.88),.022,black);
     }
    }
    break;
   }
   case 83:{ // Squeegee clears individual bands of the window.
    s.solid('shop',0,1.43,3.64,.17,2.62);
    box(0,1.445,1.3,3.58,.13,2.62,'#52727e');
    for(const z of [.12,.53,2.55])box(0,1.357,z,3.64,.088,.07,iron);
    for(const x of [-1.77,0,1.77])box(x,1.36,1.32,.066,.083,2.49,iron);
    const k=min(7,floor(u*8)),h=u*8-k,x=-1.54+.44*(k+smooth(.75,.99,h));
    const r=smooth(.16,.71,h)-smooth(.73,.98,h),z=2.11-r*1.49;
    const p=work(x,.78,Q,{color:blue,reflective:false,crouch:.72*r,...moving(speed(.44,(k+.75)/8,(k+.99)/8)),right:[.405,.045,1.67-1.03*r]});
    rod(p(.405,.045,1.67-1.03*r),[x,1.308,z],.02,steel);
    box(x,1.306,z,.44,.05,.057,black);
    for(let j=k;j<8;j++){
     const size=j>k?1.5:1.50*(1-smooth(.16,.71,h));
     if(size>.01)box(-1.54+.44*j,1.352,.60+size*.5,.414,.012,size,'#acc5ce');
    }
    rod([-2.21,.57,.02],[-2.21,.57,.31],.16,blue);
    if(detail&&h>.14&&h<.71)for(let j=0;j<4;j++)ball(x-.18+.11*j,1.3,z-.16*((t*3+j*.235)%1),.017,.019,.038,'#d4edf3');
    break;
   }
   case 84:{ // Carry a café table, lower it, then draw out the chair.
    const progress=f(.06,.38),set=f(.39,.5),X=-2.92+4.68*progress,q=1.07-.32*set;
    const drawChair=f(.742,.87),turn=Q*f(.52,.64);
    const x=X-.46-.34*f(.52,.69),y=.82-1.15*f(.5,.68)-.69*drawChair;
    person(x,y,turn,{role:'adult',crouch:.33*set+.105*drawChair,...moving(speed(4.68,.06,.38)+speed(1.15,.5,.68)+speed(.69,.742,.87)),
      ...u<.50?carry(.44,.265,q-.02):u>.665&&u<.906?carry(.32,.16,.85):{}});
    rod([X,.82,q-.72],[X,.82,q],.034,iron);
    box(X,.82,q-.718,.56,.46,.05,iron);box(X,.82,q,.90,.82,.075,wood);
    const b=.14-drawChair*.69;
    for(const dx of [-.17,.17])for(const dy of [-.15,.15])rod([.96+dx,b+dy,.015],[.96+dx,b+dy,dy<0?.86:.42],.02,iron);
    box(.96,b,.45,.43,.36,.054,wood);box(.96,b-.162,.81,.42,.056,.16,wood);
    break;
   }
   case 85:{ // Walk around a parked car and issue a slip at the windscreen.
    car(-.31,.38,0,'125p','#777c69');
    const q=f(.03,.25),r=f(.76,.96),x=-3.22+3.85*q+2.75*r,a=Q*windowAt(.19,.82,.067);
    const note=windowAt(.30,.60),reach=windowAt(.59,.72);
    const p=work(x,-.98,a,{officer:true,reflective:false,...moving(speed(3.85,.03,.25)+speed(2.75,.76,.96)),look:.51*sin(t*1.67)*note,bend:reach*.47,
      left:[.32,-.072,1.15],right:[.34+.205*reach,.074+.03*sin(t*8)*note,1.20+.136*reach]});
    box(...p(.32,-.072,1.16),.2,.255,.029,iron,a);
    box(...p(.32,-.072,1.18),.19,.233,.012,white,a);
    rod(p(.34+.205*reach,.074,1.18+.136*reach),p(.28+.28*reach,.06,1.29+.128*reach),.012,black);
    if(u>.657)box(.69,-.17,1.161,.10,.146,.017,white);
    break;
   }
   case 86:{ // Passing the ball with short chases after each rebound.
    const legs=2*max(1,Math.round(duration/5.4)),r=u*legs,k=min(legs-1,floor(r)),h=r-k;
    const sign=k%2?1:-1,flight=min(1,h/.66),y=.63*sin(k*1.26),Y=.63*sin((k+1)*1.26);
    for(const j of [-1,1]){
     const start=j===sign?y:.63*sin((k-1)*1.26),end=j===sign?y:Y;
     const d=smooth(.02,.70,h),press=j===sign?windowAt(0,.40,.14):windowAt(.56,1,.16);
     const kick=.24*press,ankles=press>.04?[[0,-.089,.074],[kick,.074,.084+.072*press]]:undefined;
     person(j*(2.72-.19*press),mix(start,end,d),j<0?0:P,{ankles,role:'child',child:true,color:j<0?red:blue,walking:press>.02||abs(end-start)>.04&&h<.70,v:press*1.1+.57*abs(end-start),crouch:.13*press});
    }
    const bx=sign*(2.37-4.74*flight),by=mix(y,Y,flight),bz=.124+.41*abs(sin(P*2*flight))*(1-flight);
    ball(bx,by,bz,.125,.125,.125,white);
    if(detail)for(let i=0;i<3;i++){const a=bx/.125+i*T/3;ball(bx+.095*cos(a),by-.07,bz+.095*sin(a),.031,.028,.031,black);}
    break;
   }
   case 90:{ // Fixed-length chains give the seat its pendulum arc.
    const L=1.68,theta=.73*sin(t*Math.sqrt(9.81/L))*windowAt(.015,.985,.16),x=L*sin(theta),z=2.17-L*cos(theta);
    for(const j of [-1,1])s.solid('swing'+j,0,j*.87,2.45,.10,2.17);
    for(const j of [-1,1])for(const k of [-1,1])rod([k*1.21,j*.87,.01],[0,j*.83,2.17],.044,red);
    rod([0,-.95,2.17],[0,.95,2.17],.056,blue);
    for(const j of [-1,1])rod([0,j*.227,2.17],[x,j*.227,z],.017,iron);
    box(x,0,z,.39,.53,.067,wood);
    person(x,0,0,{role:'child',child:true,playing:'swing',seated:true,z,left:[-.42*Math.tan(theta),-.227,.42],right:[-.42*Math.tan(theta),.227,.42]});
    break;
   }
   case 91:{ // Ballistic flight and a flexible bed during compression.
    s.solid('trampoline',0,0,2.5,2.5,.71);
    const r=(t*.98)%1,v=windowAt(0,1,.14),flight=min(1,r/.78),dip=.16*v*max(0,sin((r-.78)/.22*P))*(r>.78);
    const rise=.75*v*4*flight*(1-flight),h=.71;
    person(0,0,0,{role:'child',child:true,z:h-dip+rise,crouch:dip*2.5,left:[.064,-.33,.77+rise*.34],right:[.064,.33,.77+rise*.34]});
    if(draw){
     const N=detail?14:8,pt=(i,R,z)=>[cos(i*T/N)*R,sin(i*T/N)*R,z];
     for(let j=0;j<N;j++){
      rod(pt(j,1.31,h),pt(j+1,1.31,h),.059,blue);
      quad(pt(j,.31,h-dip),pt(j+1,.31,h-dip),pt(j+1,1.31,h),pt(j,1.31,h),black);
      if(!(j%3))rod(pt(j,1.27,0),pt(j,1.27,h),.035,steel);
     }
     box(0,0,h-dip-.018,.64,.64,.03,black);
    }
    break;
   }
   case 92:{ // Hopscotch chalk remains on the paving as each square closes.
    const r=u*7,i=min(6,floor(r)),h=r-i,x=-1.48+i*.49;
    const X=x+.49*smooth(.81,1,h),pens=['#f2d05a','#eae7ce','#9fdede','#ec928b'];
    const pt=(k,j)=>[-1.48+.49*k+(j===1||j===2?.216:-.216),j===2||j===3?.216:-.216,.018];
    const current=min(4,h/.81*4),part=min(3,floor(current)),tip=pt(i,part).map((v,k)=>mix(v,pt(i,part+1)[k],current-part));
    const drawStroke=1-smooth(.80,.95,h),lift=sin(P*smooth(.81,.99,h));
    const grip=[.30+(.052+tip[1]*.38)*drawStroke,mix(.09,max(.008,min(.24,X-tip[0])),drawStroke),.17+.35*lift];
    const p=person(X,-.452,Q,{role:'child',child:true,crouch:1-.21*lift,right:grip,...moving(speed(.49,(i+.81)/7,(i+1)/7))});
    if(draw){
     for(let k=0;k<=i;k++)for(let j=0;j<(k<i?4:current);j++)rod(pt(k,j),k===i&&j===part?tip:pt(k,j+1),.018,pens[k%4]);
     const hand=p(...grip),fade=smooth(.81,.9,h);
     rod(hand,tip.map((v,k)=>mix(v,hand[k]+(k===2?-.091:0),fade)),.018,pens[i%4]);
    }
    break;
   }
   case 93:{ // Pay out the line, drift with the wind, then reel the kite in.
    const height=f(.04,.29)-f(.74,.97),x=-2.84+1.7*height,wind=sin(t*1.17+seed%11);
    const p=person(x,0,0,{role:'child',child:true,...moving(speed(1.7,.04,.29)+speed(1.7,.74,.97)),left:[.26,-.089,.85],right:[.237,.094,.97+height*.16]});
    const grip=p(.237,.094,.97+height*.16),X=x+.67+2.44*height+.35*height*wind,Y=.78*height*sin(t*1.49),H=.95+height*(3.65+.38*wind);
    const k=at(X,Y,H,.29*wind),mid=[(grip[0]+X)*.5,Y*.5,(H+grip[2])*.5-.14*height];
    rod(grip,mid,.008,white);rod(mid,[X,Y,H],.008,white);
    const l=k(-.48,0,.04),r=k(.48,0,.04),top=k(-.14*wind,0,.49),bottom=k(.14*wind,0,-.65);
    quad(l,top,r,[X,Y,H],yellow);quad(l,[X,Y,H],r,bottom,red);rod(l,r,.012,wood);
    let b=bottom;
    for(let j=1;j<=7;j++){
     const v=k(.13*sin(t*2-j*.9)+.109*j,0,-.65-.15*j);
     v[2]=max(.028,v[2]);rod(b,v,.022,j%2?yellow:red);b=v;
    }
    break;
   }
   case 94:{ // Throw, chase, catch, turn and retrieve.
    const loops=max(2,Math.round(duration/9)),r=u*loops,k=min(floor(r),loops-1),h=r-k;
    const launch=smooth(.043,.154,h),catchBall=smooth(.84,.94,h),out=smooth(.15,.45,h),back=smooth(.51,.84,h);
    const crouch=1-smooth(.00,.072,h)+smooth(.77,.88,h),a=P*(smooth(.45,.52,h)-smooth(.96,1,h));
    const grip=[.34+.14*launch,.18,1.02-.54*crouch+.42*sin(P*launch)];
    const p=person(-2.61,0,0,{role:'adult',hasDog:true,crouch,right:grip,left:[.36,-.08,1.05-.54*crouch]});
    const dx=-1.65+4.24*(out-back),dy=.17+.16*sin(P*out)-.24*sin(P*back);
    person(dx,dy,a,{dog:true,...moving((speed(4.24,(k+.15)/loops,(k+.45)/loops)+speed(4.24,(k+.51)/loops,(k+.84)/loops))),look:.15*sin(t*2.1)});
    const hand=p(...grip),mouth=[dx+.46*cos(a),dy+.46*sin(a),.46+.022*cos(t*5)],q=min(1,max(0,(h-.154)/.296));
    const pos=h<.154?hand:h<.45?[mix(-2.13,3.05,q),.18,1.02-.56*q+4*1.13*q*(1-q)]:mouth.map((v,i)=>mix(v,hand[i],catchBall));
    ball(...pos,.081,.081,.081,'#e4bc38');
    break;
   }
   case 95:{ // Bank is at y = -2. The bobber drifts and dips before retrieval.
    const cast=f(.064,.102),retrieve=f(.73,.86),bite=windowAt(.62,.75)*max(0,sin(t*6.4));
    const pitch=1.92-1.58*cast+.037*sin(t*2.4)+.92*retrieve;
    const p=person(0,-.81,-Q,{role:'adult',seated:true,left:[.34,-.097,.81],right:[.39,.037,.94+.06*bite]});
    const grip=p(.39,.037,.94+.06*bite),tip=p(.39+1.68*cos(pitch),.037,.94+1.68*sin(pitch)+.06*bite);
    rod(grip,tip,.028,black);rod(p(.26,-.04,.68),grip,.037,iron);
    const fly=f(.076,.140)-retrieve,bob=p(.53+2.58*fly,.10+.17*sin(t*.54),.27*(1-fly)+.084-.071*bite+5.31*fly*(1-fly));
    rod(tip,bob,.011,steel);ball(...bob,.042,.042,.072,red);
    box(0,-.81,.35,.48,.45,.082,wood);
    for(const x of [-.18,.18])for(const y of [-.96,-.66])rod([x,y,0],[x,y,.34],.023,iron);
    rod([.53,-.81,0],[.53,-.81,.33],.162,blue);
    if(detail&&bite>.3)for(let j=0;j<9;j++){
     const wave=i=>[bob[0]+cos(i*T/9)*.32*bite,bob[1]+sin(i*T/9)*.32*bite,.023];
     rod(wave(j),wave(j+1),.009,'#a0cad8');
    }
    break;
   }
   case 97:{ // Sweep roof snow off the near side in successive strips.
    car(0,.48,0,'125p','#9d5145');
    const k=min(7,floor(u*8)),h=u*8-k,x=-1.03+.225*(k+smooth(.79,.99,h)),q=smooth(.06,.62,h)-smooth(.69,.98,h);
    const p=person(x,-.79,Q,{role:'adult',outfit:5,...moving(speed(.225,(k+.79)/8,(k+1)/8)),bend:.23*(1-q),left:[.44,-.024,1.52-.14*q],right:[.20,.11,1.32-.18*q]});
    const Y=1.02-1.23*q,z=1.49-max(0,q-.79)*.62;
    rod(p(.20,.11,1.32-.18*q),[x,Y,z+.073],.023,wood);box(x,Y,z,.295,.083,.126,blue);
    for(let i=0;i<8;i++){
     const w=i<k?0:i===k?smooth(.06,.62,h):0,l=1.17*(1-w),X=-1.03+.225*i;
     if(i>=k&&l>.015)box(X,.45-.586*w,1.464,.223,l,.088,snow);
     if(i<k||i===k&&h>.56)ball(X,-.426,.086,.225,.15,.125,snow);
    }
    if(detail&&h>.39&&h<.79)for(let i=0;i<7;i++){
     const v=smooth(.39+.014*i,.69+.014*i,h);
     ball(x+.115*sin(i*11),-.14-.43*v,1.43-1.33*v*v,.038,.043,.039,snow);
    }
    break;
   }
   case 98:{ // Roll a snowball in, build the torso and lift the head.
    const roll=f(.03,.34),lift=f(.38,.56),X=mix(-2.61,-1.104,roll)+.60*f(.47,.56),crown=f(.69,.88);
    const stop=windowAt(.34,.6),headH=.225+.91*crown;
    const parent=person(X,0,0,{role:'adult',family:true,outfit:5,...moving(speed(1.506,.03,.34)+speed(.60,.47,.56)),crouch:.95*(1-lift),
     ...u<.61?carry(.40,.157,.31+.65*lift):{right:[.385,.1,1.05+.20*windowAt(.86,.96)]},look:stop*.28});
    const child=person(1.00-.392*f(.806,.88),.035,P,{role:'child',child:true,crouch:1-crown,...moving(speed(.392,.806,.88)),
     left:[.30,-.14,headH],right:[.30,.14,headH]});
    ball(0,0,.344,.419,.419,.40,snow);
    const z=parent(.41,.0,.19+.074*roll),body=[mix(z[0],0,smooth(.68,1,lift)),0,mix(z[2],.879,lift)+.286*sin(P*lift)];
    ball(...body,.22+.087*roll,.22+.087*roll,.22+.087*roll,snow);
    const from=child(.30,0,.18),place=smooth(.76,1,crown);
    ball(from[0]*(1-place),from[1]*(1-place),.18+1.135*crown+.131*sin(P*crown),.208,.208,.214,snow);
    if(place>.95){
     box(0,0,1.112,.41,.441,.064,red);
     rod([0,0,1.472],[0,0,1.65],.169,blue);
     for(const i of [-1,1])rod([0,i*.21,1.01],[0,i*.55,1.23],.021,wood);
    }
    break;
   }
   case 99:{ // Slide down, brake, dismount, then pull the sled uphill.
    const runs=max(2,Math.round(duration/13)),q=u*runs,h=q-min(runs-1,floor(q));
    const down=min(1,max(0,(h-.054)/.26)),slide=down*down*(3-2*down),up=smooth(.46,.902,h);
    const x=-2.74+5.48*(slide-up),surface=X=>.57-.148*X,z=surface(x);
    const step=smooth(.339,.421,h)-smooth(.913,.986,h),sit=step<.5;
    const a=P*(smooth(.346,.466,h)-smooth(.90,.991,h)),pull=smooth(.387,.46,h)-smooth(.887,.96,h);
    const sx=x-.67*pull,sy=-.51*step;
    const speedUp=5.48*6*((h-.46)/.442)*(1-(h-.46)/.442)*runs/(.442*duration);
    const p=person(sx,sy,a,{role:'child',child:true,z:surface(sx)+.19*(1-step),playing:sit?'swing':undefined,seated:sit,
      ...moving(h>.46&&h<.902?speedUp:0),right:sit?[.282,.12,.34]:undefined,left:sit?undefined:[-.085,-.19,.682],crouch:.55*sin(P*step)});
    for(const y of [-1.14,1.14])quad([-3.65,y,.01],[3.65,y,.01],[3.65,y,surface(3.65)],[-3.65,y,surface(-3.65)],'#c4d6e5');
    quad([-3.65,-1.14,surface(-3.65)],[3.65,-1.14,surface(3.65)],[3.65,1.14,surface(3.65)],[-3.65,1.14,surface(-3.65)],snow);
    for(const i of [-1,1]){
     const y=.17*i;
     rod([x-.47,y,z+.105],[x+.48,y,z-.046],.024,iron);
     rod([x+.48,y,z-.046],[x+.57,y,z+.064],.024,iron);
     for(const k of [-1,1])rod([x+.29*k,y,z+.036-.042*k],[x+.29*k,y,z+.196-.042*k],.025,wood);
    }
    quad([x-.41,-.19,z+.251],[x+.41,-.19,z+.131],[x+.41,.19,z+.131],[x-.41,.19,z+.251],wood);
    rod([x+.42-.84*pull,0,z+.178],sit?p(.282,.12,.34):p(-.085,-.19,.682),.015,red);
    break;
   }
   case 100:{ // Clip the strand to the eave and plug it in after descending.
    const climb=f(.07,.24)-f(.715,.9),reach=windowAt(.216,.759,.064),x=-.51+.93*f(.255,.682),Z=1.602*climb;
    for(const i of [-1,1])rod([i*.77,.24,0],[i*.77,1.14,3.22],.042,wood);
    for(let j=1;j<=11;j++)rod([-.77,.24+j*.075,.267*j],[.77,.24+j*.075,.267*j],.029,wood);
    box(0,1.48,3.21,4.12,.21,.154,wood);
    // Porch columns support the beam and the plug, even away from the facade.
    for(const j of [-1,1])s.solid('col'+j,1.86*j,1.56,.14,.14,3.14);
    for(const j of [-1,1])box(1.86*j,1.56,1.568,.139,.139,3.136,wood);
    box(0,1.84,3.31,4.12,.90,.087,iron);
    const v=speed(1.602,.07,.24)+speed(1.602,.715,.9)+speed(.93,.255,.682);
    const p=person(x,.17+Z*.279,Q,{role:'adult',outfit:5,z:Z,...moving(v),bend:.17*reach,left:[.29,-.18,1.04+.53*reach],right:[.43,.19,1.25+.325*reach]});
    const edge=-.92+1.84*f(.24,.70),light=u>.946;
    let last=[-.91,1.34,3.137];
    for(let j=0;j<=10;j++){
     const X=-.91+.182*j;if(X>edge)break;
     const b=[X,1.34,3.115-.21*sin(P*j/10)];
     rod(last,b,.014,black);
     rod([X,1.34,b[2]-.084],[X,1.34,b[2]-.007],.042,light?['#ffee88','#fa6759','#9bffc1'][j%3]:'#955c45');
     last=b;
    }
    if(u<.72)rod(last,p(.43,.19,1.25+.325*reach),.013,black);
    rod([-.91,1.34,3.11],[-1.86,1.48,3.11],.013,iron);rod([-1.86,1.48,3.11],[-1.86,1.46,.34],.013,iron);
    box(-1.86,1.42,.28,.12,.13,.22,iron);
    break;
   }
  }
 }
// Place a lane outside roads, static parking, building volumes and bus bays.
// Cache the local catchment, never a global scan of the address registry.
function placesNear(E,x,y,r=90){
 // The grid returns shared streets in a different order at a cell edge.
 // The first accepted address reserves space for its whole activity, so
 // resolve competing plots by the world's stable IDs on every cache fill.
 const byId=(a,b)=>a.id-b.id;
 const result=[],venues=E.urbanSitesNear(x,y,r+28).sort(byId),roads=E.roadsNear(x,y,r+30).sort(byId),stops=E.busStopsNear(x,y,r+14).sort(byId),
 boxes=venues.flatMap(s=>s.buildings||[]).concat(E.settlementDetailsNear(x,y,r+14)),parked=E.parkedNear(x,y,r+12);
 // Reserve the complete forecourts at plot selection time, including
 // a garage activity's parked car and the mechanic operating beside it.
 const shops=(globalThis.drivingPaint?.shops(E)||[]).map(s=>s.clearance)
  .filter(b=>b&&Math.abs(b.x-x)<r+30&&Math.abs(b.y-y)<r+30);
 const near=(X,Y)=>Math.abs(X-x)<r&&Math.abs(Y-y)<r;
 function add(key,kind,X,Y,a,extra={}){
  if(kind==='garage'&&E.homeAccessLocation(X,Y,a,4.2))return false;
  if(!near(X,Y)||result.some(q=>Math.hypot(q.x-X,q.y-Y)<(q.kind==='walk'&&kind==='walk'?12:10)))return false;
  const ca=Math.cos(a),sa=Math.sin(a),narrow=kind==='walk',station=kind==='stop',wide=narrow?5:4.1,deep=narrow?1.16:2.56;
  if(shops.some(b=>E.npcContact({x:X,y:Y,a,length:wide*2,width:deep*2},b)))return false;
  if(!station){
   const bw=wide*Math.abs(ca)+deep*Math.abs(sa),bh=wide*Math.abs(sa)+deep*Math.abs(ca);
   if(boxes.some(b=>X+bw>b.x&&Y+bh>b.y&&X-bw<b.x+b.w&&Y-bh<b.y+b.h))return false;
   if(parked.some(p=>Math.abs(p.x-X)<bw+2.4&&Math.abs(p.y-Y)<bh+2.4))return false;
   for(const road of roads){
    const point=E.projection(road,X,Y);
    if(point.dist>road.width*.5+6.3)continue;
    const gap=Math.abs(road.dx*sa-road.dy*ca)*wide+Math.abs(road.dx*ca+road.dy*sa)*deep;
    if(point.dist<road.width*.5+.24+gap)return false;
   }
   if(kind!=='shore'&&['boundary','water'].includes(E.landAt(X,Y)))return false;
  }
  result.push({key,x:X,y:Y,a,kind,seed:hash('street:'+key),...extra});return true;
 }
 for(const stop of stops){const geo=E.busStopGeometry(stop);add('stop'+stop.id,'stop',geo.shelter.x,geo.shelter.y,geo.heading,{stop});}
 for(const st of E.stations)if(near(st.x,st.y))for(const dir of [-1,1]){
  if(add('cpn'+st.id,'station',st.x+dir*13,st.y+9,dir<0?PI:0))break;
 }
 for(const b of E.beachResorts)for(const du of [-42,34]){
  const u=b.u+du,p=E.coastPoint(b.side,u,E.coastDepth(b.side,u).water+2.04);
  if(near(p.x,p.y))add('beach'+b.id+'-'+du,'shore',p.x,p.y,({north:0,east:PI/2,south:PI,west:-PI/2})[b.side]);
 }
 // Streets use a metre grid anchored at the first node, so a stationary
 // spectator and another driver approaching from behind see the same cast.
 const candidates=[];
 for(const r0 of roads){
  if(r0.motorway||r0.ramp||r0.expressway||r0.feature?.roundabout||r0.feature?.homeDrive||r0.len<28)continue;
  const projection=E.projection(r0,x,y);
  if(projection.dist>r+18)continue;
  const urban=r0.urban||r0.feature?.village||r0.feature?.homeStreet||r0.feature?.siteAisle;
  if(!urban&&r0.width>10)continue;
  const interval=urban?23:48;
  for(let j=Math.max(0,Math.floor((projection.u-r-16)/interval));;j++){
   const d=15+j*interval;if(d>r0.len-12||d>projection.u+r+16)break;
   const seed=hash(r0.id+'/'+j),side=(seed&1)?1:-1;
   for(const offset of [0,1]){
    const dir=offset?-side:side,angle=r0.a+(dir<0?PI:0);
    const cx=r0.A.x+d*r0.dx,cy=r0.A.y+d*r0.dy;
    if(!near(cx,cy))continue;
    const at=dist=>({x:cx-r0.dy*dir*(r0.width*.5+dist),y:cy+r0.dx*dir*(r0.width*.5+dist)});
    const zone=at(8.4),v=venues.find(s=>zone.x>=s.x-3&&zone.x<s.x+s.w+3&&zone.y>=s.y-3&&zone.y<s.y+s.h+3);
    const k=v?.kind,isHome=['home','village','farmstead','estate','panel-estate'].includes(k)||r0.feature?.homeStreet;
    if(!urban&&!isHome&&!r0.feature?.sidewalk)continue;
    const label='r'+r0.id+'-'+j+'-'+dir;
    const kind=isHome?['home','garage','home','play'][seed%4]:['retail','market','mall','centre','community','dealer'].includes(k)?'shop':k==='playground'||k==='school'?'play':k==='warehouse'||k==='salvage'?'work':'walk';
    const w=at(2.14);
    if(offset===0||kind==='walk'&&seed%4===0)candidates.push({key:label,kind:'walk',x:w.x,y:w.y,a:angle});
    if(kind!=='walk'&&(offset===1||seed%3===0))candidates.push({key:label+'-yard',kind,x:zone.x,y:zone.y,a:angle});
   }
  }
 }
 for(const site of venues){
  const tag=site.kind;
  if(['home','farmstead','village','estate','panel-estate','retail','mall','school','market','centre','warehouse','playground'].includes(tag)){
   for(const b of site.buildings){
    const X=b.x+b.w/2,Y=b.y+b.h/2;
    if(Math.abs(X-x)>r+b.w/2+12||Math.abs(Y-y)>r+b.h/2+12)continue;
    const loc=roads.reduce((v,r0)=>{if(r0.motorway||r0.feature?.homeDrive)return v;const d=E.projection(r0,X,Y).dist;return d<v.d?{d,r:r0}:v;},{d:Infinity});
    if(!loc.r)continue;
    const f=loc.r,dx=X-f.A.x,dy=Y-f.A.y,side=(dy*f.dx-dx*f.dy)>0?1:-1,
      nx=Math.abs(f.dy)>.707?-Math.sign(f.dy)*side:0,ny=nx?0:Math.sign(f.dx)*side,
      a=Math.atan2(-nx,ny),d=(nx?b.w:b.h)/2+3.14;
    const key='b'+site.id+'-'+Math.round(X)+'-'+Math.round(Y);
    const kind=tag==='warehouse'?'work':['retail','mall','market','centre'].includes(tag)?'shop':['school','playground'].includes(tag)?'play':['home','home','garage','play','work'][hash(key)%5];
    const px=X-nx*d,py=Y-ny*d;
    // A garage car belongs alongside the entrance, including a trailer
    // swinging out behind it. Keep its activity ID at the same address.
    if(kind==='garage'&&E.homeAccessLocation(px,py,a,4.2)){
     const span=(nx?b.h:b.w)*.5-4.15;
     if(span<6.4)continue;
     const shift=Math.min(span,9.5);
     for(const side of [-1,1]){
      const gx=px+ny*shift*side,gy=py-nx*shift*side;
      if(E.homeAccessLocation(gx,gy,a,4.2)||E.footpathAt(gx,gy,2.6))continue;
      if(add(key,kind,gx,gy,a))break;
     }
    }else add(key,kind,px,py,a);
   }
  }
 }
 for(const q of candidates)add(q.key,q.kind,q.x,q.y,q.a);
 return result;
}
// Sweep a short ground step against oriented footprints, including thin rails.
// A hand or tool may reach over a fence. The torso cannot change sides simply
// because both sampled endpoints are clear.
function blockedWalk(x,y,X,Y,barriers){
 for(const b of barriers){
  const dx=x-b.x,dy=y-b.y,ux=X-x,uy=Y-y;
  if(b.r){
   const t=clamp(-(dx*ux+dy*uy)/(ux*ux+uy*uy||1));
   if((dx+ux*t)**2+(dy+uy*t)**2<b.r*b.r)return true;
   continue;
  }
  const f=dx*b.c+dy*b.s,l=dy*b.c-dx*b.s,v=ux*b.c+uy*b.s,w=uy*b.c-ux*b.s;
  let from=0,to=1;
  if(Math.abs(v)<1e-8){if(Math.abs(f)>=b.L)continue;}
  else{
   const m=-f/v,d=b.L/Math.abs(v);from=Math.max(0,m-d);to=Math.min(1,m+d);
   if(from>to)continue;
  }
  if(Math.abs(w)<1e-8){if(Math.abs(l)>=b.W)continue;}
  else{
   const m=-l/w,d=b.W/Math.abs(w);from=Math.max(from,m-d);to=Math.min(to,m+d);
   if(from>to)continue;
  }
  return true;
 }
 return false;
}
// Keep the original motion and animation cadence in free space. When an
// obstruction appears, sidestep along its edge, then walk back to the route
// at human speed. Never interpolate across a change of activity or identity.
function guideResident(E,p,prior,dt,bodies,occupied){
 if(p.inCar||(p.z||0)>.46)return p;
 const walls=[],x=p.x,y=p.y;
 const old=prior&&prior.residentId===p.residentId&&prior.daily===p.daily&&dt>=0&&dt<=.55&&!prior.inCar?prior:null;
 const X=old?.x??x,Y=old?.y??y;
 for(const b of bodies){
  if(b.site===p.scene&&b.seat&&!p.reaction)continue;
  const dx=b.x-x,dy=b.y-y,h=(b.length+b.width)/2+1.5;
  if(dx>h&&b.x-X>h||dx< -h&&b.x-X< -h||dy>h&&b.y-Y>h||dy< -h&&b.y-Y< -h)continue;
  const clearance=p.bags?.length?.51:b.dailyProp&&!b.motorType?.286:.365;
  walls.push({x:b.x,y:b.y,v:b.v||0,c:Math.cos(b.a),s:Math.sin(b.a),L:b.length*.5+clearance,W:b.width*.5+clearance});
 }
 for(const q of occupied){
  if((Math.abs(q.x-x)>3||Math.abs(q.y-y)>3)&&(Math.abs(q.x-X)>3||Math.abs(q.y-Y)>3))continue;
  const r=p.bags||q.bags?.80:p.dog||q.dog?.44:p.child||q.child?.51:p.daily===45&&p.scene===q.scene?.50:.59;
  walls.push({x:q.x,y:q.y,r});
 }
 const dx=x-X,dy=y-Y,d=Math.hypot(dx,dy),speed=p.jogging||p.riding||p.dog?Math.max(3.15,p.v||0):Math.max(1.48,Math.min(2.1,(p.v||0)*1.12));
 const distance=dt*speed;
 const blocked=blockedWalk(X,Y,x,y,walls);
 // Even an unobstructed animation reset must respect walking speed.
 if(!blocked&&(!old||d<=distance+.012))return p;
 if(old&&d<=distance+.012&&d<=.18&&!blockedWalk(x,y,x,y,walls)&&blockedWalk(X,Y,X,Y,walls))return p;
 const roadBlocked=(x,y)=>E.roadsNear(x,y,9).some(r=>E.projection(r,x,y).dist<r.width*.5+.16);
 const safe=(x,y)=>!roadBlocked(x,y)&&!['water','boundary'].includes(E.landAt(x,y));
 const position=(x,y,a,v)=>({...p,x,y,avoiding:true,walking:v>.05,v,a,walkDistance:(old?.walkDistance??p.walkDistance??0)+(old?Math.hypot(x-X,y-Y):0)});
 if(old&&!blockedWalk(X,Y,X,Y,walls)){
  // Keep a chosen corner until it is reached. A fresh left/right choice on
  // every frame would make the resident oscillate against a long bumper.
  const candidates=[];
  if(!blocked)candidates.push({x,y,cost:0});
  else{
   const propose=(u,v)=>{
    const length=Math.hypot(u-X,v-Y);
    if(length<.04||length>4.6||blockedWalk(X,Y,u,v,walls)||!safe(u,v))return;
    const goal=Math.hypot(u-x,v-y),turn=Math.abs(E.ang(Math.atan2(v-Y,u-X)-old.a));
    // If the next corner is blocked by another obstacle, wait rather
    // than pacing back and forth between two corners on this side.
    if(old.avoiding&&turn>2.62&&goal>=d-.18)return;
    candidates.push({x:u,y:v,cost:length+goal+.22*turn});
   };
   if(old.detour)propose(old.detour.x,old.detour.y);
   if(!candidates.length)for(const b of walls){
    if(!blockedWalk(X,Y,x,y,[b]))continue;
    if(Math.abs(b.v)>.8)break;
    if(b.r){
     const a=Math.atan2(dy,dx);
     for(const side of [-1,1])propose(b.x-side*Math.sin(a)*(b.r+.19),b.y+side*Math.cos(a)*(b.r+.19));
    }else{
     for(const q of [-1,1])for(const k of [-1,1]){
      const f=q*(b.L+.13),l=k*(b.W+.13);
      propose(b.x+f*b.c-l*b.s,b.y+f*b.s+l*b.c);
     }
    }
   }
   candidates.sort((a,b)=>a.cost-b.cost);
  }
  for(const q of candidates){
   const a=Math.atan2(q.y-Y,q.x-X),step=Math.min(distance,Math.hypot(q.x-X,q.y-Y));
   if(step<.001)continue;
   const u=X+Math.cos(a)*step,v=Y+Math.sin(a)*step;
   if(!safe(u,v))continue;
   const result=position(u,v,a,step/dt);
   if(blocked)result.detour=q;
   return result;
  }
  return position(X,Y,old.a,0);
 }
 // Only spawning or a moving obstruction can invalidate an existing stance.
 // Restore to the nearest free patch on the same side, never into traffic.
 const a=old?Math.atan2(Y-y,X-x):p.a;
 for(const r of [.08,.18,.30,.45,.62,.84,1.15,1.48,1.84,2.24,2.72,3.1])for(let j=0;j<16;j++){
  const dir=a+TAU*j/16,qx=X+r*Math.cos(dir),qy=Y+r*Math.sin(dir);
  if(!blockedWalk(qx,qy,qx,qy,walls)&&safe(qx,qy))return position(qx,qy,p.a,0);
 }
 return null;
}
function create(E,profile,withHabitat=false){
 const habitat=withHabitat&&root.DriveHabitat?.create(E);
 const poland=withHabitat&&polandSites(E);
 let cache=null,frame=null,events=null;
 const clips=new Map(),memory=new Map(),audio=[];
 // Reading parking or pedestrians must never call the towing/ambulance
 // planner: those solvers are themselves clients of the parking grid.
 let rescue=null,observed=null;
 function observe(g,responders){
  observed={g,responders,at:g.worldT};
  const ambulance=responders.find(o=>o.n.medical||o.n.service===1);
  rescue=ambulance?{g,p:ambulance.p}:null;
  if(events?.g===g&&ambulance)events.ambulance=ambulance.p;
 }
 function reset(g,now){
  cache=null;frame=null;clips.clear();memory.clear();audio.length=0;
  events={g,at:now,horn:-Infinity,brake:-Infinity,collision:-Infinity,v:Math.abs(g.v||0),wet:0,ambulance:null};
 }
 function tick(g,weather={}){
  const now=g.worldT??g.t??0;
  if(events?.g!==g||now<events.at-.01||now-events.at>10)reset(g,now);
  const dt=now-events.at,abs=Math.abs(g.v||0);
  if(dt>0&&dt<.4&&events.v>4&&(events.v-abs)/dt>5.4&&g.braking&&now-events.brake>1.25)events.brake=now;
  if(g.accident&&g.accident!==events.incident){events.collision=now;}
  events.incident=g.accident;events.at=now;events.v=abs;events.wet=weather.wet??events.wet;
  events.ambulance=rescue?.g===g?rescue.p:null;
  if(!events.ambulance){
   const ambulance=g.traffic?.find(n=>n.kind==='emergency'&&n.service===1);
   if(ambulance)events.ambulance=E.npcPoint(ambulance);
  }
  if(memory.size>400)for(const [id,e] of memory)if(now-e.last>5)memory.delete(id);
 }
 function horn(g){if(events?.g!==g)reset(g,g.worldT??g.t);events.horn=g.worldT??g.t;}
 function react(g,p){
  if(!events||p.inCar||p.falling||p.riding||p.officer||p.medic||p.player||p.work||p.seated||(p.z||0)>.23||p.id==null)return p;
  const now=g.worldT??g.t??events.at,dx=p.x-g.x,dy=p.y-g.y,d=Math.hypot(dx,dy),alert=events.ambulance;
  const memoryKey=p.daily?p.residentId+'-'+p.daily:p.id;
  let r=memory.get(memoryKey);
  if(d>37&&!r?.pose&&(!alert||Math.hypot(p.x-alert.x,p.y-alert.y)>23))return p;
  const h=hash(p.id);
  if(!r){r={last:now,bark:-Infinity,splash:-Infinity,start:-Infinity,run:-Infinity};memory.set(memoryKey,r);}
  if(now-r.last>.55){r.pose=null;r.stop=null;}
  r.last=now;
  const car=E.vehicle(g.index),c=Math.cos(g.a),s=Math.sin(g.a),f=(c*dx+s*dy)*Math.sign(g.v||1),l=Math.abs(c*dy-s*dx),speed=Math.abs(g.v||0);
  const family=p.family||p.child||p.role==='mother',pet=p.dog||p.hasDog||p.onFootpath&&/^(wood|garden)-walk-.*-0$/.test(p.id);
  if(pet&&speed>2&&d<10&&now-r.bark>7&&(h%3!==0||d<6)){
   r.bark=now;if(audio.length<4)audio.push({name:'bark',x:p.x,y:p.y,at:now});
  }
  const hazard=speed>1.3&&f>-.6&&f<car.length*.5+speed*.84+1.3&&l<car.width*.5+(family?1.65:1.05)&&!g.playerAvatar?.outside;
  if(hazard&&!p.crossing&&!p.entering&&now-r.run>2.75){
   const road=E.locate(p.x,p.y,p.a||0);
   let ux=-s,uy=c;
   if(road?.r){ux=-road.r.dy;uy=road.r.dx;}
   const sign=ux*dx+uy*dy>0?1:-1;
   for(const k of [1.9,1.25,.75]){
    const x=p.x+ux*sign*k,y=p.y+uy*sign*k;
    if(['water','boundary'].includes(E.landAt(x,y))||E.urbanSitesNear(x,y,2).some(b=>b.buildings.some(v=>x>=v.x-.4&&x<=v.x+v.w+.4&&y>=v.y-.4&&y<=v.y+v.h+.4))||
     E.roadsNear(x,y,9).some(q=>E.projection(q,x,y).dist<q.width/2+.24))continue;
    r.run=now;r.escape=[x,y];break;
   }
  }
  if(events.wet>.32&&speed>4.4&&Math.abs(f)<1.85&&l>car.width*.45&&l<car.width*.5+2.45&&now-r.splash>3.5)r.splash=now;
  const splash=now-r.splash,fright=now-events.brake,alarm=now-events.horn,escape=now-r.run,accident=now-events.collision;
  const siren=alert&&Math.hypot(alert.x-p.x,alert.y-p.y)<24;
  let out=p;
  function change(values){out={...out,...values};}
  function face(x,y){const a=Math.atan2(y-p.y,x-p.x);change({look:Math.min(1.25,Math.max(-1.25,E.ang(a-(p.a||0)))),lookA:a});}
  if(siren)face(alert.x,alert.y);
  if(d<26&&alarm>=0&&alarm<1.95){face(g.x,g.y);out.look*=smooth(0,.18,alarm)*(1-smooth(1.15,1.95,alarm));out.reaction='horn';}
  if(d<14&&fright>=0&&fright<.68&&!p.dog){
   face(g.x,g.y);change({reaction:'startle',z:(p.z||0)+.10*Math.sin(PI*clamp((fright-.08)/.47)),left:[.25,-.32,1.2],right:[.25,.32,1.2]});
  }
  if(splash>=0&&splash<2.9&&!p.dog){
   face(g.x,g.y);change({gesture:'protest',reaction:'splash',spray:splash,right:[.30,.35,1.35+.17*Math.sin(splash*10)]});
  }
  if(p.dog&&now-r.bark<.65)change({a:Math.atan2(-dy,-dx),barking:true});
  const staying=r.pose&&r.event===events.incident&&Math.hypot(r.pose.x-g.x,r.pose.y-g.y)<35;
  if(events.incident&&(d<26||staying)&&accident>.25+h%17*.055&&!p.dog&&!p.crossing&&!p.entering&&!p.child){
   const incident=events.incident,v=incident.victim||incident.wreck||g;
   if(!r.stop||r.event!==incident){r.stop=[p.x,p.y];r.event=incident;}
   const angle=Math.atan2(v.y-r.stop[1],v.x-r.stop[0]),style=h%5;
   change({reaction:'watch',witness:true,walking:false,x:r.stop[0],y:r.stop[1],a:angle,v:0});
   if(style===1||style===2){
    const recording=style===1;
    change({reaction:recording?'record':'call',phone:true,right:recording?[.39,.11,1.39]:[.064,.126,1.55],left:recording?[.38,-.08,1.34]:undefined});
   }else if(style===3&&incident.victim&&!siren&&accident<18){
    const d=Math.hypot(v.x-out.x,v.y-out.y),amount=Math.min(Math.max(0,d-1.08),Math.max(0,accident-1.25)*1.28);
    const x=out.x+Math.cos(angle)*amount,y=out.y+Math.sin(angle)*amount;
    const stop=d-amount<1.31;
    if(d<11&&!E.roadsNear(x,y,9).some(q=>E.projection(q,x,y).dist<q.width/2-.10)){
     change({reaction:'help',walking:!stop,x,y,v:stop?0:1.28,crouch:stop?.86:0,right:stop?[.52,.05,.48]:undefined});
    }
   }
  }
  if(escape>=0&&escape<2.65){
   const w=smooth(0,.67,escape)*(1-smooth(1.75,2.65,escape)),[x,y]=r.escape;
   change({reaction:'avoid',x:mix(p.x,x,w),y:mix(p.y,y,w),walking:true,v:2.7,jogging:true,a:Math.atan2(y-p.y,x-p.x)+(escape>1.75?PI:0),left:undefined,right:undefined});
  }
  // The underlying route keeps moving while a witness is stopped. Approach
  // the helper's target, yield to the ambulance and rejoin the route at
  // walking speed, including on the first frame after the incident ends.
  if(r.pose){
   const q=r.pose,dt=Math.max(0,now-q.at),dx=out.x-q.x,dy=out.y-q.y,dist=Math.hypot(dx,dy);
   const v=out.jogging?2.7:Math.max(1.48,Math.min(2.05,out.v||0)),step=v*dt;
   if(dist>step+.001){
    change({x:q.x+dx*step/dist,y:q.y+dy*step/dist,a:Math.atan2(dy,dx),walking:true,v,witness:true,crouch:0});
   }else if(!out.witness)r.pose=null;
  }
  if(out.witness)r.pose={x:out.x,y:out.y,at:now};
  return out;
 }
 function snapshot(g,weather){
  const now=g.worldT??g.t??0,focus=g.playerAvatar?.outside?g.playerAvatar:g;
  const x=Number.isFinite(focus.x)?focus.x:g.x,y=Number.isFinite(focus.y)?focus.y:g.y;
  if(frame&&frame.g===g&&frame.now===now&&frame.incident===g.accident&&frame.fixtureVersion===g.habitatRevision&&Math.abs(frame.x-x)+Math.abs(frame.y-y)<.35)return frame;
  tick(g,weather);
  if(!cache||Math.abs(x-cache.x)+Math.abs(y-cache.y)>18){
   cache={x,y,places:placesNear(E,x,y,98)};
  }
  const list=[],cars=[],motors=[],people=[],parts=[],positions=new Map(),occupied=[];
  const elapsed=frame?now-frame.now:Infinity;
  const continuous=elapsed>=0&&elapsed<=.55&&Math.hypot(frame.x-x,frame.y-y)<22;
  // This opt-out path never calls our own parking, recovery or scenery
  // callbacks. Emergency crews are read from the last observed render pass.
  const world=E.pedestrianSceneBodies(g,x,y,86,null,g,true);
  if(observed?.g===g&&Math.abs(observed.at-now)<.36)for(const {n,p} of observed.responders){
   if(p&&n&&Number.isFinite(p.a))world.push({...p,length:E.actorLength(n),width:E.actorWidth(n)});
  }
  if(g.playerAvatar?.outside&&Number.isFinite(g.playerAvatar.x)&&Number.isFinite(g.playerAvatar.y)){
   world.push({x:g.playerAvatar.x,y:g.playerAvatar.y,a:0,length:.56,width:.56});
  }
  // A closing bumper must be seen by the engine's contact sweep before a
  // walker is displaced by the car; emergency escapes remain speed limited.
  const moving=Math.abs(g.v)>.03&&!g.playerAvatar?.outside;
  const ownCount=E.vehicle(g.index).trailer?2:1;
  const currentWeather=weather?{...weather}:E.weatherAt(new Date(now*1000));
  const snow=E.winterAt?.(x,y,currentWeather,true).snow;
  if(snow>0)currentWeather.snow=snow;
  const district=habitat?habitat.frame(g,x,y,now,currentWeather,world):null;
  if(district){
   parts.push(...district.parts);world.push(...district.parts);
   for(const item of district.guests){
    item.people=item.people.map(p=>react(g,p));list.push(item);
   }
  }
  const bodies=world.slice();
  const clipJobs=new Map();
  if(poland)for(const place of poland.near(x,y,92)){
   const job=polandSchedule(place,now,currentWeather),prior=frame?.jobs.get(place.key);
   if(place.n===129&&job.active&&now-events.horn>=0&&now-events.horn<job.u*job.duration&&Math.hypot(x-place.x,y-place.y)<38)job.hornAge=now-events.horn;
   const fleet=hasFleet(place);
   if(fleet){
    // Advance only the time actually simulated. After yielding, resume
    // from the held pose instead of jumping to a later part of the loop.
    const time=now+place.seed%71+place.seed%123*.01;
    const dt=Math.max(0,Math.min(.25,elapsed));
    job.motionTime=prior?prior.job.motionTime+dt:time;
    const held=g.railStops?.['daily-'+place.key+'-fixture-rail'];
    job.railTime=held?.phase??(prior?prior.job.railTime+dt:time);
    job.railDir=(mod(job.railTime,place.n===144?26:13)<(place.n===144?13:6.5)?1:-1)*(place.n===145?-1:1);
   }
   let item=scene(place,job,false,false,profile);
   // A passing vehicle has priority over entering scenery. A blocked
   // animated object waits for the vehicle to leave its swept path.
   const intersects=(solids,skipCar=false)=>solids.some(s=>world.some((b,index)=>(!skipCar||index>=ownCount)&&b.occluderKind!=='fixture'&&b.occluderKind!=='building'&&
    Math.abs(s.x-b.x)<15&&Math.abs(s.y-b.y)<15&&E.npcContact(s,b)));
   if(fleet){
    // Never erase a vehicle just because its bumper is touching another
    // body. Hold only the affected motion, keeping the rest of the scene.
    if(prior){
     let held=false;
     for(const s of item.solids){
      if(!s.motorType||s.motorType==='train'&&g.railStops?.[s.id])continue;
      const old=prior.solids.find(b=>b.id===s.id);
      if(!old)continue;
      const pad=.18+Math.hypot(s.x-old.x,s.y-old.y);
      // The engine sweeps the locomotive against the player even when
      // the car is stopped. Keep the local yield rule for other actors.
      const skipCar=s.motorType==='train'&&!g.accident&&!g.playerAvatar?.outside&&!g.done;
      if(!intersects([{...s,length:s.length+pad,width:s.width+pad}],skipCar)&&!intersects([old],skipCar))continue;
      if(s.motorType==='train'){job.railTime=prior.job.railTime;job.railDir=prior.job.railDir;}
      else {job.motionTime=prior.job.motionTime;job.hornAge=prior.job.hornAge;}
      held=true;
     }
     if(held)item=scene(place,job,false,false,profile);
    }
    for(const b of item.solids)if(b.motorType==='train'){
     const old=continuous&&prior?.solids.find(o=>o.id===b.id);
     if(old&&elapsed>0){
      const dx=b.x-old.x,dy=b.y-old.y;
      if(Math.hypot(dx,dy)<.01+2.2*elapsed){
       b.v=(dx*Math.cos(b.a)+dy*Math.sin(b.a))/elapsed;
       b.railFrom={x:old.x,y:old.y,a:old.a,length:old.length,width:old.width,phase:old.phase};
      }
     }
    }else if(b.motorType&&b.model){
     const old=prior?.solids.find(o=>o.id===b.id);
     const speed=old&&elapsed>0?((b.x-old.x)*Math.cos(b.a)+(b.y-old.y)*Math.sin(b.a))/elapsed:0;
     motors.push({...b,v:speed,braking:Math.abs(speed)<.02&&place.motion==='stop'});
    }
   }else if(intersects(item.solids)){
    if(prior&&prior.job.index===job.index&&elapsed<.36&&!intersects(prior.solids))item=scene(place,prior.job,false,false,profile);
    else item=scene(place,{...job,active:false},false,false,profile);
   }
   item.distance=Math.hypot(x-place.x,y-place.y);
   item.people=item.people.map(p=>react(g,p));
   clipJobs.set(place.key,item);list.push(item);parts.push(...item.solids);bodies.push(...item.solids);
  }
  for(const place of cache.places){
   const distance=Math.hypot(x-place.x,y-place.y);if(distance>76)continue;
   const stop=place.stop,n=stop&&g.traffic?.find(n=>n.kind==='bus'&&!n.crashed&&E.busRoutes[n.route]?.legs[n.routeIndex]?.stop===stop.id&&n.d-stop.d<24&&n.d>=stop.d-1);
   let job=schedule(place,now,currentWeather,n&&{...n,departure:n.d-stop.d});
   const yard=yardType(place);
   if(!job&&(yard==='lawn'||yard==='workshop'))job={id:0,index:-1,u:0,duration:1};
   // Keep the parked vehicle between successive garage operations. The
   // short pause in the schedule must never open a gap to drive through.
   const prior=frame?.jobs.get(place.key);
   // Do not replace a visible shopper or walker when a new street
   // activity is selected. Closed walking circuits have no endpoint.
   if(continuous&&distance<48&&prior&&[52,54].includes(prior.job.id)&&place.kind==='walk'){
    const j=prior.job;
    job={...j,u:j.u+elapsed/j.duration};
   }
   if(continuous&&distance<34&&place.kind==='walk'&&!prior)continue;
   if(!job&&prior?.cars.length&&elapsed<.4&&(place.kind==='garage'||place.kind==='station')&&now-prior.ended<=1.6){
    const item={place,job:prior.job,people:[],cars:prior.cars,solids:[],distance,ended:prior.ended};
    if(!item.cars.some(v=>v.id===g.accident?.wreck?.id||g.removedParked?.includes(v.id))){
     cars.push(...item.cars);clipJobs.set(place.key,item);
     for(const v of item.cars)bodies.push({...v,length:E.actorLength(v),width:E.actorWidth(v)});
    }
    continue;
   }
   if(!job)continue;
   let item=scene(place,job,false,false,profile);
   if(job.id===35&&prior?.job.id===35&&job.index===prior.job.index&&elapsed<.36&&prior.solids.length){
    // The only translating rigid prop is the trailer being coupled. Hold its
    // pose and operator together if anything occupies the next section.
    const lastU=prior.job.u,travel=Math.min(job.u,lastU+Math.max(0,elapsed)*1.2/job.duration);
    if(travel<job.u)item=scene(place,{...job,u:travel},false,false,profile);
    const bed=item.solids[0];
    if(world.some(b=>E.npcContact(bed,b)))item=scene(place,prior.job,false,false,profile);
   }
   item.ended=now;clipJobs.set(place.key,item);
   if(item.cars.length||item.solids.length){
    if(item.cars.some(v=>v.id===g.accident?.wreck?.id||g.removedParked?.includes(v.id))){clipJobs.delete(place.key);continue;}
    const vehicles=item.cars.map(v=>({...v,length:E.actorLength(v),width:E.actorWidth(v)}));
    const solids=[...vehicles,...item.solids];
    const stamp=job.index+'/'+job.id,seen=clips.get(place.key);
    if(seen?.stamp===stamp&&seen.blocked){clipJobs.delete(place.key);continue;}
    if(seen?.stamp!==stamp||!prior){
     const clash=solids.some(s=>{
      const box={...s,length:s.length+.14,width:s.width+.14};
      return world.some(b=>Math.abs(b.x-s.x)<b.length+b.width+4&&Math.abs(b.y-s.y)<b.length+b.width+4&&E.npcContact(box,b));
     });
     if(clips.size>300)clips.clear();
     clips.set(place.key,{stamp,blocked:clash});
     if(clash){clipJobs.delete(place.key);continue;}
    }
    cars.push(...item.cars);parts.push(...item.solids);bodies.push(...solids);
   }
   item.distance=distance;
   item.people=item.people.map(p=>react(g,p));
   const parent=item.people.find(p=>p.family),kid=parent&&item.people.find(p=>p.child||p.role==='child');
   if(kid&&!kid.inCar&&Math.hypot(kid.x-g.x,kid.y-g.y)<7&&(parent.reaction==='avoid'||kid.reaction==='avoid'||Math.abs(g.v)>2)){
    const approach=clamp((7-Math.hypot(kid.x-g.x,kid.y-g.y))/3);
    const away=Math.atan2(parent.y-g.y,parent.x-g.x),l=Math.sin(away-parent.a)>0?1:-1;
    if(!kid.riding&&Math.hypot(parent.x-kid.x,parent.y-kid.y)<2.15){
     kid.x=mix(kid.x,parent.x+.47*Math.cos(away),approach);kid.y=mix(kid.y,parent.y+.47*Math.sin(away),approach);
     parent[l>0?'right':'left']=[.28,l*.36,1.01];parent.look=l*.94;kid.protected=true;
    }
   }
   list.push(item);
  }
  // A wreck or an emergency vehicle can suppress an entire activity in
  // one frame. The people who were next to it still occupy the pavement.
  // Keep their IDs (also used by the medical system) and their last safe
  // positions independently of the removed props and vehicle.
  if(continuous){
   const waiting=new Map();
   for(const p of frame.people){
    if(p.riding||p.falling||(p.z||0)>.23||E.casualtyUnavailable(g,p.id))continue;
    const range=Math.hypot(p.x-x,p.y-y);
    if(p.detached?range<72:range<34&&(g.accident||p.bags||p.scene?.startsWith('daily-')||String(p.id).endsWith('-guest')))waiting.set(p.id,p);
   }
   for(const item of list)item.people=item.people.filter(p=>{
    const prev=waiting.get(p.id);
    if(!prev){
     // A passer-by may approach from a distance or step off an actual
     // bus. A timed shift alone cannot create a new person at the camera.
     if(!p.inCar&&!p.riding&&!p.dog&&(item.decor||item.place.kind==='walk')&&Math.hypot(p.x-x,p.y-y)<26&&!frame.positions.has(p.id))return false;
     return true;
    }
    // Slots are recycled between shifts. Reattach only the same person.
    if(prev.detached&&!g.accident||p.inCar||prev.residentId!==p.residentId||prev.daily!==p.daily)return false;
    waiting.delete(p.id);
    return true;
   });
   for(const p of waiting.values()){
    let a=p.a,step=0;
    if(!g.accident){
     // Leave along clear ground, turning away from traffic, fences and
     // buildings. The regular ground sweep below still resolves each step.
     const heading=p.departure??(p.walking?p.a:Math.atan2(p.y-g.y,p.x-g.x));
     const roads=E.roadsNear(p.x,p.y,12);
     for(const turn of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,8]){
      const angle=heading+turn*PI/8,X=p.x+.75*Math.cos(angle),Y=p.y+.75*Math.sin(angle);
      if(['water','boundary'].includes(E.landAt(X,Y))||
       roads.some(r=>E.projection(r,X,Y).dist<Math.min(r.width*.5+.25,E.projection(r,p.x,p.y).dist))||
       bodies.some(b=>Math.abs(X-b.x)+Math.abs(Y-b.y)<b.length+b.width+2&&E.pedestrianClearance({x:X,y:Y},b)<.38))continue;
      a=angle;step=1.16*elapsed;break;
     }
    }
    const body={...p,detached:true,departure:g.accident?undefined:a,a,x:p.x+Math.cos(a)*step,y:p.y+Math.sin(a)*step,
     v:step?1.16:0,walking:step>0,work:false,seated:false,crouch:0,bend:0,phone:false,left:undefined,right:undefined,reaction:undefined,witness:false};
    const q=react(g,body),place={key:'witness-'+p.id,x:q.x,y:q.y,a:q.a,kind:'walk'};
    list.push({place,job:{id:0},detached:true,people:[q],cars:[],solids:[],distance:Math.hypot(q.x-x,q.y-y)});
   }
  }
  // Resolve people after all fixtures and vehicles have been gathered. A
  // scene near the edge of the cache has no priority over its neighbours.
  for(const item of list){
   const close=bodies.filter(b=>Math.abs(b.x-item.place.x)<10+(b.length+b.width)/2&&Math.abs(b.y-item.place.y)<10+(b.length+b.width)/2);
   item.people=item.people.map(p=>{
    if(E.casualtyUnavailable(g,p.id))return null;
    const last=frame?.positions.get(p.id);
    let obstacles=p.witness||last?.witness||last?.detached||last?.avoiding?bodies:close;
    if(moving&&last&&elapsed<.36&&Math.abs(last.x-g.x)+Math.abs(last.y-g.y)<26){
     // Do not throw somebody out of the swept path if the player's bumper
     // has just reached their previous position. The engine handles impact.
     obstacles=obstacles.filter(b=>b!==world[0]&&(ownCount<2||b!==world[1])||E.pedestrianClearance(last,b)>.36);
    }
    const q=guideResident(E,p,last,elapsed,obstacles,occupied);
    if(!q)return null;
    positions.set(q.id,q);
    if(!q.inCar&&(q.z||0)<.46){occupied.push(q);if(!q.dog)people.push(q);}
    return q;
   }).filter(Boolean);
  }
  list.sort((a,b)=>a.distance-b.distance);
  frame={now,x,y,g,incident:g.accident,detached:people.some(p=>p.detached),fixtureVersion:g.habitatRevision,list,people,cars,motors,parts,positions,jobs:clipJobs,decor:district?.decor||[]};return frame;
 }
 function solids(g,radius=90){
  if(!g||!Number.isFinite(g.worldT))return [];
  const src=snapshot(g),size=radius+4;
  return src.parts.filter(b=>Math.abs(b.x-src.x)<=size&&Math.abs(b.y-src.y)<=size);
 }
 function parking(g){
  if(!g||g!==events?.g||!Number.isFinite(g.worldT))return [];
  return snapshot(g).cars;
 }
 function contact(g,r){
  if(!Number.isFinite(g.worldT))return [];
  return snapshot(g).people.filter(p=>Math.hypot(p.x-g.x,p.y-g.y)<r);
 }
 function artwork(item,detail=true){
  if(item.detached)return [];
  if(item.decor)return root.DriveHabitat.geometry(item,detail,!detail&&item.distance>32);
  if(!item.art||item.full!==detail){item.full=detail;item.art=scene(item.place,item.job,detail,true,profile,item.people);}
  return item.art.faces;
 }
 // Play the existing spatial samples at the source, only during an active action.
 const localSounds={
  3:['ratchet',1.33],7:['roll'],9:['bark',3.4,'pet0'],10:['graze',1.8],21:['roll',2.5],34:['knock',2.3],35:['splash',1.4],
  42:['knock',1.36],46:['slide',2.4],52:['mower'],58:['knock',1.55],66:['roll'],69:['latch',4],
  82:['roll'],88:['graze',1.8],104:['ratchet',1.46],115:['clink',3.3],118:['bark',4.5,'pet0'],
  141:['roll'],151:['ratchet',1.9],152:['roll',1.47],153:['splash'],159:['knock',1.57],
  171:['beep',1.8,'motor'],179:['roll'],182:['knock',2.1],186:['graze',2.5],188:['clink',2.4],190:['pump'],
  197:['roll',2.3,'bed'],198:['splash'],212:['slide',3.2],220:['splash'],251:['knock',2.32],
  281:['splash',1.83,'motor'],284:['roll'],291:['graze',1.2],292:['grit',0,'blade'],294:['grit',1.63],295:['grit',2.27],296:['slide',2.4]
 };
 // Warnings refer to the actual collision frame, never an inactive or
 // suppressed encounter. Use the occupied lane, not just the map pin.
 function roadNotice(g){
  if(frame?.g!==g||g.playerAvatar?.outside||g.v<-.1)return '';
  const c=Math.cos(g.a),s=Math.sin(g.a);
  const ahead=b=>{
   const x=b.x-g.x,y=b.y-g.y,d=x*c+y*s;
   return d>0&&d<Math.min(82,30+Math.abs(g.v)*2.5)&&Math.abs(y*c-x*s)<5;
  };
  for(const item of frame.list){
   if(item.place.kind!=='poland'||!item.job.active)continue;
   const n=item.place.n;
   if(n===228&&item.people.some(ahead))return 'Procesja na drodze. Zatrzymaj się.';
   if((n===253||n===260)&&item.solids.some(b=>b.id.includes('-fixture-pet')&&ahead(b)))
    return n===253?'Owce na drodze. Zwolnij.':'Jeleń na jezdni. Zwolnij.';
   if(n===292&&item.solids.some(b=>b.id.endsWith('-motor')&&ahead(b)))return 'Pług przed Tobą. Zachowaj odstęp.';
   if(n===286&&item.solids.some(b=>b.id.endsWith('-fallen-tree')&&b.width>2&&ahead(b)))return 'Powalone drzewo na drodze. Zwolnij.';
  }
  return '';
 }

 function sounds(g){
  const out=audio.splice(0).filter(e=>Math.abs(e.at-g.worldT)<.45);
  const active=frame?.list.find(o=>o.distance<23&&o.job.id===1&&((o.job.u*115>=17&&o.job.u*115<45)||(o.job.u*115>=60&&o.job.u*115<98)));
  if(frame?.g===g)for(const item of frame.list){
   if(item.place.kind!=='poland'||!item.job.active||item.distance>75)continue;
   const {n}=item.place,cue=localSounds[n];
   if(!cue)continue;
   const [name,period,source]=cue,age=item.job.u*item.job.duration;
   if(period&&age%period>.3)continue;
   const emitter=(source&&item.solids.find(b=>b.id.endsWith('-'+source)))||item.people[0]||item.place;
   if(Math.hypot(emitter.x-frame.x,emitter.y-frame.y)<25)out.push({name,x:emitter.x,y:emitter.y});
  }
  if(active)out.push({name:'mower',x:active.people[0]?.x??active.place.x,y:active.people[0]?.y??active.place.y});
  return out;
 }
 return {snapshot,react,horn,contact,parking,artwork,sounds,observe,solids,roadNotice};
}
root.DrivingDaily=Object.freeze({polandSites,polandSchedule,polandGroups,hasFleet,create,calendar,schedule,choices,placesNear,scene});
})(globalThis);


// Street planting. Dimensions are in metres, spanning one shrub or a clump
// of flowers. Bloom and fruit windows use game months, inclusive. Plant
// form, leaf aspect and flower clusters are independent of the patch layout.
;(function(root){
'use strict';
const rows=[
 // Name, spread, depth, height, habit, leaf, leaf aspect, inflorescence,
 // bloom colour(s), first / last month, optional fruit colour and months.
 ['Lilak pospolity',2.1,1.8,2.7,'vase','52763a',.68,'panicle','b185d2',5,6],
 ['Jaśminowiec wonny',1.9,1.6,2.3,'arch','56793f',.43,'star','fff6df',6,7],
 ['Forsycja',1.9,1.45,1.75,'fountain','63813d',.36,'star','ffcc27',3,4],
 ['Hortensja bukietowa',1.5,1.25,1.65,'vase','506f36',.58,'panicle','f2eee2/dfb2ae',7,10],
 ['Hortensja ogrodowa',1.4,1.24,1.18,'mound','476c38',.67,'globe','ef96b7/859fdc',6,9],
 ['Krzewuszka cudowna',1.6,1.38,1.52,'arch','577433',.39,'trumpet','e6819e',5,6],
 ['Tawuła japońska',1.06,.92,.74,'mound','779043',.36,'corymb','d6698a',6,8],
 ['Pęcherznica kalinolistna',1.88,1.47,1.97,'fountain','773f4c',.69,'corymb','f7d7d9',6,7,'ae4743',8,10],
 ['Berberys czerwony',1.14,.92,1.03,'mound','913e47',.62,'chain','f4cd57',5,6,'d53932',9,12],
 ['Pięciornik krzewiasty',1.22,1.02,.76,'cushion','748940',.27,'star','ffd439',5,10],

 ['Bukszpan',1.24,.64,.78,'hedge','356435',.58,'bud','ccda81',4,5],
 ['Ligustr pospolity',1.53,.76,1.37,'hedge','456f36',.33,'panicle','f9f5d3',6,7,'333042',10,12],
 ['Cis pośredni',1.04,.79,1.66,'hedge','254f3b',.14,'bud','bbad66',3,4,'d5392a',9,11],
 ['Tuja szmaragdowa',.91,.84,2.45,'spire','346c42',.19,'cone','a7905c',4,5,'916e46',8,11],
 ['Jałowiec kolumnowy',.79,.72,2.25,'spire','557968',.11,'bud','cdbc75',5,5,'526482',9,12],
 ['Laurowiśnia',1.34,.93,1.48,'hedge','2e5c32',.31,'spike','f0f2d8',5,6,'382b3a',8,9],
 ['Ostrokrzew',1.19,1.01,1.87,'cone','235037',.45,'star','f4f2d9',5,6,'dc3327',10,12],
 ['Irga błyszcząca',1.49,.86,1.34,'hedge','477335',.53,'corymb','efd2da',5,6,'382c33',8,11],
 ['Dereń biały',1.92,1.54,1.95,'fountain','678958',.49,'corymb','f2e9c9',5,7,'e8f2ea',8,10],
 ['Śnieguliczka biała',1.45,1.18,1.36,'arch','60814e',.56,'bell','daa6ab',6,9,'fffdf1',9,12],

 ['Malina',.96,.74,1.58,'cane','537845',.48,'star','f9eedc',5,7,'d53749',7,9],
 ['Jeżyna',1.73,1.36,1.19,'arch','3f6237',.54,'star','efcccc',6,8,'362237',8,10],
 ['Porzeczka czerwona',1.3,1.06,1.33,'vase','54763a',.76,'chain','bfce79',4,5,'de2928',6,8],
 ['Porzeczka czarna',1.45,1.18,1.46,'vase','416737',.78,'chain','ccd297',4,5,'302538',7,8],
 ['Agrest',1.2,1.02,.94,'arch','63823e',.71,'bell','c7dc89',4,5,'aec15b',6,8],
 ['Borówka amerykańska',1.22,1.08,1.56,'vase','527c59',.47,'bell','f5dfdc',5,6,'556092',7,9],
 ['Aronia',1.56,1.33,1.88,'vase','416d3a',.44,'corymb','fff3de',5,6,'302536',8,11],
 ['Jagoda kamczacka',1.56,1.32,1.36,'mound','65916b',.39,'trumpet','efe2a6',3,5,'48578d',5,6],
 ['Rokitnik',2.08,1.73,2.37,'fountain','849a82',.14,'bud','a9b776',4,5,'f48620',8,12],
 ['Pigwowiec japoński',1.52,1.23,.92,'cushion','506e39',.44,'cup','ec5337',4,5,'efc24a',9,10],

 ['Różanecznik',1.73,1.51,1.54,'mound','335e38',.26,'globe','b465b3/c24d86',5,6],
 ['Azalia japońska',1.04,.85,.73,'cushion','4d783a',.34,'trumpet','e55f86/e9854b',5,6],
 ['Kalina koralowa',2.1,1.88,2.4,'vase','527836',.7,'corymb','fff4d9',5,6,'d3362c',8,12],
 ['Bez czarny',2.57,2.16,3.25,'vase','4a6938',.38,'corymb','f8f0ce',5,7,'332234',8,9],
 ['Róża dzika',1.79,1.32,1.65,'arch','42673b',.47,'star','f2a1b4',6,7,'df4025',9,12],
 ['Róża parkowa',1.34,1.14,1.16,'mound','385b38',.43,'rose','c62b4c/f08e92',6,9,'c5412d',9,11],
 ['Mahonia pospolita',1.23,1.11,.98,'mound','305d3d',.37,'panicle','f6cb28',4,5,'4c5c84',7,9],
 ['Trzmielina oskrzydlona',1.55,1.22,1.62,'vase','557841',.43,'bud','b6c888',5,6,'dc4476',9,11],
 ['Żylistek',1.42,1.2,1.43,'arch','638440',.32,'chain','fff6f5',6,7],
 ['Złotlin japoński',1.87,1.04,1.59,'cane','619341',.36,'rose','ffbd1e',4,6],

 ['Wrzos pospolity',.63,.53,.38,'heath','516344',.13,'spike','c376ae/ab69ad',8,10],
 ['Borówka brusznica',.51,.43,.21,'carpet','426438',.56,'bell','f7dbd5',5,7,'d83731',8,10],
 ['Borówka czarna',.55,.42,.37,'heath','588549',.46,'bell','dfad97',4,6,'333d60',7,9],
 ['Bażyna czarna',.71,.57,.23,'carpet','324e3b',.15,'bud','ce8b95',4,5,'30253a',8,11],
 ['Kosodrzewina',1.81,1.45,1.09,'pine','345e42',.09,'cone','d9af61',5,6,'88633c',8,12],
 ['Jałowiec płożący',1.63,1.19,.47,'pine','477766',.12,'bud','ccbc8c',4,5,'54637d',9,12],
 ['Leszczyna',2.53,2.18,3.18,'fountain','628142',.81,'chain','d4b554',2,4,'af793d',8,10],
 ['Głóg jednoszyjkowy',2.23,1.95,2.78,'vase','567442',.61,'corymb','f9ece0',5,6,'c73d32',9,12],
 ['Tarnina',2.14,1.55,1.95,'fountain','496639',.39,'star','fff8e9',4,5,'4c5581',9,11],
 ['Wierzba uszata',1.88,1.47,1.77,'fountain','789562',.43,'cone','ece2be',4,5],

 ['Tulipan',.43,.36,.45,'blade','549160',.28,'cup','d43330/f7ca37/e68db4',4,5],
 ['Narcyz',.42,.35,.36,'blade','558d68',.14,'daffodil','ffdf48/fff7e5',3,5],
 ['Krokus',.26,.23,.13,'blade','527348',.09,'cup','aa84cc/f4bf36',3,4],
 ['Przebiśnieg',.27,.22,.16,'blade','5b956a',.12,'droop','fffdf3',2,4],
 ['Hiacynt',.39,.33,.28,'blade','539043',.25,'spike','7a77c6/e487bc',4,5],
 ['Szafirek',.34,.28,.21,'blade','557c3c',.09,'spike','4f57b8',4,5],
 ['Pierwiosnek',.29,.27,.16,'rosette','739e49',.43,'star','f5cf54/c24865',3,5],
 ['Niezapominajka',.34,.31,.24,'spray','61904f',.27,'star','72aff2',4,6],
 ['Bratek',.31,.27,.19,'rosette','527b37',.55,'pansy','7d56b9/f4ca24/b34a6f',3,10],
 ['Konwalia majowa',.36,.31,.25,'blade','4a8c47',.35,'bell','fffcef',5,6,'eb5428',8,9],

 ['Pelargonia',.48,.41,.37,'rosette','507637',.89,'globe','d63434/f47591',5,10],
 ['Petunia',.51,.39,.28,'trail','568f41',.42,'trumpet','ae4389/704bb0/ed8da3',5,10],
 ['Lobelia',.42,.32,.19,'trail','467941',.26,'star','465bc2/6396e3',5,9],
 ['Begonia',.37,.31,.28,'rosette','6b5241',.73,'rose','ee5143/f19398',5,10],
 ['Fuksja',.55,.43,.42,'trail','42713d',.34,'droop','db3d75/ce3463',6,10],
 ['Nasturcja',.62,.5,.33,'trail','568557',.88,'trumpet','f28c2f/edb32b',6,10],
 ['Aksamitka',.35,.28,.3,'spray','497237',.18,'rose','f3911a/f5bc2d',6,10],
 ['Werbena',.41,.34,.3,'trail','527839',.38,'globe','94398c/e87194',6,10],
 ['Niecierpek',.39,.34,.33,'rosette','3f643b',.41,'star','e45685/d94139',5,9],
 ['Bakopa',.53,.38,.21,'trail','457c3d',.58,'star','fff9f3/a4a2e8',5,9],

 ['Słonecznik',.73,.57,1.78,'stalk','517b38',.72,'sun','f6bb1a',7,9],
 ['Dalia',.72,.58,.96,'spray','447239',.36,'rose','c83355/f29545/f19ab5',7,10],
 ['Cynia',.42,.35,.58,'spray','53893d',.36,'daisy','e45c63/d93575',6,9],
 ['Kosmos',.64,.49,1.01,'spray','648d42',.1,'daisy','cf6b9f/fff7ef',7,10],
 ['Lilia',.46,.39,.97,'stalk','426d31',.17,'lily','ec7637/fff3e4',6,8],
 ['Mieczyk',.43,.33,1.05,'blade','578247',.13,'spike','dc545f/9873c4',7,9],
 ['Lwia paszcza',.45,.39,.66,'spray','598346',.26,'spike','e2938e/fee48b',6,9],
 ['Nagietek',.42,.37,.4,'rosette','618e47',.36,'daisy','f4931a',6,10],
 ['Groszek pachnący',.46,.35,1.24,'climb','649354',.38,'chain','d65992/9071bd',6,9],
 ['Malwa',.67,.56,1.94,'stalk','518340',.81,'spike','b44264/e17f96',6,9],

 ['Lawenda',.62,.52,.58,'spray','7e917a',.12,'spike','9572c8',6,9],
 ['Szałwia omszona',.56,.45,.58,'spray','66855b',.36,'spike','7047a3',5,9],
 ['Kocimiętka',.62,.53,.46,'spray','7b9776',.38,'spike','a99dda',5,9],
 ['Jeżówka',.58,.49,.83,'spray','517b38',.34,'disc','cc709c',7,9],
 ['Rudbekia',.61,.49,.79,'spray','50773d',.31,'disc','ffc025',7,10],
 ['Floks',.59,.44,.84,'spray','487a44',.29,'globe','e28ab2/b779c8',7,9],
 ['Piwonia',.91,.84,.79,'rosette','476a37',.32,'rose','f5c9d4/bb3d64',5,6],
 ['Ostróżka',.57,.46,1.31,'spray','4e7d3c',.41,'spike','526abd/9176c3',6,8],
 ['Liliowiec',.72,.63,.78,'blade','5f8c3c',.12,'lily','ee8934/f4cf43',6,8],
 ['Rozchodnik okazały',.51,.46,.51,'rosette','719a7c',.59,'corymb','cc7681',8,10],

 ['Mak polny',.46,.39,.63,'spray','648947',.15,'poppy','e4342d',5,8],
 ['Chaber bławatek',.43,.37,.57,'spray','77966b',.14,'daisy','446dd5',6,9],
 ['Rumianek',.49,.39,.43,'spray','759b4a',.1,'daisy','ffffea',5,9],
 ['Stokrotka',.24,.19,.12,'rosette','527b34',.37,'daisy','fff8f0',4,10],
 ['Mniszek lekarski',.33,.28,.23,'rosette','648a36',.25,'puff','f5cd24',4,9],
 ['Koniczyna czerwona',.35,.28,.29,'spray','519048',.64,'globe','d3638c',5,9],
 ['Dzwonek polny',.4,.31,.5,'spray','65914b',.22,'bell','8c73c5',5,8],
 ['Krwawnik',.47,.36,.62,'spray','6c854d',.15,'corymb','f9f3db',6,10],
 ['Wierzbówka kiprzyca',.63,.46,1.25,'stalk','557f4a',.16,'spike','cf5e99',6,9],
 ['Jaskier łąkowy',.41,.37,.51,'spray','619445',.35,'star','ffda23',5,8]
];
const evergreenIds=new Set([11,13,14,15,16,17,31,37,41,42,44,45,46]);
const catalog=Object.freeze(rows.map(([name,length,width,height,habit,leaf,aspect,flower,palette,first,last,fruit,from,to],i)=>
 Object.freeze({id:i+1,name,length,width,height,habit,leaf:'#'+leaf,aspect,flower,
 colors:Object.freeze(palette.split('/').map(c=>'#'+c)),first,last,fruit:fruit?'#'+fruit:null,from,to,
 evergreen:evergreenIds.has(i+1),woody:i<50})));
const TAU=2*Math.PI,GOLD=2.399963229728653,cos=Math.cos,sin=Math.sin;
const clamp=v=>v<0?0:v>1?1:v;
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const sig=(s,n)=>{
 let x=Math.imul(s^Math.imul(0x9e3779b9,n+1),0x7feb352d);
 x=Math.imul(x^(x>>>15),0x846ca68b);
 return ((x^(x>>>16))>>>0)/4294967296;
};
const tint=(a,b,m)=>{
 if(m<=0)return a;if(m>=1)return b;
 const A=parseInt(a.slice(1),16),B=parseInt(b.slice(1),16);
 let v=0;for(let i=0;i<=16;i+=8)v|=Math.round(((A>>i)&255)*(1-m)+((B>>i)&255)*m)<<i;
 return '#'+(v+0x1000000).toString(16).slice(1);
};
const reds=new Set([8,9,18,19,26,27,33,38,43]);
function draw(obj,env,api){
 const c=catalog[obj.type-1];if(!c)return;
 const {id,habit,aspect,woody,evergreen}=c,seed=(obj.seed|0)^Math.imul(id,5711);
 const rnd=n=>sig(seed,n),phi=rnd(0)*TAU;
 const far=!!env.far,fine=!far&&!!env.detail;
 const time=env.t||0,rain=clamp(env.rain||0),snow=clamp(env.snow||0),wind=clamp(env.wind||0);
 const crush=clamp(env.crush||0),bend=clamp(env.bend||0),pass=clamp(env.near||0);
 const month=env.month||7,date=month+((env.day||1)-1)/31;
 const clock=date+.24*(rnd(2)-.5);
 const spring=id===3||id===47||id===49?4.72:4.15+.46*rnd(6);
 const early=(!woody&&id<=60&&id!==59),perennial=!woody&&id>70;
 const bud=woody?spring:early?c.first-.63:Math.min(5.1,c.first-.7);
 const wilt=early?Math.max(6,c.last+.95):10.42;
 const growing=evergreen?1:ease((clock-bud+.16)*2.2)*(1-ease((clock-wilt)*1.38));
 const autumn=evergreen?0:ease((clock-wilt+.94)*.95),bare=growing<.11;
 const faded=clamp((clock-c.last-.55)*1.83);
 const flowerSeason=clock>=c.first&&clock<c.last+1&&snow<.55;
 const ripe=!!(c.fruit&&(clock>=c.from&&clock<c.to+1||c.to===12&&clock<1.65));
 const spent=!flowerSeason&&clock>=c.last+1&&clock<=c.last+1.66;
 const gold=reds.has(id)?(id===38?'#dc372b':'#b94b2b'):rnd(13)<.5?'#b67529':'#d4a240';
 const summer=spring>clock-.96&&!evergreen?tint(c.leaf,'#aec469',.3):c.leaf;
 const green=tint(summer,gold,Math.round(autumn*7)/7);
 const bark=id===19?'#933936':id===40?'#6e8642':bare?'#745949':'#635238';
 const dry='#b39461',snowColor='#eef5f8';
 const color=c.colors[Math.floor(rnd(10)*c.colors.length)];
 const flower=tint(color,(id===4||id===5)?'#d6948d':'#b69157',Math.round(faded*5)*.135);
 const clipped=habit==='hedge',spire=habit==='spire'||habit==='cone',pine=habit==='pine';
 const size=(clipped?.94:.81)+rnd(3)*(clipped?.06:.19);
 const L=.5*c.length*size,W=.5*c.width*(.83+.17*rnd(5));
 const H=c.height*((clipped?.895:.78)+(clipped?.105:.22)*rnd(1));
 const shift=(obj.x||0)*.17+(obj.y||0)*.13;
 const gust=sin(time*1.87+shift)+.38*sin(time*4.17+phi+.4*shift);
 const flex=(woody?(clipped?.44:.82):1.45);
 const sway=flex*((.009+.044*wind)*gust+.11*pass*sin(11*time+phi));
 const lean=(phi<Math.PI?1:-1)*bend*.72;
 const rainLoad=rain*(woody?.022:.08);
 const droop=(rainLoad+snow*(evergreen?.058:.094))*(.64+rnd(8)*.36);
 const zScale=(1-clamp((woody?.64:.955)*crush+Math.abs(lean)*.30));
 // Apply the same bend at the same height to stems, leaves, buds and snow.
 // The anchored root therefore never slides across a tile during a gust.
 const max=far?14:fine?160:45;let n=0;
 function emit(pts,col,k=1){
  if(n>=max)return;
  for(let i=0;i<pts.length;i++){
   const [x,y,z]=pts[i],h=Math.min(1.25,Math.max(0,z)/H),v=h*h,m=(sway+lean)*H*v;
   pts[i]=[x+m+.17*H*crush*h,y+.41*m+.082*H*crush*h,
    .006+Math.max(0,z*(1-h*droop)*zScale)];
  }
  api.poly(pts,col,k);n++;
 }
 // Two intersecting, tapered strips keep fine stems readable edge-on.
 function stick(a,b,r,col,cross=false){
  const [x,y,z]=a,[X,Y,Z]=b;
  emit([[x-r,y,z],[x+r,y,z],[X+r*.6,Y,Z],[X-r*.6,Y,Z]],col,.88);
  if(cross)emit([[x,y-r,z],[x,y+r,z],[X,Y+r*.6,Z],[X,Y-r*.6,Z]],col,.73);
 }
 function leaf(o,a,len,w,rise,col,k=1,fold=false){
  const [x,y,z]=o,u=cos(a),v=sin(a),dx=u*len,dy=v*len;
  const p=[x+.49*dx-v*w,y+.49*dy+u*w,z+.64*rise+w*.19];
  const q=[x+.56*dx+v*w,y+.56*dy-u*w,z+.65*rise-w*.07];
  const tip=[x+dx,y+dy,z+rise];
  if(fold){emit([o,p,tip],col,k);emit([o,tip,q],col,k*.78);}
  else emit([o,p,tip,q],col,k);
 }
 function ring(x,y,z,rx,ry,sides,a,tilt=0){
  const out=[];for(let j=0;j<sides;j++){
   const b=a+j*TAU/sides;out.push([x+rx*cos(b),y+ry*sin(b),z+tilt*cos(b)]);
  }return out;
 }
 function jewel(o,r,rise,col,k=1,volume=false){
  const [x,y,z]=o;
  const a=[x-r,y,z],b=[x,y+r,z+r*.16],d=[x+r,y,z],e=[x,y-r,z-r*.16];
  const p=[x-r*.13,y+r*.21,z+rise],v=[x,y,z-rise*.69];
  if(volume){
   emit([a,b,p],col,k);emit([b,d,p],col,k*.84);emit([d,e,p],col,k*1.12);emit([e,a,p],col,k*.92);
   emit([a,b,d,v],col,k*.68);emit([d,e,a,v],col,k*.75);
  }else{
   emit([a,p,d,v],col,k);emit([e,p,b,v],col,k*.88);
  }
 }
 // Short florets along an axis, pendant bells, flat umbels, and seed heads
 // have different silhouettes, even when their petals are sub-pixel sized.
 function bloom(o,r,idx,style=c.flower,paint=flower){
  const [x,y,z]=o,a=phi+idx*GOLD,u=cos(a),v=sin(a);
  const hanging=style==='droop'||style==='chain'||style==='bell';
  const spike=style==='panicle'||style==='spike'||style==='cone';
  const wide=style==='corymb',bud=style==='bud';
  const radius=r*(bud?.46:1)*(.87+.22*rnd(254+idx));
  if(far){jewel(o,radius,spike?1.92*radius:wide?.44*radius:.9*radius,paint);return;}
  r=radius;
  if((style==='droop'||style==='bell')&&fine){
   // The narrow pigmented calyx and the pendant corolla hang from a
   // hook. Lily-of-the-valley has a one-sided row of small bells.
   const count=id===60?3:1;
   for(let j=0;j<count;j++){
    const dx=x+r*u*(.41+j*.45),dy=y+r*v*(.41+j*.45),dz=z+r*(.62-j*.55);
    const width=r*(id===60?.38:style==='bell'?.73:.54);
    const short=[dx,dy,dz],low=[dx+u*r*.26,dy+v*r*.26,dz-width*1.54];
    stick(j===0?o:[dx-r*u*.45,dy-r*v*.45,dz+r*.55],short,r*.084,green);
    const petals=ring(low[0],low[1],low[2],width,width,5,a);
    for(let f=0;f<5;f++){
     const p=petals[f],q=petals[(f+1)%5];
     emit([short,p,[(p[0]+q[0])*.5,(p[1]+q[1])*.5,low[2]-width*.34],q],paint,.82+.078*f);
    }
    if(id===65)jewel(low,width*.79,width*.92,'#71337d',1);
    if(id!==60)stick(low,[low[0],low[1],low[2]-width*.85],r*.067,id===65?'#f45c86':'#c3b061');
   }
   return;
  }
  if(hanging||spike||wide||style==='globe'||bud){
   const size=wide?.45:spike?.68:hanging?.54:.94;
   const ext=wide?.41:spike?(style==='panicle'?1.6:2.37):hanging?-1.66:.9;
   const count=fine?(bud?3:wide?6:5):2;
   if(spike||hanging){
    const foot=[x-u*r*.14,y-v*r*.14,z-r*ext*.72],peak=[x+u*r*.41,y+v*r*.41,z+r*ext];
    const edge=ring(x,y,z-ext*r*.34,r*size,r*size,4,a);
    emit([foot,edge[0],peak,edge[2]],paint,.86);emit([foot,edge[1],peak,edge[3]],paint,.97);
   }else jewel(o,r*.79,r*ext*.91,paint,.92,fine&&!bud);
   if(bud&&!fine)return;
   for(let j=0;j<count;j++){
    const b=a+j*GOLD,s=(j+.38)/count,axis=spike||hanging;
    const len=axis?r*.48*(1-.43*s):r*.65;
    const off=axis?ext*r*(s-.31):r*(wide?.12:.48)*sin(b*1.8);
    const p=[x+cos(b)*len+(axis?.28*r*u*s:0),y+sin(b)*len+(axis?.28*r*v*s:0),z+off];
    const R=r*(axis?.44:wide?.5:.49)*(spike?1-.49*s:1);
    const alt=id===65&&j>2?'#78459e':paint;
    if(fine)jewel(p,R,hanging?R*1.2:R*.83,alt,.86+.06*((j*3)%5));
    else leaf(p,b,R,R*.86,R,alt,j?.87:1.09);
   }
   return;
  }
  const puff=style==='puff'&&((seed+idx)&1)===0&&clock>c.first+.7;
  if(puff){jewel(o,r,r,'#f0eedb',1,fine);if(fine)for(let i=0;i<6;i++)leaf(o,a+i*GOLD,r,r*.18,r*sin(i*2.75),'#fbf8e5');return;}
  const cup=style==='cup'||style==='trumpet',cone=style==='disc',sun=style==='sun',daff=style==='daffodil';
  const petals=style==='poppy'?4:style==='lily'||style==='cup'||daff?6:style==='daisy'||sun||cone||style==='rose'||style==='puff'?10:5;
  const petalsDrawn=fine?petals:4;
  const tilt=sun?1.24:daff||style==='trumpet'?.86:.23+.47*rnd(304+idx);
  const center=style==='poppy'||sun||id===85?'#503524':id===84?'#ad5628':id===92?'#343d91':daff?'#ef8d1e':style==='rose'?tint(paint,'#8b343b',.39):'#e4a426';
  const sl=sin(tilt),cl=cos(tilt);
  const pt=(f,l,h)=>[x+u*(f*cl+h*sl)-v*l,y+v*(f*cl+h*sl)+u*l,z+h*cl-f*sl];
  const fn=(b,len,w,h)=>pt(cos(b)*len-sin(b)*w,sin(b)*len+cos(b)*w,h);
  for(let i=0;i<petalsDrawn;i++){
   const b=a+TAU*i/petalsDrawn,R=r*(.88+.14*rnd(311+i));
   const w=R*(fine?(style==='lily'?.26:petals>6?.235:.47):.65);
   const flare=(cup?.69:1)*R,up=R*(cup?1.05:cone?-.27:style==='rose'?.51:.18);
   const pc=style==='pansy'&&i<2?'#652f77':paint;
   emit([o,fn(b,flare*.53,w,up*.41),fn(b,flare,w*.48,up),fn(b,flare,-w*.51,up*.96),fn(b,flare*.48,-w,up*.45)],pc,.88+.058*(i%5));
  }
  if(style==='cup')return;
  const R=(sun?.53:cone?.41:daff?.35:.29)*r,h=daff?.63:cone?.38:.12;
  const disc=[];for(let i=0;i<7;i++)disc.push(fn(i*TAU/7,R,0,h*r));
  emit(disc.slice(),center,1.1);
  if(!fine)return;
  if(daff||cone||sun)for(let i=0;i<7;i++){
   const j=(i+1)%7;
   emit([fn(i*TAU/7,R*.82,0,.03*r),disc[i],disc[j],fn(j*TAU/7,R*.82,0,.03*r)],center,.71+.07*(i%4));
  }
  if(style==='rose'||style==='puff')for(let i=0;i<5;i++){
   const b=a+.32+i*TAU/5;
   emit([fn(b,.08*r,0,.13*r),fn(b,.27*r,.19*r,.39*r),fn(b,.5*r,-.07*r,.53*r),fn(b,.33*r,-.2*r,.26*r)],paint,1.05-.08*(i%4));
  }
  if(style==='lily')for(let i=0;i<4;i++)stick(pt(0,0,.035*r),fn(i*GOLD,.25*r,0,.42*r),r*.053,'#b9611f');
 }
 function berries(point,r,i){
  const [x,y,z]=point;
  if(far){jewel(point,r*1.56,r*1.86,c.fruit);return;}
  const pendant=id===23||id===24,round=id===30||id===47||id===25;
  const k=fine?(round?2:4):2;
  for(let j=0;j<k;j++){
   const b=i*GOLD+j*GOLD,off=pendant?.49:.88;
   const pt=[x+r*off*cos(b),y+r*off*sin(b),z+(pendant?-j*.97:sin(b*1.3))*r];
   jewel(pt,r,r*(id===28?1.58:.95),c.fruit,.89+.18*(j%2),fine&&round);
   if(fine)leaf([pt[0]-r*.49,pt[1],pt[2]+r*.52],.92,r*.38,r*.18,.17*r,'#efdfcd',.94);
  }
 }
 // A wind-broken outline rather than a single sphere. Ring landmarks use a
 // common angular phase at all three distances. Hedges have nearly vertical
 // sides and clipped shoulders, conifers have hanging tiers.
 function shrub(){
  const low=habit==='cushion'||habit==='carpet'||habit==='heath'||pine;
  const canes=habit==='cane'||habit==='fountain'||habit==='vase'||habit==='arch';
  const ground=low?.055:canes?.26:clipped?.078:.12;
  const radial=bare?.74:.48+.52*growing;
  const rise=H*(low?.82:clipped?.995:.90);
  const arms=far?(bare?4:1):fine?(bare?6:5):bare?5:3;
  const tips=[];
  for(let i=0;i<arms;i++){
   const a=phi+GOLD*i,u=cos(a),v=sin(a);
   const extent=(.69+.27*rnd(31+i))*(spire?.34:habit==='cane'?.55:1);
   const h=(spire?.75:habit==='arch'?.49:clipped?.87:low?.56:.66)+.21*rnd(84+i);
   const base=[L*u*(canes?.24:.09),W*v*(canes?.24:.09),0];
   const fork=[L*u*extent*.53,W*v*extent*.53,H*h*(habit==='arch'?1.18:.55)];
   const tip=[L*u*extent,W*v*extent,H*h];
   tips.push(tip);
   const r=Math.min(.035,L*(bare?.019:.024));
   if(far){if(bare||ground>.16)stick(base,fork,ground>.16&&!bare?.085*L:r,bark);if(bare)stick(fork,tip,r*.77,bark);continue;}
   stick(base,fork,r,bark,true);
   if(bare||fine)stick(fork,tip,r*.57,bark,true);
   if(bare||fine&&i===1)for(let j=0;j<(fine?3:1);j++){
    const q=a+(j%2?-1:1)*(.43+.22*rnd(22+j));
    const h2=Math.min(1,h+.08+.11*rnd(17*i+j));
    const twig=[L*(extent*.59*u+.41*cos(q)),W*(extent*.59*v+.41*sin(q)),H*h2];
    stick(j===0?fork:tip,twig,.43*r,j===1?'#927456':bark,true);
    if(fine){
     const side=[twig[0]-.19*L*v,twig[1]+.19*W*u,twig[2]-H*.04];
     stick([.71*twig[0]+.29*tip[0],.71*twig[1]+.29*tip[1],.71*twig[2]+.29*tip[2]],side,r*.31,bark);
     if(snow>.24)stick([twig[0],twig[1],twig[2]+r],[side[0],side[1],side[2]+r],r*.74,snowColor);
    }
   }
   if(snow>.16&&bare)stick([fork[0],fork[1],fork[2]+r],[tip[0],tip[1],tip[2]+r],r*.95,snowColor);
  }
  if(!bare){
   const sides=far?4:fine?9:6,ang=clipped?Math.PI*.25:phi;
   const level=(z,spread,tier)=>{
    const row=[];
    for(let i=0;i<sides;i++){
     const q=ang+TAU*i/sides;
     const s=radial*spread*(1-(clipped?.065:.19)*rnd(17*tier+134+i));
     const noise=.5-rnd(211+tier*19+i),roughness=clipped?.068:spire?.19:.14;
     const ux=cos(q),vy=sin(q);
     const dx=clipped?Math.sign(ux)*Math.pow(Math.abs(ux),.28):ux;
     const dy=clipped?Math.sign(vy)*Math.pow(Math.abs(vy),.28):vy;
     row.push([dx*L*s,dy*W*s,Math.max(.018,z+roughness*noise)*rise]);
    }
    return row;
   };
   const bottom=level(ground,clipped?.99:spire?.93:canes?.44:.71,0);
   const middle=level(clipped?.77:spire?.31:canes?.69:.49,spire?.81:1,1);
   const top=level(clipped?.978:spire?.89:.86,clipped?.97:spire?.23:canes?.67:.65,2);
   function sidesOf(base,cap,k){
    for(let i=0;i<sides;i++){
     const j=(i+1)%sides;
     emit([base[i],base[j],cap[j],cap[i]],green,k+.22*rnd(290+i));
    }
   }
   sidesOf(bottom,middle,.61);
   sidesOf(middle,top,.81);
   const snowing=snow>.14;
   if(far)emit(top,snowing?snowColor:green,1.06);
   else{
    const crest=[(rnd(393)-.5)*L*.28,(rnd(394)-.5)*W*.28,H*(clipped?.99:spire?1:.96)];
    for(let j=0;j<sides;j++){
     const n=(j+1)%sides;
     emit([top[j],top[n],crest],snowing&&rnd(333+j)<1.35*snow?snowColor:green,1.04+.12*rnd(391+j));
    }
   }
   if((spire||pine)&&fine){
    // Lower conifer branches fan downwards, with a visible shadow under
    // each tier. Only the upper faces carry snow.
    for(let i=0;i<3;i++){
     const z=spire?.14+i*.225:.14+i*.07,scale=spire?1-i*.24:1-i*.12;
     const rim=level(z,scale,3+i),top=[0,0,Math.min(1,z+.45)*H];
     for(let j=0;j<sides;j++){
      const col=snow>.2&&rnd(681+j+i)<snow?snowColor:green;
      emit([rim[j],rim[(j+1)%sides],top],col,.7+.38*rnd(621+j*3+i));
     }
    }
   }else if(fine&&!clipped)for(let i=0;i<5;i++){
    const [x,y,z]=tips[i];
    const r=Math.min(L,W)*(.26+.12*rnd(181+i));
    jewel([x*.85,y*.85,z*.89],r,Math.min(r*1.35,H*.24),green,.83+.24*rnd(21+i),true);
   }
  }
  // Fruit and flower calendars can overlap. Use different branch tips.
  const flowering=flowerSeason||spent&&id===4;
  const heads=far?(bare?2:1):fine?(bare||c.flower==='corymb'||c.flower==='globe'?3:4):2;
  const crownRadius=Math.min(.162,Math.min(L,W)*.25);
  for(let i=0;i<heads;i++){
   const a=phi+i*GOLD;
   const height=clipped?.9:spire?.33+.12*i:low?.74:.82;
   const reach=spire?.61-.103*i:ripe||clipped||c.flower==='bell'?.96:.77;
   const pos=bare?tips[i]:[reach*L*cos(a),reach*W*sin(a),H*(height+.11*(rnd(101+i)-.5))];
   const hi=flowering&&(!ripe||i%2===0);
   if(hi) bloom(pos,crownRadius*(id===4||id===5||id===31?1:.72),i);
   else if(ripe)berries(pos,Math.min(id===30?.066:.033,crownRadius*.32),i);
   else if(fine&&!bare){
    // Dry ends and unopened flower buds remain on a few outer shoots.
    const p=tips[i],b=[p[0]*1.14,p[1]*1.14,p[2]+H*.065];
    stick(p,b,Math.min(L*.011,.012),i===2?dry:bark,true);
    jewel(b,crownRadius*.21,crownRadius*.29,i===2?dry:green);
   }
  }
  if(!bare&&!far){
   const leaves=fine?Math.min(19,Math.floor((max-n-7)/((id===17||id===37||id===22)?2.8:2))):4;
   for(let j=0;j<leaves&&n<max-1;j++){
    const a=phi+j*GOLD,rx=.81+.098*rnd(329+j),z=(.34+.48*rnd(448+j));
    const taper=spire?1-.76*z:1;
    const p=[L*rx*taper*cos(a),W*rx*taper*sin(a),H*z];
    const r=Math.min(.22,L*.27)*(.67+.38*rnd(507+j));
    const col=snow>.16&&rnd(611+j)<snow*.7?snowColor:j===3&&autumn>.4?'#e5b149':green;
    const angle=a+sin(time*3.8+phi+j)*wind*.44;
    leaf(p,angle,r,r*aspect*.62,r*(.43+.64*sin(j*4)),col,.87+.34*rnd(498+j),fine);
    if(fine&&n+5<max&&(id===17||id===37||id===22)&&j%3===0){
     // Serrated holly and mahonia margins, bramble spurs.
     const mid=[p[0]+cos(angle)*r*.39,p[1]+sin(angle)*r*.39,p[2]+r*.42];
     for(const sign of [-1,1])leaf(mid,angle+sign*1.22,.39*r,.059*r,.072*r,col,.86);
    }
   }
  }
  if(!evergreen&&autumn>.28&&clock<11.8&&!far){
   for(let i=0;i<(fine?4:1);i++){
    const t=(time*.46+rnd(696+i))%1,a=phi+GOLD*i;
    const p=[L*(.87*cos(a)+.45*t*wind),W*(.77*sin(a)+.23*sin(t*8+phi)),H*(.88-.87*t)];
    const r=Math.min(.102,L*.17);
    leaf(p,a+TAU*t,r,r*.4,r*cos(11*t+phi),gold,.97);
   }
  }
 }
 function herbs(){
  const blade=habit==='blade',rosette=habit==='rosette',trail=habit==='trail',stalk=habit==='stalk';
  // Bulbs die back, and the autumn perennials retain dry stems and seed
  // heads. A thaw may expose the previous year's flattened leaves.
  const dryStem=bare&&perennial,holding=flowerSeason||ripe||spent;
  const live=Math.max(holding?.82:0,growing);
  const count=stalk?(id===71?1:fine?2:1):far?2:fine?([84,85,96,98].includes(id)?4:5):3;
  const basal=far?3:fine?10:5;
  const foliage=bare?dry:green;
  const bladeLength=Math.min(H*.61,L*1.16);
  const mat=snow>.3?snowColor:foliage;
  for(let j=0;j<basal;j++){
   const a=phi+GOLD*j,b=cos(a),d=sin(a),scale=.68+.29*rnd(191+j);
   const reach=(rosette||trail?.87:blade?.55:.66)*L*scale;
   const len=bare?.068:blade?.69:stalk?.26:trail?.17:.27;
   const z=H*len*scale;
   const root=[.18*b*L,.18*d*W,.005];
   const width=Math.max(.009,Math.min(.085,bladeLength*aspect*.63));
   if(fine&&blade&&!bare){
    const tip=[b*reach,d*reach,z],bend=[b*reach*.29,d*reach*.29,z*.56];
    emit([root,[bend[0]-width*d,bend[1]+width*b,bend[2]],tip],mat,.9);
    emit([root,tip,[bend[0]+width*d,bend[1]-width*b,bend[2]]],mat,1.13);
   }else leaf(root,a,reach,width,z,mat,.84+.36*rnd(103+j),fine);
  }
  if(bare&&!holding&&!dryStem)return;
  const dryHeight=perennial?(.21+.35*rnd(24)):.07;
  const stage=holding?1:.48+.29*live;
  const height=H*(bare&&!holding?dryHeight:stage);
  for(let i=0;i<count;i++){
   const a=phi+GOLD*i,x=cos(a),y=sin(a);
   const spread=(stalk?.25:trail?.84:.67)*(.5+.51*rnd(121+i));
   const h=height*(i===0?.91:.65+.23*rnd(146+i)),r=Math.max(.0027,Math.min(.015,H*(stalk?.009:.011)));
   const origin=[L*x*spread*.23,W*y*spread*.23,0];
   const bow=Math.sin(time*3.17+phi+i*2)*.026*wind;
   const knee=[L*x*spread*.42-H*bow*.45,W*y*spread*.42,trail?h*1.12:h*.52];
   const head=[L*x*spread+H*bow,W*y*spread,h*(trail?.72:1)];
   const stem=dryStem?'#9a7549':foliage;
   if(far)stick(origin,head,r,stem);
   else {
    stick(origin,knee,r,stem,fine);stick(knee,head,r*.76,stem,true);
    if(!blade&&!rosette)for(let j=0;j<(fine?3:1);j++){
     const d=a+Math.PI*j+.35,z=h*(.25+.19*j);
     const len=(stalk?.72:.54)*L*(1-.14*j);
     const at=[knee[0]+.31*(j-1)*head[0],knee[1]+.31*(j-1)*head[1],z];
     leaf(at,d,len,Math.max(.006,len*aspect*.51),len*(trail?-.23:.26),foliage,.88+.13*j,fine);
     if(id===96&&fine)for(const s of [-.88,.88])leaf(at,d+s,len*.8,len*.28,len*.12,foliage,1.08);
    }
   }
   const radius=Math.min(stalk?.146:.081,L*(stalk?.41:.31),H*(blade?.164:.22))*(.9+.18*rnd(84+i));
   if(ripe)berries(head,radius*.43,i);
   else if(flowerSeason&&faded<.5+rnd(276+i)*.56){
    bloom(head,radius,i);
   }else if(spent||dryStem||clock>=c.last+1){
    jewel(head,radius*.42,radius*.69,snow>.23?snowColor:dry,1);
    if(fine&&!dryStem)leaf([head[0],head[1],height*.012],a,radius,radius*.36,radius*.14,flower,.77);
   }else{
    jewel(head,radius*.36,radius*.61,foliage,1.12);
   }
  }
 }
 if(woody)shrub();else herbs();
 // A few shed leaves settle under a deciduous crown. The last leaves
 // drift only while the canopy is actually losing its colour.
 if(fine&&woody&&!evergreen&&autumn>.36&&snow<.28&&n+4<=max){
  for(let j=0;j<4;j++){
   const q=phi+j*GOLD,r=Math.min(L*.16,.13);
   const pos=[cos(q)*L*.88,sin(q)*W*.86,.009];
   leaf(pos,q+rnd(147+j),r,r*.37,.008,j%2?dry:gold,.8);
  }
 }
 // Wind-driven visitors are sparse. They rest on a flowering patch for a
 // moment between short flights and shelter in darkness, rain and snow.
 if(fine&&flowerSeason&&!env.night&&rain<.1&&wind<.79&&rnd(253)<.18&&n+4<=max&&crush<.15){
  const u=time*.96+phi,flap=Math.sin(u*21)*.67;
  const p=[L*.67*cos(u),W*.65*sin(u*1.34),H+Math.min(.036,H*.09)+Math.min(.11,H*.14)*(1+sin(2*u))];
  const col=rnd(256)<.43?'#f6e8c9':'#ee9133';
  for(let side of [-1,1])leaf(p,u+side*Math.PI/2,.039,.023,flap*.046,col,1.1);
  stick(p,[p[0]+.021*cos(u),p[1]+.021*sin(u),p[2]+.008],.005,'#4a3322',true);
 }
}
root.DriveFlora=Object.freeze({catalog,draw});
})(globalThis);


/* Street furniture in metres. X runs along the frontage, minus Y faces the street.
   Keep the contact envelope independent of viewing distance and weather. */
(function(root){
'use strict';
const rows=[
 [1,'Drewniana ławka parkowa',1.86,.66,.92],
 [2,'Metalowa ławka miejska',1.82,.64,.88],
 [3,'Betonowa ławka bez oparcia',1.92,.55,.46],
 [4,'Kosz na śmieci',.55,.5,.97],
 [5,'Kosz na psie odchody',.4,.31,1.27],
 [6,'Publiczna popielniczka',.24,.24,1.04],
 [7,'Fontanna',3.48,3.48,1.83],
 [8,'Pomnik',1.55,1.32,3.62],
 [9,'Zegar miejski',.98,.43,3.46],
 [10,'Publiczne poidełko',.52,.48,1.09],
 [11,'Latarnia uliczna',.25,1.13,5.68],
 [12,'Niska latarnia parkowa',.41,.41,1.12],
 [13,'Hydrant przeciwpożarowy',.48,.3,.92],
 [14,'Studzienka kanalizacyjna',.69,.69,.015,false],
 [15,'Kratka odpływowa',.55,.37,.014,false],
 [16,'Słupek zabezpieczający chodnik',.16,.16,.92],
 [17,'Barierka dla pieszych',2.27,.1,1.12],
 [18,'Szafka elektryczna',.88,.43,1.21],
 [19,'Skrzynka telekomunikacyjna',.55,.37,.9],
 [20,'Kamera monitoringu',.42,.54,3.79],
 [21,'Bariera energochłonna',4.2,.24,.81],
 [22,'Słupek odblaskowy',.14,.09,1.04],
 [23,'Lusterko drogowe',.86,.2,2.62],
 [24,'Fotoradar',.55,.52,3.11],
 [25,'Sygnalizator świetlny',.39,.52,3.34],
 [26,'Przycisk dla pieszych',.19,.21,1.32],
 [27,'Próg zwalniający',3.3,.76,.076,false],
 [28,'Tablica kierunkowa',2.32,.15,2.46],
 [29,'Elektroniczna tablica prędkości',1.1,.24,2.88],
 [30,'Ekran akustyczny',3.66,.32,3.5],
 [31,'Parkomat',.46,.43,1.68],
 [32,'Szlaban parkingowy',3.2,.37,1.2],
 [33,'Ładowarka samochodów elektrycznych',.74,.48,1.73],
 [34,'Stojak na rowery',2.65,1.49,.91],
 [35,'Zadaszona wiata rowerowa',3.64,2.16,2.41],
 [36,'Wiata autobusowa',4.04,1.64,2.69],
 [37,'Tablica z rozkładem jazdy',.75,.18,2.07],
 [38,'Automat biletowy',.68,.56,1.79],
 [39,'Betonowy ogranicznik parkingowy',1.68,.22,.16],
 [40,'Samoobsługowa stacja naprawy rowerów',.88,.62,1.53],
 [91,'Pachołek drogowy',.42,.42,.74],
 [92,'Tymczasowa zapora drogowa',2.4,.51,1.2],
 [93,'Przenośny sygnalizator świetlny',.73,.6,2.18],
 [94,'Kontener budowlany',3.72,1.9,1.38],
 [95,'Rusztowanie',3.65,1.2,4.74],
 [96,'Pomarańczowa tyczka śniegowa',.067,.067,1.99],
 [97,'Skrzynia z piaskiem do posypywania drogi',1.24,.84,.84],
 [98,'Siatka zabezpieczająca przed spadającymi kamieniami',4.18,.43,2.93],
 [99,'Drewniana wiata na drewno opałowe',2.7,1.43,2.21],
 [100,'Zbiorcze stanowisko skrzynek pocztowych przy wiejskiej drodze',2.73,.65,1.98]
];
const catalog=rows.map(([id,name,length,width,height,solid=true])=>Object.freeze({id,name,length,width,height,solid}));
const defs=Object.fromEntries(catalog.map(d=>[d.id,d]));
const tau=Math.PI*2,seg=[63,6,91,79,102,109,125,7,127,111];
const steel='#84959b',light='#b7c4c4',edge='#d5d9d4',black='#192529',dark='#36444a',ink='#253137',chalk='#f1eee1',
 red='#be392e',amber='#ed9a31',orange='#ed621e',rust='#965638',blue='#295e92',lemon='#f1c93f',sky='#9ac3c8',moss='#708348',
 stone='#a8a9a0',timber='#976239',pine='#c48b55',green='#305949',leaf='#497367',navy='#21415e',silver='#c9d0c4';
function draw(obj,env,api){
 const id=obj.type,d=defs[id];if(!d)return;
 const {box:B,rod:R,poly:P,quad:Q,ball:S}=api;
 const {length:L,width:W,height:H}=d;
 const seed=obj.seed>>>0,{t=0,minute=0,night=false,far=false,rain=0,wear=.2,snow=0,wind=0,near=0,hit=0}=env;
 const fine=!!env.detail&&!far, wet=rain>.16,white=night?'#fff0b7':chalk;
 const pick=(arr,n=0)=>arr[(seed+n)%arr.length],paint=pick([green,navy,'#6e3633','#414b4a','#536e77']);
 const wood=wet?'#73472f':pick([timber,pine,'#ac7044','#8b6646']),metal=wear>.67?'#75695d':steel;
 const snowPaint=snow>.24?'#e5edef':null;
 const side=seed%2?1:-1;
 // Flat applied markings are single polygons, including the seven-segment display.
 function front(x,y,z,l,h,c){Q([x-l/2,y,z-h/2],[x+l/2,y,z-h/2],[x+l/2,y,z+h/2],[x-l/2,y,z+h/2],c);}
 function top(x,y,z,l,w,c){Q([x-l/2,y-w/2,z],[x+l/2,y-w/2,z],[x+l/2,y+w/2,z],[x-l/2,y+w/2,z],c);}
 function stroke(x,y,z,u,v,w,c){
  const den=Math.hypot(u-x,v-z)||1,dx=(v-z)*w/(2*den),dz=(x-u)*w/(2*den);
  Q([x+dx,y,z+dz],[u+dx,y,v+dz],[u-dx,y,v-dz],[x-dx,y,z-dz],c);
 }
 function disk(x,y,z,rx,rz,c,n=fine?16:8,flat=false){
  const p=[];for(let i=0;i<n;i++){const a=tau*i/n,b=rz*Math.sin(a);p.push([x+rx*Math.cos(a),y+(flat?b:0),z+(flat?0:b)]);}P(p,c);
 }
 function tube(x,y,z,h,r,cap,c,n=fine?10:6){
  const a=[],b=[];for(let i=0;i<n;i++){const angle=tau*i/n,cs=Math.cos(angle),sn=Math.sin(angle);a.push([x+r*cs,y+r*sn,z]);b.push([x+cap*cs,y+cap*sn,z+h]);}
  for(let i=0;i<n;i++){const j=(i+1)%n;P([a[i],a[j],b[j],b[i]],c,.85+.16*Math.cos(.63+tau*i/n));}
  P(b,c,1.07);
 }
 function post(x,y,h,w,c=metal,z=0){B(x,y,z+h/2,w,w,h,c);}
 function foot(x=0,y=0,w=.27){B(x,y,.063,w,w,.126,dark);if(fine)for(const k of [-1,1])disk(x+w*.34*k,y-w*.3,.128,.012,.012,light,6,true);}
 function decal(x,y,z){
  if(!fine)return;
  front(x,y,z,.069,.108,wear>.51?'#cab98f':chalk);
  front(x,y-.002,z+.028,.06,.029,pick([red,blue,green]));
  for(let n=0;n<3;n++)front(x,y-.003,z-.005-.012*n,.041-.006*n,.004,dark);
 }
 function chipping(x,y,z,l,h,c){
  if(!fine||wear<.24)return;
  for(let n=0;n<1+wear*7;n++){
   const u=x+l*(((seed+31*n)%71)/71-.5)*.87,v=z+h*(((seed+27*n)%43)/43-.5)*.89;
   const a=l*(.011+.007*((seed+n)%5)),b=h*.032;
   Q([u-a,y,v],[u,y,v-b],[u+a*.85,y,v+b*.2],[u+a*.24,y,v+b],c);
  }
 }
 function digit(n,x,y,z,w,h,c){
  const m=seg[n];for(let i=0;i<7;i++)if(m&(1<<i)){
   if(i%3===0)front(x,y,z+(i===0?h:i===3?-h:0)*.5,w,w*.16,c);
   else front(x+(i<3?1:-1)*w*.49,y,z+(i===1||i===5?1:-1)*h*.25,w*.16,h*.42,c);
  }
 }
 function tileRoof(x,y,z,l,w,c,rise=.2){
  for(const k of [-1,1]){
   Q([x-l/2,y,z],[x+l/2,y,z],[x+l/2,y+k*w/2,z-rise],[x-l/2,y+k*w/2,z-rise],snowPaint||c);
   front(x,y+k*w/2,z-rise-.028,l,.056,wood);
  }
  for(const k of [-1,1])P([[x+k*l/2,y-w/2,z-rise],[x+k*l/2,y+w/2,z-rise],[x+k*l/2,y,z]],wood);
  if(fine&&!snowPaint)for(let n=-6;n<=6;n++){
   const u=x+l*n/14;Q([u-.009,y,z+.006],[u+.009,y,z+.006],[u+.009,y-w/2,z-rise+.006],[u-.009,y-w/2,z-rise+.006],dark);
  }
 }
 function straps(w,y,z,h,count,c){
  for(let i=0;i<count;i++){
   const x=w*((i+.5)/count-.5),p=.19*w/count;
   Q([x-p*1.7,y,z-h*.5],[x+.3*p,y,z-h*.5],[x+p*1.7,y,z+h*.5],[x-.3*p,y,z+h*.5],c);
  }
 }
 // Beyond street-reading distance only the identifying silhouette and colour blocks survive.
 if(far){
  if(id<=3){for(const k of [-1,1])B(k*.7,0,.2,.1,.42,.4,id===3?stone:metal);B(0,-.03,.422,L,.49,.076,id===1?wood:id===2?paint:stone);if(id!==3)front(0,.25,.65,L,H-.42,id===1?wood:paint);return;}
  if(id===4||id===5||id===6){B(0,0,H*.47,L*.87,W*.86,H*.94,id===4?paint:id===5?green:metal);B(0,0,H*.955,L,W,.09,dark);front(0,-W*.44,H*.78,L*.6,.12,black);return;}
  if(id===7){tube(0,0,0,.43,1.67,1.72,stone,8);disk(0,0,.434,1.53,1.53,sky,8,true);tube(0,0,.44,1.3,.19,.062,edge,4);return;}
  if(id===8){B(0,0,.46,L,W,.92,stone);tube(0,0,.92,2.65,.58,.22,paint,5);return;}
  if(id===10){post(0,0,.91,.21,metal);B(0,0,.94,.5,.47,.1,light);return;}
  if(id===11||id===12){post(0,id===11?.324:0,H-.2,.13,dark);if(id===11)R([0,.324,H-.43],[0,-.252,H-.08],.05,metal);B(0,id===11?-.306:0,H-.125,.25,id===11?.51:.3,.21,night?white:light);return;}
  if(id===13){post(0,0,.88,.21,red);B(0,0,.61,.47,.16,.14,steel);return;}
  if(id===16||id===22||id===96){post(0,0,H,L,id===96?orange:id===16?paint:chalk);front(0,-L*.51,H*.8,L,.17,id===22?black:white);return;}
  if(id===17||id===21||id===92||id===98){for(const k of [-1,1])post(k*L*.45,0,H,.075,metal);front(0,-.05,H*.78,L,id===17?.11:.34,id===92?chalk:light);if(id===92)straps(L,-.06,H*.78,.34,5,red);if(id===98)for(let n=-3;n<=3;n++)stroke(.54*n-.21,0,.15,.54*n+.22,H-.06,.027,metal);return;}
  if(id===32){post(-1.4,0,H,.32,orange);B(0,0,1.01,L,.07,.12,chalk);straps(2.5,-.04,1.01,.12,5,red);return;}
  if(id===34){for(let k=-1;k<=1;k++){front(.83*k-.284,.228,.43,.072,.82,metal);front(.83*k,.228,.8,.62,.072,metal);front(.83*k+.284,.228,.43,.072,.82,metal);}return;}
  if(id===35||id===36||id===95||id===99||id===100){
   for(const k of [-1,1])post(k*L*.45,0,H-.1,.098,id>=99?wood:steel);
   B(0,0,H-.08,L,W,.14,snowPaint||paint);
   if(id===95){for(let i=1;i<4;i++)top(0,0,i*1.15,L,W,wood);}
   else front(0,.12,H*.55,L*.91,H*(id===100?.24:.63),id===99?wood:id===100?paint:sky);
   return;
  }
  if(id===25||id===93){
   post(0,0,H-.65,.096,steel);B(0,0,H-.5,.38,.28,.995,ink);
   const lit=['red','yellow','green'].indexOf(env.signal);
   for(let i=0;i<3;i++)disk(0,-.143,H-.181-i*.325,.121,.121,i===lit?['#ff4533','#ffcf33','#5ee587'][i]:dark);
   if(id===93)B(0,0,.18,.7,.52,.32,lemon);
   return;
  }
  if([9,20,23,24,26,28,29,37].includes(id)){
   const h=id===9?.98:id===20?.2:id===23?.85:id===26?.3:id===28?.54:.96;
   post(0,0,H-h*.48,.096,steel);
   if(id===9||id===23){disk(0,-.06,H-h/2,h/2,h/2,id===9?ink:orange);disk(0,-.07,H-h/2,h*.43,h*.43,id===9?chalk:sky);}
   else B(0,0,H-h*.5,L,Math.min(W,.24),h,id===28?green:id===24||id===26?lemon:id===37?chalk:dark);
   return;
  }
  if([18,19,30,31,33,38,39,40,94,97].includes(id)){
   const c=({18:steel,19:stone,30:green,31:blue,33:chalk,38:lemon,39:stone,40:red,94:orange,97:lemon})[id];
   B(0,0,H/2,L,W,H,c);front(0,-W*.51,H*.78,L*.67,H*.18,id===30?sky:dark);return;
  }
  if(id===91){B(0,0,.033,L,W,.066,black);tube(0,0,.064,.65,.163,.038,orange,5);front(0,-.117,.43,.164,.109,chalk);return;}
 }
 switch(id){
 case 1:case 2:case 3:{
  const slab=id===3,steelSeat=id===2,seat=slab?(wet?'#82867f':stone):steelSeat?(wear>.65?'#4f6765':paint):wood;
  for(const k of [-1,1]){
   const x=k*.705;
   B(x,0,.205,slab?.22:.095,.45,.41,slab?stone:metal);
   if(!slab){
    R([x,.147,.29],[x,.28,H-.036],.034,metal);
    if(fine){B(x,0,.026,.16,.54,.052,dark);B(x,-.026,.654,.053,.43,.05,metal);post(x,-.194,.255,.045,metal,.38);}
   }
  }
  const n=fine&&!slab?(steelSeat?8:4):1,back=fine?(steelSeat?5:3):1;
  for(let j=0;j<n;j++){
   const y=-.305+(j+.5)*.51/n;B(0,y,slab?.393:.422,L,.51/n-(steelSeat?.018:.008),slab?.134:.076,seat);
   if(fine&&!slab)for(const k of [-1,1])disk(k*.707,y,.462,.008,.008,light,5,true);
  }
  if(!slab)for(let j=0;j<back;j++){
   const z=.528+(j+.5)*(H-.528)/back,y=.228+(z-.528)*.154;
   B(0,y,z,L,.047,(H-.528)/back-.016,seat);
   if(fine)chipping(0,y-.026,z,L*.9,.094,steelSeat?rust:pine);
  }
  if(slab&&fine){
   stroke(-.56,-.253,.455,-.42,.416,.011,dark);stroke(-.42,-.253,.416,-.48,.345,.008,dark);
   chipping(0,-.254,.372,L,.073,moss);
  }
  if(wet||snowPaint)top(-.17,-.19,.463,1.12,snowPaint?.18:.023,snowPaint||'#929e9d');
  if(steelSeat)chipping(.705,-.227,.202,.089,.35,rust);
  break;
 }
 case 4:case 5:case 6:{
  const dog=id===5,ash=id===6,col=dog?green:ash?steel:paint;
  if(dog){
   post(0,.092,1.238,.071);B(0,-.03,.67,.39,.24,.58,green);B(0,-.035,.991,.399,.239,.063,dark);
   B(0,-.011,1.16,.266,.165,.216,col);front(0,-.098,1.12,.16,.035,black);
   if(fine){front(0,-.101,1.073,.103,.091,'#c8d79d');for(const k of [-1,1])for(let j=0;j<2;j++)disk(.045*k*(1+j*.55),-.154,.738-j*.043,.019,.026,chalk,7);disk(0,-.154,.638,.058,.048,chalk);}
  }else{
   tube(0,0,0,.075,L*.43,L*.41,dark);
   tube(0,0,.075,H-.178,L*.36,W*.475,col);
   tube(0,0,H-.105,.1,W*.5,W*.47,dark);
   disk(0,0,H-.003,W*.38,W*.38,black,12,true);
   if(ash){
    front(0,-.115,.88,.1,.082,black);front(0,-.105,.72,.069,.009,chalk);
    if(fine)for(let i=-2;i<=2;i++)top(i*.034,0,H,.01,.11,silver);
   }else{
    if(fine)for(let i=0;i<12;i++){const a=i*tau/12;R([.197*Math.cos(a),.197*Math.sin(a),.114],[.239*Math.cos(a),.239*Math.sin(a),.85],.011,wear>.65&&i%3===0?rust:light);}
    if(wear>.55&&!hit)for(let i=0;i<(fine?7:2);i++)B(.132*Math.cos(i*2),.11*Math.sin(i*2),H+.027+.077*(i%2),.153,.133,.131,pick([ink,chalk,'#bea481',green],i),i);
    if(fine){
     decal(.015,-.227,.614);
     // Loose paper crouches on wet ground. A dry gust lifts the free corner.
     if(!hit&&wear>.55){
      const phase=t*.93+seed,flutter=wet?0:wind*Math.sin(t*6.1+seed),u=.146*Math.sin(phase)*wind,v=-.233-.023*Math.cos(phase);
      Q([u-.062,v-.025,.011],[u+.044,v-.024,.012],[u+.064,v+.026,.014+.039*Math.abs(flutter)],[u-.051,v+.027,.026+.013*flutter],chalk);
     }
    }
   }
  }
  break;
 }
 case 7:{
  const run=!(snow>.14||env.month===1||env.month===2||env.month===12);
  tube(0,0,0,.435,1.61,1.74,stone,fine?20:11);
  disk(0,0,.437,1.56,1.56,run?'#63939d':snowPaint||steel,fine?20:11,true);
  tube(0,0,.44,.65,.26,.13,metal);
  tube(0,0,1.09,.18,.14,.51,wear>.42?'#52847a':light);
  if(run){
   const clock=t%8;
   tube(0,0,1.27,.44+.111*Math.cos(clock*4),.067,.021,white);
   for(let k=0;k<(fine?8:4);k++){
    const a=tau*k/(fine?8:4),n=fine?8:1;
    for(let j=0;j<n;j++){
     const at=u=>[(.48+.69*u)*Math.cos(a)+wind*u*.06,(.48+.69*u)*Math.sin(a),1.27-.828*u*u];
     const a1=at(j/n),a2=at((j+1)/n);Q(a1,a2,[a2[0]+.025,a2[1]+.024,a2[2]],[a1[0]+.025,a1[1]+.024,a1[2]],(j+Math.floor(clock*15))%4?sky:chalk);
    }
    if(fine)disk(1.16*Math.cos(a),1.16*Math.sin(a),.446,.079+.036*Math.cos(clock*6+k),.09,sky,9,true);
   }
  }
  break;
 }
 case 8:{
  B(0,0,.108,L,W,.216,stone);B(0,0,.553,1.21,1.05,.674,metal);B(0,0,.967,1.34,1.15,.154,light);
  tube(0,0,1.043,2.309,.563,.223,wear>.4?'#659184':'#536e68',4);
  tube(0,0,3.352,.264,.223,.013,wear>.4?'#779e89':'#617c77',4);
  front(0,-.528,.59,.72,.349,'#977945');
  if(fine){
   for(let i=0;i<6;i++)front(0,-.53,.694-i*.041,i%3===2?.288:.481,.012,ink);
   for(const k of [-1,1])disk(.325*k,-.532,.69,.014,.014,lemon);
   chipping(0,-.663,.101,L,.15,moss);
  }
  break;
 }
 case 9:{
  foot();post(0,0,3.035,.104,paint);
  R([0,.171,2.966],[0,-.166,2.966],.487,dark);
  for(const k of [-1,1]){
   const y=.171*k;
   disk(0,y,2.966,.436,.436,white,fine?24:12);
   if(fine)for(let j=0;j<12;j++){const a=tau*j/12;stroke(.364*Math.cos(a),y+k*.003,2.966+.364*Math.sin(a),.405*Math.cos(a),2.966+.405*Math.sin(a),j%3?.011:.021,dark);}
   for(const period of [60,720]){const a=tau*(minute%period)/period,r=period===60?.352:.241;stroke(0,y+k*.005,2.966,-k*r*Math.sin(a),2.966+r*Math.cos(a),period===60?.019:.032,ink);}
   disk(0,y+k*.007,2.966,.028,.028,red);
  }
  decal(0,-.054,1.368);break;
 }
 case 10:{
  tube(0,0,0,.127,.208,.165,dark);tube(0,0,.127,.711,.134,.105,paint);
  tube(0,0,.838,.103,.114,.24,metal);disk(0,0,.943,.19,.19,dark,10,true);
  R([0,.16,.94],[0,.16,1.068],.024,light);R([0,.16,1.068],[0,.01,1.038],.023,light);
  front(0,-.12,.763,.051,.052,sky);if(fine){disk(0,0,.947,.055,.055,metal,8,true);if((t+seed)%13<4)R([0,.01,1.025],[0,0,.955],.006,sky);}
  break;
 }
 case 11:case 12:{
  foot(0,id===11?.384:0,id===11?.25:.28);
  if(id===11){
   tube(0,.384,0,5.08,.105,.055,metal);
   R([0,.384,5.08],[0,.155,5.468],.056,metal);R([0,.155,5.468],[0,-.23,5.538],.047,metal);
   B(0,-.337,5.58,.247,.568,.134,dark);B(0,-.337,5.486,.217,.515,.068,white);
   if(fine){decal(0,.291,1.18);for(let k=-2;k<=2;k++)top(0,-.337+k*.09,5.45,.189,.064,night?'#fffbd9':light);}
  }else{
   tube(0,0,0,.758,.132,.105,paint);tube(0,0,.758,.263,.119,.151,white);tube(0,0,1.021,.096,.203,.074,dark);
   if(fine)for(let n=0;n<5;n++)tube(0,0,.76+n*.047,.018,.15,.15,metal);
  }
  break;
 }
 case 13:{
  const c=wear>.72?rust:red;
  tube(0,0,0,.087,.149,.143,dark);tube(0,0,.087,.644,.092,.119,c);
  tube(0,0,.731,.063,.139,.139,c);tube(0,0,.794,.114,.139,.043,c);
  R([-.224,0,.603],[.224,0,.603],.073,red);
  for(const k of [-1,1]){R([.182*k,0,.603],[.239*k,0,.603],.089,metal);if(fine)R([.152*k,0,.56],[.144*k,0,.289],.007,dark);}
  if(fine){tube(0,0,.389,.064,.109,.115,white);chipping(0,-.103,.227,.107,.219,rust);}
  break;
 }
 case 14:case 15:{
  const round=id===14,h=H+.005;
  if(round){disk(0,0,h,L/2,W/2,ink,16,true);disk(0,0,h+.002,.304,.304,metal,16,true);}
  else{top(0,0,h,L,W,dark);top(0,0,h+.002,L-.056,W-.05,steel);}
  if(!far){
   const n=fine?5:3;
   for(let i=-n;i<=n;i++){
    const x=i*(round?.249:.204)/n,w=round?2*Math.sqrt(.282**2-x*x):.241;
    if(round){for(const k of [-1,1])top(x,k*w*.239,h+.005,.024,w*.38,dark);}
    else top(x,0,h+.005,.024,w,ink);
   }
   if(round&&fine)disk(0,0,h+.008,.084,.084,metal,11,true);
   if(wet)top(0,-.136,h+.009,.38,.012,light);
  }
  break;
 }
 case 16:case 22:case 96:{
  const c=id===96?orange:id===22?chalk:paint;
  const tilt=side*(wear>.5?.051:0)+side*hit*.093;
  const at=z=>[tilt*z/H,0,z];
  R([0,0,0],at(H),L*.48,c);
  if(id!==96)foot(0,0,L*1.19);
  if(id===22){
   stroke(at(H-.34)[0],-.069,H-.34,at(H-.077)[0],H-.077,.132,black);
   front(at(.84)[0],-.074,.84,.066,.093,near>.18?white:amber);
  }else{
   for(let i=0;i<(id===96?2:1);i++)R(at(H-.24-.139*i),at(H-.156-.139*i),L*.51,id===96?white:near>.3?lemon:red);
   if(id===16)chipping(tilt*.35,-.077,.41,.092,.43,rust);
  }
  break;
 }
 case 17:case 21:case 92:case 98:{
  const guard=id===21,mesh=id===98,works=id===92;
  for(const k of [-1,1]){
   const x=k*(L*.5-(works?.29:guard?.37:.067));post(x,.005,H,guard?.123:mesh?.118:.072,works?chalk:metal);
   if(works){B(x,0,.061,.237,.51,.122,dark);B(x,0,1.131,.128,.124,.139,night&&Math.floor(t*2)%2?lemon:amber);}
  }
  if(works){
   for(const z of [.377,.864]){B(0,-.058,z,L,.066,.232,chalk);straps(L,-.094,z,.232,7,red);}
   if(fine)chipping(0,-.095,.86,L,.187,stone);
  }else if(guard){
   const points=[[.725,-.047],[.67,-.118],[.574,-.073],[.484,-.119],[.421,-.045]];
   for(let i=0;i<4;i++){const [z,y]=points[i],[z2,y2]=points[i+1];P([[-L/2,y,z],[L/2,y,z],[L/2,y2,z2],[-L/2,y2,z2]],steel,i%2?.78:1.12);}
   for(const k of [-1,1]){
    front(k*1.737,-.124,.573,.112,.128,k<0?white:orange);
    if(fine){for(const n of [-1,1])disk(k*1.59,-.122,.57+n*.092,.016,.016,dark,6);chipping(k*1.265,-.124,.464,.71,.053,rust);}
   }
  }else if(mesh){
   const n=fine?15:7;
   for(const k of [-1,1])for(let i=-n;i<n;i++){
    const x=i*L/(2*n),end= x+k*1.46,clipped=Math.min(L*.5,Math.max(-L*.5,end));
    if(Math.abs(clipped-x)>.02)stroke(x,0,.046,clipped,.046+(H-.058)*Math.abs((clipped-x)/1.46),fine?.014:.024,metal);
   }
   for(const z of [.08,H-.04])B(0,0,z,L,.064,.056,dark);
   if(fine)for(let n=0;n<6;n++)S(-1.73+n*.689,.119,.132,.228,.134,.122,n%2?stone:metal);
  }else{
   for(const z of [.219,H-.05])B(0,0,z,L,.067,.077,paint);
   const n=fine?15:8;for(let i=1;i<n;i++)front((i/n-.5)*2.13,0,.647,.029,.841,metal);
   if(fine)chipping(0,-.036,H-.046,L,.063,rust);
  }
  break;
 }
 case 18:case 19:{
  const c=id===18?pick([leaf,steel,stone]):'#abb5b2';
  B(0,0,.099,L*.94,W*.95,.198,dark);B(0,0,H*.5+.061,L-.037,W-.035,H-.145,c);B(0,0,H-.032,L,W,.063,snowPaint||light);
  const y=-W/2+.014;
  if(id===18){
   front(0,y,H*.55,.012,H*.755,dark);
   P([[-.31,y-.004,.694],[-.129,y-.004,.694],[-.218,y-.004,.849]],lemon);
   stroke(-.206,y-.007,.803,-.239,.757,.019,ink);stroke(-.239,y-.007,.757,-.199,.757,.015,ink);stroke(-.199,y-.007,.757,-.223,.711,.016,ink);
  }
  if(fine){
   for(let j=0;j<5;j++)front(L*.214,y-.005,H-.127-.027*j,L*.26,.012,dark);
   front(.059,y-.007,H*.58,.022,.114,ink);decal(-.12,y-.013,.468);
   chipping(0,y-.01,.252,L*.88,.146,rust);
   if(wear>.68)for(let i=0;i<8;i++)stroke(-L*.31+i*.079*L,y-.012,.29+.08*Math.sin(i*2),-L*.31+(i+1)*.079*L,.29+.08*Math.sin(i*2+2),.017,navy);
  }
  break;
 }
 case 20:{
  foot();post(0,.18,3.65,.118,metal);
  R([0,.18,3.48],[0,-.117,3.61],.041,dark);
  B(0,-.063,3.655,.263,.378,.172,chalk);B(0,-.088,3.749,.297,.412,.043,light);
  disk(0,-.254,3.644,.067,.067,black);disk(0,-.256,3.644,.037,.037,navy);
  if(fine){disk(.013,-.258,3.66,.008,.008,white);disk(.102,-.257,3.628,.009,.009,red);decal(0,.119,1.286);}
  break;
 }
 case 23:{
  const x=side*.104*wear;
  R([0,0,0],[x,0,2.218],.048,metal);
  R([x,.079,2.188],[x,-.071,2.188],.421,orange);
  disk(x,-.074,2.188,.376,.376,light);disk(x,-.076,2.188,.358,.358,sky);
  if(!far){
   P([[x-.351,-.078,2.205],[x+.351,-.078,2.205],[x+.273,-.078,1.998],[x,-.078,1.843],[x-.273,-.078,1.998]],leaf);
   Q([x-.04,-.08,2.205],[x+.04,-.08,2.205],[x+.159,-.08,1.899],[x-.12,-.08,1.893],dark);
   if(near>.13)for(const k of [-1,1])disk(x+k*.046,-.082,2.031,.028,.018,white);
   if(fine){
    for(let i=0;i<14;i+=2){const a=tau*i/14;disk(x+.397*Math.cos(a),-.079,2.188+.397*Math.sin(a),.021,.021,chalk,6);}
    stroke(x-.244,-.084,2.298,x-.056,2.44,.02,white);
   }
  }
  break;
 }
 case 24:{
  const u=side*.053*wear;
  foot();R([0,0,0],[u,0,2.406],.079,metal);
  B(u,0,2.677,.503,.477,.818,lemon);B(u,0,3.078,.544,.518,.064,snowPaint||metal);
  front(u,-.241,2.689,.376,.619,black);
  disk(u,-.244,2.84,.123,.123,steel);disk(u,-.247,2.84,.095,.095,navy);
  front(u,-.245,2.514,.222,.124,silver);
  if(fine){for(let i=0;i<7;i++)front(u-.087+.029*i,-.248,2.514,.006,.11,steel);disk(u-.031,-.25,2.883,.021,.021,sky);decal(u*.5,-.079,1.178);}
  break;
 }
 case 25:case 93:{
  const portable=id===93,y=portable?-.018:-.021;
  if(portable){
   B(0,0,.191,.722,.506,.309,lemon);
   for(const k of [-1,1])R([k*.258,0,.122],[k*.362,0,.122],.12,black);
  }else foot();
  post(0,0,H-.602,.098,metal);B(0,y,H-.504,.374,.279,1.008,ink);
  // A roadside spare never creates a second, unsynchronised right of way.
  const active=['red','yellow','green'].indexOf(env.signal);
  for(let i=0;i<3;i++){
   const z=H-.181-i*.325,c=i===active?['#ff4533','#ffcf33','#5ee587'][i]:['#4c302d','#514737','#213f36'][i];
   disk(0,y-.141,z,.14,.14,black);
   disk(0,y-.145,z,.119,.119,c);
   Q([-.144,y-.141,z+.119],[.144,y-.141,z+.119],[.131,y-.242,z+.081],[-.131,y-.242,z+.081],dark);
   if(fine){
    for(const k of [-1,1])Q([k*.143,y-.141,z+.12],[k*.131,y-.242,z+.081],[k*.13,y-.22,z-.01],[k*.143,y-.141,z-.012],black);
    if(active===i)disk(-.027,y-.148,z+.026,.059,.059,['#ff8f63','#fff689','#aaffb8'][i]);
   }
  }
  if(fine&&!portable)decal(0,-.052,1.417);break;
 }
 case 26:{
  post(0,.048,H,.091,dark);B(0,-.034,1.035,.183,.141,.29,lemon);
  disk(0,-.108,1.04,.063,.063,ink);disk(0,-.11,1.04,.049,.049,'#75afd0');
  if(fine){for(let i=0;i<3;i++)front(-.041+i*.042,-.111,.927,.02,.009,dark);disk(0,-.111,1.143,.01,.01,env.signal==='green'?white:dark);}
  break;
 }
 case 27:{
  const n=far?4:10;
  for(let i=0;i<n;i++){
   const x=(i/n-.5)*L,x2=x+L/n-.007,c=i%2?wear>.58?'#be9543':lemon:ink;
   for(const k of [-1,1]){
    Q([x,k*.38,.007],[x2,k*.38,.007],[x2,k*.095,H],[x,k*.095,H],c);
    if(fine)disk((x+x2)*.5,k*.227,.047,.02,.017,metal,7,true);
   }
   top((x+x2)*.5,0,H,x2-x,.19,c);
  }
  break;
 }
 case 28:case 29:case 37:{
  const timetable=id===37,digital=id===29;
  const h=timetable?.883:digital?1.068:.628;
  const x=side*.13*wear*wear,z=H-h*.5;
  R([0,0,0],[x,0,z],.057,metal);
  B(x,0,z,L,W,h,digital?dark:light);
  const y=-W/2-.003;
  front(x,y,z,L-.04,h-.045,digital?ink:timetable?chalk:pick([green,'#18665e','#2f664d']));
  if(digital){
   const speed=Math.round(Math.min(199,Math.abs(env.speed||0))),c=speed>50?'#f16546':'#aae461';
   front(x,y-.003,z+.34,.883,.072,'#8a9c8f');
   const s=String(speed);
   for(let i=0;i<s.length;i++)digit(Number(s[i]),x+.288*(i-(s.length-1)/2),y-.006,z-.016,.213,.412,c);
   if(fine){
    for(const k of [-1,1])for(let i=0;i<3;i++)disk(x+.462*k,y-.009,z+(i-1)*.357,.018,.018,metal,7);
    for(let i=0;i<4;i++)front(x-.144+i*.092,y-.005,z-.374,.068,.026,edge);
   }
  }else if(timetable){
   front(x,y-.004,z+.342,L-.075,.126,blue);front(x,y-.005,z+.338,.28,.028,chalk);
   for(let i=0;i<(fine?3:1);i++){
    const u=x+(fine?i-1:0)*.213;
    front(u,y-.004,z-.062,fine?.192:.596,.608,'#d1dbe2');
    for(let n=0;n<(fine?12:5);n++)front(u,y-.006,z+.202-n*(fine?.045:.109),fine?.151-.023*(n%3):.47,n===0?.028:.011,n===0?red:dark);
   }
  }else{
   const k=side;
   front(x,y-.005,z+.239,L-.121,.014,chalk);front(x,y-.005,z-.239,L-.121,.014,chalk);
   front(x-.242*k,y-.007,z+.041,1.08,.057,chalk);front(x-.368*k,y-.007,z-.077,.825,.031,edge);
   stroke(x+.407*k,y-.011,z,x+.887*k,z,.072,chalk);
   for(const sign of [-1,1])stroke(x+.721*k,y-.013,z+.148*sign,x+.894*k,z,.071,chalk);
   if(fine){chipping(x,y-.014,z+.147,2.013,.148,light);decal(x*.67,-.058,1.208);}
  }
  break;
 }
 case 30:{
  const c=pick(['#386565','#5a7872','#627c55','#416d57']);
  for(const k of [-1,1])post(k*1.759,0,H,.14,metal);
  B(0,0,1.07,3.46,.176,2.14,c);B(0,0,2.739,3.46,.113,1.203,sky);
  B(0,0,3.399,L,.248,.135,snowPaint||metal);
  for(let i=0;i<(fine?17:5);i++)front(0,-.091,.068+i*(fine?.123:.465),3.46,.031,green);
  for(const k of [-1,1])stroke(k*.79,-.062,2.183,k*.79+.367,3.286,.064,light);
  if(fine){
   chipping(.16,-.095,.193,3.23,.369,moss);
   if(wear>.43)for(let i=0;i<18;i++){
    const x=-1.33+.143*i,z=.784+.19*Math.cos(i*2);
    stroke(x,-.1,z,x+.143,.784+.19*Math.cos(i*2+2),.106,dark);
    stroke(x,-.104,z,x+.143,.784+.19*Math.cos(i*2+2),.061,pick([amber,red,sky]));
   }
  }
  break;
 }
 case 31:case 33:case 38:{
  const ev=id===33,tickets=id===38,c=ev?chalk:tickets?pick([lemon,red,blue]):blue;
  const w=ev?.508:L-.021,l=W-.033,y=-l*.5-.003;
  B(0,0,.089,w,l,.171,dark);B(0,0,H*.5+.038,w,l,H-.133,c);
  B(0,0,H-.033,w+.021,W,.066,snowPaint||dark);
  front(0,y,H-.455,w*.868,.671,ink);front(0,y-.003,H-.326,w*.662,.219,night?'#7db6bd':'#648a97');
  front(0,y-.007,H-.553,w*.469,.038,light);
  if(ev){
   const k=side;R([.158*k,-.062,1.091],[k*.32,-.062,1.092],.041,dark);
   const n=fine?19:5,at=a=>[k*(.278+.079*Math.sin(a)),-.117-.095*Math.cos(a),.69+.421*Math.cos(a)];
   for(let i=0;i<n;i++)R(at(tau*i/n),at(tau*(i+1)/n),.018,black);
   front(0,y-.005,.655,.285,.07,green);
   stroke(.022,y-.008,.411,-.055,.305,.026,leaf);stroke(-.055,y-.008,.305,.033,.305,.026,leaf);stroke(.033,y-.008,.305,-.034,.202,.026,leaf);
  }else{
   front(0,y-.005,H-.921,w*.57,.111,black);front(0,y-.009,H-.937,w*.48,.022,steel);
   if(id===31){front(-.048,y-.004,H-.919,.028,.105,chalk);front(-.005,y-.004,H-.88,.082,.021,chalk);front(.029,y-.004,H-.903,.019,.048,chalk);front(-.007,y-.004,H-.919,.078,.02,chalk);}
   if(fine)for(let i=0;i<4;i++)for(let j=0;j<3;j++)front(-.058+.039*i,y-.008,H-.649-.041*j,.03,.027,i===3?(j===0?red:leaf):edge);
  }
  if(fine){
   for(let i=0;i<4;i++)front(-w*.055,y-.011,H-.27-i*.034,w*(i%2?.31:.43),.011,chalk);
   decal(-.082,y-.016,.291);chipping(0,y-.005,.233,w*.76,.098,rust);
  }
  break;
 }
 case 32:{
  B(-1.423,0,.579,.337,.365,1.15,pick([orange,lemon,green]));B(-1.423,0,1.151,.353,.378,.086,dark);
  R([-1.425,.16,.999],[-1.425,-.184,.999],.113,metal);
  B(.109,-.094,1.004,2.981,.076,.117,chalk);straps(2.76,-.136,1.004,.116,7,red);
  if(fine){straps(2.76,-.054,1.004,.116,7,red);decal(-1.431,-.184,.671);disk(-1.425,-.19,.999,.072,.072,ink);front(-1.426,-.188,.818,.188,.061,black);}
  break;
 }
 case 34:case 35:case 36:{
  const rack=id===34,bus=id===36,w=L*.5-.116,y=W*.5-.141,c=pick([paint,dark,green,navy]);
  if(!rack){
   for(const k of [-1,1]){
    post(k*w,y,H-.09,.087,c);
    if(bus||fine)post(k*w,-y,H-.09,.087,c);
    if(bus)Q([k*w,-y,.22],[k*w,y,.22],[k*w,y,H-.33],[k*w,-y,H-.33],sky);
   }
   B(0,0,H-.094,L,W,.188,snowPaint||c);
   if(bus){
    front(0,y,H/2,2*w,H-.524,'#94afb5');front(0,y-.008,1.192,2*w,.057,light);
    B(0,y-.357,.453,2.28,.419,.061,wood);B(0,y-.189,.743,2.28,.065,.233,wood);
    if(fine){
     for(const k of [-1,1])B(k*.905,y-.366,.213,.079,.308,.426,metal);
     front(-1.4,y-.018,1.466,.616,.766,chalk);front(-1.4,y-.026,1.76,.597,.128,blue);
     for(let n=0;n<12;n++)front(-1.4,y-.028,1.638-n*.041,.512-(n%3)*.057,.012,dark);
     front(0,-W/2-.004,H-.095,1.277,.144,blue);front(0,-W/2-.007,H-.095,.781,.034,chalk);
    }
   }else{
    front(0,y,H*.46,2*w,H*.78,steel);
    if(fine)for(let n=-8;n<=8;n++)front(n*.191,y-.012,H*.46,.019,H*.78,light);
   }
  }
  if(!bus){
   const count=fine?(rack?4:3):rack?3:1,off=rack?.323:.293;
   for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*.639;
    for(const k of [-1,1])post(x,off+k*.285,.771,.061,metal);
    B(x,off,.773,.062,.632,.062,metal);
   }
   if(fine){
    // An occasional dropped bicycle lies inside the rack footprint.
    const fallen=wear>.57;
    const coord=(x,h)=>[x,fallen?h*.81-.729:-.135,fallen?.056:h+.036];
    for(const k of [-1,1]){
     const cx=k*.517;
     for(let i=0;i<14;i++){
      const p=(j,r)=>coord(cx+r*Math.cos(tau*j/14),.289+r*Math.sin(tau*j/14));
      Q(p(i,.289),p(i+1,.289),p(i+1,.249),p(i,.249),black);
      if(i%5===0)R(coord(cx,.289),p(i,.259),.004,light);
     }
    }
    for(const [x,z,u,h] of [[-.517,.289,-.025,.228],[-.025,.228,-.224,.702],[-.224,.702,-.517,.289],[-.224,.702,.351,.708],[.351,.708,-.025,.228],[.517,.289,.297,.865],[-.309,.731,-.138,.731]])R(coord(x,z),coord(u,h),.016,z===.731?ink:pick([red,lemon,blue]));
   }
  }
  break;
 }
 case 39:{
  B(0,0,.046,L,W,.092,stone);B(0,0,.117,L-.095,W-.052,.085,stone);
  for(const k of [-1,1]){front(k*.511,-.112,.05,.272,.067,near>.13?white:lemon);top(k*.511,0,.162,.266,.125,lemon);}
  if(fine){for(const k of [-1,1])disk(k*.292,0,.163,.023,.023,dark,7,true);stroke(-.183,-.111,.092,-.147,.009,.009,dark);chipping(0,-.114,.045,L,.078,moss);}
  break;
 }
 case 40:{
  B(0,0,.045,.526,.519,.09,dark);B(0,.059,.756,.297,.293,1.417,pick([red,orange,blue]));
  B(0,0,1.427,.856,.145,.137,ink);
  for(const k of [-1,1])B(.328*k,-.113,1.473,.064,.351,.075,dark);
  for(let i=0;i<(fine?6:3);i++){
   const x=-.265+i*(fine?.104:.246),z=.598+(i%3)*.144;
   stroke(x,-.112,1.358,x+.034,-.009+z,.009,metal);stroke(x+.034,-.119,z,x+.034,z-.168,.026,i%2?metal:dark);
   if(fine)disk(x+.034,-.121,z-.168,.032,.031,metal,7);
  }
  if(fine){post(.255,0,.738,.061,light);B(.255,0,.766,.22,.059,.064,black);decal(-.047,-.089,.371);}
  break;
 }
 case 91:{
  B(0,0,.038,L,W,.076,ink);
  const r=z=>.18-(z-.07)*.209;
  let bottom=.071;
  for(const [z,c] of [[.257,orange],[.384,white],[.496,orange],[.601,white],[.738,orange]]){
   tube(0,0,bottom,z-bottom,r(bottom),r(z),c);bottom=z;
  }
  if(fine){disk(0,0,.741,.023,.023,ink,8,true);chipping(0,-.156,.173,.141,.134,dark);}
  break;
 }
 case 94:{
  const c=wear>.7?'#9e603e':pick([orange,blue,green,red]),u=L*.5,v=W*.5;
  B(0,0,.157,L-.75,W-.089,.228,dark);
  for(const k of [-1,1]){
   Q([k*(u-.46),-v,.23],[k*(u-.46),v,.23],[k*u,v,1.293],[k*u,-v,1.293],c);
   Q([-u+.46,k*v,.23],[u-.46,k*v,.23],[u,k*v,1.29],[-u,k*v,1.29],c);
   B(0,k*(v-.051),1.332,L,.102,.096,metal);
  }
  top(0,0,1.041,L-.249,W-.112,ink);
  if(fine){
   for(let i=-3;i<=3;i++)B(.427*i,-v-.02,.819,.082,.057,.972,c);
   for(const k of [-1,1]){front(k*1.471,-v-.007,1.012,.196,.424,chalk);for(let n=0;n<3;n++)stroke(1.471*k-.091,-v-.011,.829+n*.116,1.471*k+.091,.96+n*.116,.033,red);}
   for(let n=0;n<9;n++)B(-1.071+.261*n,.328*Math.sin(n*3.6),1.099+.11*Math.sin(n*.9),.413,.337,.234,pick([stone,wood,dark,pine],n),n*.37);
   chipping(0,-v-.042,.374,2.707,.167,rust);
   if(wear>.39){
    // Discarded carton and folded flaps under the inclined nose of the skip.
    const x=side*1.625;
    B(x,-.52,.091,.276,.357,.179,wet?'#8c7050':'#bb9765');
    top(x,-.52,.182,.245,.315,'#795939');
    for(const k of [-1,1])Q([x+.128*k,-.692,.182],[x+.128*k,-.349,.182],[x+.19*k,-.349,.212],[x+.19*k,-.692,.212],wood);
    front(x,-.701,.095,.156,.084,chalk);front(x,-.704,.112,.093,.015,metal);
   }
  }
  break;
 }
 case 95:{
  const w=L/2-.107,y=W/2-.111;
  for(const k of [-1,1]){
   post(k*w,-y,H,.062,metal);post(k*w,y,H,.062,metal);
   if(fine)for(const z of [1.74,3.54,4.683])B(k*w,0,z,.051,W,.054,steel);
  }
  for(const z of [1.783,3.57]){
   B(0,0,z,L,W,.098,wood);
   front(0,-y-.03,z+.135,L,.168,orange);
   for(const dz of [.628,1.097])front(0,-y,z+dz,L,.042,metal);
   for(const k of [-1,1])stroke(k*w,-y-.041,z-1.661,-k*w,z-.133,.046,light);
   if(fine){post(-1.16,-.184,1.753,.048,light,z-1.729);post(-.606,-.184,1.753,.048,light,z-1.729);
    for(let n=0;n<6;n++)B(-.883,-.184,z-.141-n*.285,.534,.043,.043,steel);}
  }
  if(fine){
   for(const k of [-1,1])for(const j of [-1,1])B(k*w,j*y,.041,.191,.178,.082,dark);
   front(.962,-y-.057,3.155,.867,.439,lemon);front(.962,-y-.061,3.208,.633,.061,ink);front(.962,-y-.061,3.076,.408,.024,ink);
  }
  break;
 }
 case 97:{
  const c=pick([lemon,green,orange,'#c39532']);
  B(0,0,.377,L-.082,W-.084,.717,c);B(0,0,.759,L,W,.137,snowPaint||dark);
  front(0,-.383,.446,.586,.238,chalk);
  for(let i=0;i<5;i++)front(-.152+i*.077,-.386,.423,.047,.051+.11*Math.sin(Math.PI*i/4),metal);
  if(fine){for(let j=-2;j<=2;j++)B(j*.248,-.384,.173,.044,.054,.254,c);B(0,-.396,.678,.291,.045,.072,ink);chipping(0,-.385,.206,1.079,.196,moss);}
  break;
 }
 case 99:case 100:{
  const mail=id===100,y=mail?.072:.476,w=L/2-.218;
  for(const k of [-1,1])post(k*w,y,H-.198,.122,wood);
  tileRoof(0,0,H,L,W,pick([ink,red,green]),mail?.159:.283);
  if(mail){
   B(0,y,1.266,L-.283,.128,.585,wood);B(0,y,.79,L-.296,.107,.076,wood);
   const n=fine?6:5,step=2.176/n;
   for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*step,z=1.248+.023*Math.sin(seed+i*4),c=pick([red,paint,leaf,blue,green,stone],i);
    B(x,-.105,z,step-.049,.221,.427,c);
    front(x,-.221,z+.108,step-.091,.041,ink);
    if(fine){
     B(x,-.127,z+.225,step-.025,.256,.061,snowPaint||c);
     front(x,-.222,z-.012,.187,.064,chalk);
     digit((i+seed)%10,x,-.226,z-.012,.022,.039,ink);
     disk(x,-.223,z-.112,.023,.023,metal,8);
     if((seed+i)%3===0)Q([x-.077,-.224,z+.099],[x+.084,-.224,z+.099],[x+.061,-.28,z+.163],[x-.072,-.28,z+.177],chalk);
    }
   }
  }else{
   B(0,0,.113,L-.334,W-.18,.176,wood);B(0,0,.879,L-.428,W-.349,1.383,wood);
   for(const k of [-1,1])post(k*w,-.52,H-.224,.103,wood);
   const cols=fine?11:7,levels=fine?7:3,dx=2.28/cols,dz=1.365/levels;
   for(let i=0;i<levels;i++)for(let j=0;j<cols;j++){
    const x=(j-(cols-1)*.5)*dx+.028*(i%2),z=.19+(i+.5)*dz,c=pick([pine,'#daac72','#b78956','#c89b68'],i*7+j*13);
    disk(x,-.549,z,dx*.465,dz*.461,c,8);
    if(fine&&(i+j)%3===0)disk(x+.011,-.553,z,.031,.028,'#946d45',6);
   }
   if(fine)for(const k of [-1,1])for(let i=0;i<5;i++)B(k*w,-.027,.32+i*.315,.066,1.152,.185,wood);
  }
  break;
 }
 }
}
root.DriveStreet=Object.freeze({catalog:Object.freeze(catalog),draw});
})(globalThis);


// Neighbourhood assets in metres. The front is local -Y. Materials and
// silhouettes are seeded by the address, never by camera angle or LOD.
;(function(root){
'use strict';
const catalog=[
 ['Skrzynka pocztowa',.43,.34,1.3],['Tabliczka z numerem domu',.39,.12,1.47],['Drewniany płot',3.2,.16,1.19],['Ogrodzenie metalowe',3.2,.16,1.28],['Brama przesuwna',4.2,.25,1.54],['Furtka',1.24,.18,1.35],['Domofon',.21,.15,1.49],['Budka dla psa',1.3,1.08,1.18],['Karmnik dla ptaków',.7,.54,1.77],['Maszt z flagą',.24,.24,5.55],
 ['Grill ogrodowy',1.2,.63,1.24],['Trampolina',3,3,2.37],['Hamak',3.94,1.08,1.55],['Leżak',1.9,.68,.91],['Parasol ogrodowy',.35,.35,2.59],['Stół ogrodowy z krzesłami',2,2.22,.96],['Szklarnia',3.26,2.32,2.51],['Pergola',3.04,2.24,2.49],['Basen ogrodowy',3.36,3.36,.85],['Drewniana altana',3.47,3.05,2.9],
 ['Kosiarka',1.44,.62,1.03],['Robot koszący trawę',.63,.48,.26],['Taczka',1.58,.7,.89],['Drabina',.61,.97,2.77],['Wąż ogrodowy',1.26,.91,.13,false],['Beczka na deszczówkę',.82,.82,1.14],['Kompostownik',1.29,1.2,1.04],['Stos drewna opałowego',2.15,.64,1.22],['Suszarka z rozwieszonym praniem',2.3,.72,1.26],['Kontenery do segregacji śmieci',2.46,.74,1.14],
 ['Huśtawka',2.48,1.88,2.3],['Zjeżdżalnia',3.47,.84,1.97],['Piaskownica',2.64,2.05,.35],['Karuzela',2.4,2.4,.99],['Bujak sprężynowy',.99,.52,1.02],['Piramida linowa',3.2,3.2,3.48],['Kosz do koszykówki',.35,.36,3.93],['Bramka piłkarska',3.1,1.46,2.1],['Stół do tenisa stołowego',2.74,1.525,.93],['Siłownia plenerowa',1.92,.94,1.94],
 ['Paczkomat',4.23,.85,2.29],['Bankomat',.92,.81,1.76],['Automat z napojami',1.14,.86,1.93],['Wózek sklepowy',1.12,.62,1.07],['Wiata na wózki sklepowe',3.2,2.43,2.38],['Stojak reklamowy przed sklepem',.74,.76,1.17],['Markiza nad witryną',3,.19,2.94],['Stolik kawiarniany',1.95,1.03,.99],['Lodówka reklamowa z lodami',1.45,.77,1.05],['Stoisko z owocami i warzywami',2.97,1.58,2.34]
].map(([name,length,width,height,solid=true],i)=>({id:i+41,name,length,width,height,solid}));
const seat=s=>[0,1.71*Math.sin(s*.43),2.21-1.71*Math.cos(s*.43)];
function draw(o,e,api){
 const d=o.type,desc=catalog[d-41];if(!desc)return;
 const {box:b,quad:q,poly:p,ball,rod}=api,{sin,cos,min,max,PI}=Math,T=2*PI,ends=[-1,1],F=!!e.far,H=!!e.detail&&!F,M=!F;
 const seed=o.seed>>>0,t=e.t||0,w=e.wind||0,hit=e.hit||0,age=max(0,e.age??9999),wear=e.wear||0;
 const rust='#994e33',iron='#393f42',soft='#888e89',steel='#c0c9c6',black='#252931',cream='#efe6cc',navy='#233c56',green='#526943',moss='#72834f',red='#b44434',yellow='#e7ae37',blue='#397e9d',oak='#c6925b',grain='#6c462e',dark='#372c28',glass=e.night?'#5d7576':'#99c0c0';
 const paint=[red,'#2e6259',navy,'#9d763b','#74615d','#985542'][seed%6],trim=[blue,red,'#317659',yellow,'#a45262'][seed%5];
 const wood=(e.rain>.44?['#87532f','#6c4329','#8d694a','#663c27']:['#ad7042','#966340','#b38a64','#875334'])[seed%4];
 const zinc=wear>.68?'#736b64':['#838c8f','#919793','#8c9089'][seed%3],white=e.snow>.48?'#f7fbfa':'#e6e7df';
 const rand=i=>((Math.imul(seed^Math.imul(i+371,214013),1103515245)>>>0)%2003)/2003;
 function repeat(n,f){for(let i=0;i<n;i++)f(i,n===1?0:i/(n-1)-.5)}
 function wall(x,y,z,l,h,c){q([x-l/2,y,z-h/2],[x+l/2,y,z-h/2],[x+l/2,y,z+h/2],[x-l/2,y,z+h/2],c)}
 function plane(x,y,z,l,a,c){q([x-l/2,y-a/2,z],[x+l/2,y-a/2,z],[x+l/2,y+a/2,z],[x-l/2,y+a/2,z],c)}
 function beam(A,B,r,c,flat=false){
  if(H&&!flat)return rod(A,B,r,c);
  const x=B[0]-A[0],y=B[1]-A[1],z=B[2]-A[2],L=Math.hypot(x,y,z);if(L<1e-6)return;
  const h=Math.hypot(x,y),u=h?-r*y/h:r,v=h?r*x/h:0;
  const face=(a,b,k)=>q([A[0]+a,A[1]+b,A[2]+k],[A[0]-a,A[1]-b,A[2]-k],[B[0]-a,B[1]-b,B[2]-k],[B[0]+a,B[1]+b,B[2]+k],c);
  face(u,v,0);if(!flat)face(-z*v/L,z*u/L,(x*v-y*u)/L);
 }
 const post=(x,y,z,r,c,base=0)=>beam([x,y,base],[x,y,z],r,c);
 function taper(x,y,z,h,r,a,col,cap=col,n=F?6:H?14:9,aspect=1){
  const ring=(R,Z)=>Array.from({length:n},(_,i)=>[x+R*cos(T*i/n),y+aspect*R*sin(T*i/n),Z]);
  const A=ring(r,z),B=ring(a,z+h);for(let i=0;i<n;i++){const j=(i+1)%n;p([A[i],A[j],B[j],B[i]],col,.85+.16*sin(T*i/n-(o.a||0)));}p(B,cap,1.04);
 }
 function roof(x,y,z,l,a,h,col){
  for(const s of ends){
   q([x-l,y,z+h],[x+l,y,z+h],[x+l,y+a*s,z],[x-l,y+a*s,z],col);
   p([[x+l*s,y-a,z],[x+l*s,y+a,z],[x+l*s,y,z+h]],wood,.84);
   if(M)beam([x-l,y+a*s,z],[x+l,y+a*s,z],.035,grain);
   if(H)repeat(7,(i,v)=>beam([x+v*1.91*l,y,z+h+.007],[x+v*1.91*l,y+a*s,z+.007],.012,iron,true));
  }
 }
 function legs(l,a,h,c,r=.046){for(const x of ends)for(const y of ends)post(x*l,y*a,h,r,c)}
 function wheel(x,y,z,r,s){
  if(!H){beam([x,y-.041,z],[x,y+.041,z],r,black);return}
  rod([x,y-.035,z],[x,y+.035,z],r,black);rod([x,y+s*.036,z],[x,y+s*.052,z],r*.46,steel);
 }
 function sign(x,y,z,num,size,col){
  const glyph=[[0,1,2,4,5,6],[2,5],[0,2,3,4,6],[0,2,3,5,6],[1,2,3,5],[0,1,3,5,6],[0,1,3,4,5,6],[0,2,5],[0,1,2,3,4,5,6],[0,1,2,3,5,6]];
  const str=String(num).replace(/\D/g,'').slice(0,3);for(let i=0;i<str.length;i++)for(const j of glyph[+str[i]]){
   const v=j%3,top=j<3?1:-1;wall(x+(i-(str.length-1)/2)*size*.69+(v?(v===1?-.24:.24)*size:0),y,z+size*(v?.25*top:.5-j/6),size*(v?.1:.54),size*(v?.49:.1),col);
  }
 }
 function stripe(x,y,z,len,c){wall(x,y,z,len,.017,c)}
 const weathering=(x,y,z,l,h)=>{if(H&&wear>.35)repeat(7,i=>wall(x+l*(rand(i)-.5),y,z+h*(rand(i+88)-.5),.019+.045*rand(i+12),.012+.025*rand(i+27),i%3?oak:moss))};
 const pole=wear>.76?rust:iron;
 // Hand-painted initials, faded stickers, rain streaks and moss. The exact
 // pattern is persistent and occurs on only a fraction of the properties.
 function scuff(x,y,z,w,h){
  if(!H)return;
  if(wear>.43){
   repeat(7,i=>{const a=x+w*(rand(i)-.5),u=z+h*(rand(i+123)-.5);
    wall(a,y,u,w*(.011+.054*rand(i+21)),.041*h,i%2?iron:steel);
    wall(a,y-.002,u-h*.087,w*.009,h*.137,i%3?rust:moss);
   });
   if(wear>.62&&seed%3===0){const glyph=[[0,.11],[.23,.86],[.28,.24],[.39,.63],[.53,.22],[.72,.88],[.89,.31],[.19,.21]];
    for(let i=1;i<glyph.length;i++){const to=([u,v])=>[x+w*(u-.5),y-.007,z+h*(v-.5)];const [a,b]=[to(glyph[i-1]),to(glyph[i])];
     const point=(P,k)=>[P[0]+w*k,P[1],P[2]+k*h];q(point(a,-.026),point(a,.026),point(b,.026),point(b,-.026),seed%2?white:yellow)}
   }
  }else if(seed%5===1){
   wall(x,y,z,.1,.087,cream);stripe(x,y-.002,z+.012,.054,red);stripe(x,y-.002,z-.011,.073,iron);
  }
 }
 function glint(x,y,z,l,h){
  if(!H)return;
  const a=[x-l*.5,y,z-h*.48],b=[x+l*.24,y,z+h*.48];
  const plus=(p,w)=>[p[0]+w*l,y,p[2]];
  q(a,plus(a,.15),plus(b,.15),b,'#b3d6d5');q(plus(a,.23),plus(a,.256),plus(b,.256),plus(b,.23),'#cfdfdb');
 }
 function frost(x,y,z,l,h){
  if(!H||!e.snow)return;
  const rise=Math.min(.077,Math.max(0,e.snow)*.117);
  plane(x,y,z+rise,l,h,'#eff4f4');
  wall(x,y-h*.5,z+rise*.49,l,rise,'#c1cdcf');
  repeat(5,(i,u)=>wall(x+l*u*.94,y-h*.5-.002,z,l*.05,rise*(.18+rand(i)),'#c1cdcf'));
 }
 switch(d){
 case 41:{
  const f=(e.breakage??hit)?min(1,age/.51):0,r=f*f,a=e.strikeHeading??-.86,x=.78*cos(a)*f,y=.78*sin(a)*f,z=1.06-.87*r+sin(PI*f)*.1;
  if(e.breakage){const angle=min(1,age/.47)*PI*.5;post(0,.088,.115,.052,wood);
   beam([0,.088,.102],[1.06*cos(a)*sin(angle),.088+1.06*sin(a)*sin(angle),.058+1.04*cos(angle)],.047,wood);}
  else post(0,.088,1.16,.052,wood);
  b(x,y,z,.39,.29,.38,paint,r*.48);b(x,y,z+.205,.43,.34,.041,wear>.7?rust:iron,r*.48);
  if(f<.12){wall(x,y-.146,z+.086,.285,.036,black);if(M){wall(x,y-.148,z-.065,.17,.068,cream);sign(x,y-.15,z-.065,seed%99+1,.04,iron);stripe(x,y-.148,z+.112,.31,zinc);weathering(x,y-.147,z,.28,.28);frost(x,y,z+.228,.434,.344)}}
  else if(M){plane(x+.12,y-.33,.012,.21,.12,cream);plane(x-.21,y-.25,.015,.135,.18,white)}
  break}
 case 42:case 47:{
  const tag=d===42;post(0,0,1.34,.046,zinc);b(0,0,1.32,tag?.39:.2,tag?.09:.15,tag?.29:.34,tag?navy:iron);
  if(tag){if(M){wall(0,-.046,1.32,.365,.261,white);wall(0,-.047,1.32,.345,.247,navy);sign(0,-.049,1.31,o.number||seed%120+1,.157,cream)}}
  else{wall(0,-.076,1.385,.125,.086,e.night?'#7bcfc8':glass);glint(0,-.078,1.385,.12,.082);if(M){repeat(4,i=>stripe(0,-.077,1.465-.018*i,.14,steel));repeat(12,i=>wall((i%3-1)*.047,-.077,1.309-.033*Math.floor(i/3),.029,.022,i===11?green:steel))}}
  break}
 case 43:case 44:case 45:case 46:{
  const a=desc.length/2-.06,h=desc.height-.05,timber=d===43,c=timber?wood:pole,damage=e.breakage??hit,broken=damage>0&&(d===43||d===44),k=broken?damage*min(1,age*6+.05):0,side=e.strikeSide||1;
  const torn=timber&&damage>.48,fall=torn?min(1,age/.37):0;
  for(const s of ends){post(s*a,0,h,.058,c);if(M)b(s*a,0,h+.024,.114,.12,.048,timber?grain:zinc)}
  for(const z of [.26,h-.16]){
   if(broken)for(const s of ends)beam([s*a,.025,z],[s*(torn?1.22*fall:timber?k*.48:0),side*k*.52,z*(1-k*(timber?.85:.36))],.041,c);
   else beam([-a,.025,z],[a,.025,z],.043,c);
  }
  if(d===45){b(0,0,.08,2*a,.13,.122,zinc);
   if(H){b(a-.328,-.094,.237,.347,.126,.364,zinc);b(a-.326,-.094,.43,.366,.137,.048,trim);wall(a-.297,-.162,.336,.133,.067,iron);stripe(a-.297,-.164,.336,.084,cream);weathering(a-.328,-.159,.242,.25,.239)}
  }
  if(d===46){beam([-a,0,.25],[a,0,h-.15],.031,c);b(.4,-.07,.87,.19,.083,.04,steel);
   if(H){b(.477,-.053,.799,.116,.053,.247,zinc);wall(.484,-.084,.764,.017,.041,black);for(const z of [.245,1.116])post(-.474,0,z+.078,.038,wear>.3?rust:steel,z-.078)}
  }
  const n=d===46?6:F?(timber?6:9):timber?H?20:14:17;
  repeat(n,(i,u)=>{
   const x=u*(2*a-(timber&&F?.414:.23)),bend=max(0,1-Math.abs(x)/a)*k,y=.55*side*bend,top=h-(timber?.053*rand(i):.028)-bend*.29,r=timber?(F?.207:H?.066:.102):.019;
   if(torn&&Math.abs(x)<1.26){
    const z=.05+.047*rand(i),tilt=PI*.5*min(1,fall*(1+.34*rand(i+7)));
    if(!F)wall(x,-.046,z/2,.136,z,c);
    const end=x+.14*sin(i)*fall,dy=side*(h-z)*sin(tilt),dz=z+(h-z)*cos(tilt);
    if(!F&&i%2)beam([x,0,z],[end,dy,dz],.059,i%3?wood:oak);
    else q([x-r,0,z],[x+r,0,z],[end+r,dy,dz],[end-r,dy,dz],i%3?wood:oak);
    if(!F)p([[x-.06,-.048,z],[x+.05,-.048,z],[x+.04,-.048,z+.057]],oak);return;
   }
   if(timber){wall(x,y-.05,(top+.04)*.5,r*2,top-.04,i%4?wood:oak);p([[x-r,y-.05,top],[x+r,y-.05,top],[x,y-.05,top+.044]],grain);if(H){q([x+r,y-.05,.04],[x+r,y-.05,top],[x+r,y+.023,top],[x+r,y+.023,.04],grain);stripe(x,y-.051,.26,.016,iron);if(wear>rand(i+20))stripe(x,y-.052,.1+.73*rand(i+31),.078,i%2?grain:moss)}}
   else if(F)wall(x,y,top/2,.042,top,c);
   else beam([x,0,.05],[x,y,top],r,i%6?c:zinc);
  });break}
 case 48:case 49:{
  const dog=d===48,z=dog?.79:1.55,l=dog?.65:.35,a=dog?.54:.27;
  if(dog){b(0,0,.4,1.2,.98,.8,wood);wall(0,-.492,.246,.5,.49,dark);p([[-.25,-.492,.49],[-.16,-.492,.63],[.16,-.492,.63],[.25,-.492,.49]],dark);
   if(M){repeat(6,(i,u)=>{for(const s of ends)stripe(s*.435,-.494,.4+u*.67,.298,grain)});b(0,-.51,.053,.53,.053,.064,oak);weathering(.42,-.495,.39,.234,.61)}
  }else{post(0,0,1.27,.047,wood);b(0,0,1.27,.62,.43,.069,grain);for(const s of ends)post(s*.23,0,z,.032,oak,1.28);
   if(M){plane(0,0,1.307,.56,.37,oak);repeat(10,i=>plane(.42*(rand(i)-.5),.27*(rand(i+12)-.5),1.313,.023,.015,cream));if(H&&seed%2){ball(.11,.02,1.38,.093,.055,.073,paint);ball(.176,.02,1.44,.042,.049,.041,iron);beam([.19,.02,1.439],[.249,.02,1.428],.011,yellow)}}
  }
  roof(0,0,z,l,a,dog?.37:.21,e.snow>.34?white:paint);break}
 case 50:{
  post(0,0,5.48,.054,white);if(M){b(0,0,.115,.24,.24,.23,zinc);ball(0,0,5.484,.064,.064,.065,yellow)}
  const flag=(x,z)=>[x*(.36+.64*w),.11*w*x*sin(5*x-3*t),5.41-z-.69*(1-w)*x+.028*sin(t*4+x*6)*w*x];
  const strip=(a,b,l,h,c,n)=>repeat(n,i=>{const x=a+(b-a)*i/n,y=a+(b-a)*(i+1)/n;q(flag(x,l),flag(y,l),flag(y,h),flag(x,h),c)});
  if(o.nordic&&!F){
   const X=[0,.397,.462,.595,.661,1.45],Y=[0,.369,.43,.551,.612,.98];
   repeat(5,i=>repeat(5,j=>{strip(X[i],X[i+1],Y[j],Y[j+1],i===2||j===2?navy:i%2||j%2?white:red,H?3:1)}));
  }else if(o.nordic){repeat(3,i=>repeat(3,j=>{const X=[0,.473,.592,1.45],Y=[0,.415,.558,.98];strip(X[i],X[i+1],Y[j],Y[j+1],i===1||j===1?navy:red,1)}))}else{strip(0,1.45,0,.49,white,H?8:3);strip(0,1.45,.49,.98,red,H?8:3)}
  if(H){post(.086,0,5.431,.008,cream,.1);repeat(2,i=>beam([0,0,4.431+i*.96],[.087,0,4.433+i*.96],.02,iron))}
  break}
 case 51:{
  b(0,0,.76,.89,.56,.28,iron);legs(.31,.214,.65,zinc);wall(.12,-.284,.764,.39,.14,pole);
  if(M){for(const s of ends){wheel(-.31,.247*s,.11,.102,s);b(.51*s,0,.88,.17,.5,.055,wood)}plane(0,0,.904,.83,.52,black);repeat(12,(i,u)=>plane(.74*u,0,.91,.014,.5,zinc));if(H){repeat(4,(i,u)=>b(.63*u,.065*sin(i),.936,.07,.24,.045,(i+seed)%3?rust:oak,i*.21));if((e.rain||0)<.08&&e.minute>780&&e.minute<1280)repeat(3,i=>{const f=(t*.44+i*.333)%1;ball(.04+i*.064+f*w*.22,.02,1+f*.28,.07,.07,.028,'#b9b9ae')})}}
  break}
 case 52:case 59:{
  const pool=d===59,r=pool?1.675:1.48,h=pool?.83:.77;
  taper(0,0,pool?0:.62,pool?h:.15,r-.07,r,pool?blue:trim,pool?glass:black);
  repeat(F?5:9,i=>{const n=F?5:9,x=(r-.045)*cos(T*i/n),y=(r-.045)*sin(T*i/n);post(x,y,pool?.85:2.35,.026,steel);if(M&&!pool){const a=T*(i+1)/n;beam([x,y,2.31],[(r-.045)*cos(a),(r-.045)*sin(a),2.31],.022,iron,true)}});
  if(!pool&&H)repeat(9,i=>{const a=T*i/9,u=.365+a;
    const point=(a,z)=>[1.435*cos(a),1.435*sin(a),z];beam(point(a,1.27),point(a+.695,2.31),.009,iron,true);
    beam(point(u,1.2),point(u,.774),.009,steel,true);beam(point(a,.77),point(a+.692,.77),.027,trim,true)
  });
  if(H&&pool)repeat(9,i=>plane((rand(i)-.5)*1.85+.013*sin(t),1.72*(rand(i+16)-.5),h+.009,.24+.075*cos(t*2+i),.021,'#d3e7e3'));
  break}
 case 53:case 54:{
  const sling=d===53;
  if(sling)for(const s of ends){beam([s*1.59,0,.045],[s*1.93,0,1.51],.045,wood);beam([s*1.59,-.47,.052],[s*1.59,.47,.052],.048,wood)}
  else legs(.63,.284,.37,zinc);
  const pt=(u,v)=>sling?[u*3.77,v*.94*(1-u*u*3.97)+.1*w*sin(1.7*t),.45+3.92*u*u+.19*v*v]:[u*1.87,v*.64,.36+max(0,u-.124)*1.45];
  const n=F?5:10,m=H?9:2;repeat(n,i=>repeat(m,j=>{const a=i/n-.5,b=(i+1)/n-.5,c=j/m-.5,h=(j+1)/m-.5;q(pt(a,c),pt(a,h),pt(b,h),pt(b,c),j%2?trim:cream)}));
  if(M&&!sling)for(const v of ends)beam(pt(.125,v*.5),pt(.5,v*.5),.028,wood);
  if(H&&sling){for(const v of ends){beam(pt(-.4,v*.5),pt(-.5,0),.014,cream);beam(pt(.4,v*.5),pt(.5,0),.014,cream)}}
  if(H&&!sling){for(const s of ends){beam([-.716,s*.285,.366],[.285,s*.285,.364],.025,wood);beam([.622,s*.29,.313],[.777,s*.29,.728],.026,wood)}}
  break}
 case 55:case 60:{
  const shade=d===55,r=shade?1.43:1.73,z=shade?2.54:2.88,n=shade?8:4;
  if(shade){post(0,0,z,.038,zinc);b(0,0,.078,.35,.35,.156,iron)}
  else{legs(1.48,1.34,2.26,wood,.076);if(M){b(0,1.34,.69,2.9,.12,.18,wood);b(0,0,.123,3.25,2.8,.246,oak);repeat(11,(i,u)=>post(2.69*u,1.34,.64,.032,grain,.226))}}
  const edge=i=>shade?[r*cos(T*i/n),r*sin(T*i/n),2.08]:[[r,1.5,2.22],[-r,1.5,2.22],[-r,-1.5,2.22],[r,-1.5,2.22]][i%n];
  repeat(n,i=>{const a=edge(i),b=edge(i+1),c=e.snow>.46?white:shade?i%2?cream:trim:paint;p([a,b,[0,0,z]],c,.89+.13*cos(i));if(M){q(a,b,[b[0],b[1],b[2]-.12],[a[0],a[1],a[2]-.12],c);beam(a,[0,0,z],.015,grain,true)}});break}
 case 56:case 88:{
  const cafe=d===88;
  if(cafe){post(0,0,.75,.064,iron);taper(0,0,.74,.055,.43,.43,wood,oak)}
  else{b(0,0,.76,1.89,.87,.095,wood);legs(.81,.36,.735,grain);if(M)repeat(6,(i,u)=>plane(0,u*.77,.809,1.85,.01,grain))}
  for(const s of ends)for(const j of (cafe?[0]:ends)){
   const x=cafe?s*.727:j*.527,y=cafe?0:s*.79;plane(x,y,.464,.437,.432,paint);
   if(cafe)q([x+s*.19,-.215,.45],[x+s*.19,.215,.45],[x+s*.24,.215,.96],[x+s*.24,-.215,.96],paint);
   else wall(x,y+s*.212,.691,.43,.49,paint);
   if(M)for(const h of ends)beam([x+h*.191,y-.15,.01],[x+h*.15,y+.151,.46],.025,zinc);
   if(H){for(const h of ends)beam([x+h*.18,y+.15,.01],[x+h*.15,y-.15,.46],.025,zinc);taper(x*.41,y*.39,.815,.093,.05,.062,cream,dark,6)}
  }break}
 case 57:case 58:{
  const arbor=d===58,l=arbor?1.44:1.58,a=arbor?1.056:1.11,c=arbor?wood:steel;
  legs(l,a,arbor?2.31:1.86,c,.047);
  if(arbor){
   for(const s of ends)beam([-1.51,s*a,2.3],[1.51,s*a,2.3],.083,grain);
   repeat(F?5:10,(i,u)=>beam([2.94*u,-1.12,2.425],[2.94*u,1.12,2.425],.056,c));
   if(H)repeat(4,i=>{const z=i*.561+.33;ball(l+.075*cos(z*5),-a+.11*sin(z*6),z,.153,.14,.21,i%2?green:moss)});
  }else{
   roof(0,0,1.85,l+.045,a+.04,.62,glass);
   for(const s of ends){wall(0,s*a,.917,2*l,1.83,s<0?glass:'#81a39f');q([s*l,-a,0],[s*l,a,0],[s*l,a,1.85],[s*l,-a,1.85],glass);if(M)repeat(5,(i,u)=>post(u*2.58,s*a,1.85,.021,c));if(H)repeat(4,(i,u)=>glint(u*1.979,s*(a+.007),.856,.558,1.62))}
   if(M){wall(0,-a-.012,.87,.89,1.73,'#608383');glint(0,-a-.017,.87,.859,1.67);for(const s of ends)post(.453*s,-a-.03,1.77,.028,white)}
  }break}
 case 61:case 62:{
  const robot=d===62,x=robot?0:-.305,l=robot?.582:.718,r=robot?.079:.112;
  b(x,0,robot?.117:.163,l,robot?.395:.502,.146,trim);
  b(x,0,robot?.211:.335,l*.62,.332,robot?.08:.205,iron);
  if(F&&robot)plane(x,0,.014,.42,.31,black);
  if(robot){
   plane(0,-.085,.253,.091,.072,red);wall(-.15,-.2,.145,.147,.039,black);
   if(M){for(const s of ends)wheel(.167,.199*s,.082,.079,s);b(-.277,0,.105,.051,.407,.108,black)}
   if(H){repeat(5,(i,u)=>plane(.061*u,.074,.254,.008,.062,zinc));plane(.218,0,.199,.043,.319,steel);stripe(.01,-.203,.126,.089,cream);b(-.179,0,.226,.092,.152,.039,navy);plane(-.174,0,.251,.066,.125,glass);
    if(wear>.42)repeat(5,(i,u)=>wall(u*.326,-.201,.074,.031,.019,moss))}

  }else{
   for(const s of ends){beam([x+.191,.221*s,.176],[.683,.201*s,.999],.023,zinc);
    if(M){wheel(x-.259,.259*s,r,r,s);wheel(x+.255,.261*s,r,r,s)}}
   beam([.683,-.201,.999],[.683,.201,.999],.037,black);
   if(M){b(.248,0,.255,.447,.395,.296,iron);repeat(6,(i,u)=>plane(x+u*.26,0,.44,.014,.261,black));taper(x+.11,.046,.439,.038,.041,.045,red)}
   if(H){beam([x,0,.419],[.652,.161,.92],.006,black);stripe(-.382,-.25,.192,.163,white)}
  }break}
 case 63:{
  const tray=(a,l,z)=>[[a-l,-l*.69,z],[a+l,-l*.69,z],[a+l,l*.69,z],[a-l,l*.69,z]],bottom=tray(-.09,.29,.435),rim=tray(-.112,.479,.805);
  p(bottom,wear>.46?grain:zinc);repeat(4,i=>q(bottom[i],bottom[(i+1)%4],rim[(i+1)%4],rim[i],paint));wheel(-.55,0,.202,.202,1);
  for(const s of ends){beam([-.558,0,.191],[.778,.278*s,.643],.033,iron);post(.216,.223*s,.491,.027,zinc);
   if(M){beam([.616,.248*s,.589],[.767,.276*s,.64],.044,black);beam([-.575,.334*s,.81],[.36,.334*s,.81],.019,steel)}}
  if(M&&seed%3){taper(-.126,0,.692,.137,.319,.14,grain,dark,7,.74);if(H)repeat(4,i=>ball(.14*cos(i)-.14,.111*sin(i),.807,.093,.072,.059,i%2?grain:soft))}
  break}
 case 64:{
  for(const s of ends)beam([s*.27,-.433,.016],[s*.27,.428,2.766],.035,zinc);
  repeat(F?8:10,(i,u)=>{const z=1.36+u*2.325,y=-.433+z*.313;beam([-.255,y,z],[.255,y,z],.022,steel)});
  if(H)for(const s of ends){b(.27*s,-.425,.042,.082,.103,.083,red);b(.27*s,.373,2.58,.072,.088,.052,red)}
  break}
 case 65:{
  const point=(i,n)=>{const a=2.75*T*i/n,r=.16+.363*i/n;return [r*cos(a),r*.79*sin(a),.032+.016*sin(2*a)]};
  const n=F?10:H?24:21;
  repeat(n,i=>beam(point(i,n),point(i+1,n),.027,seed%2?green:yellow));
  const last=point(n,n);beam(last,[.58,-.162,.055],.024,green);
  if(M){beam([.477,-.212,.064],[.589,-.158,.064],.044,yellow);beam([.471,-.22,.07],[.418,-.28,.128],.032,iron)}
  break}
 case 66:{
  taper(0,0,.013,1.084,.34,.4,paint,black);
  if(M){
   for(const z of [.16,.92]){const a=.344+z*.054;taper(0,0,z,.051,a+.009,a+.009,zinc,paint)}
   taper(0,0,1.087,.035,.411,.399,iron,e.rain>.21?glass:iron);
   beam([0,-.334,.22],[0,-.478,.222],.021,oak);beam([0,-.471,.221],[0,-.471,.159],.024,oak);
   if(H){beam([-.052,-.405,.268],[.052,-.405,.268],.015,red);post(0,-.405,.273,.011,steel,.216);weathering(.035,-.382,.617,.232,.342)}
  }break}
 case 67:{
  legs(.573,.535,1.012,grain,.051);
  if(F)b(0,0,.453,1.2,1.117,.854,wood);
  else repeat(7,(i,u)=>{const z=.496+u*.82;
   for(const s of ends){wall(0,s*.587,z,1.285,.104,i%3?wood:oak);q([s*.636,-.57,z-.052],[s*.636,.57,z-.052],[s*.636,.57,z+.052],[s*.636,-.57,z+.052],i%2?wood:grain)}});
  plane(0,0,.861,1.145,1.089,dark);
  if(M){repeat(12,i=>plane(.89*(rand(i)-.5),.93*(rand(i+31)-.5),.872+.003*i,.126,.105,i%3?green:oak));weathering(0,-.591,.34,1,.49)}
  break}
 case 68:{
  const n=F?4:H?9:7,m=F?3:H?5:4,r=1.035/n;
  if(F)b(0,0,.562,2.07,.579,1.083,grain);
  if(M)for(const s of ends)post(s*1.039,0,1.188,.031,wood);
  repeat(m,j=>repeat(n-j%2,(i,u)=>{
   const x=(i-(n-1-j%2)/2)*2*r,z=.105+j*(1/m)+.011*rand(i+j*7),y=-.312+.031*rand(i+j*17),a=r*.943;
   if(!F){const c=i%2?grain:wood;wall(x,y+.015,z,2*r,.996/m,c);if(j===m-1)plane(x,0,z+.098,2*r,.599,c)}
   const ring=(R,Y)=>Array.from({length:7},(_,k)=>[x+R*cos(k*T/7),Y,z+.86*R*sin(k*T/7)]);
   p(ring(a,y),rand(i+j*n)>.54?oak:'#d5ad75');
   if(H){p(ring(a*.62,y-.003),wood);p(ring(a*.45,y-.006),oak)}
  }));if(H)for(const s of ends)q([s*1.01,-.285,.013],[s*1.01,.309,.013],[s*1.01,.309,1.07],[s*1.01,-.285,1.07],grain);
  break}
 case 69:{
  for(const s of ends){beam([-1.08,.276*s,.024],[1.145,.276*s,1.22],.019,steel);beam([1.08,.276*s,.024],[-1.145,.276*s,1.22],.019,steel);beam([-1.127,.276*s,1.213],[1.127,.276*s,1.213],.016,zinc)}
  for(const side of F?[1]:ends)repeat(5,(i,u)=>{
   const x=1.79*u,y=side*.276,h=.35+rand(i)*.53,c=[cream,paint,white,blue,red,navy][(i+seed+(side+1))%6];
   const corner=(s,k)=>[x+s*.173+.031*sin(4*t+i)*w*k,y+k*w*(.11+.08*sin(3*t+i+s*.66)),1.209-k*h+.026*sin(4*t+i+s)*k*w];
   const n=H?4:1;repeat(n,j=>q(corner(-1,j/n),corner(1,j/n),corner(1,(j+1)/n),corner(-1,(j+1)/n),c));
   if(H){for(const s of ends)wall(x+s*.143,y-.015,1.221,.025,.071,oak);q(corner(-1,.68),corner(1,.68),corner(1,.76),corner(-1,.76),i%2?cream:trim)}
  });break}
 case 70:{
  const colors=[blue,green,yellow,grain],n=3;
  repeat(n,(i,u)=>{
   if(o.binIndex!=null&&o.binIndex!==i)return;
   const x=o.binIndex==null?1.632*u:0,c=colors[(i+seed)%4];b(x,0,H?.548:.512,.694,.651,H?.945:1.015,iron);
   if(M){b(x,0,1.048,.76,.722,.088,c);wall(x,-.327,.718,.204,.259,cream);wall(x,-.329,.769,.164,.103,c);repeat(3,j=>stripe(x,-.33,.686-.034*j,.15-j*.016,zinc));}
   else plane(x,0,1.027,.77,.73,c);
   if(H){for(const s of ends){wheel(x+.281,s*.299,.099,.099,s);stripe(x+.094*s,-.329,.92,.106,steel)}weathering(x,-.33,.462,.5,.33);if(wear>.58&&i===1){b(x+.236,-.51,.122,.411,.314,.244,oak,.25);plane(x+.236,-.51,.246,.065,.295,cream)}}
  });break}
 case 71:{
  const [x,y,z]=seat(e.swing||0);
  for(const s of ends){
   for(const side of ends)beam([s*1.184,side*.882,.024],[s*1.125,0,2.21],.05,wood);
   beam([.261*s,0,2.21],[.261*s,y,z],.014,iron);
   if(M){beam([s*1.154,-.52,.928],[s*1.154,.52,.928],.054,trim);b(.264*s,0,2.21,.117,.179,.171,red)}
   if(H)repeat(7,(i,u)=>{const f=.5+.8*u;beam([s*.262-.018,y*f,2.21+(z-2.21)*f],[s*.262+.018,y*f,2.21+(z-2.21)*f],.01,steel)});
  }
  beam([-1.225,0,2.21],[1.225,0,2.21],.065,trim);b(x,y,z,.59,.338,.07,paint);
  break}
 case 72:{
  const ramp=[[-1.65,.14],[-1.12,.21],[.63,1.51],[1.22,1.51]];
  for(const s of ends){beam([1.648,s*.316,.014],[1.077,s*.316,1.935],.038,zinc);
   post(.764,s*.317,1.91,.036,trim);if(M)beam([.734,s*.315,1.902],[1.08,s*.315,1.902],.037,red)}
  repeat(3,i=>{const [x,z]=ramp[i],[X,Z]=ramp[i+1];q([x,-.32,z],[X,-.32,Z],[X,.32,Z],[x,.32,z],steel);
   for(const s of ends){const y=.321*s;q([x,y,z-.042],[X,y,Z-.042],[X,y,Z+.149],[x,y,z+.149],trim);if(H)beam([x,y,z+.143],[X,y,Z+.143],.025,red)}});
  if(M)repeat(6,i=>{const z=.222+i*.213,x=1.648-z*.301;beam([x,-.315,z],[x,.315,z],.024,iron)});
  break}
 case 73:{
  b(0,0,.116,2.59,1.969,.229,oak);plane(0,0,.232,2.369,1.745,'#d6b27c');
  for(const s of ends){plane(0,s*.93,.262,2.631,.184,wood);plane(s*1.217,0,.264,.201,1.69,wood)}
  if(M){taper(.61,.284,.236,.226,.126,.18,trim,black,8);taper(-.581,-.326,.234,.11,.18,.132,'#d2ac6c',oak,7);
   beam([.15,-.134,.24],[.477,-.26,.265],.021,blue);plane(.12,-.138,.265,.13,.085,yellow);
   if(H)repeat(4,i=>{const a=i*1.571;taper(-.561+.163*cos(a),-.29+.164*sin(a),.244,.114,.067,.048,'#cba261',cream,6)})}
  break}
 case 74:{
  const a=.16*t+.21*seed,point=(k,r,z)=>[r*cos(a+k),r*sin(a+k),z];
  taper(0,0,.105,.139,1.193,1.193,paint,trim);post(0,0,.951,.068,zinc);repeat(3,i=>{
   const k=T*i/3;beam(point(k,.93,.22),point(k,.93,.833),.034,steel);beam(point(k,.93,.819),[0,0,.88],.036,steel);
   if(M)b(...point(k+.66,.821,.449),.48,.272,.071,cream,k+.66+PI/2);
   if(H){beam(point(k+.66,.82,.22),point(k+.66,.82,.458),.032,navy);beam(point(k,.441,.822),point(k,.749,.824),.046,red)}
  });break}
 case 75:{
  const k=.023*sin(t*2.77+seed)*w;
  if(F)post(0,0,.59,.106,zinc);
  else{const n=H?20:16,Z=i=>[.094*cos(T*3*i/n),.094*sin(T*3*i/n),.036+.433*i/n];repeat(n,i=>beam(Z(i),Z(i+1),.019,iron))}
  b(k,0,.563,.842,.213,.236,trim);b(-.327+k,0,.825,.293,.194,.346,trim);plane(.095+k,0,.689,.328,.28,black);
  beam([-.189,-.24,.803],[-.189,.24,.803],.029,yellow);beam([-.183,-.23,.491],[-.183,.23,.491],.024,zinc);
  if(M)for(const s of ends){wall(k-.356,s*.101,.908,.071,.072,cream);wall(-.359+k,s*.103,.919,.027,.026,iron)}
  break}
 case 76:{
  post(0,0,3.395,.079,zinc);const line=(i,f)=>[1.516*f*(i%2?1:-1),1.516*f*(i<2?1:-1),3.36-3.283*f];
  repeat(4,i=>{beam(line(i,0),line(i,1),.038,trim);const next=[1,3,0,2][i];
   repeat(F?2:H?7:4,j=>{const f=(j+1)/(F?2.5:H?7.7:4.67);beam(line(i,f),line(next,f),.021,red,true);
    if(M)beam(line(i,f),line(next,f+.116),.013,cream,true)})});
  if(H)ball(0,0,3.38,.099,.099,.099,yellow);break}
 case 77:{
  post(0,0,3.41,.08,zinc);beam([0,0,3.4],[0,-.737,3.4],.061,zinc);b(0,-.71,3.41,1.74,.075,1,cream);
  wall(0,-.751,3.256,.611,.468,iron);wall(0,-.754,3.264,.548,.414,white);
  const ring=(i,z,r)=>[r*cos(T*i/10),-1.017+r*sin(T*i/10),z];
  repeat(10,i=>{beam(ring(i,3.048,.226),ring(i+1,3.048,.226),.019,red,true);
   if(M)beam(ring(i,3.032,.222),ring(i+1,2.659,.124),.008,cream,true)});
  if(H){repeat(10,i=>beam(ring(i+2,3.032,.222),ring(i+1,2.659,.124),.009,white,true));b(0,0,.769,.314,.332,1.498,trim);
   beam([0,-.73,3.064],[0,-.802,3.064],.027,red);beam([0,-.042,2.718],[0,-.714,3.366],.033,zinc);for(const s of ends){wall(s*.833,-.751,3.414,.021,.921,iron);wall(0,-.751,3.414+.449*s,1.679,.026,iron)}
   scuff(0,-.169,.697,.286,.692)
  }
  break}
 case 78:{
  for(const s of ends){post(1.491*s,-.627,2.038,.052,white);beam([1.491*s,-.627,2.032],[1.491*s,.68,.071],.033,steel);beam([1.491*s,-.627,.058],[1.491*s,.68,.058],.036,white)}
  beam([-1.491,-.627,2.038],[1.491,-.627,2.038],.05,white);beam([-1.491,.68,.059],[1.491,.68,.059],.036,white);
  if(M){repeat(H?18:10,(i,u)=>beam([u*2.96,-.612,2.007],[u*2.96,.68,.075],.011,cream,true));repeat(H?13:7,(i,u)=>{const y=.032+u*1.221,z=1.04-u*1.864;beam([-1.46,y,z],[1.46,y,z],.009,cream,true)})}
  break}
 case 79:{
  legs(1.177,.59,.701,zinc,.04);b(0,0,.717,2.74,1.525,.086,seed%2?green:blue);plane(0,0,.763,2.73,.021,white);
  q([0,-.83,.766],[0,.83,.766],[0,.83,.923],[0,-.83,.923],black);beam([0,-.84,.924],[0,.84,.924],.013,white);
  if(M)for(const s of ends){plane(0,s*.742,.765,2.705,.021,white);plane(1.348*s,0,.766,.02,1.499,white);post(0,s*.83,.922,.015,iron,.682);
   if(H){beam([1.176*s,-.59,.294],[1.176*s,.59,.294],.027,iron);beam([1.176*s,.57,.191],[.755*s,.57,.721],.023,zinc)}}
  break}
 case 80:{
  post(0,0,1.914,.084,trim);b(0,0,1.369,1.65,.144,.152,zinc);
  for(const s of ends){const k=.12*sin(t*.94+seed)*w,px=s*(.711+k);beam([s*.64,0,1.377],[px,0,.245],.048,paint);plane(px,0,.244,.353,.573,black);
   if(M){beam([px,-.313,.244],[px,-.313,1.638],.035,zinc);beam([px,-.313,1.615],[px,.049,1.743],.037,iron);b(px,0,.189,.331,.556,.078,trim);
    if(H)repeat(5,(i,u)=>plane(px,.459*u,.248,.315,.019,steel))}
  }break}
 case 81:case 82:case 83:{
  const locker=d===81,cash=d===82,l=desc.length-.066,a=desc.width-.039,h=desc.height-.063,y=-a*.5-.004;
  b(0,0,h*.5,l,a,h,locker?zinc:paint);b(0,0,h+.022,l+.054,a+.039,.057,iron);
  if(locker){
   wall(0,y,h-.14,l,.264,yellow);wall(.184,y-.003,1.069,.488,1.845,iron);
   if(M){
    repeat(9,(i,u)=>{if(i===4)return;
     const n=(i+seed)%3+4;
     repeat(n,(j,v)=>{const x=u*3.686,z=1+v*1.87*(1-1/n);
      wall(x,y-.006,z,.443,1.867/n-.014,(j+i+seed)%11===0?steel:white);
      if(H){stripe(x+.176,y-.008,z,.043,iron);stripe(x-.155,y-.01,z+.071,.067,zinc)}
     })});
    wall(.02,y-.012,1.338,.315,.358,e.night?'#99cece':glass);stripe(.021,y-.017,.903,.24,white);
    if(H){frost(0,0,h+.051,l+.067,a+.042);scuff(-1.773,y-.014,.425,.332,.527);wall(-1.701,y-.008,h-.133,.457,.105,iron);repeat(5,i=>wall(-1.91+i*.069,y-.011,h-.133,.032,.083,cream));weathering(.67,y-.016,.361,.89,.352)}
   }
  }else if(cash){
   wall(0,y,1.227,.712,.789,iron);wall(-.046,y-.002,1.303,.469,.326,e.night?'#a3e1ec':glass);stripe(.254,y-.004,1.084,.132,yellow);wall(0,y,.731,.482,.082,black);
   if(M){b(-.103,y-.038,.936,.44,.183,.066,steel);b(0,y-.04,1.641,.806,.148,.078,navy);repeat(4,i=>stripe(.27,y-.004,1.399-i*.052,.083,cream));
    repeat(12,i=>plane(-.234+(i%3)*.079,y-.094+.031*Math.floor(i/3),.971,.064,.02,iron));
    if(H){scuff(-.01,y-.002,.396,.729,.347);glint(-.049,y-.007,1.301,.441,.286);repeat(5,i=>stripe(-.069,y-.009,1.417-.049*i,.269-.018*i,white));stripe(0,y-.002,.781,.526,zinc);wall(.268,y-.013,.955,.084,.039,green)}}
  }else{
   wall(-.094,y,1.115,.764,1.074,black);wall(-.073,y,.309,.708,.209,iron);wall(.431,y,1.134,.141,.44,zinc);
   if(M){
    repeat(4,(i,u)=>{const z=1.126+.797*u;stripe(-.093,y-.011,z-.104,.756,steel);
     repeat(5,(j,v)=>{const x=-.096+.591*v;wall(x,y-.012,z,.09,.168,[red,green,yellow,blue,cream][(j+i+seed)%5]);
      if(H){wall(x,y-.013,z+.089,.057,.041,zinc);stripe(x,y-.014,z,.089,white)}})});
    stripe(.425,y-.009,1.21,.114,black);wall(.414,y-.011,1.305,.073,.044,e.night?white:glass);
    if(H){scuff(.267,y-.006,.283,.214,.295);glint(-.096,y-.016,1.118,.725,.932);repeat(5,i=>stripe(.413,y-.016,.471+i*.041,.154,iron));wall(0,y-.009,1.737,.591,.102,white)}
   }
  }break}
 case 84:{
  const basket=(x,z,k)=>[x,.276*k,z];
  for(const s of ends){
   const a=basket(-.451,.819,s),c=basket(.369,.937,s),f=basket(.326,.398,s),g=basket(-.367,.433,s);
   beam(a,c,.022,steel);beam(g,f,.022,zinc);beam([-.411,.255*s,.141],[.357,.262*s,.169],.023,zinc);beam([.357,.262*s,.169],[.502,.265*s,1.027],.025,steel);
   if(M){beam(g,a,.017,zinc);beam(c,f,.017,zinc);
    repeat(H?9:5,(i,u)=>{const x=-.023+u*.655;beam(basket(x,.419,s),basket(x,.875+.098*u,s),.008,zinc,true)});
    for(const X of [-.371,.341])wheel(X,s*.247,.082,.082,s)}
   if(H)repeat(4,(i,u)=>beam(basket(-.411,.636+.366*u,s),basket(.349,.656+.387*u,s),.008,zinc,true));
  }
  beam([.502,-.291,1.027],[.502,.291,1.027],.032,trim);plane(0,0,.419,.712,.53,zinc);
  if(H){for(const s of ends)beam([-.371,.247*s,.14],[-.264,.268*s,.424],.018,steel);beam([-.451,-.27,.821],[-.451,.27,.821],.019,steel);b(.438,-.187,1.019,.088,.096,.063,iron)}
  if(H){repeat(6,(i,u)=>beam([-.379,.451*u,.428],[-.451,.554*u,.819],.009,zinc,true));wall(.136,-.279,.767,.282,.099,trim)}
  break}
 case 85:{
  legs(1.484,1.086,2.162,zinc,.052);
  wall(0,1.082,1.163,2.91,1.68,glass);
  if(H){repeat(4,(i,u)=>glint(2.25*u,1.073,1.168,.635,1.577));wall(0,1.075,1.62,2.9,.095,trim);scuff(.642,1.067,.978,.839,.622)}
  for(const s of ends){q([1.486*s,-1.075,.328],[1.486*s,1.084,.328],[1.486*s,1.084,2.11],[1.486*s,-1.075,2.11],glass);if(M)beam([1.48*s,-1.07,.999],[1.48*s,1.07,.999],.046,trim)}
  repeat(F?4:7,(i,u)=>{const n=F?4:7,x=3.16*(i/n-.5),X=3.16*((i+1)/n-.5),h=v=>2.361-.114*v*v;
   q([x,-1.174,h(x)],[x,1.174,h(x)],[X,1.174,h(X)],[X,-1.174,h(X)],i%3?glass:steel);
   if(M)beam([x,-1.174,h(x)],[X,-1.174,h(X)],.037,iron,true)});
  if(M)for(const s of ends){b(s*.721,.264,.588,.642,1.211,.331,zinc);plane(s*.721,.264,.757,.55,1.107,iron);
   if(H)repeat(3,i=>{const y=-.524+i*.352;beam([s*.726-.323,y,.936],[s*.726+.323,y,.936],.029,trim);for(const v of ends)beam([s*.726+v*.251,y,.928],[s*.726+v*.251,y+.141,.114],.02,steel,true)})}
  break}
 case 86:{
  for(const s of ends){const pt=(x,z)=>[x,s*(.359-.303*z),z];for(const v of ends)beam(pt(v*.331,.031),pt(v*.331,1.116),.029,wood);
   q(pt(-.309,.163),pt(.309,.163),pt(.309,1.113),pt(-.309,1.113),iron);
   if(M){const mark=(x,z,l,a,c)=>{const P=(u,k)=>[u,s*(.366-.303*k),k];q(P(x-l,z-a),P(x+l,z-a),P(x+l,z+a),P(x-l,z+a),c)};
    mark(0,.989,.202,.039,yellow);repeat(5,i=>mark(-.03,.84-i*.105,.211-.029*rand(i),.012,white));mark(.151,.276,.095,.036,trim);
    if(H)repeat(5,i=>mark(.223,.84-i*.105,.023,.012,oak))}
  }beam([-.36,0,1.136],[.36,0,1.136],.035,grain);break}
 case 87:case 90:{
  const shop=d===90,z=shop?2.33:2.927,y=shop?.701:.023,r=shop?1.425:1.49,L=shop?1.45:1.326,Ht=shop?.164:.512;
  for(const s of ends){post(r*s,y,z,.04,shop?wood:iron);beam([s*r,y,z-.68],[s*r,y-L,z-Ht],.025,zinc)}
  const n=F?5:H&&!shop?15:8;
  repeat(n,i=>{const x=2*r*i/n-r,X=x+2*r/n,c=i%2?cream:trim;
   q([x,y,z],[X,y,z],[X,y-L,z-Ht],[x,y-L,z-Ht],c);
   if(M){const h=z-Ht-.142;wall((x+X)/2,y-L,h+.071,X-x,.142,c);if(H&&!shop)p([[x,y-L,h],[(x+X)*.5,y-L,h-.055],[X,y-L,h]],c)}
  });
  if(shop){
   b(0,0,.409,2.722,1.28,.81,wood);
   if(M){
    for(const s of ends)post(s*1.411,-.65,z-Ht,.044,wood);
    repeat(4,(i,u)=>{const x=2.062*u,c=[red,green,yellow,'#df7e29'][(i+seed)%4];
     b(x,-.101,.927,.654,.989,.221,oak);plane(x,-.101,1.04,.592,.934,c);wall(x,-.598,.94,.187,.106,cream);
     if(H){repeat(4,j=>{const a=x+.115*(j%2*2-1),b=-.102+.364*(Math.floor(j/2)-.5);taper(a,b,1.041,.119,.098,.064,j%2?c:(i%2?moss:rust),c,4)});sign(x,-.601,.939,2+(seed+i)%7,.069,iron)}
    })
   }else plane(0,0,.817,2.459,1.037,green);
  }break}
 case 89:{
  b(0,0,.531,1.388,.719,.828,trim);b(0,0,.979,1.442,.765,.113,white);
  for(const s of ends){plane(s*.35,0,1.039,.636,.65,glass);
   if(M){wheel(.563*s,-.291,.079,.074,-1);wheel(.563*s,.291,.079,.074,1);plane(.073*s,0,1.045,.037,.166,steel)}}
  p([[-.225,-.367,.625],[.215,-.367,.625],[0,-.367,.193]],oak);wall(-.012,-.369,.657,.435,.137,cream);
  if(H){for(const s of ends){ball(.139*s,-.376,.704,.123,.04,.112,s>0?cream:'#dc948e');repeat(6,i=>stripe(.475*s,-.369,.27+.041*i,.19,steel))}weathering(.5,-.37,.644,.193,.268)}
  break}
 }
}
root.DriveGarden=Object.freeze({catalog,draw,seat});
})(globalThis);


// Neighbourhood furnishing is generated in metres. One immutable slot per
// address, independent of the player, the camera, the frame rate and the LOD.
(function(root){
'use strict';
const PI=Math.PI,sin=Math.sin,cos=Math.cos,clamp=t=>Math.min(1,Math.max(0,t));
function hash(text){let a=2166136261;for(let i=0;i<text.length;i++)a=Math.imul(a^text.charCodeAt(i),16777619);a=Math.imul(a^(a>>>16),0x45d9f3b);return (a^(a>>>16))>>>0;}
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const street=[...root.DriveStreet.catalog,...root.DriveGarden.catalog].sort((a,b)=>a.id-b.id);
const flora=root.DriveFlora.catalog;
const gardens=[
 [41,42,43,46,49,50,51,54,55,56,58,61,62,65,66],
 [43,44,45,48,50,57,60,63,64,66,67,68,69,70,99],
 [43,44,45,46,47,64,68,70,91,92,94,95,97,100],
 [41,43,48,49,51,52,53,55,56,59,71,72,73,75,78],
 [41,42,44,45,47,50,61,63,64,65,68,70,66,34,40]
];
const streets={
 home:range(41,70),play:range(71,80),retail:range(81,90),parking:[...range(31,35),39,40,84,85,33],
 town:[...range(1,20),26,29,34,37,38],rural:[21,22,23,24,28,29,30,41,43,48,49,50,63,66,67,68,96,97,98,99,100],
 work:[91,92,91,92,94,95,96,97,18,19,25,30],transit:[6,12,16,17,35,36,37,38,40],
 road:[11,13,14,15,16,17,18,19,20,21,22,23,24,26,28,29,30,96,97]
};
const plants={home:[0,1,2,5,6,7],play:[3,8,9],retail:[3,6,8],parking:[1,3,8],town:[0,1,3,5,8,9],rural:[2,4,4,9,9],work:[4,9],transit:[3,8],road:[4,9]};
// Masses in kg are game parameters for the individual props. A steel
// bench or post is bolted down, a timber bench rests on its own feet.
// Keep the response on the physical actor, independent of drawing detail.
const furniture=new Map();
// Break-away work in joules. A tall steel lamp post absorbs far more
// energy at the footing than a reflective marker or a timetable board.
const supportWork={11:26700,12:4700,16:16800,20:11200,22:46,23:1320,24:19400,
 25:22500,26:1190,28:2450,29:4600,37:960,42:280,47:1320,75:3400};
for(const [type,kg,material,mode,friction] of [
 [1,78,'wood','slide',.56],[2,115,'metal','anchor'],[3,490,'concrete','anchor'],
 [4,17,'metal','loose',.47],[5,13,'metal','loose',.49],[6,9,'metal','loose',.45],
 [11,135,'metal','anchor'],[12,35,'metal','anchor'],[13,93,'metal','anchor'],
 [16,38,'metal','anchor'],[17,61,'metal','anchor'],[18,118,'metal','anchor'],
 [19,58,'metal','anchor'],[20,78,'metal','anchor'],[21,168,'metal','anchor'],
 [22,4,'plastic','flex'],[23,24,'metal','anchor'],[24,148,'metal','anchor'],
 [25,105,'metal','anchor'],[26,17,'metal','anchor'],[28,82,'metal','anchor'],
 [29,76,'metal','anchor'],[30,265,'glass','anchor'],[31,124,'metal','anchor'],
 [32,119,'metal','anchor'],[33,175,'metal','anchor'],[34,65,'metal','anchor'],
 [35,398,'metal','anchor'],[36,570,'glass','anchor'],[37,24,'metal','anchor'],
 [38,227,'metal','anchor'],[39,133,'concrete','anchor'],[40,63,'metal','anchor'],
 [41,9,'wood','break'],[42,5,'metal','anchor'],[43,54,'wood','break'],
 [44,84,'metal','break'],[45,228,'metal','anchor'],[46,33,'metal','anchor'],
 [47,18,'metal','anchor'],[48,53,'wood','slide',.52],[49,13,'wood','anchor'],
 [50,68,'metal','anchor'],[51,39,'metal','loose',.42],[54,12,'wood','loose',.61],
 [55,31,'metal','loose',.5],[56,112,'wood','slide',.62],[57,245,'glass','anchor'],
 [61,34,'metal','wheels',.27],[62,12,'plastic','wheels',.28],[63,23,'metal','loose',.38],
 [64,12,'metal','loose',.45],[66,102,'plastic','loose',.48],[67,145,'wood','anchor'],
 [68,289,'wood','anchor'],[69,10,'metal','loose',.45],[70,37,'plastic','wheels',.24],
 [71,125,'metal','anchor'],[74,238,'metal','anchor'],[75,35,'metal','flex'],
 [78,73,'metal','anchor'],[79,310,'concrete','anchor'],[80,151,'metal','anchor'],
 [81,415,'metal','anchor'],[82,572,'metal','anchor'],[83,274,'metal','anchor'],
 [84,21,'metal','wheels',.12],[85,279,'glass','anchor'],[86,9,'wood','loose',.54],
 [88,32,'metal','loose',.46],[89,135,'metal','wheels',.34],[90,212,'wood','anchor'],
 [91,3.4,'rubber','loose',.63],[92,38,'plastic','loose',.44],[93,98,'metal','loose',.51],
 [94,970,'metal','anchor'],[95,558,'metal','anchor'],[96,1.9,'plastic','loose',.4],
 [97,245,'plastic','anchor'],[98,298,'metal','anchor'],[99,294,'wood','anchor'],
 [100,67,'wood','anchor']
]){
 const anchored=['anchor','flex','break'].includes(mode);
 furniture.set(type,{massKg:kg,material,object:street[type-1].name,anchored,movable:!anchored,rolls:mode==='wheels',
  breakable:mode==='break',flexible:mode==='flex',tipAllowed:mode==='loose'||mode==='wheels',friction:friction??.65});
}

const visitors=new Set([1,2,3,4,41,71,82]);
const loc=(o,u,v)=>({x:o.x+cos(o.a)*u-sin(o.a)*v,y:o.y+sin(o.a)*u+cos(o.a)*v});
// The kerb is not the pavement. On a bus route the actual walk can be
// five metres farther out, and the cycle path has its own alignment.
function onPaving(E,x,y,pad=.45,nearby=null,tracks=null){
 for(const road of nearby||E.roadsNear(x,y,22+pad)){
  const q=E.projection(road,x,y);
  if(q.dist<road.width*.5+pad+.12)return true;
  const f=E.roadsideProfile(road);
  if(!f||Math.abs(Math.abs(q.side)-f.walkOffset)>f.walkWidth*.5+pad+.12)continue;
  if(E.roadsideRanges(road).some(b=>q.t>=b.start-pad&&q.t<=b.end+pad))return true;
 }
 for(const seg of tracks||E.cycleSegmentsNear(x,y,3+pad)){
  if(E.projection(seg,x,y).dist<1.44+pad)return true;
 }
 return !!(E.footpathAt(x,y,pad+.12)||E.homeAccessLocation(x,y,0,pad+.19));
}
function placeSet(E,x,y,radius){
 const out=[],sites=E.urbanSitesNear(x,y,radius+42),roads=E.roadsNear(x,y,radius+36).filter(r=>E.projection(r,x,y).dist<radius+33).sort((a,b)=>a.id-b.id);
 const stops=E.busStopsNear(x,y,radius+24),tracks=E.cycleSegmentsNear(x,y,radius+22);
 const barriers=[...E.fixedStreetBodies(x,y,radius+18),...E.parkedNear(x,y,radius+20).map(n=>({...n,width:E.actorWidth(n),length:E.actorLength(n)}))];
 // Nothing should grow through a newly paved paint shop. Previously
 // garden furniture could be selected on the customer's access lane.
 if(globalThis.drivingPaint)for(const s of drivingPaint.shops(E)){
  const b=s.clearance;
  if(b&&Math.abs(x-b.x)<radius+b.length+b.width&&Math.abs(y-b.y)<radius+b.length+b.width)barriers.push(b);
 }
 // Reserve the swept forecourt and the view of each advance board. The
 // board is on the main road, often well outside the parcel search radius.
 for(const s of E.frogShops||[])if(Math.hypot(x-s.bay.x,y-s.bay.y)<radius+38){
  barriers.push({...s.bay,length:s.bay.length+3,width:s.bay.width+1},{...s.door,length:6,width:6});
  for(let j=1;j<s.walk.length;j++){
   const a=s.walk[j-1],b=s.walk[j],dx=b.x-a.x,dy=b.y-a.y;
   barriers.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,a:Math.atan2(dy,dx),length:Math.hypot(dx,dy)+1.6,width:2.4});
  }
 }
 for(const s of E.roadsideSites||[]){
  if(Math.abs(s.lot.x-x)>radius+250||Math.abs(s.lot.y-y)>radius+250)continue;
  if(Math.abs(s.lot.x-x)<radius+50&&Math.abs(s.lot.y-y)<radius+50)
   barriers.push({...s.lot,length:s.lot.length+2,width:s.lot.width+12});
  for(const p of [...s.signs,s.pylon])if(Math.abs(p.x-x)<radius+36&&Math.abs(p.y-y)<radius+36){
   const q=E.orientedPoint(p.x,p.y,p.a,-8);
   barriers.push({...q,a:p.a,length:24,width:9});
  }
 }
 // Keep wheel paths and rail clearances free of random bins and plants.
 for(const p of globalThis.DrivingDaily.polandSites(E).near(x,y,radius+21)){
  if(!globalThis.DrivingDaily.hasFleet(p))continue;
  barriers.push({x:p.x-1.65*sin(p.a),y:p.y+1.65*cos(p.a),a:p.a,length:p.n===144?22.2:p.prop==='tram'||p.prop==='bus'?15.5:10.6,width:p.n===197?12.4:7.7});
 }
 for(const b of [...sites.flatMap(s=>s.buildings),...E.settlementDetailsNear(x,y,radius+32)]){
  if(Math.abs(b.x-x)<radius+25+b.w&&Math.abs(b.y-y)<radius+25+b.h)barriers.push({x:b.x+b.w/2,y:b.y+b.h/2,a:0,length:b.w,width:b.h});
 }
 // Keep lanes, footways and junction mouths clear on both sides. The
 // adjacent side street may be at an arbitrary angle to this property.
 const blocked=(s,r)=>{
  if(['water','boundary'].includes(E.landAt(s.x,s.y)))return true;
  const box={...s,length:s.length+.32,width:s.width+.26};
  for(const q of roads){
   if(q===r)continue;
   const rad=Math.abs(sin(s.a-q.a))*s.length/2+Math.abs(cos(s.a-q.a))*s.width/2;
   const d=E.projection(q,s.x,s.y);
   if(d.dist<q.width*.5+rad+(q.feature.homeDrive?.5:1.15))return true;
  }
  for(const s0 of barriers)if(Math.abs(s.x-s0.x)<s0.length+s0.width+5&&Math.abs(s.y-s0.y)<s0.length+s0.width+5&&E.npcContact(box,s0))return true;
  return false;
 };
 for(const road of roads){
  const f=road.feature;
  if(road.len<20||road.ramp||f.homeDrive||f.roundabout||f.practicePad!=null||f.raceTrack||f.station||f.pedestrian)continue;
  const at=E.projection(road,x,y);
  if(at.dist>radius+18)continue;
  const parking=f.siteAisle||f.parking,urban=road.urban||parking||f.homeStreet||f.village;
  const gap=parking?26:urban?23:39,profile=E.roadsideProfile(road);
  const kerb=road.width/2,outer=Math.max(kerb+(urban?3.18:1.02),profile?.walkOffset+profile?.walkWidth*.5||0);
  for(let j=Math.max(0,Math.floor((at.u-radius-27)/gap));;j++){
   const d=gap*j+(urban?12.5:16);
   if(d>road.len-9||d>at.u+radius+12)break;
   for(const side of [-1,1]){
    const key='plot-'+road.id+'-'+j+'-'+side,a=road.a+(side===1?0:PI);
    const seed=hash(key),point=(u,l)=>E.lane(road,1,d+side*u,(outer+l)*side);
    const mid=point(0,4);
    if(Math.hypot(mid.x-x,mid.y-y)>radius+10)continue;
    const site=sites.find(s=>mid.x>=s.x-2&&mid.x<=s.x+s.w+2&&mid.y>=s.y-2&&mid.y<=s.y+s.h+2);
    const tag=site?.kind,home=f.homeStreet||['estate','panel-estate','village','home'].includes(tag);
    const transit=stops.some(s=>s.road===road.id&&s.dir===side&&Math.abs(s.d-(side===1?d:road.len-d))<14);
    const district=hash(String(site?.id??road.name)),yard=(seed+district)%gardens.length;
    let zone=parking?'parking':transit?'transit':!urban?'rural':home?'home':
     ['market','mall','retail','dealer','centre'].includes(tag)?'retail':
     ['playground','school'].includes(tag)?'play':['warehouse','salvage'].includes(tag)?'work':'town';
    if(!home&&!parking&&!transit&&seed%8===2)zone='road';
    const group=zone==='home'?gardens[yard]:streets[zone],plantSet=plants[zone];
    const wear=zone==='home'?[.08,.9,.7,.24,.44][yard]:((seed>>>13)%90)/100;
    function attach(slot,type,plant,u,l,scale=1){
     const spec=(plant?flora:street)[type-1],id=key+'-'+slot,localSeed=hash(id);
     const p=point(u,l),q={id,site:id,x:p.x,y:p.y,a,zone,yard,type,plant,scale,wear,nordic:district%4===1,seed:localSeed,
      length:spec.length*scale,width:spec.width*scale,height:spec.height*scale,
      solid:!plant&&spec.solid,seat:!plant&&(type<=3||type===71),v:0,occluderKind:'fixture',dailyProp:true};
     if(Math.hypot(p.x-x,p.y-y)>radius+6)return;
     if(plant){
      // Move the whole clump and its collision proxy to the same verge.
      // Offsets are fixed in street coordinates and never follow the camera.
      const pad=Math.max(.54,.5*Math.hypot(q.length,q.width));
      let clear=false;
      for(const shift of [0,.85,1.8,3.6,5.2]){
       const pos=shift?point(u,l+shift):p;
       if(onPaving(E,pos.x,pos.y,pad,roads,tracks))continue;
       q.x=pos.x;q.y=pos.y;
       if(!blocked(q,road)){clear=true;break;}
      }
      if(!clear)return;
     }else{
      // Use the full footprint, including the approach to a seat or a
      // machine. The bench, visitor and collision body all use this root.
      const pad=.5*Math.hypot(q.length,q.width);
      const reach=visitors.has(type)?q.seat?2.24:q.width*.5+2.32:0;
      const clearance=1.76+Math.max(pad,reach);
      const inTrack=pos=>tracks.some(seg=>E.projection(seg,pos.x,pos.y).dist<clearance);
      if(inTrack(q)){
       if(slot==='drain')return;
       let clear=false;
       for(const shift of [1.5,2.8,4.2,5.6,7.4]){
        const pos=point(u,l+shift);
        if(inTrack(pos)||onPaving(E,pos.x,pos.y,pad,roads,tracks))continue;
        q.x=pos.x;q.y=pos.y;
        if(!blocked(q,road)){clear=true;break;}
       }
       if(!clear)return;
      }else if(blocked(q,road))return;
     }
     barriers.push(q);out.push(q);
    }
    const type=group[((seed>>>4)+district)%group.length],w=street[type-1].width;
    // A red or green lamp on a construction site is stored facing away
    // from live lanes. Do not invent a second set of traffic regulations.
    if(type===14||type===15)attach('drain',type,false,0,kerb-outer+.38);
    else if(type===36)attach('canopy',36,false,side*6.7,1.9);
    else attach('feature',type,false,side*4.7,.58+w*.5+(w>2?1.1:0));
    if(urban&&!parking&&seed%3!==1){
     const ids=home?[41,42,43,44,46,47,49,66,70]:zone==='retail'?[4,34,81,82,84,86,88,89]:[1,2,3,4,5,10,12,13,16,18,71,97];
     const q=ids[(seed>>>16)%ids.length];attach('secondary',q,false,-side*6.42,.45+street[q-1].width/2);
    }
    const family=plantSet[((seed>>>9)+district)%plantSet.length],flower=family*10+1+((seed>>>6)%10),n=family===1?5:family>=5?4:2;
    const span=flora[flower-1].length*.93+.09;
    for(let i=0;i<n;i++){
     const s=hash(key+'petal'+i),scale=.76+(s%42)*.01;
     const q=i===n-1&&family>=5&&seed%2?1+family*10+((flower+2)%10):flower;
     attach('b'+i,q,true,(i-(n-1)*.5)*span,.3+flora[q-1].width*.61+(s%12)*.019,scale);
    }
    if(!parking){
     const k=seed%2?41+(seed>>>15)%10:91+(seed>>>20)%10;
     attach('verge',k,true,side*7.8,kerb-outer+Math.max(.5,flora[k-1].width*.54),.78);
    }
    // The inner yard has room for a greenhouse, play equipment or a shed.
    if(home||zone==='play'||zone==='work'||zone==='retail'){
     const t=group[(seed>>>19)%group.length];attach('yard',t,false,-side*4.8,7.8);
     const z=1+(seed>>>22)%10+10*plantSet[(seed>>>16)%plantSet.length];
     attach('corner',z,true,side*6.75,5.3,.93);
    }
   }
  }
 }
 for(const z of E.workZones){
  if(Math.hypot(z.x-x,z.y-y)>radius+80)continue;
  const r=z.r,controlled=z.kind!=='shoulder',start=z.d-z.length/2,end=z.d+z.length/2;
  function works(id,type,p,a,dir=0){
   const spec=street[type-1];
   out.push({id,site:id,...p,a,zone:'work',type,plant:false,scale:1,wear:.37,seed:hash(id),
    length:spec.length,width:spec.width,height:spec.height,solid:true,dailyProp:true,occluderKind:'fixture',v:0,signal:dir,work:z.id});
  }
  for(let u=start-12,i=0;u<=end+12;u+=5,i++){
   const off=controlled?(u<start?r.width*.25*(start-u)/12:u>end?r.width*.25*(u-end)/12:0):r.width/2+.35;
   works('cone-'+z.id+'-'+i,91,E.lane(r,1,u,off),r.a);
  }
  if(controlled)for(const side of [-1,1]){
   const p=E.lane(r,1,z.d-side*(z.length/2+47),side*(r.width/2+1.3));
   works('lamp-'+z.id+'-'+side,93,p,r.a-side*PI/2,side);
  }
 }
 for(const h of E.hazardsNear(x,y,radius)){
  if(h.type!=='bump')continue;
  for(const side of [-1,1]){
   const key='table-'+h.id+'-'+side,p=E.lane(h.r,1,h.d,side*h.r.width*.25);
   out.push({...p,id:key,site:key,a:h.r.a+PI/2,zone:'road',type:27,plant:false,scale:1,wear:.46,seed:hash(key),length:3.3,width:.76,height:.076,solid:false});
  }
 }
 return out;
}
// A bench, a bin, a cash machine and a swing are destinations, not extras
// overlaid on an unrelated walker. The prop and its user share a transform.
function visit(o,env){
 const type=o.type;
 if(o.plant||!visitors.has(type)||env.hit||env.minute<366||env.minute>1320)return;
 const kid=type===71,seat=type<=3;
 if(kid&&(env.minute<540||env.minute>1190||env.rain>.2||env.snow>.4))return;
 const period=kid?62:seat?93:54+(o.seed%33),t=(env.t+o.seed%period)%period;
 const span=kid?37:seat?48:type===82?22:12;
 if(kid){
  const k=Math.max(0,Math.min((t-4)/3,1)),d=Math.max(0,t-span+4);
  env.swing=sin((t-4)*2.36)*k*Math.exp(-d*.72);
 }
 if(t>=span)return;
 const seatPos=kid?root.DriveGarden.seat(env.swing):[0,.02,0];
 const seconds=Math.min(t,span-t);
 const along=clamp(seconds/2.5),turn=clamp((seconds-2.5)/1.15);
 const step=(1-along)*1.48,rest=seat||kid,reach=rest?0:o.width*.5+.4;
 const forward=t<span*.5;
 const l=rest?seatPos[1]-(1-turn)*.82:-(reach+step);
 const p=loc(o,rest?(forward?-step:step):0,l);
 const residentId=o.id+'-guest-'+Math.floor((env.t+o.seed%period)/period);
 let a=rest?o.a-PI*.5*(.15+turn*.85):o.a+PI*.5;
 if(!forward&&along<1)a+=PI*(1-along);
 const q={...p,id:o.id+'-guest',scene:o.id,residentId,a,daily:kid?90:seat?68:type===82?60:type===41?20:7,child:kid,
  walking:along<1,v:along<1?.78:0,look:.48*sin(t*.86),crouch:rest?turn*.53:0};
 if(rest&&turn>.98){
  q.seated=true;q.crouch=0;
  if(kid){
   q.playing='swing';q.z=seatPos[2]-.076;q.right=[.02,.24,.42];q.left=[.02,-.24,.42];
  }else{
   q.left=[.31,-.17,.81];q.right=[.31,.17,.81];q.look=.19*sin(t*.63);
  }
 }else if(!rest&&along===1){
  const action=clamp((seconds-2.6)*1.5);
  q.bend=.18*action;
  q.right=[.16+.31*action,.11,(type===82?1.16:type===4?.91:1.07)+.054*sin(t*4)];
  if(type===82)q.left=[.34,-.15,1.03];
 }
 return q;
}
// Local X is along the bench, local Y is behind it. Tilt towards
// the real contact normal even if a wheel clips the object from the side.
function tippedBounds(o,a,tip,heading){
 const c=cos(heading-a),s=sin(heading-a),k=cos(tip)-1,h=Math.abs(sin(tip)),cs=Math.abs(k*c*s);
 return {
  length:Math.abs(1+k*c*c)*o.length+cs*o.width+h*Math.abs(c)*o.height,
  width:Math.abs(1+k*s*s)*o.width+cs*o.length+h*Math.abs(s)*o.height,
  height:Math.abs(cos(tip))*o.height+h*(Math.abs(c)*o.length+Math.abs(s)*o.width)
 };
}
function fixtureTransform(o,motion){
 const tip=motion.tip||0,heading=motion.heading??o.a,up=motion.z||0,tilt=sin(tip),ct=cos(tip);
 const c=cos(heading-o.a),s=sin(heading-o.a);
 const floor=tippedBounds(o,o.a,tip,heading).height*.5;
 // Project from the centre of mass, not a randomly chosen lower corner.
 // The contact patch is the lower support point of the rotating box.
 return (u,v,z)=>{
  const along=u*c+v*s,dz=z-o.height*.5,shift=(ct-1)*along+tilt*dz;
  return [u+c*shift,v+s*shift,floor+ct*dz-tilt*along+up];
 };
}
// Loose items leave the container at different times. Ballistic flight,
// first bounce and frictional slide are measured from the release point,
// so a second spin of the container does not drag landed debris with it.
function spillFaces(faces,item,detail){
 const {place:o,env}=item,drop=env.release;
 if(!drop)return;
 const barrel=o.type===66,fruit=o.type===90;
 const palette=barrel?['#79b5c5','#6a9dae']:fruit?['#a72b22','#d59834','#58813c']:['#ae8865','#e4dabe','#a6b2bd','#afb589','#804530'];
 const heading=drop.heading,forward=cos(heading),across=sin(heading);
 const rand=i=>((Math.imul(o.seed^Math.imul(191+i,49753),2654435761)>>>0)%4001)/4001;
 const age=env.t-drop.t;
 for(let i=0;i<(detail?12:6);i++){
  const t=age-i*(barrel?.055:.021);
  if(t<0)continue;
  const c=palette[i%palette.length],boxy=!barrel&&!fruit&&i%3===0;
  const vx=.45+rand(i)*1.63+.66*drop.hit,vy=(rand(i+18)-.5)*2.57,vz=rand(i+53)*1.13;
  const dropZ=Math.max(.11,drop.z-.07),landing=(vz+Math.sqrt(vz*vz+19.62*dropZ))/9.81;
  const aft=Math.max(0,t-landing),slide=Math.min(.56,aft);
  if(barrel&&aft>.22)continue;
  const q=Math.min(t,landing)+slide*.46*(1-slide/1.12);
  const x=drop.x+q*(vx*forward-vy*across),y=drop.y+q*(vx*across+vy*forward);
  const z=(boxy?.057:.017)+(t<landing?dropZ+vz*t-4.905*t*t:Math.max(0,aft*(1.06-4.905*aft)));
  const angle=heading+i*2.315+q*(i%2?6:-4),cs=cos(angle),sn=sin(angle);
  const size=(barrel?.046:fruit?.065:.079)*(1+rand(i+30)*.57);
  const at=(u,v,h)=>[x+size*(u*cs-v*sn),y+size*(v*cs+u*sn),z+h*size];
  const A=at(-1,-.6,0),B=at(1,-.6,.04),C=at(.88,.6,.08),D=at(-.77,.56,.15);
  if(boxy||fruit){
   const top=at(0,0,.76),bottom=at(0,0,-.42);
   faces.push({points:[A,B,top],color:c,k:.88},{points:[B,C,top],color:c,k:1.04},
    {points:[C,D,top],color:c,k:.94},{points:[D,A,top],color:c,k:1.08},
    {points:[B,A,bottom],color:c,k:.76},{points:[C,B,bottom],color:c,k:.7},
    {points:[D,C,bottom],color:c,k:.77},{points:[A,D,bottom],color:c,k:.72});
  }else{
   const h=t<landing?.36*sin(17*t+i):.035;
   faces.push({points:[A,B,C,at(-.08,0,h)],color:c,k:.95},{points:[A,at(-.08,0,h),C,D],color:c,k:1.08});
  }
 }
}
// One impulse record per address. The collision query and both cameras
// evaluate the same analytical trajectory at the world clock. No per-frame
// integration or array of intermediate poses enters the journey checkpoint.
const hitLimits={type:100,t:1e12,hit:1,energy:1e7,x:17,y:17,dx:12,dy:12,heading:PI,yaw:PI,spin:12,
 tip:PI*4,end:PI*4,rock:1,turn:4,flight:1.8,time:8,side:1,cut:1,stop:8};
const spillLimits={x:19,y:19,z:4,heading:PI,hit:1,t:1e12};
function restoreHits(saved){
 const clean={};let n=0;
 if(!saved||typeof saved!=='object'||Array.isArray(saved))return clean;
 for(const key of Object.keys(saved).slice(-256)){
  const h=saved[key];
  if(!/^(?:plot|lamp|cone)-[a-zA-Z0-9:-]{1,110}$/.test(key)||!h||!furniture.has(h.type))continue;
  if(!Object.keys(hitLimits).every(k=>Number.isFinite(h[k])&&Math.abs(h[k])<=hitLimits[k]))continue;
  if(h.time<=0||h.turn<=0||h.stop<0||h.flight<0||h.hit<0||Math.hypot(h.x+h.dx,h.y+h.dy)>17.01)continue;
  const row={};for(const k of Object.keys(hitLimits))row[k]=h[k];
  if(h.spill&&Object.keys(spillLimits).every(k=>Number.isFinite(h.spill[k])&&Math.abs(h.spill[k])<=spillLimits[k])){
   row.spill={};for(const k of Object.keys(spillLimits))row.spill[k]=h.spill[k];
  }
  clean[key]=row;if(++n===256)break;
 }
 return clean;
}
const brake=t=>1-(1-clamp(t))**2;
function habitatMotion(h,t){
 const age=Math.max(0,t-h.t),dt=Math.min(age,h.stop),run=brake(dt/h.time);
 const turn=clamp(dt/h.turn),impact=clamp((age-h.turn)*6);
 const fall=turn*turn*(3-2*turn);
 // A wall arrests lateral travel but gravity still acts on an airborne prop.
 const bump=h.flight>0&&age<h.flight?4.905*age*(h.flight-age):0;
 const rebound=h.flight>0&&age>=h.flight&&age<1.27*h.flight?4.905*(age-h.flight)*(1.27*h.flight-age):0;
 const wobble=h.rock*sin(PI*turn)*Math.exp(-turn*1.4);
 const bounce=h.end!==h.tip&&dt>=h.turn&&dt<h.stop?.098*h.hit*sin(PI*impact):0;
 return {age,dx:h.x+h.dx*run,dy:h.y+h.dy*run,heading:h.heading,yaw:h.yaw+h.spin*brake(dt/Math.max(h.time,h.turn)),
  tip:h.tip+(h.end-h.tip)*fall+wobble-bounce,z:bump+rebound,hit:h.hit,
  speed:age>=h.stop?0:2*Math.hypot(h.dx,h.dy)/h.time*(1-clamp(dt/h.time))};
}
function placed(o,m){
 return {...o,x:o.x+m.dx,y:o.y+m.dy,a:o.a+m.yaw,...tippedBounds(o,o.a+m.yaw,m.tip,m.heading),v:m.speed};
}
function create(E){
 let seen=null,records=[],changes=new Map(),px=Infinity,py=Infinity;
 function strike(body,g,speed,contact){
  const id=body.fixtureId||body.id,meta=furniture.get(body.type);
  if(body.plant||!meta||!Number.isFinite(speed))return;
  const t=g.worldT??g.t??0,history=g.habitatHits??={},old=history[id];
  if(old&&t>=old.t&&t-old.t<.2)return {absorbedJ:0,pinned:old.stop===0&&meta.massKg>=24};
  const o=records.find(v=>v.id===id)||body,normal=Math.min(72,Math.abs(contact?.normal??speed));
  if(normal<.22)return;
  const prev=old&&old.type===o.type?habitatMotion(old,t):null;
  const dir=(g.a||0)-(g.driftSlip||0)+(g.v<0?PI:0);
  const axis=Number.isFinite(contact?.nx)&&Number.isFinite(contact?.ny)?Math.atan2(contact.ny,contact.nx):dir;
  // The tangential part is limited by contact friction. A shallow scrape
  // cannot impart the full road speed to an object on the pavement.
  const lateral=Math.min(normal*.44,Math.max(-normal*.44,Math.abs(speed)*sin(dir-axis)*.25));
  const angle=axis+Math.atan2(lateral,normal),heading=Math.atan2(sin(angle),cos(angle));
  const mass=meta.massKg,own=(E.vehicle(g.index)?.mass||1.4)*1000;
  const gain=own/(own+mass),force=Math.hypot(normal,lateral)*gain;
  const energy=.5*mass*gain*normal*normal;
  const side=sin(heading-o.a)<0?-1:1;
  const lever=contact?.b?.lever??0;
  const hit=Math.max(.035,clamp(1-Math.exp(-force/(meta.anchored?5.8:3.4))));
  const state={type:o.type,t,hit,energy,heading,side,cut:0,x:prev?.dx||0,y:prev?.dy||0,
   yaw:prev?Math.atan2(sin(prev.yaw),cos(prev.yaw)):0,tip:prev?.tip||0,dx:0,dy:0,spin:0,end:0,
   rock:0,turn:.62,flight:0,time:.6,stop:8};
  let response;
  const support=supportWork[o.type];
  if(support){
   const work=.5*own*normal**2,load=work/support;
   state.cut=load>=1?1:Math.max(old?.cut||0,clamp((load-.12)/.88)*.54);
   state.tip=prev?.tip||0;state.end=state.cut*PI*.49;
   state.rock=hit*(meta.flexible?.72:.12)*(1-state.cut);
   state.turn=.23+.29*Math.sqrt(o.height);
   if(state.cut===1)response={released:true,broken:true,absorbedJ:Math.min(work,support+energy*.43)};
  }else if(meta.anchored){
   // Brittle slats can split. A steel panel buckles around its supports.
   // Small contacts merely flex the frame and leave the supports intact.
   const threshold=o.type===41?23:o.type===43?91:184;
   state.cut=meta.breakable?Math.max(old?.cut||0,clamp((energy-threshold)/(threshold*1.65))):0;
   if(o.type===41&&state.cut>0||o.type===43&&state.cut>.48)
    response={released:true,broken:true,absorbedJ:threshold+.58*energy};
   state.rock=hit*(meta.flexible?.86:meta.material==='wood'?.13:meta.material==='concrete'?.003:.05);
   state.turn=meta.flexible?.96:.52;
   state.tip=0;
  }else{
   const friction=meta.friction*(E.winterAt?.(o.x,o.y,g.weather,true)?.grip??1);
   const speed0=Math.min(11,force*(meta.rolls?.86:mass>60?.5:.71));
   const travel=Math.min(11,speed0*speed0/(19.62*friction));
   state.time=Math.max(.16,Math.min(7.5,2*travel/Math.max(.01,speed0)));
   state.dx=travel*cos(heading);state.dy=travel*sin(heading);
   const radius2=(o.length*o.length+o.width*o.width)/12;
   const yawRate=force*lever/Math.max(.052,radius2);
   state.spin=Math.max(-8,Math.min(8,yawRate*.5*Math.min(2.2,Math.max(.45,state.time))));
   // Compare potential energy over the leading edge with the available
   // overturning work. Low, wide machines slide before they can overturn.
   const base=Math.abs(cos(heading-body.a))*o.length+Math.abs(sin(heading-body.a))*o.width;
   const rise=.5*(Math.hypot(base,o.height)-o.height);
   const threshold=Math.max(.7,Math.sqrt(19.62*rise)*(meta.rolls?2.42:1.37));
   const tipped=meta.tipAllowed&&(force>threshold||Math.abs(state.tip)>.98);
   const turns=mass<15&&tipped?Math.min(2,Math.floor(force/9.5)):0;
   state.end=tipped?PI*(.5+turns):0;
   state.tip=Math.atan2(sin(state.tip),cos(state.tip));
   if(prev&&Math.abs(state.tip)>.8){
    state.heading=prev.heading;
    state.end=Math.sign(state.tip)*state.end;
   }
   state.turn=tipped?Math.min(1.23,.31+.23*Math.sqrt(o.height)+turns*.26):.43;
   state.rock=hit*(tipped?.12:.24);
   state.flight=mass<25?Math.min(.73,Math.max(0,(force-1.5)*.055)*(meta.rolls?.34:1)):0;
   // A moving prop must stop at the first wall, parked car or another
   // piece of furniture. Sample angular travel as well as translation.
   const near=E.pedestrianSceneBodies(g,body.x,body.y,17,null,g,true).slice(E.playerBodies(g).length);
   for(const v of records){
    if(v.id===id||!v.solid||Math.abs(v.x-body.x)>31||Math.abs(v.y-body.y)>31)continue;
    const other=history[v.id];
    near.push(other?placed(v,habitatMotion(other,t)):v);
   }
   const duration=Math.max(state.time,state.turn,state.flight*1.27);
   const n=Math.min(208,Math.ceil(Math.max(travel/.06,(Math.abs(state.end-state.tip)+Math.abs(state.spin))*9,12)));
   let prevTime=0;
   for(let i=1;i<=n;i++){
    const tau=duration*i/n,p=placed(o,habitatMotion(state,t+tau));
    if(Math.hypot(p.x-o.x,p.y-o.y)>16||near.some(b=>E.npcContact(p,b))||['boundary','water'].includes(E.landAt(p.x,p.y))){
     state.stop=prevTime;break;
    }
    prevTime=tau;
   }
   if(old?.spill&&old.spill.t<=t)state.spill=old.spill;
   else if([4,5,66,70].includes(o.type)&&Math.abs(state.end)>.7&&state.stop>state.turn*.39){
    const moment=t+state.turn*.39,m=habitatMotion(state,moment),reach=o.height*.5*sin(m.tip);
    state.spill={x:m.dx+cos(m.heading)*reach,y:m.dy+sin(m.heading)*reach,z:o.height*.5*(1+cos(m.tip))+m.z,heading:m.heading,t:moment,hit};
   }
   if(state.stop===0&&mass>=24)response={pinned:true};
   else response={absorbedJ:energy*(.74+.17*hit)};
  }
  if(!old&&Object.keys(history).length>=256)delete history[Object.keys(history)[0]];
  history[id]=state;g.habitatRevision=(g.habitatRevision||0)+1;
  return response;
 }
 function frame(g,x,y,t,weather,world){
  if(seen!==g){seen=g;changes.clear();px=py=Infinity;}
  if(Math.abs(px-x)+Math.abs(py-y)>17){
   px=x;py=y;records=[];
   for(const item of placeSet(E,x,y,107)){
    const meta=!item.plant&&furniture.get(item.type);
    if(!meta){records.push(item);continue;}
    // The three recycling bins share a plot, not a chassis.
    if(item.type===70){
     for(let i=0;i<3;i++){
      const id=item.id+':'+i;
      records.push({...item,...meta,...loc(item,(i-1)*.816,0),binIndex:i,length:.76,id,fixtureId:id,onStrike:strike});
     }
    }else records.push({...item,...meta,fixtureId:item.id,onStrike:strike});
   }
  }
  const date=new Date(t*1000),month=date.getMonth()+1,minute=date.getHours()*60+date.getMinutes(),day=date.getDate();
  const winter=month===12||month<=2;
  const env={t,month,minute,day,speed:Math.round(Math.abs(g.v||0)*3.6),night:minute<(winter?490:345)||minute>(winter?966:1240),
   wind:clamp(.33+.21*sin(t*.44)+.08*cos(t*1.67)+(weather.rain||0)*.8),rain:weather.rain||0,wet:weather.wet||0,
   snow:weather.snow??(winter?.51+.2*cos(day*.98):0)};
  const parts=[],decor=[],guests=[],v=E.vehicle(g.index);
  const car=E.playerBodies(g),dx=cos(g.a),dy=sin(g.a);
  for(const o of records){
   const anchorDistance=Math.hypot(o.x-x,o.y-y);
   const saved=!o.plant&&g.habitatHits?.[o.id];
   if(anchorDistance>88&&!(saved&&o.movable&&anchorDistance<=104))continue;
   let state=saved&&saved.type===o.type?saved:changes.get(o.id);
   // A trolley or cone can slide up to 16 m from its plot. Visibility,
   // lighting and collision must follow the same current transform.
   const motion=state&&state.type===o.type?habitatMotion(state,t):null;
   const pos=motion&&o.movable?{...o,x:o.x+motion.dx,y:o.y+motion.dy,a:o.a+motion.yaw}:o;
   const d=pos===o?anchorDistance:Math.hypot(pos.x-x,pos.y-y);
   if(d>88)continue;
   const dist=Math.hypot(pos.x-g.x,pos.y-g.y),f=(pos.x-g.x)*dx+(pos.y-g.y)*dy,l=(pos.y-g.y)*dx-(pos.x-g.x)*dy;
   if(o.plant&&dist<22&&Math.abs(g.v)>.06&&car.some(b=>E.npcContact(b,o))){
    if(changes.size>256)changes.delete(changes.keys().next().value);
    state={t,crush:o.type>50?.92:.58};changes.set(o.id,state);
   }
   const age=state?Math.max(0,t-state.t):9999;
   const hit=motion&&(!o.anchored||state.cut||age<1.5)?motion.hit:0;
   const crush=state?.crush?state.crush*clamp(1-age/(o.type>50?76:5)):0;
   const broken=state?.cut||0;
   if(o.solid){
    const part=(key,u,v,length,width,height,turn=0)=>{
     const body={...o,id:o.id+'-'+key,...loc(o,u,v),length,width,height,a:o.a+turn};
     if(broken){delete body.onStrike;body.movable=false;}
     parts.push(body);
    };
    if(o.type===36){
     const w=o.length*.5-.116,l=o.width*.5-.141;
     part('glass',0,l,2*w,.08,2.4);
     for(const k of [-1,1])part('side'+k,w*k,0,.09,2*l,2.4);
     part('seat',0,l-.35,2.28,.43,.83);
    }else if(broken&&o.type===41||broken===1&&supportWork[o.type]){
     // The detached post is below bumper height. Keep its fallen mesh.
    }else if(broken&&(o.type===43||o.type===44)){
     const wood=o.type===43,bend=state.side*broken*clamp(age*6+.05);
     for(const k of [-1,1]){
      const a=o.length/2-.06,inner=wood&&broken>.48?1.22:0;
      part('section'+k,k*(inner+a)/2,.27*bend,Math.hypot(a-inner,.54*bend),.14,o.height,-k*Math.atan2(.54*bend,a-inner));
     }
    }else if(!motion||!o.movable)parts.push(o);
    else{
     const body=placed(o,motion);
     // A crushed cone or a thin flex pole fits below the chassis. The
     // displaced trolley, bench and fallen bins can be struck again.
     const flat=(o.type===91||o.type===96||o.type===6)&&Math.abs(motion.tip)>1.08;
     const pinned=state.stop===0;
     if(!flat&&(!pinned||o.massKg>=24)&&(pinned||age>.21||!car.some(b=>E.npcContact(b,body))))
      parts.push({...body,id:o.id+'-displaced',seat:false});
    }
   }
   // Apply the same fade radius at every quality setting. Work lamps and
   // cones take over an already visible distant marker without fading out.
   const reach=o.work!=null?0:o.plant?(o.height<.68?36:Math.max(o.width,o.height,o.length)<.94?52:59):71;
   if(d>(reach||(o.signal?86:72)))continue;
   const near=clamp((7.4-dist)/4)*clamp(env.speed/26);
   const reflect=env.night||env.wet>.04;
   const light=reflect&&f>1&&f<20&&Math.abs(l)<1.76+f*.37?clamp((20-f)/15)*(.23+.77*env.wet):0;
   const stop=reflect&&g.braking&&f< -1&&f> -6&&Math.abs(l)<2.35?clamp(1+f/6):0;
   const stateEnv={...env,near,wear:o.wear,hit,crush,age,bend:crush||near*.44,swing:0,light,stop};
   if(motion){
    stateEnv.motion=motion;stateEnv.breakage=broken;stateEnv.strikeSide=state.side;
    stateEnv.strikeHeading=state.heading-o.a;
    if(state.spill)stateEnv.release={...state.spill,x:o.x+state.spill.x,y:o.y+state.spill.y};
   }
   if(o.signal)stateEnv.signal=E.workPhase(E.workZones[o.work],t)===o.signal?'green':'red';
   const guest=visit(pos,stateEnv);
   const entry={place:pos,env:stateEnv,distance:d,reach,people:[],decor:true,job:{id:0}};
   if(guest){
    entry.people.push(guest);
    guests.push(entry);
   }
   decor.push(entry);
  }
  return {parts,decor,guests};
 }
 return {frame,strike};
}
// Parametric model primitives. Build the silhouette once per visible
// object and share projected vertices between adjacent triangles.
function geometry(item,detail=false,far=false){
 const o=item.place,env={...item.env,detail,far},faces=[];
 const {age,hit,t,wind,light,stop}=env,{x,y,a,scale=1,seed,type}=o;
 const count=far?3:detail?6:4,C=cos(a),S=sin(a),points=new Map();
 const motion=env.motion,tip=motion?.tip||0;
 const transform=motion&&!o.anchored?fixtureTransform(o,motion):null;
 let bottom=Infinity;
 function world(p){
  if(points.has(p))return points.get(p);
  let u=p[0]*scale,v=p[1]*scale,h=p[2]*scale;
  if(transform)[u,v,h]=transform(u,v,h);
  else if(motion&&tip&&supportWork[type]){
   const c=cos(motion.heading-a),s=sin(motion.heading-a),axis=u*c+v*s;
   const along=(cos(tip)-1)*axis+h*sin(tip);
   u+=along*c;v+=along*s;h=Math.max(.006,h*cos(tip)-axis*sin(tip));
  }else if(motion&&tip&&!env.breakage){
   const shift=h*tip*(o.flexible?Math.min(1,h/o.height):1);
   u+=shift*cos(motion.heading-a);v+=shift*sin(motion.heading-a);
  }
  bottom=Math.min(bottom,h);
  const q=[x+C*u-S*v,y+S*u+C*v,h];points.set(p,q);return q;
 }
 function poly(v,color,k=1){
  if(stop>0&&env.wet>.05&&v[0][2]>.18){
   const n=parseInt(color.slice(1),16),r=Math.min(255,(n>>16)+Math.round(52*stop*env.wet));
   color='#'+(r*65536+(n&65535)).toString(16).padStart(6,'0');
  }
  faces.push({points:v.map(world),color,k:k*(1+(light||0)*.94)});
 }
 function quad(a,b,c,d,color){poly([a,b,c,d],color);}
 function hull(l,h,c){
  for(let i=0;i<h.length;i++){const j=(i+1)%h.length;poly([l[i],l[j],h[j],h[i]],c,.805+.172*cos(i*PI*2/h.length+a-.6));}
  poly(h,c,1.09);if(!far)poly(l,c,.66);
 }
 function box(X,Y,Z,L,W,H,c,r=0){
  const A=cos(r)*L*.5,B=sin(r)*L*.5,D=sin(r)*W*.5,F=cos(r)*W*.5;
  const ring=z=>[[X+A-D,Y+B+F,z],[X-A-D,Y-B+F,z],[X-A+D,Y-B-F,z],[X+A+D,Y+B-F,z]];
  hull(ring(Z-H*.5),ring(Z+H*.5),c);
 }
 function rod(p,q,r,c){
  const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],L=Math.hypot(dx,dy,dz),k=Math.hypot(dx,dy);
  if(L<.0001)return;
  const u=k?-dy/k:1,v=k?dx/k:0,n=detail&&r>.037?6:far?3:4;
  const ring=f=>Array.from({length:n},(_,i)=>{
   const a=i*PI*2/n,b=r*sin(a)/L,h=r*cos(a);return [f[0]+u*h-dz*v*b,f[1]+v*h+dz*u*b,f[2]+k*b];
  });
  hull(ring(p),ring(q),c);
 }
 function ball(X,Y,Z,L,W,H,c){
  const high=[X,Y,Z+H],low=[X,Y,Z-H];
  const v=Array.from({length:count},(_,i)=>[X+L*cos(i*2*PI/count),Y+W*sin(i*2*PI/count),Z]);
  for(let i=0;i<count;i++){const j=(i+1)%count;poly([v[i],v[j],high],c,1.02+.105*sin(i));poly([v[i],v[j],low],c,.76);}
 }
 const api={poly,quad,box,rod,ball};
 (o.plant?root.DriveFlora:type>=41&&type<=90?root.DriveGarden:root.DriveStreet).draw(o,env,api);
 // Open frames, legs and wheels are not solid cuboids. During a tumble
 // put the lowest actual mesh point on the ground, not its box corner.
 if(transform&&Number.isFinite(bottom)){
  const delta=motion.z-bottom;
  for(const q of points.values())q[2]+=delta;
 }
 if(!far&&o.plant){
  const short=o.zone==='home'&&o.yard===0,ragged=o.zone==='home'&&o.yard===1;
  // Roots and ground rosettes sit in the paving joints, grass in the beds.
  for(let i=0;i<(detail?15:4);i++){
   const f=seed%101+i*8.73,h=(short?.056:ragged?.31:.13)*(.5+.5*Math.abs(sin(f)))*(1-env.crush),
    u=cos(f)*.42,v=sin(f)*.31,drift=h*(wind*.7*sin(t*1.84+f)+env.near);
   poly([[u-.014,v,.006],[u+.016,v,.005],[u+drift,v+.047,h+.015]],i%3?'#788c47':'#aca557');
  }
  if(detail&&seed%6===2&&o.zone!=='parking'){
   for(let i=0;i<6;i++){
    const v=i*.37,u=.12*sin(v)+.05*cos(i),m=.21+.05*sin(i*3);
    poly([[u-m,v,.009],[u+m,v,.01],[u+m+.023,v+.39,.011],[u-m+.035,v+.39,.01]],i%2?'#998859':'#a39462',.88);
   }
  }
 }
 if(!far&&!o.plant){
  const v=item.people[0];
  if(v?.seated&&type<=3&&!v.avoiding){
   const page='#e8dfc7';
   for(const d of [-1,1]){
    quad([0,-.34,.73],[d*.24,-.32,.75],[d*.23,-.43,1],[0,-.45,.985],page);
    if(detail)for(let i=0;i<4;i++)box(d*.116,-.424+i*.01,.96-i*.022,.16,.01,.006,'#747473');
   }
  }
  if(type===4&&v&&!v.avoiding&&v.right){
   const p=[v.x,v.y,.93],dx=o.x-p[0],dy=o.y-p[1];
   const t0=(env.t+o.seed%(54+o.seed%33))%(54+o.seed%33),z=1.09-.46*clamp((t0-5)*1.35);
   if(t0>2.7&&t0<5.5){
    const u=.4+.55*clamp(t0-4.55);
    box((dx*C+dy*S)*(u-1),(dy*C-dx*S)*(u-1),z,.08,.11,.08,'#e8e6dd');
   }
  }
  if(env.release)spillFaces(faces,item,detail);
  if(!hit&&seed%8===1){
   const u=.73*sin(t*.47+seed%11),v=-o.width*.5-.36+.086*cos(t*.87),h=.023+.11*wind*Math.max(0,sin(t*4));
   poly([[u-.07,v,h],[u+.11,v+.04,h+.018],[u+.06,v+.12,h],[u-.06,v+.07,h+.024]],'#d1c9b3');
  }
 }
 return faces;
}
root.DriveHabitat=Object.freeze({create,placeSet,onPaving,street,flora,geometry,visit,restoreHits});
})(globalThis);
