// A real roadside sign folds under the bumper, then successive tyres
// encounter its tube and its plate. No fixture is added to the map.
import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false});
const index=E.defaultVehicle,v=E.vehicle(index),spawn=E.fresh(index,false,'city');
function find(code){
 for(const s of E.signs){
  if(s.code!==code||s.visualOnly||s.y<10000||s.y>65000)continue;
  const id='sign-'+s.x+'-'+s.y,g={...spawn,x:s.x,y:s.y};
  const all=E.streetSolids(g,13);
  if(all.some(o=>o.id!==id&&Math.hypot(o.x-s.x,o.y-s.y)<11))continue;
  if(E.pedestrianSceneBodies(g,s.x,s.y,13,[]).slice(1).some(o=>Math.hypot(o.x-s.x,o.y-s.y)<9+Math.hypot(o.width,o.length)/2))continue;
  const b=all.find(o=>o.id===id);
  if(b)return b;
 }
 throw Error('No isolated '+code);
}
function strike(b,side=0,speed=21,yaw=0){
 const g=E.fresh(index,false,'city'),a=b.heading+yaw;
 const p=E.orientedPoint(b.x,b.y,a,-(v.length/2+b.length/2+.015),side);
 Object.assign(g,p,{a,v:speed,t:10,worldT:50,roadQuiz:null,turnHelp:false,emergencyNext:1e10,traffic:[]});
 E.step(g,{},.025,false);
 assert.ok(g.fixtureDamage?.[b.id]?.fallen&&g.v>0&&!g.accident);
 return g;
}
const sign=find('B-33');
for(const side of [-1,1]){
 const g=strike(sign,side*v.width*.39);
 let lift=0,front=false,back=false;
 for(let i=0;i<36;i++){
  E.step(g,{},.025,false);
  assert.ok(!g.accident&&!E.accidentQuestion(g));
  const q=g.suspension;
  if(q.fixtureWheels?.length){
   if(q.fixtureWheels.some(key=>key.endsWith(':2')||key.endsWith(':3')))front=true;
   if(q.fixtureWheels.some(key=>key.endsWith(':0')||key.endsWith(':1')))back=true;
  }
  lift=Math.max(lift,q.heave);
 }
 assert.ok(front&&back&&lift>.003&&lift<.07,'independent axle loads while driving');
 assert.ok(g.suspension.heave<.001,'suspension returns to neutral after contact');
}
console.log('PASS both sides, following axles, suspension rebound and uninterrupted driving');
function traverse(b,g,along,dt,backward=false,save=false){
 // Drive across the fallen shaft at right angles, placing the front tyre's
 // swept segment across the centre of the tube or the edge of the plate.
 const d=g.fixtureDamage[b.id],a=Math.atan2(d.dy,d.dx),angle=a+Math.PI*.5;
 const speed=backward?-18:18;
 const pos=t=>E.orientedPoint(b.x,b.y,a,along,v.length*.30+speed*t);
 const car=E.fresh(index,false,'city');
 car.worldT=g.worldT+5;
 if(save)E.restoreFixtureDamage(car,JSON.parse(JSON.stringify({fixtureDamage:g.fixtureDamage})));
 else car.fixtureDamage=g.fixtureDamage;
 Object.assign(car,pos(-.30),{v:speed,a:angle});
 let count=0,max=0;
 for(let i=1;i<=Math.round(.80/dt);i++){
  const prev={x:car.x,y:car.y,a:car.a};Object.assign(car,pos(-.30+i*dt));
  E.surfaceTick(car,prev,dt,null);car.worldT+=dt;
  if(car.suspension.fixtureWheels?.length)count++;
  max=Math.max(max,car.suspension.heave);
 }
 assert.ok(Math.abs(car.v)>17&&Math.sign(car.v)===Math.sign(speed));
 return {count,max,speed:car.v};
}
const hit=strike(sign);
for(const dt of [.0125,.025,.05,.10])for(const reverse of [false,true]){
 const tube=traverse(sign,hit,.65,dt,reverse);
 assert.ok(tube.count&&tube.max>0&&Math.abs(tube.speed)<18,'tyre passed through narrow shaft');
 assert.deepEqual(tube,traverse(sign,hit,.65,dt,reverse,true),'restored collision differs');
 const clear=traverse(sign,hit,-1.6,dt,reverse);
 assert.ok(!clear.count&&clear.max===0&&Math.abs(clear.speed)===18,'invisible obstacle beside fallen shaft');
}
const board=find('E-2a'),g=strike(board),pose=E.fixturePose(g,board.id,g.worldT+4);
const tip=pose.point([board.x,board.y,board.height]);
const length=Math.hypot(tip[0]-board.x,tip[1]-board.y);
assert.ok(traverse(board,g,length+board.faceHeight*.35+v.width*.39,.025).count,'wheel missed plate beyond shaft');
assert.ok(!traverse(board,g,length+board.faceHeight*.55+v.width*.39+.20,.025).count,'false contact beyond board edge');
console.log('PASS swept tube and plate across 4 simulation rates, reverse, saves and clear passes');

// Inspect the underside during the actual approach and the first bounce.
// Include shaft edges, the corners of both plate faces and the signal box.
let checked=0,maxZ=0,drives=0;
for(const b of [sign,board,find('S-1')]){
 const c=Math.cos(b.heading),s=Math.sin(b.heading),edge=b.support==='signal'?.055:.012;
 const source=(x,y,z)=>[b.x+c*x-s*y,b.y+s*x+c*y,z],points=[];
 for(const i of [-1,1])for(const j of [-1,1]){
  for(let h=0;h<=b.height;h+=.035)points.push(source(i*.027,j*.027,h));
  for(const side of [-1,1])points.push(source(side*edge,i*b.faceWidth/2,b.height+j*b.faceHeight/2));
 }
 for(const yaw of [-1.5,-1.2,-.7,0,.7,1.2,1.5])for(const speed of [12,21,34]){
  const car=strike(b,0,speed,yaw);
  for(let tick=0;tick<19;tick++){
   E.step(car,{},.025,false);
   const pose=E.fixturePose(car,b.id),ca=Math.cos(car.a),sa=Math.sin(car.a);
   for(const p of points){
    const [x,y,z]=pose.point(p),dx=x-car.x,dy=y-car.y;
    if(Math.abs(dx*ca+dy*sa)>v.length/2||Math.abs(dy*ca-dx*sa)>v.width/2)continue;
    checked++;maxZ=Math.max(maxZ,z);
    assert.ok(z>=0&&z<=.17,`${b.plateCode} underbody overlap at ${speed} m/s, yaw ${yaw}, t ${tick}: ${z}`);
   }
  }
  drives++;
 }
}
assert.ok(checked>1000);
console.log('PASS measured shaft and board clearance under category B vehicle',{drives,checked,maxZ});
