import {workplaceCourse} from '../public/academy/norge-practice.mjs';
import FallPractice from '../src/norway/FallPractice';
import StudyLibrary,{libraryLabel,type Book} from '../src/norway/StudyLibrary';
import CourseOutline from '../src/norway/CourseOutline';
import {lessonAllowed} from '../src/norway/sequentialAccess.mjs';
import useReadingPosition from '../src/norway/useReadingPosition';
import {PracticeAccount} from '../src/norway/usePracticeAnswer';
import LessonWorkspace from '../src/norway/LessonWorkspace';
import LessonPhotos from '../src/norway/LessonPhotos';
import WorkplaceDecisions from '../src/norway/WorkplaceDecisions';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Image,Linking,Platform,Pressable,ScrollView,Text,TextInput,useWindowDimensions,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {supabase} from '../src/supabase';
import {courses,read,startExam,submit,sja,riskKeys,planKeys,type Locale} from '../src/norway/studyClient';
import {draftKey,loadDraft,writeDraft,clearDraft,clearAccountDrafts} from '../src/norway/pilotDraft';
import {lessonChoices} from '../src/norway/lessonChoices.mjs';
import {labels} from '../src/norway/studyLabels';
import {finalExamLabels} from '../src/norway/finalExamLabels';
import {submittedWork} from '../src/norway/submittedWork';

import {recordCopy} from '../src/norway/pilotRecordPdf.mjs';
import {downloadPilotRecord} from '../src/norway/pilotRecord';

