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
