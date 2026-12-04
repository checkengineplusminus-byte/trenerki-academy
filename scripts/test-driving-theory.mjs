import assert from 'node:assert/strict';
import fs from 'node:fs';
import data from '../public/academy/driving-theory-content.js';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),root=new URL('../public/academy/assets/driving-theory/',import.meta.url),credits=JSON.parse(fs.readFileSync(new URL('credits.json',root),'utf8'));
assert.equal(data.lessons.length,32);assert.equal(data.modules.length,8);assert.equal(new Set(data.lessons.map(l=>l.id)).size,32);let questions=0;
for(const l of data.lessons){assert.ok(l.body.join(' ').split(/\s+/).length>=80,l.title+' needs developed teaching');assert.equal(l.steps.length,3);assert.ok(fs.statSync(new URL(l.photo+'.webp',root)).size>10000);assert.ok(credits.some(c=>c.id===l.photo&&c.author&&c.license&&c.page));for(const q of [l.question,l.review]){assert.equal(q.options.length,3);assert.equal(new Set(q.options).size,3);assert.ok(q.options[q.correct]&&q.explanation.length>40);questions++;}}
assert.equal(questions,64);assert.ok(credits.length>=19);for(const c of credits)assert.ok(!/NC|ND/.test(c.license),'reusable licensed photos');
const binary=data.lessons.flatMap(l=>[l.question,l.review]).filter(q=>q.text.startsWith('Czy')&&/^(Tak|Nie)[., ]/.test(q.options[q.correct]));assert.ok(binary.filter(q=>q.options[q.correct].startsWith('Tak')).length>=10);assert.ok(binary.filter(q=>q.options[q.correct].startsWith('Nie')).length>=10);assert.equal(new Set(data.lessons.flatMap(l=>[l.question.text,l.review.text])).size,64);
for(let i=0;i<64;i++){const on=3,off=5,phase=i*.37,start=i*.71,end=start+81,whole=E.dashIntervals(start,end,on,off,phase),split=[...E.dashIntervals(start,(start+end)/2,on,off,phase),...E.dashIntervals((start+end)/2,end,on,off,phase)];const length=a=>a.reduce((sum,[x,y])=>sum+y-x,0);assert.ok(Math.abs(length(whole)-length(split))<1e-8);for(const [a,b] of whole){assert.ok(a>=start&&b<=end&&b>a&&b-a<=on+1e-8);}assert.deepEqual(E.dashIntervals(NaN,end,on,off),[]);}
assert.ok(!fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').includes('data:image/svg+xml'));
console.log('PASS 32 theory topics / 8 modules / 64 authored questions / 19 credited teaching images / 64 dash-phase split regressions');
