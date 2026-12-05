import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
 for(const [width,height] of [[390,760],[852,390]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8787/academy/driving-world.html');
  await page.locator('#map-state').waitFor({state:'hidden',timeout:45000});
  const q=page.locator('#road-quiz');if(await q.isVisible()){await page.locator('#road-quiz-0').click();await q.waitFor({state:'hidden'});}
  const cdp=await context.newCDPSession(page);
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const drive=page.locator('#map'),rect=await drive.boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  const level=async()=>Number(await drive.getAttribute('data-zoom-level'));
  const pinch=async (xx,yy,from,to)=>{await touch('touchStart',[{x:xx-from,y:yy,id:91},{x:xx+from,y:yy,id:92}]);await touch('touchMove',[{x:xx-to,y:yy,id:91},{x:xx+to,y:yy,id:92}]);await touch('touchEnd',[]);};
  const before=await level();await pinch(x,y,25,75);assert.ok(await level()>before,'driving pinch in');const enlarged=await level();await pinch(x,y,75,25);assert.ok(await level()<enlarged,'driving pinch out');
  assert.equal(await page.locator('[data-key].pressed').count(),0,'gesture cannot press a pedal');
  await page.locator('#map-toggle').click();const map=page.locator('#overview-canvas'),r=await map.boundingBox(),mx=r.x+r.width/2,my=r.y+r.height/2;
  const scale=async()=>Number(await map.getAttribute('data-zoom'));const initial=await scale();await pinch(mx,my,25,75);assert.ok(await scale()>initial,'atlas pinch in');const larger=await scale();await pinch(mx,my,75,25);assert.ok(await scale()<larger,'atlas pinch out');
  assert.equal(await page.locator('#gps-feedback').textContent(),'Wybierz cel na mapie.');
  await page.locator('#map-close').click();assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS native two-finger zoom in/out in both views at portrait and landscape viewport');
}finally{await browser.close();}
