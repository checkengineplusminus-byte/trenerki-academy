import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';

const E=engine({population:false}),g=E.fresh();
Object.assign(g,{x:42500,y:32000,traffic:[]});
const sedan=E.R.vehicles.findIndex(v=>v.cat==='B'&&!v.trailer);
const parked=E.vehicle(sedan);
const place=(id,x,y,a)=>({id,kind:'car',street:true,trainingIndex:sedan,a,
  x:g.x+x*Math.cos(a)-y*Math.sin(a),y:g.y+x*Math.sin(a)+y*Math.cos(a)});
let sweeps=0,rotations=0,passes=0;

for(const category of ['B','C']){
  g.index=E.R.vehicles.findIndex(v=>v.cat===category&&!v.trailer);
  const {length,width}=E.vehicle(g.index);
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4;
    // Two adjacent parked cars are staggered by 25 cm. The driver's
    // bumper spans both bays, reaching the nearer car first in this tick.
    for(const sign of [-1,1])for(const reversed of [false,true]){
      g.a=a;
      const front=sign*(length+parked.length)/2;
      const near=place('street-near',front-sign*.43,1.1,a);
      const far=place('street-far',front-sign*.18,-1.1,a);
      g.streetParked=reversed?[near,far]:[far,near];
      const prior={...place('prior',-sign*.6,0,a),length,width,dt:.025};
      const hits=E.playerContacts(g,[],g,prior).filter(c=>c.id===near.id||c.id===far.id);
      assert.deepEqual(hits.map(c=>c.id),[near.id,far.id],'First impact must not depend on parking order');
      // Contact starts at 3 cm compression, the engine's SAT tolerance.
      for(const [i,depth] of [.43,.18].entries()){
        assert.ok(Math.abs(hits[i].t-(.6-depth+.03)/.6)<.0003);
      }
      sweeps++;
    }
    // The corner passes a parked car midway through a rotation. Both end
    // poses are clear. Check a near miss beside the same arc as well.
    const peak=a+Math.atan2(width,length),radius=Math.hypot(length,width)/2;
    g.a=peak+.09;
    const prior={x:g.x,y:g.y,a:peak-.09,length,width,dt:.05};
    for(const offset of [-.004,.01]){
      const other=place('street-arc',radius+parked.length/2-.03+offset,0,a);
      g.streetParked=[other];
      const hit=pose=>E.playerContacts(g,[],pose).some(c=>c.id===other.id);
      assert.ok(!hit(g)&&!hit({...prior,index:g.index}));
      assert.equal(hit({...g,a:peak}),offset<0);
      const contact=E.playerContacts(g,[],g,prior).find(c=>c.id===other.id);
      if(offset<0){
        assert.ok(contact&&contact.t>0&&contact.t<.5,'Rotating front corner missed');
        rotations++;
      }else{
        assert.equal(contact,undefined);
        passes++;
      }
    }
  }
}
console.log({sweeps,rotations,passes});
