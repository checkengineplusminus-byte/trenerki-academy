import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.argv[2]||'http://127.0.0.1:8787';
const browser=await chromium.launch({headless:true});
try{
 for(const [width,height] of [[390,300],[390,700],[852,330],[1280,720]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<900});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/driving-frame-test',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden}iframe{width:100%;height:100%;border:0}</style><script>addEventListener("message",e=>{if(e.origin===location.origin&&e.data?.type==="trenerki-driving-ready")e.source.postMessage({type:"trenerki-driving-restore",mode:"journey",snapshot:null},location.origin)})</script><iframe src="/academy/driving-world.html?account=1"></iframe>'}));
  await page.goto(base+'/driving-frame-test');
  const f=page.frameLocator('iframe');
  await f.locator('#map-state').waitFor({state:'hidden',timeout:20000});
  await f.locator('[data-key="gas"]').waitFor({state:'visible'});
  assert.equal(await f.locator('[data-key="gas"]').isEnabled(),true);
  const check=()=>f.locator('#map').evaluate(c=>{
    const r=c.getBoundingClientRect(),p=document.querySelector('.left-panel').getBoundingClientRect(),ctx=c.getContext('2d');
    const data=ctx.getImageData(0,0,c.width,c.height).data,colors=new Set();
    for(let i=0;i<data.length;i+=Math.max(4,Math.floor(data.length/1500/4)*4))colors.add(data[i]+','+data[i+1]+','+data[i+2]);
    return {w:r.width,h:r.height,colors:colors.size,clear:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===c,separate:p.right<=r.left+1};
  });
  const a=await check();assert.ok(a.w>=170&&a.h>=85&&a.colors>=8&&a.clear&&a.separate,JSON.stringify({width,height,a}));
  if(width>=900){
   const layout=await f.locator('.stage').evaluate(stage=>{const q=sel=>stage.querySelector(sel),rect=el=>el.getBoundingClientRect(),map=rect(q('#map')),dash=rect(q('.dash')),panel=rect(q('.left-panel'));return {dashLeft:dash.right<=map.left+1,panelLeft:panel.right<=map.left+1,mapHeight:map.height,stageHeight:stage.clientHeight,signFont:parseFloat(getComputedStyle(q('#sign-ahead')).fontSize),coachFont:parseFloat(getComputedStyle(q('#coach')).fontSize),speedFont:parseFloat(getComputedStyle(q('#speed')).fontSize)}});
   assert.ok(layout.dashLeft&&layout.panelLeft&&layout.mapHeight>=layout.stageHeight-2&&layout.signFont>=15&&layout.coachFont>=14&&layout.speedFont>=40,JSON.stringify(layout));
  }
  assert.equal(await f.locator('#view').innerText(),'2.5D','2.5D must not silently fall back');
  const orientation=await f.locator('#map').evaluate(()=>{const E=worldEngine(),s=E.signs.find(s=>s.code==="B-20"),a=s.heading;return [0,Math.PI/2,Math.PI,-Math.PI/2].map(delta=>{const yaw=a+delta,c=E.cameraView(s.x-20*Math.cos(yaw),s.y-20*Math.sin(yaw),yaw,390,510,4.5);return E.signBoardView(s,c,yaw).face;});});
  assert.deepEqual(orientation,["front","edge","back","edge"]);
  await f.locator('#view').click();await page.waitForTimeout(160);const b=await check();assert.ok(b.colors>=8&&b.clear&&b.separate,JSON.stringify(b));
  await f.locator('#view').click();await page.waitForTimeout(160);
  assert.equal(await f.locator('#view').innerText(),'2.5D');
  // Actual touch steering while the accelerator is held; assert canvas remains
  // visible and the frame does not fall back to 2D during the moving turn.
  if(width<900){
   const gas=f.locator('[data-key="gas"]'),right=f.locator('[data-key="right"]');
   await gas.dispatchEvent('pointerdown',{pointerId:41,pointerType:'touch',button:0,bubbles:true});
   await right.dispatchEvent('pointerdown',{pointerId:42,pointerType:'touch',button:0,bubbles:true});
   await page.waitForTimeout(650);
   await right.dispatchEvent('pointerup',{pointerId:42,pointerType:'touch',bubbles:true});
   await gas.dispatchEvent('pointerup',{pointerId:41,pointerType:'touch',bubbles:true});
   assert.equal(await f.locator('#view').innerText(),'2.5D');const turn=await check();assert.ok(turn.colors>=8&&turn.clear&&turn.separate,JSON.stringify(turn));
  }
  assert.ok(!errors.length,errors.join('; '));
  await page.screenshot({path:'/tmp/trenerki-driving-'+width+'x'+height+'.png'});
  console.log('PASS: driving Canvas visible in 2D/2.5D, sidebar separate, iframe '+width+'x'+height+', '+a.colors+' colours');
  await context.close();
 }
}finally{await browser.close();}
