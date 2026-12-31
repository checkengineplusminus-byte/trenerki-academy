import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {create}=createRequire(import.meta.url)('../public/academy/driving-player.js');
const vehicle={width:1.8,length:4.5},fresh=()=>({x:100,y:100,a:0,index:0,v:0});
const scene=(bodies=[],propertySegmentClear=()=>true)=>create({
  SIZE:1000,R:{vehicles:[vehicle]},vehicle:()=>vehicle,landAt:()=>'town',
  pedestrianSceneBodies:g=>[{...g,...vehicle},...bodies],
  pedestrianClearance:(p,b)=>Math.max(Math.abs(p.x-b.x)-b.length/2,Math.abs(p.y-b.y)-b.width/2),
  pedestrianGroundPose:p=>({...p,x:p.x+1}),propertySegmentClear,
});

// Both parking bays allow a 68 cm avatar but lack space for a 16 cm gap.
const walls=[-1,1].map(side=>({x:100,y:100+side*2.15,length:8,width:1,a:0}));
const P=scene(walls),g=fresh();
assert.ok(P.exit(g).ok);
assert.ok(P.pose(g).y<g.y);
assert.ok(P.step(g,{gas:true},.1));
const saved=P.serialize(g),copy=fresh();
assert.ok(P.restore(copy,saved).ok);
assert.ok(P.enter(copy).ok);
assert.ok(P.enter(g).ok);

// A bike at 108 km/h reaches the door in 0.1s, missing 0.2s samples.
const passing=scene([{x:97,y:98.6,length:1.8,width:.7,v:30,a:0}]);
assert.ok(passing.exit(g).ok);
assert.ok(passing.pose(g).y>g.y);
assert.ok(passing.enter(g).ok);

// Reject an exit into a solid footprint absent from the body list.
const hidden=scene([],a=>a.y>100);
assert.ok(hidden.exit(g).ok);
assert.ok(hidden.pose(g).y>100);
assert.ok(hidden.enter(g).ok);

// If traffic occupies the save, do not relocate through a wall on reload.
const occupied=scene([{...saved,length:.4,width:.4}],(a,b)=>a.x===b.x);
assert.equal(occupied.restore(g,saved).code,'occupied-save');
assert.equal(occupied.active(g),false);
console.log('PASS: narrow bays, crossing traffic, blocked ground and safe reload.');

// A held stick moves in screen space, independently of the avatar's yaw.
const movement=scene(),walk=fresh(),step=input=>movement.step(walk,{viewYaw:0,...input},.025);
assert.ok(movement.exit(walk).ok);
const start=movement.pose(walk);
for(let i=0;i<8;i++)assert.ok(step({left:true}));
const left=movement.pose(walk);
assert.ok(left.y<start.y&&Math.abs(left.x-start.x)<1e-9);
assert.ok(Math.abs(left.a+Math.PI/2)<1e-9);
assert.ok(!step({run:true}));
assert.equal(movement.pose(walk).v,0);
for(const throttle of [.1,.5,1]){
 assert.ok(step({run:true,stickX:-.6*throttle,stickY:.8*throttle}));
 assert.ok(Math.abs(movement.pose(walk).v-3*throttle)<1e-9);
}
const before=movement.pose(walk);
assert.ok(step({viewYaw:Math.PI/2,reverse:true,run:true}));
assert.ok(Math.abs(movement.pose(walk).y-before.y+.075)<1e-9);
assert.ok(!step({}));
assert.equal(movement.pose(walk).v,0);
assert.ok(movement.enter(walk).ok);
console.log('PASS: camera-relative walking, analog diagonal speed, stopping and re-entry.');
