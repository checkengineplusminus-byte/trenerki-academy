import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const src=read('driving-world-engine.js'),html=read('driving-world.html');
const E=new Function(src+';return worldEngine({population:false});')();
const B=E.defaultVehicle,BE=E.R.vehicles.findIndex(v=>v.cat==='B+E');
const road=E.roads.find(r=>!r.oneway&&!r.urban&&r.len>500&&E.passZone(r,1,150));
function body(n){return {...E.npcPoint(n),a:E.npcHeading(n),length:E.actorLength(n),width:E.actorWidth(n)};}
function pair(speed,d){
 const g=E.fresh(B);Object.assign(g,E.lane(road,1,90),{a:road.a,worldT:.01});
 g.traffic=[150,d].map((p,i)=>({id:'gap-'+i,kind:'car',road:road.id,dir:1,d:p,v:i?speed:0,wait:0}));
 return g;
}
for(const dt of [.025,.05,.1]){
 const g=pair(20,145.1);
 for(let j=0;j<8&&!g.traffic[0].crashed;j++)E.advanceWorld(g,dt);
 const [a,b]=g.traffic;
 assert.ok(a.crashed&&b.crashed);
 assert.ok(!E.npcContact(body(a),body(b)),'overlapping bodies after collision');
 const restored=E.fresh(B);Object.assign(restored,{x:g.x,y:g.y,a:g.a,worldT:g.worldT});
 E.restoreNearbyTraffic(restored,{worldT:g.worldT,nearTraffic:E.nearbyTrafficSave(g)});
 assert.equal(restored.traffic.length,2);
 assert.deepEqual(restored.traffic.map(body),g.traffic.slice(0,2).map(body));
 assert.ok(!E.npcContact(...restored.traffic.map(body)));
}
const q=pair(0,149);
for(let i=0;i<50;i++){
 E.advanceWorld(q,.025);const [a,b]=q.traffic;
 assert.ok(!E.npcContact(body(a),body(b)),'overlap while queueing');
 assert.ok(!a.crashed&&!b.crashed);
}
for(const start of [0,149]){
 const queued=pair(0,149);
 queued.traffic=[1,4,0,3,2,5].map(i=>({...queued.traffic[0],id:'row-'+i,d:start+i*.7}));
 E.advanceWorld(queued,.025);
 const cars=queued.traffic.filter(n=>n.id?.startsWith?.('row-'));
 assert.equal(cars.length,6);
 for(const [i,n] of cars.entries())for(const other of cars.slice(i+1))assert.ok(!E.npcContact(body(n),body(other)),'chain overlap at '+start);
}
const r=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&E.direct(r,1).to.edges.filter(r=>!r.oneway).length>=4);
let turns=0;
for(const idx of [B,BE])for(const side of [-1,1])for(const d of [6,11,13]){
 const g=E.fresh(idx);Object.assign(g,E.lane(r,1,r.len-d),{a:r.a,v:3,signal:0});E.restoreTrailer(g,{});
 const original=[g.x,g.y,g.a,g.turnAssist,g.turnManualNode];
 const choices=E.junctionPreview(g);assert.ok(choices.some(c=>c.sign===side));
 assert.deepEqual([g.x,g.y,g.a,g.turnAssist,g.turnManualNode],original);
 g.turnHelp=false;assert.deepEqual(E.junctionPreview(g),[]);g.turnHelp=true;
 E.signal(g,side);const [preview,...others]=E.junctionPreview(g);
 assert.ok(preview&&preview.sign===side&&!others.length);
 for(let i=0;i<520;i++){
  g.v=3;
  E.step(g,{gas:true,[side===1?'right':'left']:i<4},.025,false);
  if(!i){assert.equal(g.turnAssist?.outRoad,preview.outRoad);assert.equal(g.turnAssist?.sign,side);}
  assert.ok(!g.off&&!g.done,'guided turn left road');
  if(!g.turnAssist)break;
 }
 assert.equal(E.locate(g.x,g.y,g.a)?.r.id,preview.outRoad);assert.ok(Math.abs(E.ang(g.a-preview.exitHeading))<.25);
 turns++;
}
const part=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to,html.indexOf(from)));
const {citizenProfile}=new Function(part(' function citizenHash(',' function uniqueCitizens(')+';return {citizenProfile};')();
for(let id=0;id<160;id++){
 const p={id:'sidewalk-'+id,walking:true};
 const expected=citizenProfile(p);
 for(let j=0;j<12;j++){
  const m=citizenProfile({...p,a:j/2,gesture:j===2?'protest':null,walking:j%2===0},j%2?'#7896ba':'#646d66');
  for(const key of ['cloth','hair','skin','pants','shoes','skirtColor'])assert.equal(m[key],expected[key]);
 }
}
const chase=new Function(part(' function chaseCamera(',' // Batch the road surface')+';return chaseCamera;')();
const check=new Function('camera',part('  function visibleBuilding(','  function visibleVehicle(')+';return visibleBuilding;');
let buildings=0;
for(const s of E.frontages.filter(s=>s.kind==='panel-estate')){
 const b=s.buildings[0],r=E.roads[s.road];
 for(const [w,h] of [[390,844],[1363,936]])for(const da of [-.4,0,.4]){
  const p=E.lane(r,1,s.u-65),cam=chase(p.x,p.y,r.a+da,w,h,4,E.vehicle(BE),0,w<500);
  const expected=cam.boundsVisible(b.x+b.w/2,b.y+b.h/2,b.w/2,b.h/2,0,b.height);
  if(!expected)continue;
  assert.ok(E.urbanSitesNear(cam.eye.x,cam.eye.y,221).includes(s));
  assert.ok(check(cam)(b));buildings++;
 }
}
assert.ok(buildings>=240);
console.log('PASS saved contact and queue spacing, '+turns+' guided junctions, 1920 outfit samples, '+buildings+' apartment views.');
const paint=new Function('E',part(' function citizenHash(',' function uniqueCitizens(')+part(' function citizenMesh(',' function estateBenchMesh(')+';return {citizenMesh,citizenProjectedFaces,citizenRaster};')(E);
const pixels=new Uint8ClampedArray(96*96*4),depth=new Float32Array(96*96);
let poses=0;
for(let id=0;id<12;id++)for(const scale of [10,14,22,40])for(let i=0;i<5;i++){
 const p={id:'sidewalk-'+id,x:0,y:0,a:i*.85,walking:true,v:1.2,gaitDistance:i*.33};
 const shirt=parseInt(citizenProfile(p).cloth.slice(1),16);
 const view={near:.35,viewDepth:(x,y)=>10+x,project:(x,y,z=0)=>[48+y*scale*10/(10+x),94-z*scale*10/(10+x)]};
 const raw=[];
 paint.citizenMesh(p,i/4,scale,view.viewDepth,(points,color)=>raw.push({points,color}),c=>c,1,'#646d66');
 paint.citizenRaster(paint.citizenProjectedFaces(raw,view),{x:0,y:0,w:96,h:96},96,96,pixels,depth);
 let cloth=0;
 for(let j=0;j<pixels.length;j+=4)if(pixels[j+3]&&((pixels[j]<<16)|(pixels[j+1]<<8)|pixels[j+2])===shirt)cloth++;
 assert.ok(cloth>=2,'missing shirt pixels at '+[id,scale,i,cloth]);poses++;
}
console.log('PASS clothing pixels over '+poses+' rendered poses at four distances.');
// A stop and reload in the opposing lane cannot trigger another deduction for
// the same manoeuvre. Reaching the right lane arms the next real offence.
const notices=new Function('E',part(' function leftLanePosition(',' function hud(')+';return {restoreLaneNotice,stoppedLaneNotice};')(E);
{
 const g=E.fresh(BE),p=E.lane(road,1,105,-road.width*.25);
 Object.assign(g,p,{a:road.a,v:0,worldT:11});E.restoreTrailer(g,{});
 const here=E.drivableLocation(g);
 assert.match(notices.stoppedLaneNotice(g,here),/lewym pasie/);
 assert.equal(notices.stoppedLaneNotice(g,{...here,detour:true}),'');
 assert.equal(notices.stoppedLaneNotice(g,{...here,side:2}),'');
 notices.restoreLaneNotice(g,{wrongFlag:true});assert.ok(!g.wrongFlag);
 const run=()=>{for(let i=0;i<36;i++){g.v=2;E.step(g,{gas:true},.025,false);}};
 const count=()=>g.events.filter(e=>e.roadPenalty===25).length;
 run();assert.ok(g.wrongFlag);assert.equal(count(),1);
 const checkpoint=JSON.parse(JSON.stringify({wrongFlag:g.wrongFlag,events:g.events}));
 g.wrongFlag=false;g.wrong=0;g.events=checkpoint.events;notices.restoreLaneNotice(g,checkpoint);
 run();assert.equal(count(),1);
 Object.assign(g,E.lane(road,1,115));E.restoreTrailer(g,{});run();assert.ok(!g.wrongFlag);
 Object.assign(g,E.lane(road,1,122,-road.width*.25));E.restoreTrailer(g,{});run();assert.equal(count(),2);
 console.log('PASS stopped-lane notice, reload and new manoeuvre.');
}
{
 const root={};new Function('globalThis',read('driving-authored-mesh.js'))(root);
 let uploads=0;const targets=[];
 const doc={createElement(){return {getContext(k){if(k==='webgl2')return null;return {createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(){uploads++}};}};}};
 const R=new Function('document','globalThis',read('driving-authored-renderer.js')+';return globalThis.DrivingAuthoredRenderer;')(doc,root);
 const camera=chase(0,0,0,1363,795,4,E.vehicle(BE),0,false),m=E.classicProfile('zuk');
 const env={ctx:{drawImage(...args){targets.push(args.slice(-4));}},camera,P:camera.project,oblique:true,ambient:.7,yaw:0,sunlight:{level:.3},weather:{rain:0},quality:0,pressure:2,dpr:.36,indicators:[0,0]};
 const n={kind:'car',model:m.id,id:'oncoming',v:1,braking:false};
 function render(x,angle=Math.PI){assert.ok(R.draw(env,x,1,angle,m,m.length,m.width,m.height,'#376143',false,n));}
 for(let i=0;i<24;i++)render(18-i*.02);
 assert.ok(uploads<6&&uploads>0);assert.notDeepEqual(targets[0],targets.at(-1));
 for(const change of [()=>n.braking=true,()=>env.indicators=[0,1],()=>env.sunlight.level=1,()=>n.steering=.48,()=>n.damage={severity:.6}]){
  const last=uploads;change();render(17.54);assert.equal(uploads,last+1);
 }
 assert.equal(R.status.fallbacks,0);console.log('PASS oncoming van follows camera and invalidates lights, steering and damage.');
}
