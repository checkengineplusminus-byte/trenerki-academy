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
  if(i===8)return [27,31];
  return [22,23,24,25,26,27,28,29,31,32,33,35,...(warm?[21,34]:[]),...(i<2?[28,29,24]:[]),...(i===5?[26,27]:[]),...(c.winter?[97,97]:[])];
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
function perform(s){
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
  Object.assign(opt,{id:identity,residentId:place.kind==='home'?identity:identity+'-'+job.index,x:px,y:py,a:r,daily:id,scene:key});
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
  solids.push({id:key+'-fixture-'+name,site:key,x:px,y:py,a:a+angle,length,width,height,v:0,seat,occluderKind:'fixture',dailyProp:true});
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
  const count=detail&&r>.035?7:4;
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
 perform({id,t,u,seed,duration,yard:yardType(place),bus:job.bus,person,car,solid,draw,detail,smooth,mix,box:draw?box:nil,rod:draw?rod:nil,ball:draw?ball:nil,quad:draw?quad:nil});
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
 function bags(w,o,a,side){
  const swing=.08*sin(t*4.5+side*P*.5),h=[swing,side*.30,.511*height(w)+.022*cos(t*8)];
  o[side<0?'left':'right']=h;
  if(!draw)return;
  const k=h[0]-.5*swing,l=side*.32,z=h[2]-.32;
  box(...w(k,l,z),.32,.17,.35,side<0?'#be9959':'#779b8a',a);
  for(const sign of [-1,1])rod(w(...h),w(k+.12*sign,l,z+.166),.014,linen);
  if(detail){box(...w(k,l,z+.17),.29,.15,.018,'#76533c',a);ball(...w(k+.062,l,z+.195),.07,.06,.07,side<0?'#59884e':rust);}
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
   box(-3.05,.86,1.01,1.46,1.81,.67,waste?orange:blue);
   box(-2.98,.86,1.69,1.21,1.74,.72,'#43606b');
   box(-2.98,.86,2.08,1.30,1.79,.088,waste?orange:blue);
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
     rod([-3.49,.86+.82*j,1.71],[-3.5,.86+1.021*j,1.69],.021,black);
     box(-3.5,.86+1.02*j,1.69,.068,.119,.202,black);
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
 const result=[],venues=E.urbanSitesNear(x,y,r+28),roads=E.roadsNear(x,y,r+30),stops=E.busStopsNear(x,y,r+14),
 boxes=venues.flatMap(s=>s.buildings||[]).concat(E.settlementDetailsNear(x,y,r+14)),parked=E.parkedNear(x,y,r+12);
 const near=(X,Y)=>Math.abs(X-x)<r&&Math.abs(Y-y)<r;
 function add(key,kind,X,Y,a,extra={}){
  if(!near(X,Y)||result.some(q=>Math.hypot(q.x-X,q.y-Y)<(q.kind==='walk'&&kind==='walk'?12:10)))return false;
  const ca=Math.cos(a),sa=Math.sin(a),narrow=kind==='walk',station=kind==='stop',wide=narrow?5:4.1,deep=narrow?1.16:2.56;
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
    add(key,kind,X-nx*d,Y-ny*d,a);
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
 const old=prior&&prior.residentId===p.residentId&&prior.daily===p.daily&&dt>=0&&dt<=.36&&!prior.inCar?prior:null;
 const X=old?.x??x,Y=old?.y??y;
 for(const b of bodies){
  if(b.site===p.scene&&b.seat&&!p.reaction)continue;
  const dx=b.x-x,dy=b.y-y,h=(b.length+b.width)/2+1.5;
  if(dx>h&&b.x-X>h||dx< -h&&b.x-X< -h||dy>h&&b.y-Y>h||dy< -h&&b.y-Y< -h)continue;
  const clearance=b.dailyProp?.266:.354;
  walls.push({x:b.x,y:b.y,v:b.v||0,c:Math.cos(b.a),s:Math.sin(b.a),L:b.length*.5+clearance,W:b.width*.5+clearance});
 }
 for(const q of occupied){
  if(Math.abs(q.x-x)>3||Math.abs(q.y-y)>3)continue;
  const r=p.dog||q.dog?.44:p.child||q.child?.51:p.daily===45&&p.scene===q.scene?.50:.565;
  walls.push({x:q.x,y:q.y,r});
 }
 const dx=x-X,dy=y-Y,d=Math.hypot(dx,dy),speed=p.jogging||p.riding||p.dog?Math.max(3.15,p.v||0):Math.max(1.48,Math.min(2.1,(p.v||0)*1.12));
 const distance=dt*speed;
 const blocked=blockedWalk(X,Y,x,y,walls);
 if(!blocked&&(!old?.avoiding||d<=distance+.012))return p;
 if(old&&d<=distance+.012&&d<=.18&&!blockedWalk(x,y,x,y,walls))return p;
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
function create(E,profile){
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
  if(d>37&&(!alert||Math.hypot(p.x-alert.x,p.y-alert.y)>23))return p;
  const h=hash(p.id),memoryKey=p.daily?p.residentId+'-'+p.daily:p.id;
  let r=memory.get(memoryKey);
  if(!r){r={last:now,bark:-Infinity,splash:-Infinity,start:-Infinity,run:-Infinity};memory.set(memoryKey,r);}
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
  if(events.incident&&d<26&&accident>.25+h%17*.055&&!p.dog&&!p.crossing&&!p.entering&&!p.child){
   const incident=events.incident,v=incident.victim||incident.wreck||g;
   if(!r.stop||r.event!==incident){r.stop=[p.x,p.y];r.event=incident;}
   const angle=Math.atan2(v.y-r.stop[1],v.x-r.stop[0]),style=h%5;
   change({reaction:'watch',walking:false,x:r.stop[0],y:r.stop[1],a:angle,v:0});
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
  return out;
 }
 function snapshot(g,weather){
  const now=g.worldT??g.t??0,focus=g.playerAvatar?.outside?g.playerAvatar:g;
  const x=Number.isFinite(focus.x)?focus.x:g.x,y=Number.isFinite(focus.y)?focus.y:g.y;
  if(frame&&frame.g===g&&frame.now===now&&Math.abs(frame.x-x)+Math.abs(frame.y-y)<.35)return frame;
  tick(g,weather);
  if(!cache||Math.abs(x-cache.x)+Math.abs(y-cache.y)>18){
   cache={x,y,places:placesNear(E,x,y,98)};
  }
  const list=[],cars=[],people=[],parts=[],positions=new Map(),occupied=[];
  const elapsed=frame?now-frame.now:Infinity;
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
  const bodies=world.slice();
  const clipJobs=new Map();
  const currentWeather=weather||E.weatherAt(new Date(now*1000));
  for(const place of cache.places){
   const distance=Math.hypot(x-place.x,y-place.y);if(distance>76)continue;
   const stop=place.stop,n=stop&&g.traffic?.find(n=>n.kind==='bus'&&!n.crashed&&E.busRoutes[n.route]?.legs[n.routeIndex]?.stop===stop.id&&n.d-stop.d<24&&n.d>=stop.d-1);
   let job=schedule(place,now,currentWeather,n&&{...n,departure:n.d-stop.d});
   const yard=yardType(place);
   if(!job&&(yard==='lawn'||yard==='workshop'))job={id:0,index:-1,u:0,duration:1};
   // Keep the parked vehicle between successive garage operations. The
   // short pause in the schedule must never open a gap to drive through.
   const prior=frame?.jobs.get(place.key);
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
  // Resolve people after all fixtures and vehicles have been gathered. A
  // scene near the edge of the cache has no priority over its neighbours.
  for(const item of list){
   const close=bodies.filter(b=>Math.abs(b.x-item.place.x)<8+(b.length+b.width)/2&&Math.abs(b.y-item.place.y)<8+(b.length+b.width)/2);
   item.people=item.people.map(p=>{
    const last=frame?.positions.get(p.id);
    let obstacles=close;
    if(moving&&last&&elapsed<.36&&Math.abs(last.x-g.x)+Math.abs(last.y-g.y)<26){
     // Do not throw somebody out of the swept path if the player's bumper
     // has just reached their previous position. The engine handles impact.
     obstacles=close.filter(b=>b!==world[0]&&(ownCount<2||b!==world[1])||E.pedestrianClearance(last,b)>.36);
    }
    const q=guideResident(E,p,last,elapsed,obstacles,occupied);
    if(!q)return null;
    positions.set(q.id,q);
    if(!q.inCar&&(q.z||0)<.46){occupied.push(q);if(!q.dog)people.push(q);}
    return q;
   }).filter(Boolean);
  }
  list.sort((a,b)=>a.distance-b.distance);
  frame={now,x,y,g,list,people,cars,parts,positions,jobs:clipJobs};return frame;
 }
 function solids(g,radius=90){
  if(!g||!Number.isFinite(g.worldT))return [];
  return snapshot(g).parts.filter(b=>Math.abs(b.x-g.x)<=radius+4&&Math.abs(b.y-g.y)<=radius+4);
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
  if(!item.art||item.full!==detail){item.full=detail;item.art=scene(item.place,item.job,detail,true,profile,item.people);}
  return item.art.faces;
 }
 function sounds(g){
  const out=audio.splice(0).filter(e=>Math.abs(e.at-g.worldT)<.45);
  const active=frame?.list.find(o=>o.distance<23&&o.job.id===1&&((o.job.u*115>=17&&o.job.u*115<45)||(o.job.u*115>=60&&o.job.u*115<98)));
  if(active)out.push({name:'mower',x:active.people[0]?.x??active.place.x,y:active.people[0]?.y??active.place.y});
  return out;
 }
 return {snapshot,react,horn,contact,parking,artwork,sounds,observe,solids};
}
root.DrivingDaily=Object.freeze({create,calendar,schedule,choices,placesNear,scene});
})(globalThis);
