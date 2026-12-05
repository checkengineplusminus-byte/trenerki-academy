import assert from 'node:assert/strict';
import fs from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),html=fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf(" function createVehicleRenderer("),html.indexOf(" function draw(elapsed=1/60){"));
assert.ok(code.includes("function renderGaragePreview"));
let paints=0;const c=new Proxy({createLinearGradient:()=>({addColorStop(){}}),fill(){paints++},fillRect(){paints++},stroke(){paints++}},{get(o,k){return k in o?o[k]:(()=>{})}});
const draw=new Function("E",code+"\nreturn renderGaragePreview;")(E);
for(const [index,v] of E.R.vehicles.entries()){const canvas={width:340,height:208,dataset:{},getContext:()=>c};const before=paints;draw(canvas,index);assert.ok(paints-before>=10,v.label);assert.equal(canvas.dataset.renderer,"shared-world-mesh");assert.equal(canvas.dataset.model,v.model||v.cat+":"+v.type);}
assert.notDeepEqual(E.vehicleDesign(E.classicProfile("126p")),E.vehicleDesign(E.classicProfile("polonez")));
console.log('PASS shared vehicle geometry and drawing commands for '+E.R.vehicles.length+' selectable models');

const scales=[2.4,4.5,7.5,13.5,24];
assert.equal(E.drivingPinchLevel(scales,1,60,150),3);
assert.equal(E.drivingPinchLevel(scales,3,150,60),1);
assert.equal(E.drivingPinchLevel(scales,4,40,400),4);
assert.equal(E.drivingPinchLevel(scales,0,400,20),0);
assert.equal(E.drivingPinchLevel(scales,2,0,200),2);
assert.equal(E.drivingPinchLevel(scales,2,100,NaN),2);

const raster=new Function("E",code+"\nreturn rasterVehicleMesh;")(E);
const rect=(z,color)=>({points:[[0,0,z],[10,0,z],[10,10,z],[0,10,z]],colour:color});
const project=(x,y)=>[x,y],depth=p=>p[2],front=rect(1,"#cc0000"),back=rect(5,"#0000cc");
for(const input of [[front,back],[back,front]]){const r=raster(input,project,depth,1);const offset=((5-r.y)*r.width+5-r.x)*4;assert.deepEqual([...r.pixels.slice(offset,offset+4)],[204,0,0,255]);}
const arch={points:[[0,0,1],[3,0,1],[3,5,1],[7,5,1],[7,0,1],[10,0,1],[10,10,1],[0,10,1]],colour:"#cc0000"};
const r=raster([arch,back],project,depth,1),pixel=(x,y)=>[...r.pixels.slice(((y-r.y)*r.width+x-r.x)*4,((y-r.y)*r.width+x-r.x)*4+4)];
assert.deepEqual(pixel(5,2),[0,0,204,255]);assert.deepEqual(pixel(5,7),[204,0,0,255]);
console.log("PASS depth occlusion, independent draw order and wheel-arch opening");

for(const model of E.classicModels){const p=E.vehicleDesign(model);assert.ok(p.rim&&p.grille&&p.lamps);assert.ok(p.tank.length===3);}
assert.equal(E.vehicleDesign(E.classicProfile("126p")).lamps,"rect");assert.equal(E.vehicleDesign(E.classicProfile("125p")).lamps,"quad");
let depthParts=0,opaque=0;
const surface={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(im){opaque+=im.data.filter((v,i)=>i%4===3&&v>0).length;}};
const owner={createElement:()=>({width:0,height:0,getContext:()=>surface})};
const actual=new Proxy({canvas:{ownerDocument:owner},createLinearGradient:()=>({addColorStop(){}}),drawImage(){depthParts++;}},{get(o,k){return k in o?o[k]:(()=>{})}});
for(const [i,v] of E.R.vehicles.entries()){const before=depthParts;draw({width:510,height:312,dataset:{},getContext:()=>actual},i);assert.ok(depthParts>before,v.label+" must have a depth-rendered body");}
assert.ok(opaque>100000);
console.log("PASS all 50 vehicle variants draw opaque depth-tested surfaces and individual finish profiles");
