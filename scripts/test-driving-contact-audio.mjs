import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
assert.ok(html.includes('if(!aidActive&&g.accident?.impact&&soundOn&&ready&&!document.hidden)vehicleAudio.impact?.(g.accident);'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 const page=await browser.newPage();
 await page.addScriptTag({path:fileURLToPath(new URL('../public/academy/driving-audio.js',import.meta.url))});
 const data=await page.evaluate(async()=>{
  const results=[];
  for(const [speed,normal,angle,severity,mute] of [[1.5,1.5,0,.01],[15,15,0,.47],[15,1.5,Math.PI/2,.01],[15,1.5,-Math.PI/2,.01],[15,15,0,.47,true]]){
   const hz=24000,ctx=new OfflineAudioContext(2,hz,hz),mixer=TrenerkiDrivingAudio.create({},ctx);
   const e={contact:{angle,normal,offset:0},impact:{severity,speedKmh:speed*3.6}};
   let count=0;
   const create=ctx.createBufferSource.bind(ctx);ctx.createBufferSource=()=>{count++;return create();};
   mixer.impact(e);mixer.impact(e);
   const change=mute?ctx.suspend(.074).then(()=>{mixer.silence();mixer.impact(e);return ctx.resume();}):null;
   const audio=await ctx.startRendering();if(change)await change;
   const rms=(chan,t,stop)=>{
    const data=audio.getChannelData(chan);let sum=0;
    for(let i=Math.round(t*hz);i<Math.round(stop*hz);i++)sum+=data[i]*data[i];
    return Math.sqrt(sum/((stop-t)*hz));
   };
   results.push({count,left:rms(0,0,.1),right:rms(1,0,.1),tail:rms(0,.15,.3),quiet:rms(0,.8,1)});
  }
  return results;
 });
 const [tap,hit,right,left,muted]=data;
 for(const r of data)assert.ok(r.count===1&&r.quiet===0);
 assert.ok(tap.left>.001&&hit.left>tap.left*3&&hit.left<.16);
 assert.ok(right.right>right.left*2&&left.left>left.right*2);
 assert.ok(left.tail>.001&&hit.tail>.0001&&muted.tail<.00001);
 console.log('PASS one WebAudio impact, low-speed tap, strong crash, directional scrape, mute and silence.');
}finally{await browser.close();}
