import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateCadExercise,cadArea,cadPerimeter,countCadDuplicates} from '../src/CadExercise.ts';
const data=JSON.parse(readFileSync(new URL('../content/autocad-practice-assignments-v3.json',import.meta.url),'utf8')).assignments;
const p=(x,y)=>({x,y});
const layers=[{id:0,name:'0',visible:true},{id:1,name:'Obrys',visible:true},{id:2,name:'Osie',visible:true},{id:3,name:'Detale',visible:true}];
const shape=(id,kind,points,extra={})=>({id,kind,points,layer:0,...extra});
const line=(id,a,b,extra={})=>shape(id,'line',[a,b],extra);
const evaluate=(lesson,before,after,events)=>evaluateCadExercise(data[lesson].checks,before,after,layers,events);
test('all 30 assignments reject empty or single unrelated line, and have independent action checks',()=>{
 assert.equal(data.length,30);
 for(let i=0;i<data.length;i++){
  assert(!evaluate(i,[],[],[]).every(r=>r.passed),'Empty drawing passed '+i);
  assert(!evaluate(i,[],[line(1,p(0,0),p(1000,0))],[]).every(r=>r.passed),'Single line passed '+i);
  assert(data[i].checks.some(c=>c.event));
 }
});
test('first lesson needs geometry, exact DIST and ZOOM, not old objects',()=>{
 const s=line(1,p(0,0),p(1000,0));const events=['dist:1000','zoom'];
 assert(evaluate(0,[],[s],events).every(r=>r.passed));
 assert(!evaluate(0,[s],[s],events).every(r=>r.passed));
 assert(!evaluate(0,[],[line(1,p(0,0),p(0,1000))],events).every(r=>r.passed));
 assert(!evaluate(0,[],[s],['zoom']).every(r=>r.passed));
});
test('rectangle area, perimeter, dimensions and duplicate geometry',()=>{
 const r=shape(1,'rect',[p(0,0),p(4000,3000)]);
 assert.equal(cadArea(r),12000000);assert.equal(cadPerimeter(r),14000);
 assert.equal(cadArea(line(2,p(0,0),p(100,0))),undefined);
 assert.deepEqual(countCadDuplicates([r,{...r,id:2}]),{total:2,unique:1,duplicates:1});
});
test('MOVE COPY ROTATE SCALE requires correct coordinates and evidence of four operations',()=>{
 const a=line(1,p(2000,0),p(2600,0)),b=line(2,p(2000,1500),p(2000,2700));
 const ev=['move','copy','rotate','scale'];
 assert(evaluate(11,[],[a,b],ev).every(r=>r.passed));
 assert(!evaluate(11,[],[a,line(2,p(0,0),p(1200,0))],ev).every(r=>r.passed));
 assert(!evaluate(11,[],[a,b],ev.slice(0,3)).every(r=>r.passed));
});
test('layer criteria and closed polyline fill check actual entity state',()=>{
 const a=shape(1,'rect',[p(0,0),p(400,250)],{layer:1}),b=line(2,p(0,125),p(400,125),{layer:2});
 assert(evaluate(7,[],[a,b],['layer-off:osie','layer-on:osie']).every(r=>r.passed));
 assert(!evaluate(7,[],[a,{...b,layer:1}],['layer-off:osie','layer-on:osie']).every(r=>r.passed));
 const poly=shape(3,'poly',[p(0,0),p(1000,0),p(1000,600),p(0,600)],{closed:true,fill:'hatch'});
 assert(evaluate(27,[],[poly],['join','area:600000','hatch']).every(r=>r.passed));
 assert(!evaluate(27,[],[{...poly,fill:undefined}],['join','area:600000','hatch']).every(r=>r.passed));
});
test('final panel needs each hole at the correct location plus actual dimensions and print action',()=>{
 const r1=shape(1,'rect',[p(0,0),p(600,350)]),r2=shape(2,'rect',[p(1000,0),p(1650,350)]);
 const cs=[[50,50],[550,50],[1050,70],[1600,70]].map(([x,y],i)=>shape(3+i,'circle',[p(x,y),p(x+20,y)]));
 const ds=[shape(7,'dimension',[p(50,50),p(550,50),p(300,-100)]),shape(8,'dimension',[p(1050,70),p(1600,70),p(1300,-100)])];
 const all=[r1,r2,...cs,...ds],ev=['layout:10','plot'];
 assert(evaluate(29,[],all,ev).every(r=>r.passed));
 assert(!evaluate(29,[],all.filter(s=>s.id!==6),ev).every(r=>r.passed));
 assert(!evaluate(29,[],all.map(s=>s.id===6?shape(6,'circle',[p(1590,70),p(1610,70)]):s),ev).every(r=>r.passed));
 assert(!evaluate(29,[],all,['layout:10']).every(r=>r.passed));
});
