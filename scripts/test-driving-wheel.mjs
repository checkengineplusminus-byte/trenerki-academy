import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';

const source=fs.readFileSync(new URL('../public/academy/driving-wheel.js',import.meta.url),'utf8');
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
try{
 const page=await browser.newPage({viewport:{width:320,height:600},hasTouch:true,isMobile:true});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
 await page.setContent('<!doctype html><html lang="pl"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#touch-wheel{position:absolute;right:0;bottom:0;touch-action:none}</style><body><div id="touch-wheel"></div>');
 await page.addScriptTag({content:source});
 for(const [width,height,size] of [[320,600,96],[640,320,144],[390,840,200]]){
  await page.setViewportSize({width,height});
  await page.evaluate(size=>{
   const host=document.getElementById('touch-wheel');
   host.style.width=host.style.height=size+'px';
   const w=window.w=drivingWheel.create(host);
   const r=host.getBoundingClientRect(),R=size/2,x=r.x+R,y=r.y+R;
   const equal=(n,k,why,tolerance=1e-7)=>{if(!Number.isFinite(n)||Math.abs(n-k)>tolerance)throw Error(why+' '+n+' vs '+k);};
   const yes=(v,why)=>{if(!v)throw Error(why);};
   const polar=deg=>[x+R*.8*Math.cos(deg*Math.PI/180),y+R*.8*Math.sin(deg*Math.PI/180)];
   const sample=()=>w.step(.025);
   const rotor=()=>host.querySelector('.td-wheel-turn').style.transform;
   yes(host.getAttribute('aria-label').includes('Kierownica'),'name');
   yes(host.getAttribute('role')==='slider','role');
   yes(document.elementFromPoint(x,y)===host,'wheel captures must belong to host');
   yes(!w.active&&!w.down(null,x,y)&&!w.down(1,x,NaN),'reject invalid contacts');
   yes(!w.move(1,x,y)&&!w.up(1),'ignore stale contacts');
   equal(sample(),0,'neutral');
   yes(w.down(0,...polar(-90))&&w.active,'touch id 0');
   equal(sample(),0,'grab does not jump');
   yes(w.move(0,...polar(0)),'quarter turn');
   equal(sample(),90/124,'clockwise');
   yes(rotor()==='rotate(90deg)'||rotor()==='rotate(90.00deg)','wheel follows finger '+rotor());
   yes(host.getAttribute('aria-valuetext').includes('prawo'),'right accessibility state');
   for(let i=0;i<20;i++)equal(sample(),90/124,'stationary finger holds');
   w.move(0,...polar(55));equal(sample(),1,'positive lock');
   w.move(0,...polar(40));equal(sample(),109/124,'instant reverse at lock');
   w.up(0);yes(!w.active,'released');
   let prev=109/124;
   for(let i=0;i<20;i++){const v=sample();yes(v>=0&&v<=prev,'return crosses neutral');prev=v;}
   equal(prev,0,'settles');
   w.down('seam',...polar(174));w.move('seam',...polar(-174));
   equal(sample(),12/124,'no jump at angle seam');
   w.move('seam',...polar(174));equal(sample(),0,'reverse through seam');
   w.reset();
   w.down('quick',...polar(-90));w.move('quick',...polar(180));w.up('quick');
   equal(w.step(0),-90/124,'zero step preserves gesture');
   equal(sample(),-90/124,'short impulse between ticks');
   yes(sample()>-90/124,'quick impulse starts return');
   yes(host.getAttribute('aria-valuetext').includes('lewo'),'left accessibility state');
   const residual=w.step(0);
   w.down(4,...polar(43));equal(sample(),residual,'regrab holds position');
   w.reset();
   w.down(0,...polar(180));w.move(0,...polar(0));equal(sample(),0,'no 180 degree jump through hub');
   w.reset();
   w.down('a',x,y);w.move('a',x,y+R*.3);equal(sample(),0,'vertical at hub');
   w.move('a',x+R*.455,y);equal(sample(),.5,'hub swipe');
   yes(!w.move('pedal',x-R,y),'ignore other controls');
   w.down('b',x,y);w.move('b',x-R*.2,y);equal(sample(),.5,'secondary reference only');
   w.up('a');yes(w.active,'handover');equal(sample(),.5,'handover does not jump');
   w.move('b',x-R*.655,y);equal(sample(),0,'handover relative to secondary finger');
   w.move('b',x-R*2,y);equal(sample(),-1,'clamp outside');
   w.up('pedal');yes(w.active,'pedal release independent');
   w.reset();yes(!w.active&&!w.up('b'),'cancel clears contacts');equal(sample(),0,'cancel resets');
   w.down(1,x,y);w.move(1,x+R,y);w.up(1);w.reset();equal(sample(),0,'cancel drops unsampled tap');
   function remaining(n){
    w.reset();w.down(9,x,y);w.move(9,x+R,y);sample();w.up(9);
    let v=1;for(let i=0;i<n;i++)v=w.step(.15/n);return v;
   }
   equal(remaining(1),remaining(18),'time-based return');
   w.reset();
   yes(document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight,'no scroll overflow');
   host.style.display='none';yes(!w.down(3,x,y),'hidden wheel inactive');host.style.display='';
  },size);
  assert.equal(await page.getByRole('slider',{name:/Kierownica/}).count(),1);
  console.log('Passed steering gestures at '+size+' px.');
 }
 // The test harness owns native event forwarding just like the host. The wheel
 // itself does not subscribe to document events or claim unrelated touches.
 await page.evaluate(()=>{
  const host=document.getElementById('touch-wheel');
  for(const type of ['touchstart','touchmove','touchend','touchcancel'])document.addEventListener(type,e=>{
   for(const t of e.changedTouches){
    if(type==='touchstart'&&t.target===host)window.w.down(t.identifier,t.clientX,t.clientY);
    if(type==='touchmove')window.w.move(t.identifier,t.clientX,t.clientY);
    if(type==='touchend'||type==='touchcancel')window.w.up(t.identifier);
   }
  },{passive:true});
 });
 const client=await page.context().newCDPSession(page);
 const send=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
 const state=()=>page.evaluate(()=>({active:window.w.active,value:window.w.step(.025)}));
 const hub={id:2,x:290,y:740},side={id:2,x:350,y:740},other={id:1,x:40,y:780};
 await send('touchStart',other,hub);
 assert.deepEqual(await state(),{active:true,value:0});
 await send('touchMove',other,side);
 const turned=await state();
 assert.ok(turned.value>.6&&turned.value<.7);
 await send('touchEnd');
 assert.equal((await state()).active,false);
 assert.ok((await state()).value<turned.value);
 assert.deepEqual(errors,[]);
 console.log('Passed independent native touch contacts and release.');
}finally{await browser.close();}