const box={minHeight:44,maxWidth:'100%',flexShrink:1,justifyContent:'center',padding:12,borderRadius:8,borderWidth:1,borderColor:'#b6c6c9',backgroundColor:'#fff'} as const;
function Action({label,fn,disabled=false,selected}:{label:string;fn:()=>void;disabled?:boolean;selected?:boolean}){
 const webChoice=Platform.OS==='web' && selected!==undefined ? {'aria-pressed':selected} : {};
 return <Pressable accessibilityRole="button" {...webChoice} accessibilityState={{disabled,selected}} disabled={disabled} onPress={fn} style={[box,{opacity:disabled?.55:1,backgroundColor:selected?'#154a45':'white'}]}><Text style={{flexShrink:1,fontWeight:'600',color:selected?'white':'#163a3b'}}>{label}</Text></Pressable>;
}
function SubmissionAlert({message}:{message:string}){
 const ref=useRef<React.ComponentRef<typeof Text>>(null);
 useEffect(()=>{
  if(Platform.OS!=='web')return;
  const frame=requestAnimationFrame(()=>{
   const node=ref.current as unknown as HTMLElement|null;
   node?.scrollIntoView?.({block:'center',inline:'nearest'});
  });
  return ()=>cancelAnimationFrame(frame);
 },[message]);
 return <Text ref={ref} accessibilityRole="alert" style={{color:'#802523',backgroundColor:'#fff1ed',borderRadius:8,padding:12,fontSize:16,lineHeight:24}}>{message}</Text>;
}
function Block({label,value}:{label?:string;value:unknown}){
 const content=typeof value==='string'?value:Array.isArray(value)?value.filter(v=>typeof v==='string').join('\n'):null;
 if(!content)return null;
 return <View style={{gap:4}}>{!!label&&<Text style={{fontWeight:'700',fontSize:16}}>{label}</Text>}<Text selectable style={{fontSize:16,lineHeight:25}}>{content}</Text></View>;
}
export default function Pilot(){
 const params=useLocalSearchParams<{lang?:string;kurs?:string;praktyka?:string;lekcja?:string;biblioteka?:string;spis?:string;trening?:string}>(), router=useRouter();
 const [locale,setLocale]=useState<Locale>(params.lang==='pl'||params.lang==='en'?params.lang:'nb');
 const [user,setUser]=useState<string|null|undefined>();const course=typeof params.kurs==='string'&&/^no-[a-z0-9-]{1,70}$/.test(params.kurs)?params.kurs:'';
 const setCourse=(slug:string)=>router.setParams({kurs:slug||undefined,lang:locale,lekcja:undefined,biblioteka:undefined,spis:undefined,trening:undefined,praktyka:undefined});
 const libraryLesson=typeof params.lekcja==='string'&&/^(?:[1-9]|[12][0-9]|30)$/.test(params.lekcja)?Number(params.lekcja):0;
 const moveTop=()=>scroller.current?.scrollTo({y:0,animated:false});
 const [catalogue,setCatalogue]=useState<{slug:string;title:string}[]>([]);
 const [book,setBook]=useState<Book|null>(null),[libraryFailed,setLibraryFailed]=useState(false);
 const [state,setState]=useState<any>(null);const [form,setForm]=useState<Record<string,string>>({});
 const [rows,setRows]=useState(5);const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(true);
 const [error,setError]=useState(''); const [success,setSuccess]=useState(false);
 const [lockedAssignment,setLockedAssignment]=useState('');
 const [lessonFeedback,setLessonFeedback]=useState<{key:string;title:string;hint:string}|null>(null);
 const [lastStage,setLastStage]=useState<{key:string;stage:number;score:number;total:number}|null>(null);
 const [showExamReview,setShowExamReview]=useState(false);
 const [stageRetry,setStageRetry]=useState<{score:number;total:number;feedback:{id:string;why:string}[]}|null>(null);
 const [refresh,setRefresh]=useState(0);const lock=useRef<symbol|null>(null);const scroller=useRef<React.ComponentRef<typeof ScrollView>>(null);
 const [dirty,setDirty]=useState(false);
 const [draftSaved,setDraftSaved]=useState(false);
 const signedAccount=useRef<string|null>(null);
 const fields=useRef<Record<string,React.ComponentRef<typeof TextInput>|null>>({});
 const draftForm=useRef<Record<string,string>>({});
 const key=user&&course?draftKey(user,course,locale):'';
 const t=labels[locale];
 const reading=useReadingPosition(user,course);
 const {width:screenWidth}=useWindowDimensions();
 const wide=screenWidth>=960;
 const receipt=success&&lastStage?.key===key?lastStage:null;
 const coursePlanVisible=screenWidth>=1100&&!!book&&!!state&&!loading&&!receipt;
 // A previous session may finish its request after another assignment has opened.
 useEffect(()=>{
  setBusy(false);setLastStage(null);setSuccess(false);
  return ()=>{lock.current=null};
 },[key]);
 useEffect(()=>{const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
  const id=session?.user.id??null;
  if(signedAccount.current!==id){
   lock.current=null;setBusy(false);
   if(signedAccount.current)clearAccountDrafts(signedAccount.current);
  }
  signedAccount.current=id;setUser(id);
 });return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{
  let alive=true;
  setLockedAssignment('');setShowExamReview(false);setStageRetry(null);setState(null);setBook(null);setLibraryFailed(false);setLoading(true);setForm({});setRows(5);setDirty(false);setDraftSaved(false);setError('');draftForm.current={};
  if(!user){setCatalogue([]);setLoading(false);return}
  async function load(){
   try{if(!course){const list=await courses(locale);if(alive)setCatalogue(list)}else{
    const [v,list]=await Promise.all([read(locale,course),courses(locale).catch(()=>[])]);
    if(!alive)return;
    void supabase.rpc('ta_no_course_library',{p_course:course,p_lang:locale}).then(({data,error})=>{
     if(!alive)return;
     const library=!error&&Array.isArray(data?.lessons)&&data.lessons.length?data as Book:null;
     // Do not trust the presence of a library or a deep-link as evidence of progress.
     if(library)library.lessons=library.lessons.map(item=>({...item,locked:item.locked===true||!lessonAllowed(v,item)}));
     setBook(library);setLibraryFailed(!library);
    },()=>{if(alive)setLibraryFailed(true)});
    if(alive){
     setCatalogue(list);setState(v);
     const draft=loadDraft(key,v), previous=submittedWork(v);
     draftForm.current=draft?.form??previous.form;setForm(draftForm.current);setRows(draft?.rows??previous.rows);
     if(draft){setDirty(true);setDraftSaved(true)}
    }
   }}catch(failure){
    if(!alive)return;
    if(key&&failure instanceof Error&&['seat_required','preview_only','course_unavailable','access_denied'].includes(failure.message))setLockedAssignment(key);
    else setError(t.error);
   }finally{if(alive){setLoading(false);scroller.current?.scrollTo({y:0,animated:false})}}
  }
  void load();return()=>{alive=false};
 },[user,course,locale,refresh]);
 const activeLesson:number|undefined=['lesson','capstone'].includes(state?.kind)?state.number:undefined;
 const progress={
  activeLesson,
  passedStages:state?.kind==='exam'?8:Math.max(0,(state?.stage??1)-1),
  currentExam:state?.kind==='checkpoint'&&!state.caseForm?state.stage:undefined,
  finalOpen:state?.kind==='exam',
  finalPassed:state?.kind==='exam'&&state.status==='passed',
 };
 const allowedLesson=(n:number)=>!!state&&!!book?.lessons.some(item=>item.n===n&&!item.locked);
 const rememberedLesson=reading.lesson&&allowedLesson(reading.lesson)?reading.lesson:undefined;
 const currentLessonLink=libraryLesson>0&&params.biblioteka!=='1'&&activeLesson===libraryLesson;
 useEffect(()=>{if(currentLessonLink)router.setParams({lekcja:undefined})},[currentLessonLink,router]);
 useEffect(()=>{
  if(!user||!course||state?.status!=='pending')return;
  let live=true;
  const timer=setInterval(()=>{void read(locale,course).then(next=>{
   if(live&&(next.kind!==state.kind||next.number!==state.number||next.status!==state.status))setRefresh(x=>x+1);
  }).catch(()=>{})},30000);
  return ()=>{live=false;clearInterval(timer)};
 },[user,course,locale,state]);
 const m=state?.material||{};
 function change(fn:()=>void){if(dirty&&!draftSaved){setError(t.draft);return}setSuccess(false);fn()}
 function persist(next:Record<string,string>,count:number){
  draftForm.current=next;setForm(next);setRows(count);setDirty(true);setSuccess(false);setError('');
  setDraftSaved(!!key&&writeDraft(key,state,{form:next,rows:count}));
 }
 function update(k:string,v:string){persist({...draftForm.current,[k]:v},rows)}
 function discard(){if(key)clearDraft(key);setDirty(false);setDraftSaved(false);setRefresh(x=>x+1)}
 async function save(start=false){
  if(lock.current||!state)return;
  const request=Symbol();lock.current=request;setBusy(true);setError('');setSuccess(false);
  try{
   const result=start?await startExam(locale,course):await submit(locale,course,state,form,rows);
   if(lock.current!==request)return;
   if(result?.stageResult&&!result.stageResult.passed){setStageRetry(result.stageResult);moveTop();return}
   const passed=state.kind==='checkpoint'&&result?.stageResult?.passed===true;
   setLastStage(passed?{key,stage:state.stage,score:result.stageResult.score,total:result.stageResult.total}:null);
   const hint=result?.selfCheckFeedback;
   setLessonFeedback(!start&&typeof hint==='string'?{key,title:state.material?.title||'',hint}:null);
   if(key)clearDraft(key);
   setSuccess(!start);setDirty(false);setDraftSaved(false);
   if(passed){setStageRetry(null);moveTop();return}
   setRefresh(x=>x+1);
  }
  catch(e){
   if(lock.current!==request)return;
   const msg=(e as Error).message;
   if((state.kind==='capstone'||state.caseForm)&&form.decision==='start'&&/scenario_or_decision_invalid|incomplete_case/.test(msg)){setError(t.reconsider);return}
   setError(msg==='self_check_incorrect'?[t.incorrect,m.tips?.[0]].filter(Boolean).join(' '):/required|incomplete|invalid|distinct|five_rows|duplicate|scenario_or_decision/.test(msg)?t.invalid:t.error)}
  finally{if(lock.current===request){lock.current=null;setBusy(false)}}
 }
 async function downloadResult(){
  if(lock.current)return;
  const request=Symbol();lock.current=request;setBusy(true);setError('');
  try{await downloadPilotRecord(course,locale)}
  catch{if(lock.current===request)setError(t.error)}
  finally{if(lock.current===request){lock.current=null;setBusy(false)}}
 }
 function minimumFor(key:string){
  if(state?.kind==='lesson')return course===sja&&key!=='answer'?30:15;
  if(state?.kind==='capstone')return /^\d+-/.test(key)?3:12;
  if(state?.kind==='checkpoint')return key==='answer'?stageMinimum:state.caseForm?20:undefined;
 }
 function input(key:string,label:string,max=6000,showLabel=true,accessibleName=label){
  const minimum=minimumFor(key);
  return <View key={key} style={{gap:5}}>{showLabel&&<Text style={{fontWeight:'600'}}>{label}</Text>}<TextInput ref={node=>{fields.current[key]=node}} accessibilityLabel={accessibleName} multiline editable={!busy} value={form[key]??''} onChangeText={v=>update(key,v)} style={[box,{minHeight:82,textAlignVertical:'top'}]} maxLength={max}/>{minimum&&<Text style={{color:'#486060'}}>{t.minimum} {minimum} · {t.written} {Array.from((form[key]??'').trim()).length}</Text>}</View>;
 }
 function choices(key:string,options:{id:string;text:string}[]){return <View style={{gap:6}}>{options.map(o=><Action key={o.id} label={o.text} selected={form[key]===o.id} disabled={busy} fn={()=>update(key,o.id)}/>)}</View>}
 const stageQuestions:{id:string}[]=state?.stageQuestions??[];
 const answeredStageQuestions=stageQuestions.filter(q=>Boolean(form['stage-'+q.id])).length;
 const stageMinimum=course===sja?40:15;
 const incompleteStage=state?.kind==='checkpoint'&&(answeredStageQuestions<stageQuestions.length||Array.from((form.answer||'').trim()).length<stageMinimum);
 const writing=state&&['open','revise'].includes(state.status);
 // Match the server's field limits and normalization without deciding the case for the learner.
 function firstIssue(){
  if(!writing)return;
  const entries:[string,string][]=[];
  if(state.kind==='capstone'){
   planKeys.forEach((k,i)=>entries.push([k,t.plan[i]]));
   for(let i=0;i<rows;i++)riskKeys.forEach((k,j)=>entries.push([i+'-'+k,t.risk+' '+(i+1)+' · '+t.row[j]]));
  }else if(state.caseForm){
   entries.push(['answer',t.answer]);
   state.caseForm.fields.forEach((label:string,i:number)=>entries.push(['section-'+i,label]));
   for(let i=0;i<6;i++)entries.push(['risk-'+i,t.risk+' '+(i+1)]);
  }else if(state.kind==='lesson'){
   entries.push(['exercise',t.exercise],['homework',t.homework]);
   if(!(course===sja&&state.options?.length))entries.push(['answer',t.answer]);
  }else return;
  const seen=new Map<string,number>();
  for(const [key,label] of entries){
   const value=(form[key]??'').trim(),minimum=minimumFor(key);
   if(minimum&&Array.from(value).length<minimum)return {key,label,reason:t.minimum+' '+minimum};
   if(key==='homework'&&course!==sja&&value===form.exercise.trim())return {key,label,reason:t.separate};
   if(key.endsWith('-hazard')||key.startsWith('risk-')){
    const normalized=(state.kind==='capstone'?value.replace(/\s+/g,' '):value).toLowerCase();
    const earlier=seen.get(normalized);
    if(earlier)return {key,label,reason:t.duplicate+' '+earlier+'.'};
    seen.set(normalized,seen.size+1);
   }
  }
 }
 const issue=firstIssue();
 const needsDecision=writing&&(state.kind==='capstone'||!!state.caseForm)&&!form.decision;
 const fieldHelp=dirty&&issue?<View style={{gap:6}}>
  <Text accessibilityLiveRegion="polite" style={{color:'#802523'}}>{issue.label} · {issue.reason}</Text>
  <Action label={t.fix+' · '+issue.label} disabled={busy} fn={()=>fields.current[issue.key]?.focus()}/>
 </View>:null;
 const examText=finalExamLabels[locale];
 const examQuestions=state?.kind==='exam'?(state.questions??[]):[];
 const answeredExamQuestions=examQuestions.filter((q:{id:string})=>Boolean(form[q.id]?.trim())).length;
 const incompleteExam=state?.kind==='exam'&&state.status==='open'&&answeredExamQuestions<examQuestions.length;
 const missingStageQuestions=stageQuestions.flatMap((q,i)=>form['stage-'+q.id]?[]:[i+1]);
 const missingCopy={
  pl:{questions:'Uzupełnij pytania',reason:'Wpisz uzasadnienie decyzji',next:'Następny krok'},
  nb:{questions:'Svar på spørsmål',reason:'Skriv en begrunnelse for valget',next:'Neste steg'},
  en:{questions:'Answer questions',reason:'Explain your decision',next:'Next step'}
 }[locale];
 const inLesson=state?.kind==='lesson';
 // The assignment RPC omits practice activities. Borrow only those from this unlocked lesson.
 const activities=inLesson&&!m.activities?.length
  ?book?.lessons.find(unit=>!unit.locked&&unit.n===state.number&&unit.stage===state.stage)?.activities:undefined;
 const lessonMaterial=Array.isArray(activities)&&activities.length?{...m,activities}:m;
 const stageEnd=inLesson&&book?.lessons.some(unit=>unit.n===state.number&&unit.stage===state.stage)&&
  !book.lessons.some(unit=>unit.stage===state.stage&&unit.n>state.number)&&!(course==='no-hms-for-ledere'&&state.number===30);
 const sendLesson=stageEnd?({pl:'Oddaj pracę i przejdź do egzaminu działu',nb:'Lever og gå til prøven for trinn',en:'Submit and go to the exam for stage'})[locale]+' '+state.stage:t.send;
 const courseTitle=catalogue.find(c=>c.slug===course)?.title;
 const nav={
  pl:{catalog:'Cofnij do katalogu norweskiego',program:'Cofnij do programu kursu',courses:'Cofnij do moich kursów',work:'Cofnij do bieżącego zadania'},
  nb:{catalog:'Tilbake til kurskatalogen',program:'Tilbake til kursprogrammet',courses:'Tilbake til mine kurs',work:'Tilbake til gjeldende oppgave'},
  en:{catalog:'Back to the Norwegian catalogue',program:'Back to the course programme',courses:'Back to my courses',work:'Back to the current assignment'}
 }[locale];
 function publicPage(path:string){
  if(Platform.OS==='web')window.location.assign(path);else void Linking.openURL('https://trenerki.com'+path);
 }
 function exitLibrary(){router.setParams({lekcja:undefined,biblioteka:undefined,spis:undefined,trening:undefined});setRefresh(x=>x+1);moveTop()}
 function openPractice(n:number){
  if(busy||lock.current||!allowedLesson(n))return;
  change(()=>{router.setParams({lekcja:String(n),biblioteka:'1',spis:undefined,trening:undefined});moveTop()});
 }
 function chooseLesson(n:number){
  if(loading||busy||lock.current||!allowedLesson(n))return;
  if(n!==activeLesson){openPractice(n);return}
  // Only a deliberate selection in the course outline opens assessed work.
  // Moving through the reading library or taking a practice test stays ungraded.
  if(libraryLesson)change(exitLibrary);else moveTop();
 }
 const goBack=()=>change(()=>{
  if(!course)publicPage('/academy/norge.html?lang='+locale);
  else if(!user)publicPage('/academy/norge/'+course+'/'+locale+'.html');
  else if(libraryLesson)exitLibrary();
  else {setCourse('');moveTop()}
 });
 const backLabel=!course?nav.catalog:!user?nav.program:libraryLesson?nav.work:nav.courses;
 const accessText={
  pl:{info:'To konto nie ma jeszcze dostępu do kursu. Jeśli płatność została już wysłana, odśwież stronę za chwilę.',programme:'Zobacz program kursu',price:'Sprawdź cenę i dostępność'},
  nb:{info:'Denne kontoen har ikke tilgang til kurset ennå. Hvis du nettopp har betalt, kan du oppdatere siden om litt.',programme:'Se kursprogrammet',price:'Se pris og tilgjengelighet'},
  en:{info:'This account does not have access to the course yet. If you just paid, refresh the page in a moment.',programme:'View course programme',price:'Check price and availability'}
 }[locale];
 const needsAccess=!!key&&lockedAssignment===key;
 const inlineError=error && writing && user && !loading && (!libraryLesson || currentLessonLink)
  ? <SubmissionAlert message={error===t.error ? ({
    pl:'Nie udało się potwierdzić wysłania. Twoje odpowiedzi są nadal w formularzu. Sprawdź połączenie i spróbuj ponownie.',
    nb:'Vi kunne ikke bekrefte innsendingen. Svarene dine står fortsatt i skjemaet. Sjekk forbindelsen og prøv igjen.',
    en:'We could not confirm submission. Your answers are still in the form. Check your connection and try again.'
   })[locale] : error}/> : null;
 return <PracticeAccount user={user} course={course} locale={locale}><View style={{flex:1,minHeight:0,flexDirection:'row',backgroundColor:'#f7f9fc'}}>
  {coursePlanVisible&&book&&<CourseOutline book={book} locale={locale}
   lesson={libraryLesson||activeLesson}
   busy={busy} progress={progress} onAssessment={()=>libraryLesson?change(exitLibrary):moveTop()}
   onLesson={chooseLesson}/>}
  <ScrollView ref={scroller} testID="norway-course-scroll" style={{flex:1,minHeight:0,minWidth:0}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:wide?24:14,paddingVertical:wide?24:12,paddingBottom:90,alignItems:'center',backgroundColor:'#f7f9fc',flexGrow:1}}><View style={{width:'100%',maxWidth:1540,gap:14,paddingVertical:12}}>
  <View style={{flexDirection:'row',gap:12,flexWrap:'wrap',alignItems:'center',justifyContent:'space-between'}}>
   <Action label={'‹ '+backLabel} disabled={busy} fn={goBack}/>
   {!course&&<Text accessibilityRole="header" style={{fontSize:29,fontWeight:'800',color:'#193b36'}}>{t.title}</Text>}
   <View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>{(['nb','pl','en'] as const).map((l,i)=><Action key={l} label={['Norsk','Polski','English'][i]} selected={l===locale} disabled={busy} fn={()=>change(()=>{setLocale(l);router.setParams({lang:l})})}/>)}</View>
  </View>
  {!course&&<Text>{t.intro}</Text>}
  {!!error&&!inlineError&&<Text accessibilityRole="alert" style={{color:'#802523'}}>{error}</Text>}
  {success&&!receipt&&state?.kind!=='exam'&&<Text accessibilityLiveRegion="polite">{t.saved}</Text>}
  {success&&!!key&&lessonFeedback?.key===key&&<View accessibilityLiveRegion="polite" style={box}>
   <Block label={[t.feedback,lessonFeedback.title].filter(Boolean).join(' · ')} value={lessonFeedback.hint}/>
  </View>}
  {dirty&&<Text accessibilityLiveRegion="polite">{draftSaved?t.localDraft:t.memoryDraft}</Text>}
  {dirty&&<Action label={t.discard} disabled={busy} fn={discard}/>}
  {user===undefined||loading?<ActivityIndicator/>:!user?<Action label={t.login} fn={()=>router.push({pathname:'/konto',params:{next:'norge-pilot',lang:locale,...(course?{kurs:course}:{}),...(params.praktyka==='1'?{praktyka:'1'}:{}),...(libraryLesson?{lekcja:String(libraryLesson)}:{})}})}/>:!course?<View style={{flexDirection:wide?'row':'column',flexWrap:'wrap',gap:16}}>
   {!catalogue.length&&!error&&<Text>{t.empty}</Text>}{catalogue.map(c=><Pressable key={c.slug} accessibilityRole="button" accessibilityLabel={c.title} onPress={()=>change(()=>setCourse(c.slug))} style={{width:wide?'31%':'100%',backgroundColor:'#fff',borderRadius:12,overflow:'hidden',borderWidth:1,borderColor:'#d5e2dc'}}><Image resizeMode="cover" source={{uri:(Platform.OS==='web'?'':'https://trenerki.com')+'/academy/covers/norge/'+c.slug+'-800.webp'}} style={{width:'100%',aspectRatio:16/7}}/><Text style={{padding:15,fontSize:18,fontWeight:'700',color:'#193b36'}}>{c.title}</Text></Pressable>)}
  </View>:needsAccess?<View style={[box,{gap:12}]}>
   <Text accessibilityLiveRegion="polite" style={{fontSize:17,lineHeight:25,color:'#193b36'}}>{accessText.info}</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
    <Action label={accessText.programme} fn={()=>publicPage('/academy/norge/'+course+'/'+locale+'.html')}/>
    <Action label={accessText.price} fn={()=>router.push({pathname:'/norge-kjop',params:{kurs:course,lang:locale}})}/>
   </View>
  </View>:receipt?<View style={[box,{gap:18,padding:24,alignItems:'flex-start'}]}>
   <Text style={{color:'#294f45',fontSize:17}}>{courseTitle}</Text>
   <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{color:'#15372f',fontSize:24,fontWeight:'800'}}>
    {({pl:'Zdany egzamin działu',nb:'Bestått trinnprøve',en:'Stage exam passed'})[locale]+' '+receipt.stage+' · '+receipt.score+' / '+receipt.total}
   </Text>
   <Pressable accessibilityRole="button" testID="norway-stage-next" disabled={busy} style={[box,{backgroundColor:'#F1CF8D',borderColor:'#F1CF8D'}]}
    onPress={()=>{setLastStage(null);setSuccess(false);setLoading(true);setRefresh(x=>x+1);moveTop()}}>
    <Text style={{fontWeight:'800',color:'#14283B',fontSize:17}}>{({pl:'Dalej',nb:'Neste',en:'Continue'})[locale]+' · '+(receipt.stage===8?examText.title:({pl:'Dział',nb:'Trinn',en:'Stage'})[locale]+' '+(receipt.stage+1))+' ›'}</Text>
   </Pressable>
  </View>:state&&libraryLesson&&!currentLessonLink?<StudyLibrary progress={progress} key={[user,course,locale].join('/')} course={course} lang={locale} start={libraryLesson} test={params.trening==='stage'||params.trening==='course'?params.trening:null} onTest={mode=>router.setParams({trening:mode??undefined,biblioteka:'1',spis:undefined})} onRead={reading.remember} activeLesson={activeLesson} onChooseLesson={chooseLesson} openContents={params.spis==='1'} onLesson={n=>{if(allowedLesson(n))router.setParams({lekcja:String(n),biblioteka:'1',spis:undefined,trening:undefined})}} assessedStage={state?.kind==='checkpoint'&&!state.caseForm&&['open','revise'].includes(state.status)?state.stage:undefined} finalUnlocked={state?.kind==='exam'} assessment={state?.kind==='exam'?(state.status==='passed'?'result':state.status==='pending'?'status':'exam'):'status'} onMove={moveTop} onExit={exitLibrary} book={book} failed={libraryFailed} onRetry={()=>setRefresh(x=>x+1)} coursePlanVisible={coursePlanVisible}/>:state&&<View style={{gap:14}}>
   <Text style={{fontSize:wide?22:18,fontWeight:'700',color:'#294f45'}}>{courseTitle}</Text>
   <Text style={{fontWeight:'700'}}>{state.stage?t.stage+' '+state.stage+' / 8 · ':''}{({lesson:t.lesson,checkpoint:state.caseForm?({pl:'Studium przypadku do oceny',nb:'Caseoppgave til vurdering',en:'Assessed case study'})[locale]:t.checkpoint,capstone:t.capstone,exam:t.exam} as Record<string,string>)[state.kind]} {state.number??''}{['lesson','capstone'].includes(state.kind)?' / 30':''}</Text>
   {!coursePlanVisible&&<Action label={({pl:'Spis 30 lekcji',nb:'Oversikt over 30 leksjoner',en:'Contents of all 30 lessons'})[locale]} fn={()=>change(()=>{router.setParams({biblioteka:'1',spis:'1',trening:undefined,lekcja:String(['lesson','capstone'].includes(state.kind)?state.number:1)});moveTop()})}/>}
   {activeLesson!==undefined&&<Action label={({pl:'Powtórka i ćwiczenia z tej lekcji',nb:'Repetisjon og øvelser for denne leksjonen',en:'Review and practise this lesson'})[locale]} disabled={busy} fn={()=>openPractice(activeLesson)}/>}
   {!!workplaceCourse(course)&&<FallPractice course={course} key={[user,locale,course].join('/')} locale={locale} initiallyOpen={params.praktyka==='1'}/>}
   {inLesson&&<Text accessibilityRole="header" style={{fontSize:wide?38:28,lineHeight:wide?46:35,fontWeight:'800',color:'#15372f'}}>{m.title}</Text>}
   {inLesson?<LessonWorkspace key={[course,state.number,locale].join('/')} course={course} lesson={state.number} locale={locale} material={lessonMaterial} cases={state.cases}
    initialWork={dirty||state.status==='revise'} coursePlanVisible={coursePlanVisible} onMove={()=>scroller.current?.scrollTo({y:0,animated:false})}>
   <Block label={t.feedback} value={state.feedback}/>
   {state.status==='pending'&&<Text style={{fontWeight:'700'}}>{t.pending} {({pl:'Możesz powtarzać odblokowane lekcje. Kolejne otworzą się po zaliczeniu.',nb:'Du kan repetere åpne leksjoner. Neste åpnes når du har bestått.',en:'You can review unlocked lessons. Further lessons open after passing.'})[locale]}</Text>}
   {writing&&<><Block label={t.exercise} value={m.exercise}/>{input('exercise',t.exercise,course===sja?5000:6000,false)}<Block label={t.homework} value={m.homework}/>{input('homework',t.homework,course===sja?5000:6000,false)}
    <Block value={state.question}/>{course===sja&&state.options?.length?choices('answer',lessonChoices(state.options,user||'',state.number)):<><Block value={state.options}/>{input('answer',t.answer,course===sja?2500:6000)}</>}</>}

    {fieldHelp}
    {inlineError}
    {writing&&<Action label={sendLesson} disabled={busy||!dirty||!!issue||(course===sja&&state.options?.length&&form.answer===undefined)} fn={()=>void save()}/>}
   </LessonWorkspace>:<>
   {state.kind==='exam'&&<View style={box}><Text accessibilityRole="header" style={{fontSize:27,fontWeight:'800',color:'#15372f'}}>{examText.title}</Text><Block value={examText.intro}/></View>}
   <Block value={m.title}/><Block label={t.goal} value={m.goal}/><Block value={m.body}/>
   {['lesson','capstone'].includes(state.kind)&&<LessonPhotos course={course} lesson={state.number} locale={locale}/>}
   {m.illustration?.svg&&<Image accessibilityLabel={m.illustration.alt} resizeMode="contain" style={{height:240,width:'100%'}} source={{uri:'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(m.illustration.svg)}}/>}
   <Block label={t.scenario} value={m.body?.startsWith((m.scenario??'')+'\n')?null:m.scenario}/>
   {(state.cases||[]).map((v:any,i:number)=><Block key={i} label={v.title} value={v.brief??v.description}/>)}
   <Block label={t.steps} value={m.steps}/><Block label={t.tips} value={m.tips}/><Block label={t.fact} value={m.curiosity}/><Block label={t.mistakes} value={m.commonMistakes}/><Block label={t.fields} value={m.fields}/>
   <Block label={t.feedback} value={state.feedback}/>
   {state.status==='pending'&&<Text style={{fontWeight:'700'}}>{t.pending} {({pl:'Możesz powtarzać odblokowane lekcje. Kolejne otworzą się po zaliczeniu.',nb:'Du kan repetere åpne leksjoner. Neste åpnes når du har bestått.',en:'You can review unlocked lessons. Further lessons open after passing.'})[locale]}</Text>}
   {state.kind==='checkpoint'&&<>
    {!!stageRetry&&<Text accessibilityRole="alert" style={{fontWeight:'700',color:'#802523'}}>{({pl:'Egzamin niezaliczony. Popraw odpowiedzi i wyślij je ponownie.',nb:'Prøven er ikke bestått. Rett svarene og lever på nytt.',en:'Exam not passed. Review your answers and resubmit.'})[locale]}</Text>}
    {!!(stageRetry||state.stageResult)&&<Text accessibilityLiveRegion="polite" style={{fontWeight:'700'}}>{t.feedbackScore} {(stageRetry||state.stageResult).score} / {(stageRetry||state.stageResult).total}</Text>}
    {writing&&state.stageQuestions?.length>0&&<><Text>{({pl:'Odpowiedz na pytania sytuacyjne z tego działu i powtórek. Zapisz swoje uzasadnienie. Komplet poprawnych decyzji otwiera kolejny dział lub egzamin końcowy.',nb:'Svar på situasjonsoppgavene fra dette trinnet og repetisjonen. Begrunn valget skriftlig. Riktige svar åpner neste trinn eller sluttprøven.',en:'Answer the stage and revision scenarios, then explain your decision in writing. All correct choices unlock the next stage or final exam.'})[locale]}</Text>
     {state.stageQuestions.map((q:{id:string;question:string;sourceStage?:number;options:{id:string;text:string}[]},i:number)=><View key={q.id} style={{gap:6}}><Block label={String(i+1)+(q.sourceStage&&q.sourceStage<state.stage?' · '+({pl:'Powtórka z działu',nb:'Repetisjon fra trinn',en:'Review from stage'})[locale]+' '+q.sourceStage:'')} value={q.question}/>{choices('stage-'+q.id,q.options)}<Block value={stageRetry?.feedback.find(f=>f.id===q.id)?.why}/></View>)}</>}
   </>}
   {writing&&state.kind==='checkpoint'&&<><Block label={t.task} value={m.task}/>{/rysuj|schemat|tabel|skiss|tegn|tabell|diagram|draw|sketch|table\b/i.test(m.task||'')&&<Text>{recordCopy[locale].alt}</Text>}{input('answer',t.answer,course===sja?10000:6000)}</>}
   {writing&&state.caseForm&&<><Block label={state.caseForm.scenario.title} value={state.caseForm.scenario.description}/>{state.caseForm.fields.map((f:string,i:number)=>input('section-'+i,f,3000))}{Array.from({length:6},(_,i)=>input('risk-'+i,t.risk+' '+(i+1),3000))}<Text>{t.decision}</Text>{choices('decision',[{id:'hold',text:t.hold},{id:'start',text:t.go}])}</>}
   {state.kind==='capstone'&&m.studyChecks?.length>0&&<WorkplaceDecisions key={[course,state.number,locale].join('/')} checks={m.studyChecks} locale={locale}/>}
   {writing&&state.kind==='capstone'&&<>{planKeys.map((k,i)=>input(k,t.plan[i],650))}{Array.from({length:rows},(_,i)=><View key={i} style={{gap:8}}><Text style={{fontWeight:'800'}}>{t.risk} {i+1}</Text>{riskKeys.map((k,j)=>input(i+'-'+k,t.row[j],650,true,t.risk+' '+(i+1)+' · '+t.row[j]))}</View>)}
    {rows<12&&<Action label={t.add} disabled={busy} fn={()=>{if(!lock.current)persist(draftForm.current,rows+1)}}/>}
    {rows>5&&<Action label={t.remove} disabled={busy} fn={()=>{if(!lock.current)persist(Object.fromEntries(Object.entries(draftForm.current).filter(([k])=>!k.startsWith((rows-1)+'-'))),rows-1)}}/>}
    <Text>{t.decision}</Text>{choices('decision',[{id:'hold',text:t.hold},{id:'start',text:t.go}])}</>}
   {writing&&state.kind==='exam'&&<Text accessibilityLiveRegion="polite" style={{fontWeight:'700'}}>{examText.progress} {answeredExamQuestions} / {examQuestions.length}</Text>}
   {writing&&state.kind==='exam'&&state.questions.map((q:any,i:number)=><View key={q.id} style={{gap:8}}><Block label={String(i+1)} value={q.question}/>{q.options?choices(q.id,q.options):input(q.id,t.answer,4000)}</View>)}
   {writing&&stageQuestions.length>0&&<Text accessibilityLiveRegion="polite">{({pl:'Zaznaczone odpowiedzi',nb:'Besvarte spørsmål',en:'Questions answered'})[locale]} {answeredStageQuestions} / {stageQuestions.length}</Text>}
   {writing&&stageQuestions.length>0&&incompleteStage&&<View accessibilityLiveRegion="polite" style={{gap:4}}>
    {!!missingStageQuestions.length&&<Text>{missingCopy.questions} {missingStageQuestions.join(', ')}</Text>}
    {Array.from((form.answer||'').trim()).length<stageMinimum&&<Text>{missingCopy.reason} · {t.minimum} {stageMinimum}</Text>}
   </View>}
   {fieldHelp}
   {needsDecision&&!issue&&<Text accessibilityLiveRegion="polite" style={{color:'#802523'}}>{t.decide}</Text>}
   {inlineError}
   {writing&&<Action label={state.kind==='exam'?examText.finish:state.kind==='checkpoint'&&state.stageQuestions?.length?({pl:'Zakończ egzamin działu',nb:'Fullfør trinnprøven',en:'Finish stage exam'})[locale]:t.send} disabled={busy||!dirty||!!issue||needsDecision||incompleteStage||incompleteExam} fn={()=>void save()}/>}
   {writing&&incompleteExam&&<Text>{examText.remaining}</Text>}
   {state.kind==='exam'&&['passed','failed'].includes(state.status)&&<View accessibilityLiveRegion="polite" style={[box,{gap:8}]}>
    <Text accessibilityRole="header" style={{fontSize:24,fontWeight:'800'}}>{examText.result}</Text>
    <Text style={{fontSize:26,fontWeight:'800',color:state.status==='passed'?'#175b3b':'#802523'}}>{state.score} / {state.total} · {new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(state.score/state.total*100)}%</Text>
    <Block value={state.status==='passed'?examText.passed:examText.failed}/>
   </View>}
   {state.review?.length>0&&<><Action label={showExamReview?examText.hide:examText.review} fn={()=>setShowExamReview(v=>!v)}/>
    {showExamReview&&state.review.map((item:{id:string;question:string;passed:boolean;selected:string;correct:string;explanation:string},i:number)=><View key={item.id} style={[box,{gap:7}]}>
     <Block label={String(i+1)+' · '+(item.passed?examText.right:examText.wrong)} value={item.question}/>
     <Block label={examText.selected} value={item.selected}/>{!item.passed&&<Block label={examText.correct} value={item.correct}/>}
     <Block value={item.explanation}/>
    </View>)}</>}
   {state.status==='passed'&&<><Action label={recordCopy[locale].button} disabled={busy} fn={()=>void downloadResult()}/></>}
   {state.kind!=='exam'&&typeof state.score==='number'&&state.total>0&&<Text>{t.feedbackScore} {state.score}/{state.total}</Text>}
   {state.kind==='exam'&&['ready','failed'].includes(state.status)&&<Action label={t.ready} disabled={busy} fn={()=>void save(true)}/>}
   </>}
   <Action label={rememberedLesson?({pl:'Kontynuuj czytanie',nb:'Fortsett å lese',en:'Continue reading'})[locale]+' · '+t.lesson+' '+rememberedLesson+' / 30':libraryLabel(locale)} fn={()=>change(()=>{router.setParams({biblioteka:'1',trening:undefined,lekcja:String(rememberedLesson??(['lesson','capstone'].includes(state.kind)?state.number:1))});moveTop()})}/>
  </View>}
  {!!user&&!loading&&<Action label={t.refresh} disabled={busy} fn={()=>change(()=>setRefresh(x=>x+1))}/>}
 </View></ScrollView></View></PracticeAccount>;
}
