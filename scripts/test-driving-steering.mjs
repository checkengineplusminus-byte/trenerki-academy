// The steering bench exercises the production rack at a fixed speed. The
// integration section below also drives through real streets with E.step.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(source.replace('return {GAME_LICENCE_POINTS,',
  'return {steer,rollingAxles,GAME_LICENCE_POINTS,')+
  '; return worldEngine({population:false});')();
const dt=.025,B=E.defaultVehicle;
const fresh=(index=B,v=2.5)=>Object.assign(E.fresh(index),{turnHelp:false,v,a:0});
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<=eps,a+' differs from '+b);
const button=sign=>sign>0?{right:true}:{left:true};
const turn=(g,input,step=dt)=>E.steer(g,{gas:true,...input},step,g.v*3.6);
let maxLock=0,maxCentre=0,circles=0,trailerCircles=0;
for(const [i,v] of E.R.vehicles.entries()){
  const axles=E.rollingAxles(v);
  for(const sign of [-1,1]){
    const g=fresh(i);
    let t90=0,yaw=0;
    for(let n=0;n<60;n++){
      const old=g.steering||0;
      yaw=turn(g,button(sign));
      assert.ok(sign*(g.steering-old)>=0&&Math.abs(g.steering)<=1,v.cat);
      if(!t90&&sign*g.steering>=.9)t90=(n+1)*25;
    }
    assert.ok(t90&&t90<=400,v.cat+' lock '+t90);
    maxLock=Math.max(maxLock,t90);
    const radius=Math.abs(g.v/yaw);
    assert.ok(radius>axles.base*.95&&radius<axles.base*2.1,v.cat+' radius '+radius);
    if(v.physical){
      const p=v.physical,rear=Math.sqrt(radius*radius-axles.rear*axles.rear);
      near(Math.hypot(rear+p.frontTrack/2,axles.base)*2+p.tireWidth,p.turnCircleM,.005);
    }
    let n=0;
    while(g.steering&&n++<12){
      const prev=g.steering;
      turn(g,{});
      assert.ok(g.steering*prev>=0&&Math.abs(g.steering)<Math.abs(prev));
    }
    assert.equal(g.steering,0);
    maxCentre=Math.max(maxCentre,n*25);
    assert.ok(n<=8,v.cat+' slow centring');
    const a=g.a;
    for(let n=0;n<8;n++)turn(g,{});
    near(g.a,a);

    // Signed wheel positions have priority over a second input source,
    // including active centre. Partial lock also works when reversing.
    for(const reverse of [false,true]){
      const h=fresh(i,reverse?-2:2);
      for(const demand of [.04,.31,.72,1,2,-.37,0]){
        const target=sign*demand;
        const keys={...button(-sign),gas:!reverse,reverse,wheelSteer:target};
        let yaw;
        for(let n=0;n<14;n++){
          const prev=h.steering||0;
          yaw=E.steer(h,keys,dt,7.2);
          assert.ok(Math.abs(h.steering-prev)<=.24,'abrupt change '+v.cat);
          assert.ok(Math.abs(h.steering)<=1);
        }
        near(h.steering,Math.max(-1,Math.min(1,target)));
        if(target)assert.equal(Math.sign(yaw),Math.sign(target)*(reverse?-1:1));
        else near(yaw,0);
      }
      E.steer(h,{...button(sign),wheelSteer:undefined},dt);
      assert.ok(sign*h.steering>0);
    }
    // Drive a complete full-lock circle in each vehicle's practice area.
    // Hold the approach speed on each tick. Only E.step moves the vehicle.
    const p=E.practicePadFor(i),h=Object.assign(fresh(i),{
      x:p.x+p.w/2,y:p.y+p.h/2,practiceExamInside:true,worldT:36000
    });
    let angle=0,arc=0,travel=0;
    for(let n=0;n<600&&angle<Math.PI*2+.1;n++){
      const {x,y,a}=h;
      h.v=2.5;
      E.step(h,{gas:true,wheelSteer:sign},.05,false);
      const da=sign*E.ang(h.a-a);
      angle+=da;
      if(n>=25){arc+=da;travel+=Math.hypot(h.x-x,h.y-y);}
      assert.ok(!h.done&&!h.off&&!h.accident,v.cat+' left practice area');
      if(v.trailer)assert.ok(!h.trailerState.blocked&&!E.combinationSelfContact(h,v,h.trailerState),
        v.cat+' folded on a steady forward turn at '+angle+' radians');
    }
    assert.ok(angle>=Math.PI*2);
    if(!v.physical)near(travel/arc,1/axles.curvature,.035);
    else near(travel/arc,radius,.005);
    circles++;
    if(v.trailer)trailerCircles++;
  }
}

