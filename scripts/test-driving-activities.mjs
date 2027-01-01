import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const file=name=>fs.readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const gameCSS=file('driving-world.html').split('<style>')[1].split('</style>')[0];
const shiftCSS=file('driving-shift-ui.js').split('const style=el("style",`')[1]?.split('`);')[0]||'';
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.setContent('<!DOCTYPE html><html lang="pl"><meta name=viewport content="width=device-width, initial-scale=1"><style>'+gameCSS+shiftCSS+'</style><section id="mission-panel" class="mission-panel"><div id="shift-body"><div id="task"></div></div></section>');
 await page.addScriptTag({content:file('driving-activities.js')});
 for(const [width,height] of [[320,600],[680,320],[390,840]]){
  await page.setViewportSize({width,height});
  const result=await page.evaluate(()=>{
   let runs=0;
   const root=document.querySelector('#task');
   for(const kids of [true,false])for(let seed=0;seed<12;seed++){
    for(const id of ['cake','bike','star','music','flowers',...(kids?[]:['sort','radio','power','load','photo'])]){
     let completed=0;
     const check=(condition,why)=>{if(!condition)throw Error(JSON.stringify({id,kids,seed,why}));};
     drivingActivities.mount(root,id,{seed,kids,done:()=>completed++});
     const run=(act,last=false)=>{
      const b=root.querySelector('[data-act="'+act+'"]');
      check(b&&!b.disabled,'missing '+act);
      const bounds=b.getBoundingClientRect();
      check(bounds.width>=43&&bounds.height>=43,'small '+act);
      check(root.scrollWidth<=root.clientWidth,'overflow '+act);
      if(b.classList.contains('td-target')){
       const desk=root.querySelector('.td-desk').getBoundingClientRect(),x=bounds.x+22,y=bounds.y+22;
       check(x>=desk.x+15&&x<=desk.right-15&&y>=desk.y+15&&y<=desk.bottom-15,'clipped '+act);
       check(document.elementFromPoint(x,y)?.closest('button')===b,'overlap '+act);
      }
      b.click();
      if(last)b.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      check(completed===(last?1:0),'completion count at '+act);
     };
     const a=seed%3,b=(a+1+Math.floor(seed/3)%2)%3;
     const desk=root.querySelector('.td-desk');
     const key=act=>root.querySelector('[data-act="'+act+'"]');
     if(id==='cake'){
      const fruit=(seed+Math.floor(seed/3)+1)%3;
      run('cream-'+b);run('cream-'+a);
      run('fruit-'+(fruit+1)%3);run('fruit-'+fruit);run('pack',true);
     }
     if(id==='bike'){
      run('patch-'+b);run('patch-'+a);
      for(let i=0;i<(kids?2:3+seed%2);i++)run('pump');
      run('pump',true);
     }
     if(id==='music'){
      const beats=Array.from(root.querySelectorAll('.td-slot'),n=>['Puk','Klap','Tup'].indexOf(n.textContent));
      check(beats.length===(kids?3:5),'pattern length');
      run('beat-'+(beats[0]+1)%3);run('replay');
      beats.forEach((k,i)=>run('beat-'+k,i===beats.length-1));
     }
     if(id==='flowers'){
      run('pick-'+(3-a-b));run('pick-'+b);run('undo');
      for(let i=0;i<(kids?1:2)+seed%2;i++)run('pick-'+a);
      for(let i=0;i<(kids?1:2);i++)run('pick-'+b);
      run('give',true);
     }
     if(id==='star'){
      run('star-2');run('star-0');run('star-0');
      for(let i=1;i<(kids?3:5);i++)run('star-'+i);
      run('shine',true);
     }
     if(id==='sort'){
      const codes=[];
      for(let i=0;i<3;i++){
       const code=Number(desk.dataset.code);
       const bin=Math.floor((code-100)/300);
       check(!codes.includes(code),'repeated parcel');codes.push(code);
       run('bin-'+(bin+1)%3);
       check(+desk.dataset.code===code,'wrong bin removed parcel');
       run('bin-'+bin,i===2);
      }
     }
     if(id==='radio'){
      check(key('receive').disabled,'signal before tuning');
      const delta=+desk.dataset.target-Number(desk.dataset.tuned);
      const action=delta>0?'up':'down';
      for(let n=Math.abs(delta);n>=5;n-=5)run(action+'5');
      for(let n=Math.abs(delta)%5;n>0;n--)run(action);
      check(desk.dataset.target===desk.dataset.tuned,'missed frequency');
      run('receive',true);
     }
     if(id==='power'){
      check(key('light').disabled,'power before solution');
      for(let i=0;i<3;i++){
       const button='turn-'+i;
       for(let n=0;n<4&&!key(button).hasAttribute('data-lit');n++)run(button);
       check(key(button).hasAttribute('data-lit'),'tile did not rotate');
      }
      run('turn-2');check(key('light').disabled,'lost path');
      for(let i=0;i<3;i++)run('turn-2');
      run('light',true);
     }
     if(id==='load'){
      const cargo=desk.dataset.weights.split(',').map(Number);
      const middle=cargo.slice().sort((a,b)=>a-b)[1];
      cargo.forEach(w=>run(w<=middle?'left':'right'));
      check(key('secure').disabled,'unequal sides');
      cargo.forEach(()=>run('undo'));
      const heavy=Math.max(...cargo),light=Math.min(...cargo);
      cargo.forEach(w=>run(w===heavy||w===light?'left':'right'));
      run('secure',true);
     }
     if(id==='photo'){
      run('shoot');
      for(let i=0;i<3&&Number(desk.dataset.offset);i++)run(+desk.dataset.offset>0?'east':'west');
      check(Number(desk.dataset.offset)===0,'off centre');
      run('shoot');
      for(let i=0;i<3&&desk.dataset.zoom!==desk.dataset.want;i++)run('zoom');
      run('shoot',true);
     }
     check(completed===1,'unfinished');
     runs++;
    }
   }
   return runs;
  });
  assert.equal(result,180);
  console.log(width+' × '+height+' • '+result+' completed activities, including retry and double submission checks');
  await page.evaluate(()=>{window.photos=0;drivingActivities.mount(document.querySelector('#task'),'photo',{seed:5,done:()=>window.photos++});});
  const act=name=>page.locator('[data-act="'+name+'"]');
  await act('shoot').tap();
  assert.equal(await page.evaluate(()=>window.photos),0);
  for(let i=0;i<3;i++)await act('west').tap();
  await act('zoom').press('Enter');
  await act('zoom').tap();
  await act('shoot').tap();
  assert.equal(await page.evaluate(()=>window.photos),1);
 }
 await page.evaluate(()=>{window.completions=0;drivingActivities.mount(document.querySelector('#task'),'star',{kids:true,seed:'test',done:()=>window.completions++});});
 await page.locator('[data-act="star-0"]').tap();
 await page.locator('[data-act="star-1"]').press('Enter');
 await page.locator('[data-act="star-2"]').press('Space');
 await page.locator('[data-act="shine"]').press('Enter');
 assert.equal(await page.evaluate(()=>window.completions),1);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
