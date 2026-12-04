import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {createDraftFixture} from './draft-fixture.mjs';

// Local editorial preview. Materials and photographs stay outside the repository.
const [origin, slug, lessonsPath, manifestPath, mediaDirectory, clipPath, webmPath, galleriesPath] = process.argv.slice(2);
if (!origin || !['localhost', '127.0.0.1'].includes(new URL(origin).hostname) || !mediaDirectory) {
  throw Error('Expected local origin, course slug, lesson JSON, first-lesson photo manifest, media directory');
}
const lessons = JSON.parse(readFileSync(lessonsPath));
const galleryInputs = [
  {lessonNo: lessons[0].lesson_no, manifestPath, mediaDirectory, clipPath, webmPath},
  ...(galleriesPath ? JSON.parse(readFileSync(galleriesPath)) : []),
];
const galleries = new Map();
const clips = new Map();
const reviewHashes = new Set();
for (const input of galleryInputs) {
  const lesson = lessons.find(item => item.lesson_no === input.lessonNo);
  assert(lesson, 'Unknown lesson in photo manifest');
  assert(!galleries.has(input.lessonNo), 'Duplicate lesson in photo manifest');
  if (input.clipPath) {
    const mp4 = readFileSync(input.clipPath);
    const webm = readFileSync(input.webmPath);
    assert.equal(createHash('sha256').update(mp4).digest('hex'), lesson.material.process_clip.sha256);
    clips.set(input.lessonNo, {mp4, webm});
  }
  const photos = JSON.parse(readFileSync(input.manifestPath));
  assert.equal(photos.length, lesson.material.photos_count);
  const images = new Map();
  for (const photo of photos) {
    assert(!images.has(photo.n), 'Duplicate photo number in lesson');
    const bytes = readFileSync(join(input.mediaDirectory, String(photo.n).padStart(2, '0') + '.webp'));
    const digest = createHash('sha256').update(bytes).digest('hex');
    assert.equal(digest, photo.sha256);
    assert(!reviewHashes.has(digest), 'Repeated photograph in submitted galleries');
    reviewHashes.add(digest);
    images.set(photo.n, bytes);
  }
  galleries.set(input.lessonNo, {photos, images});
}
for (const lesson of lessons) {
  if (lesson.material.process_clip) assert(clips.has(lesson.lesson_no), 'Missing declared process clip');
  if (lesson.material.photos_count > 0) assert(galleries.has(lesson.lesson_no), 'Missing declared lesson gallery');
}
const user = {id:'00000000-0000-4000-a000-00000000a151',email:'qa@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const headers = {'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'};
const browser = await chromium.launch();
async function review(width) {
  const context = await browser.newContext({viewport:{width,height:900},hasTouch:width<500});
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  const done=new Set(), attempts=[], draft=createDraftFixture();
  await page.addInitScript(user=>{
    localStorage.setItem('trenerki_ads_consent_v1','no');
    localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({access_token:'test-only',refresh_token:'test-only',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user}));
  },user);
  await page.route(url=>url.origin===origin && url.pathname==='/nauka', async route=>route.fulfill({response:await route.fetch({url:origin+'/nauka.html'})}));
  await page.route(url=>url.hostname.endsWith('.supabase.co'),async route=>{
    const req=route.request(), table=new URL(req.url()).pathname.split('/').at(-1);
    const reply=(body,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(body)});
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(table==='user')return reply(user);
    if(table==='ta_enrollments')return reply([{id:'fixture-enrollment',status:'active'}]);
    if(table==='ta_lessons')return reply(lessons);
    if(table==='ta_courses')return reply([{title_pl:slug,description_pl:''}]);
    if(table==='ta_drafts')return draft(route,headers);
    if(table==='ta_learning_progress')return reply([...done].map(lesson_no=>({lesson_no})));
    if(table==='ta_learning_attempts')return reply(attempts);
    if(table==='ta_lesson_process_clip'){
      const {p_lesson,p_format:format}=req.postDataJSON();
      const pair=clips.get(p_lesson);
      if(!pair)return reply(null);
      assert(['mp4','webm'].includes(format));
      return reply(pair[format].toString('base64'));
    }
    if(table==='ta_lesson_photographs'){
      const {p_lesson:lessonNo,p_photo:n}=req.postDataJSON();
      const gallery=galleries.get(lessonNo);
      if(!gallery)return reply(n==null?[]:null);
      return reply(n==null?gallery.photos:{n,image:gallery.images.get(n).toString('base64')});
    }
    if(table==='ta-lesson-guide'){
      const {action,mode,selected_index,lesson_no}=req.postDataJSON();
      const {material,updated_at}=lessons.find(l=>l.lesson_no===lesson_no);
      if(action==='attempt'){
        const correct=selected_index===(mode==='stage'?material.redteam_quiz.correct:material.learning.correct);
        attempts.push({lesson_no,mode,correct,created_at:new Date(Date.parse(updated_at)+1000).toISOString()});
        return reply({ok:true,correct});
      }
      if(action==='complete'){
        const required=material.lesson_kind==='stage_checkpoint'?['case','stage']:['case'];
        const passed=required.every(mode=>attempts.some(a=>a.lesson_no===lesson_no&&a.mode===mode&&a.correct));
        if(!passed || lessons.some(l=>l.lesson_no<lesson_no&&!done.has(l.lesson_no)))return reply({error:'exercise_required'},409);
        done.add(lesson_no);return reply({ok:true,completed:true});
      }
      return reply({ok:true,history:[],can_reply:true});
    }
    if(table==='ta-exam')return reply({ok:true,state:done.size===lessons.length?'ready':'not_ready',available:true,completed:done.size,total:lessons.length});
    return reply([]);
  });
  let visitedPhotos=0, playedClips=0, checkpoints=0;
  try{
    await page.goto(origin+'/nauka?course='+encodeURIComponent(slug));
    await page.getByRole('button',{name:'Przejdź do wyjaśnień pierwszej lekcji →'}).click();
    for(const [index,lesson] of lessons.entries()){
      const m=lesson.material, q=m.learning;
      await page.getByTestId('lesson-heading').filter({hasText:lesson.title_pl}).waitFor();
      await page.getByTestId('course-stage').filter({hasText:'ETAP '+m.section+'/'+m.stage_count}).waitFor();
      const lessonGallery=galleries.get(lesson.lesson_no);
      if(lessonGallery){
        const gallery=page.getByTestId('lesson-photographs');
        await gallery.scrollIntoViewIfNeeded();
        for(const [photoIndex,p] of lessonGallery.photos.entries()){
          const img=gallery.getByTestId('lesson-photograph-image');
          await img.waitFor();
          await page.waitForFunction(label=>{
            const element=document.querySelector('[data-testid="lesson-photograph-image"]');
            const tag=element?.matches('img')?element:element?.querySelector('img');
            return element?.getAttribute('aria-label')===label && tag?.complete && tag.naturalWidth>0;
          },p.alt);
          await gallery.getByTestId('lesson-photograph-task').filter({hasText:p.goal}).waitFor();
          const box=await img.boundingBox();
          assert(box.width<=width && box.width>100);
          assert(Math.abs(box.width/box.height-p.width/p.height)<0.02);
          if (process.env.TRENERKI_PRIVATE_REVIEW_DIR) {
            const directory=join(process.env.TRENERKI_PRIVATE_REVIEW_DIR,String(width),String(lesson.lesson_no));
            mkdirSync(directory,{recursive:true});
            await img.screenshot({path:join(directory,String(p.n).padStart(2,'0')+'.jpg'),type:'jpeg',quality:82});
          }
          visitedPhotos++;
          if(photoIndex+1<lessonGallery.photos.length)await gallery.getByRole('button',{name:/Następne zdjęcie/}).click();
        }
      }
      if(clips.has(lesson.lesson_no)){
        const section=page.getByTestId('lesson-process-clip'), video=section.locator('video');
        await section.getByRole('button',{name:'Otwórz nagranie ćwiczenia'}).click();
        await video.waitFor();
        assert.equal(await video.getAttribute('aria-label'), m.process_clip.title);
        const duration=await video.evaluate(async el=>{
          if(el.readyState<1)await new Promise((resolve,reject)=>{el.addEventListener('loadedmetadata',resolve,{once:true});el.addEventListener('error',reject,{once:true});});
          if(!el.controls||!el.paused)throw Error('Video must start paused with controls');
          await el.play();
          return el.duration;
        });
        assert(duration>0);
        await page.waitForFunction(()=>document.querySelector('[data-testid="lesson-process-clip"] video')?.currentTime>0.25);
        await video.evaluate(el=>el.pause());assert(await video.evaluate(el=>el.paused));
        await video.evaluate(el=>el.play());
        await page.waitForFunction(()=>document.querySelector('[data-testid="lesson-process-clip"] video')?.ended,null,{timeout:(duration+10)*1000});
        playedClips++;
      }
      const quiz=page.getByTestId('case-checkpoint');
      await quiz.getByRole('button').filter({hasText:q.options[q.correct]}).click();
      await quiz.getByText('✓ Poprawna odpowiedź. Zapisano wynik.',{exact:true}).waitFor();
      if(m.lesson_kind==='stage_checkpoint'){
        const stage=page.getByTestId('course-stage-checkpoint'), check=m.redteam_quiz;
        await page.getByTestId('lesson-finish').filter({hasText:'Otwórz sprawdzian etapu'}).click();
        await page.waitForFunction(()=>{
          const rect=document.querySelector('[data-testid="course-stage-checkpoint"]')?.getBoundingClientRect();
          return rect && rect.top>=-1 && rect.top<innerHeight/2;
        });
        for(let choice=0;choice<check.options.length;choice++){
          if(choice===check.correct)continue;
          await stage.getByTestId('adversarial-option-'+choice).click();
          await stage.getByTestId('adversarial-feedback').getByText(check.feedback[choice],{exact:true}).waitFor();
          assert(!done.has(lesson.lesson_no));
          await stage.getByTestId('adversarial-retry').click();
        }
        await stage.getByTestId('adversarial-option-'+check.correct).click();
        await stage.getByText(/Sprawdzian zaliczony i zapisany/).waitFor();
        checkpoints++;
      }
      if(index===Math.floor(lessons.length/2)){
        await page.reload();
        await page.getByTestId('lesson-heading').filter({hasText:lesson.title_pl}).waitFor();
      }
      const next=index===lessons.length-1?'Przejdź do egzaminu →':'Dalej · lekcja '+(index+2)+' →';
      await page.getByTestId('lesson-finish').filter({hasText:next}).click();
    }
    await page.getByText('Egzamin końcowy',{exact:true}).waitFor();
    assert.equal(done.size,lessons.length);
    assert.equal(visitedPhotos,reviewHashes.size);
    assert.equal(playedClips,clips.size);
    console.log(JSON.stringify({width,completed:done.size,photos:visitedPhotos,checkpoints,wrongStageAnswers:attempts.filter(a=>a.mode==='stage'&&!a.correct).length,reloaded:true,examScreen:true,playedPausedAndFinishedClips:playedClips}));
  }finally{await context.close();}
}
try {await Promise.all([review(390),review(1440)]);}finally{await browser.close();}