// The vehicle can be pre-steered while parked without changing its heading.
// Keeping a wheel centred prevents a stale or simultaneous digital direction.
for(const [i,v] of E.R.vehicles.entries()){
  const g=E.fresh(i),pose={x:g.x,y:g.y,a:g.a};
  const keys=Object.freeze({wheelSteer:-.53,right:true});
  for(let n=0;n<7;n++)E.step(g,keys,dt,false);
  near(g.steering,-.53);near(g.visualSteering,-.53);
  near(g.x,pose.x);near(g.y,pose.y);near(g.a,pose.a);
  g.v=2;
  E.step(g,{gas:true,...keys},dt,false);
  assert.ok(E.ang(g.a-pose.a)<0,'wrong initial turn '+v.cat);
  for(let n=0;n<10;n++)E.step(g,{gas:true,wheelSteer:0,right:true},dt,false);
  near(g.steering,0);
  E.step(g,{gas:true,right:true,wheelSteer:undefined},dt,false);
  assert.ok(g.steering>0);
}

// No high-speed wobble after releasing the wheel. A constant very small
// position must remain proportional, without snapping to either lock.
for(const hz of [20,40,60,120]){
  for(const speed of [12,20,30]){
    const h=fresh(B,speed);
    for(let i=0;i<hz;i++){
      const rate=turn(h,{wheelSteer:.045},1/hz);
      near(rate,.045*5.55/speed);
    }
    for(let i=0;i<hz;i++)turn(h,{wheelSteer:0},1/hz);
    const end=h.a;
    for(let i=0;i<hz;i++)turn(h,{},1/hz);
    near(h.a,end);near(h.steering,0);
  }
}
// Mobile regression. The first short touch makes a measurable turn, even
// if a pedal is briefly released and pressed again one fixed step later.
for(const sign of [1,-1])for(const kmh of [8,50]){
  const g=E.fresh(B),start=g.a;
  g.v=kmh/3.6;
  for(let i=0;i<5;i++){
    E.step(g,{gas:true,touchSteerStart:i===0,...button(sign)},dt,false);
    if(kmh===8&&!i){
      // The initial yaw must match the tyres' actual angle and travel.
      // At 8 km/h a 12% rack limit cannot yield .003 rad in 25 ms.
      const rack=sign*g.steering,curvature=E.rollingAxles(E.R.vehicles[B]).curvature;
      assert.ok(rack>.09&&rack<.12,'immediate, gentle first touch');
      near(sign*E.ang(g.a-start),rack*g.v*curvature*dt,1e-6);
    }
    if(kmh===8&&i===1)assert.ok(sign*E.ang(g.a-start)>.003,'visible response by 50 ms');
  }
  const yaw=sign*E.ang(g.a-start);
  assert.ok(yaw>.02&&yaw<.09,'touch pulse at '+kmh+' km/h');
  E.step(g,{},dt,false);E.step(g,{gas:true},dt,false);
  assert.ok(sign*E.ang(g.a-start)>.003);
}
const approach=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&
  E.direct(r,1).to.edges.filter(r=>!r.oneway).length>=4);
const approachCar=sign=>Object.assign(E.fresh(B),E.lane(approach,1,approach.len-5),
  {a:approach.a,v:3,signal:sign,turnHelp:true});
for(const sign of [-1,1]){
  const small=approachCar(sign);
  E.step(small,{gas:true,wheelSteer:sign*.25},dt,false);
  assert.ok(!small.turnAssist&&small.steering*sign>0);
  for(const mode of ['wheel','button']){
    const g=approachCar(sign),exit=E.turnExit(approach,1,sign);
    const input=mode==='wheel'?{wheelSteer:sign*.85}:button(sign);
    let guided=false;
    for(let n=0;n<300;n++){
      g.v=3;
      E.step(g,{gas:true,...input},dt,false);
      guided ||= !!g.turnAssist;
      const loc=E.locate(g.x,g.y,g.a);
      if(loc?.r===exit.r&&Math.abs(E.ang(g.a-exit.a))<.15)break;
    }
    assert.ok(guided&&E.locate(g.x,g.y,g.a)?.r===exit.r,'missed '+mode+' exit');
  }
  const override=approachCar(sign);
  E.step(override,{gas:true,wheelSteer:sign},dt,false);
  assert.ok(override.turnAssist);
  E.step(override,{gas:true,wheelSteer:-sign*.2},dt,false);
  assert.ok(!override.turnAssist&&sign*override.steering<0);
}
console.log('Steering PASS',E.R.vehicles.length,'vehicles, slow t90 ≤',maxLock,
  'ms, centre ≤',maxCentre,'ms,',circles,'full turns including',trailerCircles,
  'trailer circles, wheel, touch, keyboard and guided junctions.');
