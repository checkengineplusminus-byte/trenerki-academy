// Verify the actual reader controls with synthetic learners; all service calls stay local.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin=new URL(process.argv[2]||'http://127.0.0.1:8787').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const user={id:'00000000-0000-4000-a000-000000000218',email:'reader@example.test',
 aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const stages=Array.from({length:8},(_,i)=>'Przykładowy etap '+(i+1));
const stageEnds=[3,5,8,11,15,20,25,30];
const lessons=Array.from({length:30},(_,i)=>({n:i+1,stage:stageEnds.findIndex(last=>i+1<=last)+1,
 title:'Temat ćwiczebny '+(i+1),goal:'Cel ćwiczebny',body:'Materiał próbny.',
 checks:i===2?[{q:'Który zapis potwierdza wykonanie ćwiczenia?',yes:'Zapis wykonanej czynności.',no:'Plan na jutro.',why:'Opis dotyczy wykonanej czynności.'}]:[],
 illustration:{svg:'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="green"/></svg>',alt:'Schemat ćwiczebny'},photoCount:0,...(i===29?{selfCheck:{q:'Jak sprawdzisz ustalenia?',answer:'Porównam zapis z obserwacją.',why:'Oba źródła są dostępne.'}}:{})}));
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
try{
 for(const width of [390,1365]){
  for(const [course,ready] of [['no-sja-risikovurdering',true],['no-verneombud-40',false]]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   await context.addInitScript(actor=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({
    user:actor,access_token:'synthetic-local-token',refresh_token:'synthetic-local-refresh',
    token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600
   })),user);
   let reads=0, gradedWrites=0,learning=false,lessonNumber=3,passedStage=0;
   await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin===origin){
     if(request.isNavigationRequest()&&url.pathname==='/norge-pilot')
      return route.fulfill({response:await route.fetch({url:origin+'/norge-pilot.html'})});
     return route.continue();
    }
    if(url.hostname!=='kcvvixcjuwglfvdpypzs.supabase.co')return route.abort();
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
    const reply=(data,status=200)=>route.fulfill({json:data,status,headers});
    if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
    const api=url.pathname.split('/').at(-1);
    if(api==='user')return reply(user);
    if(api==='ta-academy')return reply({is_admin:false});
    if(api==='ta_no_course_library')return reply({title:'Kurs próbny',stages,lessons:lessons.map(l=>l.n===4?{...l,photoCount:1}:l)});
    if(api==='ta_no_library_photos'){
     return reply(request.postDataJSON().p_photo?'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA':[
      {n:1,title:'Ćwiczenie obserwacyjne',alt:'Przykładowy punkt obserwacji.',width:1,height:1,check:{
       q:'Co wymaga potwierdzenia na miejscu?',answer:'Sprawdzę warunki przy wyjściu.'}}
     ]);
    }
    if(api==='ta-sja-pilot'){
     const {action,payload}=request.postDataJSON();
     if(learning){
      if(action==='state')return reply({ok:true,passedStage,nextLesson:lessonNumber});
      if(action==='checkpoint')return reply({ok:true,task:'Uzasadnij decyzję na podstawie sytuacji.',stageQuestions:[
       {id:'q1',question:'Którą czynność wykonasz najpierw?',options:[{id:'one',text:'Zweryfikuję zapis.'},{id:'two',text:'Pominę sprawdzenie.'}]}]});
      if(action==='submit_checkpoint'){
       assert.equal(payload.stage,passedStage+1);
       assert.equal(lessonNumber,stageEnds[passedStage]+1);
       assert(payload.answer.length>=40);
       const passed=payload.stageAnswers.q1==='one',stageResult={passed,score:passed?1:0,total:1,feedback:passed?[]:[{id:'q1',why:'Najpierw potwierdź ustalenia.'}]};
       if(passed)passedStage++;
       return reply({ok:true,stageResult,...(passed?{status:'passed'}:{})});
      }
      if(action==='lesson')return reply({ok:true,lesson:{number:lessonNumber,title:lessonNumber===3?'Lekcja z decyzją':'Pierwsza lekcja kolejnego działu',body:'Cel ćwiczenia\nRozpoznaj położenie materiału.',exercise:'Opisz swoją obserwację.',homework:'Zapisz wynik ćwiczenia.',question:'Wybierz odpowiedź kontrolną.',options:['Sprawdzam zapis.','Zgaduję.'],studyChecks:lessons[2].checks}});
      if(action==='submit_lesson'){
       assert.equal(payload.lesson,3);assert.equal(payload.answer,0);
       assert(payload.exercise.length>=30&&payload.homework.length>=30);
       lessonNumber++;gradedWrites++;return reply({ok:true,status:'submitted',nextLesson:lessonNumber,selfCheckFeedback:'Zapisano obserwację.'});
      }
     }
     if(action==='state'){if(ready)reads++;return reply({ok:true,passedStage:8});}
     gradedWrites++;return reply({},400);
    }
    if(api==='ta_no_study'){
     const {p_action}=request.postDataJSON();
     if(p_action==='courses')return reply([{slug:'no-verneombud-40',title:'Verneombud'}]);
     if(p_action==='read'){reads++;return reply({kind:'checkpoint',stage:8,number:8,status:'pending',material:{task:'Praca testowa czeka na ocenę.'}});}
     gradedWrites++;return reply({},400);
    }
    return reply([]);
   });
   const page=await context.newPage();page.setDefaultTimeout(15000);
   await page.goto(origin+'/norge-pilot?lang=pl&kurs='+course+'&lekcja=30');
   const label=ready?'Przejdź do egzaminu zaliczeniowego':'Sprawdź stan zaliczenia';
   await page.getByRole('button',{name:label,exact:true}).waitFor();
   const cookies=page.getByRole('region',{name:'Zgoda na pomiary reklamowe'});
   if(await cookies.isVisible())await cookies.getByRole('button',{name:'Odrzuć',exact:true}).click();
   if(ready){
    await page.getByRole('button',{name:'Test treningowy działu 8',exact:true}).click();
    await page.getByRole('textbox').fill('Fikcyjna odpowiedź do samodzielnego porównania.');
    await page.getByRole('button',{name:'Sprawdź odpowiedzi',exact:true}).click();
    await page.getByText('Porównam zapis z obserwacją.',{exact:false}).waitFor();
    assert.equal(await page.getByText('0 / 0',{exact:false}).count(),0);
   }
   const before=reads;
   await page.getByRole('button',{name:label,exact:true}).click();
   if(ready)await page.getByRole('button',{name:'Rozpocznij podejście',exact:true}).waitFor();
   else await page.getByText('Praca czeka na ocenę.',{exact:false}).waitFor();
   assert(reads>before,'Leaving the library must retrieve the current graded state');
   assert.equal(gradedWrites,0,'A self-test must not submit or start a graded exam');
   await page.getByRole('button',{name:'‹ Cofnij do moich kursów',exact:true}).click();
   const back=page.getByRole('button',{name:'‹ Cofnij do katalogu norweskiego',exact:true});
   await back.waitFor();
   assert((await back.boundingBox()).height>=44);
   await back.click();
   const catalogBack=page.getByRole('link',{name:'‹ Cofnij do wyboru języka',exact:true});
   await catalogBack.waitFor();
   assert((await catalogBack.boundingBox()).height>=44);
   const programme='/academy/norge/'+course+'/pl.html';
   await page.goto(origin+programme);
   const resume=page.getByRole('link',{name:'Mam już dostęp – przejdź do nauki',exact:true});
   assert.equal(await resume.getAttribute('href'),'/norge-pilot?kurs='+course+'&lang=pl');
   assert.equal(await page.locator('.curriculum ol li').count(),30);
   assert.equal(await page.locator('.curriculum details .stage-exam').count(),8);
   assert.equal(await page.locator('.curriculum .final-exam').count(),1);
   assert.equal(await page.locator('.curriculum a[href*="lekcja="]').count(),0,'The public programme must not link to individual lessons');
   await page.getByRole('link',{name:'‹ Cofnij do wszystkich kursów',exact:true}).click();
   await catalogBack.waitFor();
   if(ready){
    await page.goto(origin+'/norge-pilot?lang=pl&kurs='+course+'&lekcja=3');
    await page.getByRole('heading',{name:'Temat ćwiczebny 3',exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Następna lekcja',exact:true}).count(),0);
    await page.getByRole('img',{name:'Schemat ćwiczebny'}).waitFor();
    const stageTest=page.getByRole('button',{name:'Test treningowy działu 1',exact:true});
    await stageTest.click();
    await page.getByRole('button',{name:'Cofnij do lekcji',exact:true}).click();
    await stageTest.click();
    await page.getByRole('button',{name:'Zapis wykonanej czynności.',exact:true}).click();
    await page.getByRole('button',{name:'Sprawdź odpowiedzi',exact:true}).click();
    await page.getByText('Zakończono trening działu 1 · 1 / 1',{exact:true}).waitFor();
    await page.getByRole('heading',{name:'Temat ćwiczebny 4',exact:true}).waitFor();
    await page.getByRole('button',{name:'‹ Cofnij do bieżącego zadania',exact:true}).click();
    await page.getByRole('button',{name:'Rozpocznij podejście',exact:true}).waitFor();
    await page.reload();
    await page.getByRole('button',{name:/Kontynuuj czytanie.*4 \/ 30/}).click();
    await page.getByRole('heading',{name:'Temat ćwiczebny 4',exact:true}).waitFor();
    const compare=page.getByRole('button',{name:'Porównaj odpowiedź z przykładem',exact:true});
    assert(await compare.isDisabled());
    await page.getByRole('textbox',{name:'Twoja odpowiedź pisemna'}).fill('Najpierw obejrzę wyjście.');
    await compare.click();
    await page.getByText('Sprawdzę warunki przy wyjściu.',{exact:true}).waitFor();
    assert.equal(gradedWrites,0,'Reading and a written observation cannot mark assessed work complete');
    learning=true;
    await page.goto(origin+'/norge-pilot?lang=pl&kurs='+course);
    await page.getByRole('heading',{name:'Lekcja z decyzją'}).waitFor();
    if(width<1100){
     await page.getByRole('button',{name:'Spis 30 lekcji',exact:true}).click();
     await page.getByTestId('norway-mobile-outline').waitFor();
    }
    for(let stage=1;stage<=8;stage++){
     const exam=page.getByTestId('norway-stage-exam-'+stage);
     await exam.waitFor();
     assert(await exam.isDisabled(),'Stage '+stage+' must wait for the assessed lessons');
    }
    assert(await page.getByTestId('norway-lesson-4').isDisabled());
    assert(await page.getByTestId('norway-final-exam').isDisabled());
    if(width<1100)await page.getByTestId('norway-lesson-3').click();
    await page.getByText('Który zapis potwierdza wykonanie ćwiczenia?',{exact:true}).waitFor();
    await page.getByRole('radio',{name:'Plan na jutro.',exact:true}).click();
    await page.getByRole('button',{name:'Sprawdź odpowiedź',exact:true}).click();
    await page.getByText('Sprawdź tok rozumowania.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Spróbuj ponownie',exact:true}).click();
    await page.getByRole('radio',{name:'Zapis wykonanej czynności.',exact:true}).click();
    await page.getByRole('button',{name:'Sprawdź odpowiedź',exact:true}).click();
    await page.getByText('Poprawna odpowiedź.',{exact:true}).waitFor();
    const writing=page.getByRole('textbox');
    await writing.nth(0).fill('Zapisuję obserwacje dla pierwszego ćwiczenia.');
    await writing.nth(1).fill('Osobno przygotowuję opis do zadania domowego.');
    await page.getByRole('button',{name:'Sprawdzam zapis.',exact:true}).click();
    await page.getByRole('button',{name:'Oddaj pracę i przejdź do egzaminu działu 1',exact:true}).click();
    await page.getByText('Uzasadnij decyzję na podstawie sytuacji.',{exact:true}).waitFor();
    if(width>=1100){
     assert(await page.getByTestId('norway-stage-exam-1').isEnabled());
     assert(await page.getByTestId('norway-lesson-4').isDisabled());
    }
    assert.equal(gradedWrites,1);
    const written='W fikcyjnej sytuacji najpierw sprawdzam pisemne ustalenia.';
    const finishStage=page.getByRole('button',{name:'Zakończ egzamin działu',exact:true});
    const nextStage=page.getByTestId('norway-stage-next');
    const nextLesson=page.getByRole('heading',{name:'Pierwsza lekcja kolejnego działu',exact:true});
    const finalStart=page.getByRole('button',{name:'Rozpocznij podejście',exact:true});
    const continueAfterPass=async(stage,blocked)=>{
     await nextStage.waitFor();
     await page.getByText('Zdany egzamin działu '+stage+' · 1 / 1',{exact:true}).waitFor();
     assert.equal(await blocked.count(),0,'The next assignment must wait for an explicit continuation');
     assert.equal(await page.getByRole('button',{name:/^Dalej/}).and(nextStage).count(),1);
     await nextStage.click();
     await blocked.waitFor();
     assert.equal(await nextStage.count(),0);
    };
    assert(await finishStage.isDisabled());
    await page.getByText('Minimum znaków 40 ·',{exact:false}).waitFor();
    await page.getByRole('textbox').fill(written);
    assert(await finishStage.isDisabled());
    await page.getByRole('button',{name:'Pominę sprawdzenie.',exact:true}).click();
    await page.getByRole('button',{name:'Zakończ egzamin działu',exact:true}).click();
    await page.getByText('Najpierw potwierdź ustalenia.',{exact:true}).waitFor();
    assert.equal(passedStage,0);
    assert.equal(await nextStage.count(),0,'A failed stage cannot offer continuation');
    assert.equal(await nextLesson.count(),0);
    assert.equal(await page.getByRole('textbox').inputValue(),written);
    await page.getByRole('button',{name:'Zweryfikuję zapis.',exact:true}).click();
    await page.getByRole('button',{name:'Zakończ egzamin działu',exact:true}).click();
    await continueAfterPass(1,nextLesson);
    await page.getByRole('button',{name:'Oddaj pracę',exact:true}).waitFor();
    if(width>=1100)assert(await page.getByTestId('norway-lesson-4').isEnabled());
    await page.reload();
    await page.getByRole('heading',{name:'Pierwsza lekcja kolejnego działu'}).waitFor();
    for(let stage=2;stage<=8;stage++){
     // Advance only the synthetic lesson counter. Each exam needs a separate pass.
     lessonNumber=stageEnds[stage-1]+1;
     await page.reload();
     await page.getByRole('textbox').fill(written);
     await page.getByRole('button',{name:'Zweryfikuję zapis.',exact:true}).click();
     await finishStage.click();
     await continueAfterPass(stage,stage===8?finalStart:nextLesson);
     assert.equal(passedStage,stage);
    }
   }
   await context.close();
  }
  console.log('All 8 stage transitions, final-lesson navigation and written-only self-test passed at '+width+'px.');
 }
}finally{await browser.close();}
