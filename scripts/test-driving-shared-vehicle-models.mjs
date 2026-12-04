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
