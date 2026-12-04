import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:850}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const source=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
 const marker=' function draw(elapsed=1/60){';
 assert.ok(source.includes(marker));
 const html=source.replace(marker,' window.__qaGarageGallery=()=>{const grid=document.createElement("main");grid.style.cssText="position:absolute;inset:0;overflow:auto;z-index:10000;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;padding:10px;background:#eef0f1;color:#19252c";for(const [index,v] of E.R.vehicles.entries()){const figure=document.createElement("figure");figure.style.cssText="margin:0;min-width:0";const c=document.createElement("canvas");c.width=510;c.height=312;c.style.cssText="width:100%;height:auto;border-radius:6px";renderGaragePreview(c,index);const cap=document.createElement("figcaption");cap.textContent=v.label+" · "+v.cat;figure.append(c,cap);grid.append(figure);}document.body.append(grid);return grid;};\n'+marker);
 await page.route('**/academy/garage-qa-gallery',route=>route.fulfill({contentType:'text/html',body:html}));
 await page.goto('http://127.0.0.1:8787/academy/garage-qa-gallery');
 await page.locator('#map-state').waitFor({state:'hidden',timeout:45000});
 const models=await page.evaluate(()=>{const grid=window.__qaGarageGallery();return [...grid.querySelectorAll('canvas')].map(c=>{const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let hash=2166136261,colors=new Set();for(let i=0;i<pixels.length;i+=16){hash=Math.imul(hash^pixels[i],16777619);hash=Math.imul(hash^pixels[i+1],16777619);hash=Math.imul(hash^pixels[i+2],16777619);colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);}return {model:c.dataset.model,hash,colors:colors.size};});});
 assert.equal(models.length,50);assert.ok(models.every(m=>m.colors>30));assert.ok(new Set(models.map(m=>m.hash)).size>=45);
 const figures=page.locator('main figure');
 for(let i=0;i<models.length;i+=10){await figures.nth(i).scrollIntoViewIfNeeded();await page.screenshot({path:'/tmp/vehicle-gallery-'+i+'.png'});}
 assert.deepEqual(errors,[]);console.log('PASS real Chromium canvas for all 50 vehicles; '+new Set(models.map(m=>m.hash)).size+' distinct images');
}finally{await browser.close();}
