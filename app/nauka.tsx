import {LessonHelp} from '../src/support/links';
import React,{useEffect,useState} from 'react';
import {ScrollView,View,Text,TextInput,Pressable,ActivityIndicator,Platform,useWindowDimensions} from 'react-native';
import {Link,useLocalSearchParams,useRouter} from 'expo-router';
import {supabase} from '../src/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {CourseNotes,courseNotesAdapter} from '../src/courseNotes.mjs';
import CourseNoteStatus from '../src/CourseNoteStatus';
// @ts-ignore — jednolita, testowana nawigacja starych i nowych odnośników.
import {courseDestination} from '../src/accounting/course-entry.js';
import KeyboardLesson,{type KeyboardShortcut} from '../src/KeyboardLesson';
import ConstructionLesson,{type ConstructionMaterial} from '../src/ConstructionLesson';
import CaseLesson,{type LearningCase} from '../src/CaseLesson';
import GuidedDialogue from '../src/GuidedDialogue';
import LessonClarification from '../src/LessonClarification';
import CarpentryPracticeLab,{CarpentryCalculatorDirectory,hasCarpentryLab} from '../src/CarpentryPracticeLab';
import CourseIntro from '../src/CourseIntro';
import ExcelFirstDayPractice from '../src/ExcelFirstDayPractice';
import {ExcelAcademyLibrary} from '../src/ExcelAcademyLibrary';
import ExcelMasterGuide from '../src/ExcelMasterGuide';
import ExcelVisualPractices from '../src/ExcelVisualPractices';
import CourseIntroPhoto from '../src/CourseIntroPhoto';
import CourseStudyPlan,{type StudyProject} from '../src/CourseStudyPlan';
import ConceptAtlas from '../src/ConceptAtlas';
import EcoAtlas from '../src/EcoAtlas';
import FinalExam from '../src/FinalExam';
import LessonPhotographs from '../src/LessonPhotographs';
import LessonProcessClip,{type ProcessClip} from '../src/LessonProcessClip';
import {isCurrentLessonAttempt} from '../src/learning/lesson-attempts';
import LessonIllustratedSections,{type LearningSection,type LessonVisual} from '../src/LessonIllustratedSections';
import PastryHomework from '../src/PastryHomework';
import NorwegianWordBridge,{type NorwegianBridgeData} from '../src/NorwegianWordBridge';
import NorwegianNotebook from '../src/NorwegianNotebook';
import CourseLessonExtras from '../src/CourseLessonExtras';
import LessonExperiment,{type Experiment} from '../src/LessonExperiment';
import AdversarialLessonTest,{type RedTeamQuiz} from '../src/AdversarialLessonTest';
import SoftwareOrientation,{hasSoftwareOrientation} from '../src/SoftwareOrientation';
import AutoCADPracticeFiles from '../src/AutoCADPracticeFiles';
import AutoCADLessonMethod from '../src/AutoCADLessonMethod';
import AutoCADReferenceGuide from '../src/AutoCADReferenceGuide';
import CadWorkspace from '../src/CadWorkspace';
import SoftwareMenuLab,{hasSoftwareMenuLab} from '../src/SoftwareMenuLab';
import CampaignWorkshop,{hasCampaignLab} from '../src/CampaignWorkshop';
import {isLogisticsCourse,LogisticsAtlas,LogisticsWorkshop} from '../src/LogisticsWorkshop';
type Lesson={
 lesson_no:number,title_pl:string,updated_at?:string,
 material:{process_clip?:ProcessClip,photos_count?:number,experiment?:Experiment,section?:number,stage_name?:string,stage_count?:number,lesson_kind?:string,study_project?:StudyProject,practice?:{diagram?:string[],visual?:LessonVisual},raw?:string[],curiosity?:string,sections?:LearningSection[],illustration?:string,construction?:ConstructionMaterial,learning?:LearningCase,shortcuts?:KeyboardShortcut[],quickTips?:string[],exercise?:string,homework?:{title?:string,instructions:string,self_check?:string,review_status?:string},anielka?:{mission?:string,starter?:string,rubric?:string[],pitfalls?:string[]},lesson_tips?:string[],language_bridge?:NorwegianBridgeData,redteam_quiz?:RedTeamQuiz,editorial_status?:string}
};
type NoteState=Record<string,string>;
type AttemptMode='case'|'construction'|'keyboard'|'carpentry'|'stage';
type Checks=Partial<Record<AttemptMode,boolean>>;
const ink='#14263B',secondary='#53677D',line='#DCE4ED';
const cadWorkshopLessons=new Set([0,4,5,6,9,10,11,12,13,15,16,17,18,19,20,22,23,24,26,27,28,29]);
export default function Learning(){
 const {course,lesson:lessonParam,review:reviewParam}=useLocalSearchParams<{course?:string;lesson?:string;review?:string}>(),slug=typeof course==='string'?course:'',router=useRouter();
 const {width:screenWidth}=useWindowDimensions(),mobile=screenWidth<640;
 const desktop=Platform.OS==='web'&&screenWidth>=1024;
 const scrollRef=React.useRef<React.ComponentRef<typeof ScrollView>>(null),exerciseYRef=React.useRef(0),stageYRef=React.useRef(0),carpentryYRef=React.useRef(0),workshopYRef=React.useRef(0),coachYRef=React.useRef(0);
 const pendingWorkshopRef=React.useRef(false);
 const pendingExcelHomeworkRef=React.useRef(false);
 function scrollToTop(){
  scrollRef.current?.scrollTo({y:0,animated:false});
  if(Platform.OS==='web'&&typeof window!=='undefined')window.scrollTo(0,0);
 }
 function focusAnielka(){
  setCoachOpen(true);
  if(Platform.OS==='web'&&typeof document!=='undefined'){
   const panel=document.querySelector('[data-testid="anielka-ai-practice"]');
   if(panel){panel.scrollIntoView?.({behavior:'smooth',block:'start'});return;}
  }
  scrollRef.current?.scrollTo({y:Math.max(0,coachYRef.current-16),animated:true});
 }
 function returnToExercise(){
  setMsg(requirementMessage);
  const stagePending=missingRequirements[0]?.key==='stage';
  if(stagePending&&Platform.OS==='web'){
   const stage=document.querySelector('[data-testid="course-stage-checkpoint"], [data-testid="ai-stage-checkpoint"]');
   if(stage){stage.scrollIntoView({block:'start'});return;}
  }
  const y=Math.max(0,(stagePending?stageYRef.current:exerciseYRef.current)-24);
  scrollRef.current?.scrollTo({y,animated:true});
  if(Platform.OS==='web'&&typeof window!=='undefined'&&y===0)window.scrollTo(0,0);
 }
 function scrollToExcelGrid():boolean{
  if(slug!=='excel-skroty'||Platform.OS!=='web'||typeof document==='undefined')return false;
  // The button must land on the actual spreadsheet, not the shortcut quiz above it.
  const grid=document.querySelector('[data-testid="excel-workspace"]');
  if(!grid)return false;
  grid.scrollIntoView?.({behavior:'smooth',block:'start'});
  return true;
 }
 function scrollToExcelHomework():boolean{
  if(slug!=='excel-skroty'||Platform.OS!=='web'||typeof document==='undefined')return false;
  const block=document.querySelector('[data-testid="excel-real-homework-'+module+'"]');
  if(!block)return false;
  const control=block.querySelector('[data-testid="excel-homework-toggle"]');
  // React Native Web may omit aria-expanded on a Pressable despite its internal state.
  // Fall back to the visible label; do not close homework already expanded.
  const expanded=control?.getAttribute('aria-expanded')==='true'||control?.textContent?.includes('Zwiń zadanie');
  if(control instanceof HTMLElement&&!expanded)control.click();
  block.scrollIntoView?.({behavior:'smooth',block:'start'});
  return true;
 }
 function openExcelHomework(){
  if(slug!=='excel-skroty')return;
  if(index===0&&!introRead){pendingExcelHomeworkRef.current=true;setIntroRead(true);return;}
  if(!scrollToExcelHomework()){pendingExcelHomeworkRef.current=true;setIntroRead(true);}
 }
 function openWorkshop(){
  if(!introRead){pendingWorkshopRef.current=true;setIntroRead(true);return;}
  if(scrollToExcelGrid())return;
  scrollRef.current?.scrollTo({y:Math.max(0,workshopYRef.current-18),animated:true});
 }
 function openCarpentry(){scrollRef.current?.scrollTo({y:Math.max(0,carpentryYRef.current-18),animated:true});}
 const [introRead,setIntroRead]=useState(false);
 const [reviewMode,setReviewMode]=useState(reviewParam==='1');
 const [coachOpen,setCoachOpen]=useState(false);
 useEffect(()=>{setIntroRead(false);pendingWorkshopRef.current=false;},[slug]);
 useEffect(()=>{
  if(pendingWorkshopRef.current&&introRead&&scrollToExcelGrid())pendingWorkshopRef.current=false;
 },[introRead,slug]);
 useEffect(()=>{setReviewMode(reviewParam==='1');},[slug,reviewParam]);
 const [checks,setChecks]=useState<Record<number,Checks>>({});
 const [refreshedQuestion,setRefreshedQuestion]=useState<Lesson|null>(null);
 const [items,setItems]=useState<Lesson[]>([]),[done,setDone]=useState<number[]>([]),
 [notes,setNotes]=useState<NoteState>({}),[module,setModule]=useState(0),
 [userId,setUserId]=useState(''),[error,setError]=useState(''),[msg,setMsg]=useState(''),
 [busy,setBusy]=useState(true),[reload,setReload]=useState(0),[showProgram,setShowProgram]=useState(false),[saving,setSaving]=useState(false),[courseInfo,setCourseInfo]=useState({slug:'',title:'',description:''}),[review,setReview]=useState<Record<string,{correct:number,incorrect:number}>>({});
 const noteStore=React.useRef<CourseNotes|null>(null);
 const finishLock=React.useRef(false);
 const [noteStatus,setNoteStatus]=useState<any>(null);
 const noteSaving=!!noteStatus?.saving;
 useEffect(()=>{setCoachOpen(slug==='ai-bez-tajemnic');},[slug,module]);
 useEffect(()=>{
  if(slug==='excel-skroty'&&pendingExcelHomeworkRef.current&&introRead&&scrollToExcelHomework())
   pendingExcelHomeworkRef.current=false;
 },[slug,module,introRead,items.length]);
 React.useLayoutEffect(()=>{
  if(Platform.OS==='web'){
   scrollToTop();
   return;
  }
  const afterLayout=setTimeout(scrollToTop,100);
  return ()=>clearTimeout(afterLayout);
 },[slug,module,items.length]);

 useEffect(()=>{let active=true;(async()=>{
  noteStore.current?.dispose();noteStore.current=null;
  finishLock.current=false;setSaving(false);
  setNotes({});setNoteStatus(null);
  setBusy(true);setError('');setItems([]);setDone([]);setChecks({});setMsg('');setShowProgram(false);
  try{
   if(!slug)throw new Error('Wybierz kurs z listy.');
   if(slug==='ksiegowosc-od-podstaw'){router.replace(courseDestination(slug,lessonParam));return;}
   // A transient auth/network failure must not be treated as a sign-out.
   // The paid lesson stays mounted; only a confirmed missing session requires login.
   const {data:sessionResult,error:sessionError}=await supabase.auth.getSession();
   if(sessionError)throw new Error('Nie udało się sprawdzić sesji. Spróbuj ponownie — nie wylogowaliśmy Cię.');
   if(!sessionResult.session?.user){
    router.replace({pathname:'/konto',params:{course:slug,next:'kup'}});return;
   }
   const {data:{user:u},error:ue}=await supabase.auth.getUser();
   if(ue)throw new Error('Nie udało się potwierdzić sesji. Spróbuj ponownie — Twoja nauka i konto pozostają zapisane.');
   if(!u){router.replace({pathname:'/konto',params:{course:slug,next:'kup'}});return;}
   const {data:en,error:ee}=await supabase.from('ta_enrollments').select('id').eq('user_id',u.id).eq('course_slug',slug).eq('status','active').gt('expires_at',new Date().toISOString()).limit(1);
   if(ee)throw ee;
   if(!en?.length)throw new Error('Nie masz obecnie dostępu do tego kursu. Wróć do swoich kursów.');
   const [lessons,draft,progress,details,attempts]=await Promise.all([
    supabase.from('ta_lessons').select('lesson_no,title_pl,material,updated_at').eq('course_slug',slug).order('lesson_no',{ascending:true}),
    supabase.from('ta_drafts').select('last_module,notes,updated_at').eq('user_id',u.id).eq('course_slug',slug).maybeSingle(),
    supabase.from('ta_learning_progress').select('lesson_no').eq('user_id',u.id).eq('course_slug',slug),
    supabase.from('ta_courses').select('title_pl,description_pl').eq('slug',slug).maybeSingle(),
    supabase.from('ta_learning_attempts').select('lesson_no,mode,correct,created_at').eq('user_id',u.id).eq('course_slug',slug)
   ]);
   if(lessons.error||draft.error||progress.error||details.error||attempts.error)throw lessons.error||draft.error||progress.error||details.error||attempts.error;
   const all=(lessons.data||[]) as Lesson[],completed=(progress.data||[]).map(v=>v.lesson_no);
   const store=new CourseNotes({userId:u.id,slug,storage:AsyncStorage,adapter:courseNotesAdapter(supabase,u.id,slug),onChange:(state:any)=>{
    if(active){setNotes(state.notes);setNoteStatus(state);}
   }});
   await store.initialize(draft.data);
   if(!active){store.dispose();return;}
   noteStore.current=store;
   if(active){
    setUserId(u.id);setItems(all);setDone(completed);setCourseInfo({slug,title:details.data?.title_pl||slug,description:details.data?.description_pl||''});
    const passed:Record<number,Checks>={};
    const perLesson:Record<string,{correct:number,incorrect:number}>={};
    const lessonsByNumber=new Map(all.map(item=>[item.lesson_no,item]));
    for(const attempt of attempts.data||[]){
     const k=String(attempt.lesson_no);if(!perLesson[k])perLesson[k]={correct:0,incorrect:0};
     if(attempt.correct){
      perLesson[k].correct++;
      if(isCurrentLessonAttempt(attempt,lessonsByNumber.get(attempt.lesson_no))&&['case','construction','keyboard','carpentry','stage'].includes(attempt.mode)){
       const mode=attempt.mode as AttemptMode;
       passed[attempt.lesson_no]={...passed[attempt.lesson_no],[mode]:true};
      }
     }else perLesson[k].incorrect++;
    }
    setReview(perLesson);setChecks(passed);
    const next=all.find(v=>!completed.includes(v.lesson_no))?.lesson_no??all.at(-1)?.lesson_no??0;
    const requested=Number(lessonParam)-1;
    setModule(all.some(v=>v.lesson_no===requested)&&(requested<=next||completed.includes(requested))?requested:next);
   }
  }catch(e:any){if(active)setError(e?.message||'Nie udało się otworzyć kursu.');}
  finally{if(active)setBusy(false);}
 })();return()=>{active=false;noteStore.current?.dispose();noteStore.current=null;};},[slug,reload]);
 useEffect(()=>{
  if(!userId)return;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_OUT'){
    noteStore.current?.dispose();noteStore.current=null;setNotes({});setItems([]);
    router.replace({pathname:'/konto',params:{course:slug,next:'kup'}});
   }else if((event==='SIGNED_IN'||event==='TOKEN_REFRESHED')&&session?.user&&session.user.id!==userId){
    noteStore.current?.dispose();noteStore.current=null;setNotes({});setItems([]);setReload(value=>value+1);
   }
  });
  return()=>subscription.unsubscribe();
 },[userId,slug]);
 const study=items[0]?.material.study_project;
 const lesson=items.find(x=>x.lesson_no===module),index=items.findIndex(x=>x.lesson_no===module);
 const learning=lesson?.material.learning;
 const sections=lesson?.material.sections??[];
 const curiosity=lesson?.material.curiosity?.replace(/^Warto wiedzieć przy temacie „[^”]{1,240}”:\s*/u,'').trim();
 // Keep distinct side notes and text that would only be revealed after the exercise.
 const curiosityInExplanation=slug!=='autocad-skroty'&&!!curiosity&&sections.some(section=>
  !!section?.heading&&!section.heading.includes('Sprawdź wynik po wykonaniu')&&section.text?.trim()===curiosity);

 const completed=items.filter(x=>done.includes(x.lesson_no)).length;
 const progress=items.length?Math.round(completed/items.length*100):0;
 const next=index>=0?items[index+1]?.lesson_no:undefined,previous=index>0?items[index-1]?.lesson_no:undefined;
 async function recordAttempt(mode:AttemptMode,answerIndex:number,_localCorrect:boolean,activeCombo?:string,selectedCombo?:string,numericAnswer?:string):Promise<boolean>{
  if(!userId)return false;
  try{
   const {data,error:e}=await supabase.functions.invoke<{ok?:boolean;correct?:boolean;stale?:boolean;error?:string}>('ta-lesson-guide',{
    body:{action:'attempt',course_slug:slug,lesson_no:module,mode,selected_index:answerIndex,lesson_revision:lesson?.updated_at,
     ...(mode==='keyboard'?{active_combo:activeCombo,selected_combo:selectedCombo}:{}),
     ...(mode==='carpentry'?{numeric_answer:numericAnswer}:{})}
   });
   if(!e&&data?.stale&&lesson){
    const refreshed=await supabase.from('ta_lessons').select('lesson_no,title_pl,material,updated_at')
     .eq('course_slug',slug).eq('lesson_no',module).single();
    if(refreshed.error||!refreshed.data)throw new Error('Nie udało się wczytać nowej wersji pytania.');
    const current=refreshed.data as Lesson;
    setItems(list=>list.map(item=>item===lesson?current:item));
    setChecks(currentChecks=>({...currentChecks,[module]:{}}));
    setRefreshedQuestion(current);
    return false;
   }
   if(e||!data?.ok)throw new Error(data?.error||e?.message||'Brak odpowiedzi serwera');
   if(refreshedQuestion===lesson)setRefreshedQuestion(null);
   const correct=!!data.correct;
   if(correct)markPassed(module,mode);
   setReview(v=>{
    const k=String(module),t=v[k]||{correct:0,incorrect:0};
    return {...v,[k]:{correct:t.correct+(correct?1:0),incorrect:t.incorrect+(correct?0:1)}};
   });
   return correct;
  }catch(e:any){
   setMsg('Nie udało się teraz potwierdzić odpowiedzi. Kliknij ją ponownie. '+String(e?.message||'').slice(0,100));
   return false;
  }
 }
 function markPassed(number:number,mode:keyof Checks){
  setChecks(current=>({...current,[number]:{...current[number],[mode]:true}}));
 }
 const firstPending=items.find(v=>!done.includes(v.lesson_no));
 const unlockedNo=firstPending?.lesson_no??Infinity;
 const canVisit=(number:number)=>number<=unlockedNo||done.includes(number);
 function startFromBeginning(){
  if(saving||noteSaving||!items.length)return;
  setReviewMode(true);setIntroRead(false);setCoachOpen(false);setShowProgram(false);
  setMsg('Powtórka od pierwszej lekcji. Zapisany postęp i otrzymany dyplom pozostają bez zmian.');
  setModule(items[0].lesson_no);
  router.setParams({lesson:String(items[0].lesson_no+1),review:'1'});
  scrollToTop();
 }
 function openModule(number:number){
  setModule(number);router.setParams({lesson:String(number+1)});scrollToTop();
 }
 function changeModule(number:number){
  if(saving||noteSaving||!items.some(v=>v.lesson_no===number)||!canVisit(number))return;
  setMsg('');openModule(number);
 }
 const passed=checks[module]||{};
 const objective=lesson?.material?.construction?'construction':lesson?.material?.learning?'case':undefined;
 const carpentry=slug==='ciesla-przygotowanie-czeladnicze'&&hasCarpentryLab(module);
 const stageRequired=lesson?.material?.lesson_kind==='stage_checkpoint';
 const passedCount=(objective&&passed[objective]?1:0)+(lesson?.material?.shortcuts?.length&&passed.keyboard?1:0)+(carpentry&&passed.carpentry?1:0);
 const requirements=[
  ...(objective?[{key:objective,label:objective==='construction'?'Zadanie z rysunku lub obliczeń':'Pytanie do przeczytanej lekcji',passed:!!passed[objective]}]:[]),
  ...(lesson?.material?.shortcuts?.length?[{key:'keyboard',label:'Pytanie o skrót: wybierz skrót, potem odpowiedź',passed:!!passed.keyboard}]:[]),
  ...(carpentry?[{key:'carpentry',label:'Ćwiczenie praktyczne z ciesielstwa',passed:!!passed.carpentry}]:[]),
  ...(stageRequired?[{key:'stage',label:'Obowiązkowy sprawdzian etapu z czterema odpowiedziami',passed:!!passed.stage}]:[])
 ];
 const missingRequirements=requirements.filter(item=>!item.passed);
 const requirementMessage='Aby przejść dalej, dokończ: '+missingRequirements.map(item=>item.label.toLocaleLowerCase('pl')).join('; ')+'.';
 const canFinish=done.includes(module)||(
   (!objective||passed[objective])&&
   (!lesson?.material?.shortcuts?.length||passed.keyboard)&&
   (!carpentry||passed.carpentry)&&
   (!stageRequired||passed.stage)
 );
 function changeNote(value:string){noteStore.current?.change(module,value);}
 async function persistDraft(target:number){
  const store=noteStore.current;
  if(!userId||!store||store.userId!==userId||store.slug!==slug)throw new Error('Brak sesji ucznia');
  await store.save(target);
 }
 async function finishLesson(){
  const notebook=noteStore.current;
  if(finishLock.current||saving||!notebook||notebook.saving||!userId||!lesson)return;
  if(!canFinish){setMsg(requirementMessage);return;}
  finishLock.current=true;setSaving(true);setMsg('');
  try{
   if(!done.includes(module)){
    // Server verifies objective attempts and chronological ordering.
    const {data:result,error:pe}=await supabase.functions.invoke<{ok?:boolean;completed?:boolean;stale?:boolean;error?:string}>('ta-lesson-guide',{
      body:{action:'complete',course_slug:slug,lesson_no:module,lesson_revision:lesson.updated_at,require_carpentry:carpentry}
    });
    if(noteStore.current!==notebook)return;
    let completionCode=result?.error;
    if(pe?.context?.json){
      try{completionCode=(await pe.context.json()).error;}catch{}
    }
    if(completionCode==='exercise_required'){
      setReload(value=>value+1);
      return;
    }
    if(result?.stale){
      const refreshed=await supabase.from('ta_lessons').select('lesson_no,title_pl,material,updated_at')
       .eq('course_slug',slug).eq('lesson_no',module).single();
      if(noteStore.current!==notebook)return;
      if(refreshed.error||!refreshed.data)throw new Error('Nie udało się wczytać bieżącej wersji zadania. Spróbuj ponownie.');
      const current=refreshed.data as Lesson;
      setItems(list=>list.map(item=>item.lesson_no===module?current:item));
      setChecks(currentChecks=>({...currentChecks,[module]:{}}));
      setRefreshedQuestion(current);
      setMsg('Przeczytaj aktualne zadanie i potwierdź odpowiedź. Zapisane notatki pozostają dostępne.');
      return;
    }
    if(pe||!result?.completed){
      const msg=completionCode==='previous_lessons_required'?'Najpierw ukończ poprzednie lekcje.':
       'Nie udało się potwierdzić zaliczenia na serwerze. Spróbuj ponownie.';
      throw new Error(msg);
    }
    setDone(prev=>prev.includes(module)?prev:[...prev,module]);
   }
   const target=done.includes(module)&&firstPending&&(next===undefined||!canVisit(next))?unlockedNo:next??module;
   try{await persistDraft(target);}
   catch{if(noteStore.current===notebook)setMsg('Lekcja ukończona. Zapis notatki nie powiódł się. Pozostajesz w tej lekcji — ponów zapis zadania albo przycisk Dalej.');return;}
   if(noteStore.current!==notebook)return;
   if(noteStore.current?.state.dirty){setMsg('Zapisano wysłaną wersję. Masz nowszy szkic — zapisz go przed przejściem dalej.');return;}
   if(target!==module){openModule(target);setMsg(prev=>prev||'Otworzono następną lekcję.');}
   else if(reviewMode){setReviewMode(false);router.setParams({review:'0'});setMsg('Powtórka ukończona. Możesz wrócić do dowolnej lekcji lub zobaczyć dyplom.');scrollToTop();}
   else {setMsg('Wszystkie lekcje ukończone. Egzamin jest poniżej ostatniej lekcji.');scrollToTop();}
  }catch(e:any){if(noteStore.current===notebook)setMsg('Postęp nie został zapisany: '+(e?.message||'błąd sieci')+'. Spróbuj jeszcze raz.');}
  finally{if(noteStore.current===notebook){finishLock.current=false;setSaving(false);}}
 }
 function lessonNavigation(position:'top'|'bottom'){
  const hasNext=next!==undefined&&canVisit(next);
  return <View testID={'lesson-nav-'+position} style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginVertical:10}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Poprzednia lekcja" disabled={saving||noteSaving||previous===undefined}
    onPress={()=>{if(previous!==undefined)changeModule(previous);}} style={{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderRadius:9,backgroundColor:'#EFF3F8',opacity:previous===undefined?0.48:1}}>
    <Text style={{color:ink,fontWeight:'800'}}>← Poprzednia lekcja</Text>
   </Pressable>
   {firstPending&&module!==unlockedNo&&<Pressable accessibilityRole="button" disabled={saving} onPress={()=>changeModule(unlockedNo)}
    style={{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderRadius:9,backgroundColor:'#EFF3F8'}}>
    <Text style={{color:ink,fontWeight:'800'}}>Wróć do miejsca nauki</Text>
   </Pressable>}
   {hasNext&&<Pressable accessibilityRole="button" accessibilityLabel="Następna dostępna lekcja" disabled={saving} onPress={()=>changeModule(next)}
    style={{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderRadius:9,backgroundColor:'#EFF3F8'}}>
    <Text style={{color:ink,fontWeight:'800'}}>Następna lekcja →</Text>
   </Pressable>}
  </View>;
 }
 return <View style={{flex:1,backgroundColor:'#F7F9FC'}}>
  <View style={{flex:1,flexDirection:'row',width:'100%',maxWidth:1920,alignSelf:'center'}}>
   {desktop&&items.length>0&&<ScrollView testID="desktop-course-sidebar" style={{width:screenWidth>=1280?300:252,flexGrow:0,flexShrink:0,backgroundColor:'#102B42',borderRightColor:'#253F56',borderRightWidth:1}} contentContainerStyle={{padding:16,gap:6}}>
    <Text accessibilityRole="header" style={{fontSize:20,fontWeight:'900',color:'#FFFFFF'}}>Plan kursu</Text>
    <Text style={{fontSize:14,color:'#D0DBE6',marginBottom:10}}>{courseInfo.title}</Text>
    {items.map((item,i)=>{
     const current=item.lesson_no===module,locked=!canVisit(item.lesson_no);
     return <Pressable key={item.lesson_no} accessibilityRole="button" accessibilityState={{selected:current,disabled:locked||saving}}
      disabled={saving||noteSaving||locked} onPress={()=>changeModule(item.lesson_no)}
      style={{minHeight:44,justifyContent:'center',padding:10,borderRadius:8,backgroundColor:current?'#F1CF8D':'#193950'}}>
      <Text style={{fontSize:13,lineHeight:19,color:current?'#14283B':locked?'#C4D0DA':'#FFFFFF',fontWeight:current?'800':'500'}}>{done.includes(item.lesson_no)?'✓ ':locked?'🔒 ':''}{i+1}. {item.title_pl}</Text>
     </Pressable>;
    })}
   </ScrollView>}
   <ScrollView ref={scrollRef} testID="course-main-content" style={{flex:1,minWidth:0}} contentContainerStyle={{paddingHorizontal:mobile?12:24,paddingTop:mobile?15:24,paddingBottom:90}}>
  <Pressable onPress={()=>router.push('/moje-kursy')} accessibilityRole="button"><Text style={{color:'#2C587B',fontWeight:'800'}}>← Moje kursy</Text></Pressable>
  <Text style={{fontSize:mobile?24:31,fontWeight:'900',color:ink,marginTop:12,marginBottom:9}}>{!busy&&courseInfo.slug===slug&&index===0?courseInfo.title:'Moja nauka'}</Text>
  {busy&&<ActivityIndicator size="large"/>}
  {!!error&&<View style={{backgroundColor:'#fff2e8',padding:17,borderRadius:12,gap:12,marginVertical:10}}>
   <Text accessibilityRole="alert" style={{color:'#934330',fontSize:15,lineHeight:23}}>{error}</Text>
   <Pressable accessibilityRole="button" onPress={()=>setReload(v=>v+1)}
    style={{minHeight:45,justifyContent:'center',alignItems:'center',backgroundColor:'#14263B',borderRadius:11,paddingHorizontal:13}}>
    <Text style={{color:'white',fontWeight:'900'}}>Spróbuj ponownie — bez wylogowania</Text>
   </Pressable>
  </View>}
  {!!items.length&&<>
   {!busy&&courseInfo.slug===slug&&index===0&&slug!=='autocad-skroty'&&slug!=='excel-skroty'&&<CourseIntroPhoto key={slug} slug={slug} title={courseInfo.title}/>}
   <View style={{backgroundColor:'#EFF3F8',padding:mobile?12:16,borderRadius:14,marginTop:10,marginBottom:10}}>
    <View style={{flexDirection:'row',justifyContent:'space-between',gap:10,alignItems:'center'}}>
     <Text style={{color:ink,fontWeight:'900',fontSize:14}}>{reviewMode?'Powtórka kursu · lekcja '+(index+1)+'/'+items.length:'Postęp · '+completed+'/'+items.length+' lekcji'}</Text>
     <Text style={{fontSize:reviewMode?12:17,fontWeight:'900',color:ink}}>{reviewMode?'Dyplom zachowany':progress+'%'}</Text>
    </View>
    {!reviewMode&&<View style={{height:8,backgroundColor:'#DCE4ED',borderRadius:9,marginTop:9,overflow:'hidden'}}>
     <View style={{height:8,width:progress+'%',backgroundColor:'#C99A43'}}/>
    </View>}
    <Pressable testID="start-course-from-beginning" accessibilityRole="button" disabled={saving} onPress={startFromBeginning}
      style={{marginTop:12,paddingVertical:11,paddingHorizontal:13,backgroundColor:'white',borderRadius:9,alignSelf:'flex-start',borderWidth:1,borderColor:'#DCE4ED'}}>
      <Text style={{fontWeight:'900',color:ink}}>↺ Zacznij od początku</Text>
    </Pressable>
    {reviewMode&&<Text style={{fontSize:12,lineHeight:19,color:'#53677D',marginTop:5}}>Powtarzasz materiały. Postęp i dyplom nie są kasowane.</Text>}
   </View>
   {lessonNavigation('top')}
   {slug==='autocad-skroty'&&<AutoCADReferenceGuide/>}
   {slug==='zaufany-wolontariusz'&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:14,marginBottom:14}}>
    <Link href={{pathname:'/materialy-wolontariusza',params:{sekcja:'karty'}}} style={{color:ink,fontWeight:'700',textDecorationLine:'underline'}}>Karty pracy</Link>
    <Link href={{pathname:'/materialy-wolontariusza',params:{sekcja:'test-zbiorek'}}} style={{color:ink,fontWeight:'700',textDecorationLine:'underline'}}>Test zabezpieczenia zbiórki</Link>
    <Link href={{pathname:'/materialy-wolontariusza',params:{sekcja:'sprawdzian'}}} style={{color:ink,fontWeight:'700',textDecorationLine:'underline'}}>Sprawdzian sytuacyjny</Link>
   </View>}
   {slug==='ciesla-przygotowanie-czeladnicze'&&<CarpentryCalculatorDirectory/>}
   {items.some(x=>(review[String(x.lesson_no)]?.incorrect||0)>0&&(review[String(x.lesson_no)]?.correct||0)===0)&&<View style={{backgroundColor:'#fff5e5',borderRadius:14,padding:16,marginBottom:15,gap:9}}>
    <Text style={{color:'#604722',fontWeight:'900',fontSize:16}}>Warto powtórzyć</Text>
    <Text style={{color:'#7d663d',fontSize:12,lineHeight:20}}>W tych lekcjach pojawiły się trudności. Możesz wrócić do przykładu i przećwiczyć zadanie jeszcze raz.</Text>
    {items.filter(x=>(review[String(x.lesson_no)]?.incorrect||0)>0&&(review[String(x.lesson_no)]?.correct||0)===0).slice(0,3).map(x=><Pressable key={x.lesson_no} onPress={()=>changeModule(x.lesson_no)} style={{backgroundColor:'white',padding:12,borderRadius:10}}>
      <Text style={{fontWeight:'800',color:ink}}>{x.title_pl}</Text>
      <Text style={{fontSize:11,color:'#7b6548'}}>Powtórz ćwiczenie, aby sprawdzić zrozumienie.</Text>
    </Pressable>)}
   </View>}
   {slug==='kowal-tradycja'&&items.length===30&&<View style={{gap:7,marginBottom:14}}>
    {[
     {name:'I · WARSZTAT I PODSTAWY',description:'BHP, stal, rysunek, narzędzia i konserwacja',start:0},
     {name:'II · TECHNIKI KUCIA',description:'Kształtowanie, przebijanie, łączenie, obróbka cieplna',start:10},
     {name:'III · PROJEKTY I NAPRAWY',description:'Wyroby, bryczki, podkuwnictwo i projekt końcowy',start:20}
    ].map(part=>{
     const n=items.filter(x=>x.lesson_no>=part.start&&x.lesson_no<part.start+10&&done.includes(x.lesson_no)).length;
     const current=module>=part.start&&module<part.start+10;
     return <View key={part.start} style={{backgroundColor:current?'#EFF3F8':'#EFF3F8',borderWidth:1,borderColor:current?'#D9B76D':'#DCE4ED',paddingVertical:10,paddingHorizontal:13,borderRadius:12}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:7}}>
       <Text style={{color:ink,fontSize:13,fontWeight:'900',flex:1}}>{part.name}</Text>
       <Text style={{color:'#49647A',fontSize:12,fontWeight:'900'}}>{n}/10</Text>
      </View>
      <Text style={{color:secondary,fontSize:12,lineHeight:19,marginTop:4}}>{part.description}</Text>
     </View>;
    })}
   </View>}
   {index===0&&!!study&&<CourseStudyPlan key={slug} project={study}/>}
   {!desktop&&<Pressable onPress={()=>setShowProgram(v=>!v)} accessibilityRole="button"
    style={{backgroundColor:'#EFF3F8',paddingVertical:12,paddingHorizontal:15,borderRadius:12,marginBottom:12,borderWidth:1,borderColor:'#DCE4ED',flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,minHeight:48}}>
     <Text style={{color:ink,fontWeight:'900',fontSize:14}}>{showProgram?'Zwiń plan lekcji ↑':'Plan lekcji ↓'}</Text>
     <Text style={{color:secondary,fontSize:12}}>Lekcja {index+1}/{items.length}</Text>
   </Pressable>}
   {!desktop&&showProgram&&((slug==='ciesla-przygotowanie-czeladnicze')?[
      {name:'I · TECHNOLOGIA CIESIELSKA',about:'Lekcje 1–10 · tarcica, suszenie, więźby, złącza, pomiary',list:items.slice(0,10)},
      {name:'II · MASZYNOZNAWSTWO',about:'Lekcje 11–20 · piły, obrabiarki, napędy, konserwacja',list:items.slice(10,20)},
      {name:'III · MATERIAŁOZNAWSTWO',about:'Lekcje 21–30 · anatomia drewna, wilgotność, wady, kleje',list:items.slice(20,30)},
      {name:'IV · TECHNOLOGIE I NARZĘDZIA',about:'Lekcje 31–42 · szachulec, hydrotermia, lignoston, przekładnie i narzędzia',list:items.slice(30,42)},
      {name:'V · ANATOMIA I DETALE KONSTRUKCJI',about:'Lekcje 43–50 · budowa drewna, podwalina, krokwie i połączenia',list:items.slice(42,50)},
      {name:'VI · WARSZTAT I IZOLACJE',about:'Lekcje 51–56 · trasowanie, napędy, powierzchnie i izolacje',list:items.slice(50,56)},
      {name:'VII · PRZYGOTOWANIE DO EGZAMINU PISEMNEGO',about:'Lekcje 57–63 · rachunkowość, dokumenty, rysunek, BHP, środowisko i prawo',list:items.slice(56,63)}
    ]:slug==='ai-bez-tajemnic'?[
     {name:'ETAP I · POZNAJ AI',about:'Lekcje 1–4 · podstawy, narzędzia, kontekst, sprawdzanie faktów',list:items.slice(0,4)},
     {name:'ETAP II · PISZ DOBRE POLECENIA',about:'Lekcje 5–8 · prompty, poprawki, format i porównania',list:items.slice(4,8)},
     {name:'ETAP III · AI W PRACY',about:'Lekcje 9–12 · wiadomości, CV, spotkania i reklama',list:items.slice(8,12)},
     {name:'ETAP IV · DOKUMENTY I LICZBY',about:'Lekcje 13–16 · notatki, Excel, budżet i oferty',list:items.slice(12,16)},
     {name:'ETAP V · DOM I RODZINA',about:'Lekcje 17–20 · organizacja, nauka, podróże i posiłki',list:items.slice(16,20)},
     {name:'ETAP VI · TWÓRZ I PUBLIKUJ',about:'Lekcje 21–24 · obrazy, prezentacje, posty i PDF',list:items.slice(20,24)},
     {name:'ETAP VII · MYŚL KRYTYCZNIE',about:'Lekcje 25–28 · prywatność, oszustwa, zdrowie i prawa autorskie',list:items.slice(24,28)},
     {name:'ETAP VIII · DZIAŁAJ SAMODZIELNIE',about:'Lekcje 29–32 · procesy, testy, automatyzacja i trzy projekty',list:items.slice(28,32)}
   ]:items.length===30?[
     {name:slug==='kowal-tradycja'?'DZIAŁ I · WARSZTAT I PODSTAWY':'DZIAŁ I · PODSTAWY',about:slug==='kowal-tradycja'?'Lekcje 1–10 · BHP, stal, rysunek techniczny, pomiary i narzędzia':'Lekcje 1–10 · poznaj pojęcia, interfejs i pierwsze kroki',list:items.slice(0,10)},
     {name:slug==='kowal-tradycja'?'DZIAŁ II · TECHNIKI KUCIA':'DZIAŁ II · PRAKTYKA',about:slug==='kowal-tradycja'?'Lekcje 11–20 · wydłużanie, spęcznianie, gięcie, przebijanie, łączenie i obróbka cieplna':'Lekcje 11–20 · ćwiczenia, scenariusze i kontrola wyniku',list:items.slice(10,20)},
     {name:slug==='kowal-tradycja'?'DZIAŁ III · PROJEKTY I NAPRAWY':'DZIAŁ III · ZAAWANSOWANE',about:slug==='kowal-tradycja'?'Lekcje 21–30 · wyroby, bryczki, podkuwnictwo i projekt końcowy':'Lekcje 21–30 · samodzielne zadania i decyzje',list:items.slice(20,30)}
   ]:[{name:'DOSTĘPNE LEKCJE',about:`${items.length} lekcji i ćwiczenia praktyczne`,list:items}]).map((part,i)=><View key={part.name} style={{marginBottom:13,backgroundColor:'white',borderWidth:1,borderColor:'#DCE4ED',borderRadius:13,padding:13,gap:9}}>
     <Text style={{color:ink,fontWeight:'900',fontSize:13}}>{part.name}</Text>
     <Text style={{color:secondary,fontSize:12,lineHeight:19}}>{part.about}</Text>
     <View style={{gap:7}}>{part.list.map(v=><Pressable key={v.lesson_no} accessibilityRole="button" accessibilityState={{selected:v.lesson_no===module,disabled:saving||!canVisit(v.lesson_no)}} disabled={saving||noteSaving||!canVisit(v.lesson_no)} onPress={()=>{setShowProgram(false);changeModule(v.lesson_no)}} accessibilityLabel={'Lekcja '+(v.lesson_no+1)+': '+v.title_pl+(!canVisit(v.lesson_no)?' — zablokowana':'')} style={{minHeight:44,justifyContent:'center',paddingVertical:10,paddingHorizontal:12,backgroundColor:v.lesson_no===module?ink:'#F4F7FA',borderRadius:10,borderWidth:1,borderColor:v.lesson_no===module?ink:line}}>
      <Text style={{fontWeight:'900',color:v.lesson_no===module?'white':!canVisit(v.lesson_no)?'#4A6176':ink,textAlign:'left'}}>{done.includes(v.lesson_no)?'✓ ':!canVisit(v.lesson_no)?'🔒 ':''}{v.lesson_no+1}. {v.title_pl}</Text>
     </Pressable>)}</View>
   </View>)}
   {progress===100&&index===items.length-1&&!reviewMode&&<View testID="course-completed-last-page-only" style={{padding:17,backgroundColor:'#EFF3F8',borderRadius:12,marginBottom:15}}>
    <Text style={{fontWeight:'900',color:ink,fontSize:18}}>Wszystkie lekcje ukończone! 🎉</Text>
    <Text style={{color:secondary,marginTop:6}}>Masz komplet lekcji. Teraz czeka Cię osobny egzamin Anielki. Dopiero jego zaliczenie umożliwia wystawienie autorskiego dyplomu.</Text>
   </View>}
  </>}
  {progress===100&&index===items.length-1&&!reviewMode&&<FinalExam courseSlug={slug}/>}
  {!!lesson&&<>
   {slug==='excel-skroty'&&Platform.OS==='web'&&
    <Pressable testID="excel-homework-quick-access" accessibilityRole="button"
     accessibilityLabel="Otwórz pracę domową w prawdziwym Excelu i pobierz pliki CSV"
     onPress={openExcelHomework}
     style={{minHeight:58,padding:14,backgroundColor:'#EFF3F8',borderWidth:2,borderColor:'#ADBDCC',borderRadius:12,marginBottom:12,gap:5}}>
     <Text style={{fontWeight:'900',fontSize:16,color:'#2C587B'}}>📗 Praca domowa w prawdziwym Excelu — pobierz plik CSV ↓</Text>
     <Text style={{fontSize:12,lineHeight:20,color:'#43596F'}}>Każda lekcja ma własne ćwiczenie i wynik kontrolny. Kliknij, aby przejść do zadania i rozwinąć instrukcję.</Text>
    </Pressable>}
   {lesson.material?.experiment&&<LessonExperiment key={slug+'-'+module} experiment={lesson.material.experiment}/>}
   {index===0&&(slug!=='autocad-skroty'||!introRead)&&<CourseIntro slug={slug} title={courseInfo.title} description={courseInfo.description} first={slug!=='autocad-skroty'}/>}
   {index===0&&slug==='excel-skroty'&&<ExcelAcademyLibrary key={'excel-start-'+module} lessonNo={module}/>}
   {index===0&&slug==='excel-skroty'&&<ExcelMasterGuide lessonNo={module}/>}
   {index===0&&(slug!=='autocad-skroty'||!introRead)&&hasSoftwareOrientation(slug)&&<SoftwareOrientation slug={slug} openPractice={openWorkshop}/>}
   {index===0&&!introRead&&<View testID="course-reading-introduction" style={{padding:20,backgroundColor:'white',borderRadius:16,gap:14,marginBottom:20}}>
    <Text style={{fontSize:20,fontWeight:'900',color:ink}}>Jak będziemy się uczyć?</Text>
    <Text style={{fontSize:16,lineHeight:27,color:secondary}}>Najpierw przeczytaj wprowadzenie. Dalej poznasz wyjaśnienia i przykłady, a dopiero potem zadania. Możesz wracać do przeczytanych lekcji. Błędna odpowiedź to okazja do powtórki — nie tracisz przez nią dostępu do kursu.</Text>
    <Text style={{fontSize:18,fontWeight:'800',color:ink}}>Przed nami</Text>
    {items.slice(0,8).map((item,i)=><Text key={item.lesson_no} style={{fontSize:15,lineHeight:24,color:secondary}}>{i+1}. {item.title_pl}</Text>)}
    <Pressable accessibilityRole="button" onPress={()=>{setIntroRead(true);scrollToTop();}} style={{backgroundColor:ink,padding:16,borderRadius:12}}>
     <Text style={{color:'white',fontWeight:'900',textAlign:'center'}}>Przejdź do wyjaśnień pierwszej lekcji →</Text>
    </Pressable>
   </View>}
   {(index!==0||introRead)&&<>
   {index===0&&slug==='excel-skroty'&&<ExcelFirstDayPractice/>}
   {index>=0&&index<=2&&hasSoftwareMenuLab(slug)&&<SoftwareMenuLab slug={slug}/>}
    {hasCampaignLab(slug)&&index>=0&&[0,2,4,5,7,10,11].includes(index)&&<CampaignWorkshop slug={slug} lessonNo={module}/>}
   {slug!=='ciesla-przygotowanie-czeladnicze'&&(index===0||(items.length===30&&index%10===0))&&(slug==='jestem-eko'?<EcoAtlas/>:isLogisticsCourse(slug)?<LogisticsAtlas slug={slug}/>:hasSoftwareOrientation(slug)?null:<ConceptAtlas slug={slug}/>)}
   {!lesson.material.stage_count&&(items.length===30||slug==='ciesla-przygotowanie-czeladnicze')&&<View style={{borderLeftWidth:4,borderColor:index<10?'#D9B76D':index<20?'#B68A36':'#14263B',paddingHorizontal:13,paddingVertical:9,backgroundColor:'#EFF3F8',marginBottom:12}}>
     <Text style={{fontWeight:'900',color:ink}}>{slug==='ciesla-przygotowanie-czeladnicze'?(index<10?'I · TECHNOLOGIA':index<20?'II · MASZYNOZNAWSTWO':index<30?'III · MATERIAŁOZNAWSTWO':index<42?'IV · TECHNOLOGIE':index<50?'V · DETALE':index<56?'VI · WARSZTAT':'VII · EGZAMIN PISEMNY'):(index<10?'DZIAŁ I · PODSTAWY — OD ZERA':index<20?'DZIAŁ II · PRAKTYKA':'DZIAŁ III · ZAAWANSOWANE')}</Text>
   </View>}
   <Text style={{color:'#53677D',fontWeight:'700'}}>Lekcja {index+1} z {items.length}{!reviewMode&&progress<100&&done.includes(module)?' · Zaliczone ćwiczenia ✓':''}</Text>
   {(slug==='ai-bez-tajemnic'||!!lesson.material.stage_count)&&<Text testID={slug==='ai-bez-tajemnic'?'ai-course-stage':'course-stage'} style={{color:'#49647A',fontSize:13,fontWeight:'900',marginBottom:6}}>ETAP {lesson.material.section||Math.floor(module/4)+1}/{lesson.material.stage_count||8} · {lesson.material.stage_name||'Pracownia umiejętności'}</Text>}
   <Text testID="lesson-heading" accessibilityRole="header" style={{color:ink,fontSize:mobile?23:26,fontWeight:'900',marginTop:10,marginBottom:12,lineHeight:mobile?30:33}}>{lesson.title_pl}</Text>
   {slug==='ai-bez-tajemnic'&&<Pressable testID="anielka-top-cta" accessibilityRole="button" onPress={focusAnielka}
    style={{padding:15,backgroundColor:'#EFF3F8',borderRadius:13,borderWidth:1,borderColor:'#D8E2EB',marginBottom:14,minHeight:51}}>
    <Text style={{color:'#14263B',fontSize:16,fontWeight:'900'}}>Ćwicz z Anielką · przejdź do pracowni ↓</Text>
    <Text style={{color:'#49647A',fontSize:12,lineHeight:20}}>4 sposoby pracy: wspólne ćwiczenie, wskazówka, sprawdzenie próby i pytanie kontrolne.</Text>
   </Pressable>}
   {slug==='excel-skroty'&&index>0&&<ExcelMasterGuide key={'excel-master-'+module} lessonNo={module}/>}
   {carpentry&&<View testID="carpentry-checklist" accessibilityLiveRegion="polite" style={{backgroundColor:canFinish?'#EFF3F8':'#fff7e6',borderRadius:15,borderWidth:1,borderColor:canFinish?'#D8E2EB':'#e7d3a7',padding:16,marginBottom:16,gap:9}}>
    <Text style={{fontSize:17,fontWeight:'900',color:ink}}>{canFinish?'✓ Obydwa zadania zaliczone — możesz przejść dalej':'Aby przejść dalej, zalicz 2 zadania'}</Text>
    <Text style={{fontSize:14,fontWeight:'800',color:'#49647A'}}>Twój wynik: {done.includes(module)?2:passedCount}/2</Text>
    <Pressable accessibilityRole="button" onPress={returnToExercise} style={{paddingVertical:10,paddingHorizontal:12,backgroundColor:'white',borderRadius:9,minHeight:44}}>
     <Text style={{fontWeight:'800',color:ink}}>{done.includes(module)||passed[objective||'case']?'✓':'○'} 1. Pytanie kontrolne — {done.includes(module)||passed[objective||'case']?'zaliczone':'do rozwiązania'} ↗</Text>
    </Pressable>
    <Pressable accessibilityRole="button" onPress={openCarpentry} style={{paddingVertical:10,paddingHorizontal:12,backgroundColor:'white',borderRadius:9,minHeight:44}}>
     <Text style={{fontWeight:'800',color:ink}}>{done.includes(module)||passed.carpentry?'✓':'○'} 2. Zadanie z obliczeń — {done.includes(module)||passed.carpentry?'zaliczone':'do rozwiązania'} ↗</Text>
    </Pressable>
    <Text style={{fontSize:12,lineHeight:19,color:'#49647A'}}>Kalkulator na własnych danych służy do ćwiczeń. Aby zaliczyć zadanie 2, wybierz „Zadanie z lekcji”, wpisz wynik i naciśnij „Sprawdź mój wynik”. Oba zaliczenia zostaną zachowane.</Text>
   </View>}
   {!!curiosity&&!curiosityInExplanation&&<View testID="lesson-curiosity" style={{paddingVertical:11,paddingHorizontal:15,marginBottom:12,backgroundColor:'#FDF4E1',borderLeftWidth:3,borderLeftColor:'#C99A43',borderRadius:9,gap:4}}>
    <Text style={{fontSize:12,color:'#8A641F',fontWeight:'900'}}>WARTO WIEDZIEĆ</Text>
    <Text style={{fontSize:15,color:'#14263B',lineHeight:23}}>{curiosity}</Text>
   </View>}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:6,marginBottom:16,alignItems:'center'}}>
    <Text style={{color:'#14263B',fontWeight:'900',fontSize:12,backgroundColor:'#F3E5C7',paddingHorizontal:11,paddingVertical:8,borderRadius:10}}>1 · POZNAJ</Text>
    <Text style={{color:'#53677D',fontSize:12,fontWeight:'900',backgroundColor:'#EFF3F8',paddingHorizontal:11,paddingVertical:8,borderRadius:10}}>2 · SPRÓBUJ</Text>
    <Text style={{color:'#53677D',fontSize:12,fontWeight:'900',backgroundColor:'#EFF3F8',paddingHorizontal:11,paddingVertical:8,borderRadius:10}}>3 · DALEJ</Text>
   </View>
   {slug==='autocad-skroty'&&<CadWorkspace key={'autocad-workshop-'+module} storageKey={userId} lessonNo={module} shortcut={undefined} runId={0}/>}
   {slug==='autocad-skroty'&&<AutoCADLessonMethod lessonNo={module} title={lesson.title_pl} raw={lesson.material?.raw}/>}
   {(!!lesson.material?.sections?.length||!!lesson.material?.illustration||!!lesson.material?.practice?.visual?.entries?.length||!!lesson.material?.practice?.diagram?.length)&&
    <LessonIllustratedSections
     courseSlug={slug} lessonNo={module} title={lesson.title_pl}
     sections={lesson.material?.sections} illustration={lesson.material?.illustration}
     diagram={lesson.material.practice?.diagram} visual={lesson.material.practice?.visual}
    />}
   {!!lesson.material?.photos_count&&<LessonPhotographs key={'photos-'+slug+'-'+module} course={slug} lesson={module}/>}
   {!!lesson.material.process_clip&&<LessonProcessClip key={slug+'-'+module+'-'+lesson.material.process_clip.sha256} course={slug} lesson={module} clip={lesson.material.process_clip}/>}
   {refreshedQuestion===lesson&&<Text accessibilityLiveRegion="polite" testID="lesson-revision-notice" style={{color:ink,fontWeight:'700',lineHeight:22,marginVertical:10}}>
    W trakcie nauki zaktualizowano treść lekcji. Wyświetlamy jej nową wersję. Przeczytaj pytanie i wybierz odpowiedź ponownie.
   </Text>}
   {slug!=='ksiegowosc-od-podstaw'&&!!lesson.material?.redteam_quiz&&
    <View onLayout={event=>{stageYRef.current=event.nativeEvent.layout.y}}>
    <AdversarialLessonTest key={'redteam-'+slug+'-'+module+'-'+(lesson.updated_at??'')} courseSlug={slug} lessonNo={module}
     test={lesson.material.redteam_quiz} required={stageRequired} alreadyVerified={!!passed.stage}
     onAttempt={stageRequired?(answerIndex,correct)=>recordAttempt('stage',answerIndex,correct):undefined}/>
    </View>}
   <CourseNoteStatus state={noteStatus} lesson={module} onResolve={remote=>noteStore.current?.resolve(module,remote)}/>
   {slug!=='ksiegowosc-od-podstaw'&&slug!=='norweski-na-budowie'&&slug!=='lepszy-cukiernik'&&!!lesson.material?.homework?.instructions&&
    <CourseLessonExtras
     key={'course-homework-'+slug+'-'+module}
     lessonNo={module+1}
     title={lesson.title_pl}
     tips={lesson.material.lesson_tips}
     homework={lesson.material.homework}
     value={notes[String(module)]||''}
     onChange={changeNote}
     onSave={async draft=>{
      if(!userId)throw new Error('Brak sesji ucznia');
      await persistDraft(firstPending?.lesson_no??module);
     }}
    />}
   {slug==='norweski-na-budowie'&&!!lesson.material?.language_bridge?.words?.length&&
    <NorwegianWordBridge key={'norwegian-bridge-'+module} data={lesson.material.language_bridge} lessonNo={module}/>}
   {slug==='norweski-na-budowie'&&!!lesson.material?.homework?.instructions&&
    <NorwegianNotebook
     key={'norwegian-homework-'+module}
     lessonNo={module+1}
     task={lesson.material.homework}
     value={notes[String(module)]||''}
     onChange={changeNote}
     onSave={async draft=>{
      if(!userId)throw new Error('Brak sesji — zaloguj się ponownie.');
      await persistDraft(firstPending?.lesson_no??module);
     }}
    />}
   {slug==='lepszy-cukiernik'&&!!lesson.material?.homework?.instructions&&
    <PastryHomework
     key={'pastry-homework-'+module}
     lessonNo={module+1}
     task={lesson.material.homework}
     value={notes[String(module)]||''}
     onChange={changeNote}
     onSave={async()=>{if(!userId)throw new Error('Brak sesji — zaloguj się ponownie.');await persistDraft(firstPending?.lesson_no??module);}}
    />}
   {slug==='excel-skroty'&&[9,15,17,18,20,25,26,29].includes(module)&&<ExcelVisualPractices key={'excel-visual-'+module} lessonNo={module}/>}
   {slug==='autocad-skroty'&&<AutoCADPracticeFiles lessonNo={module}/>}
   <LessonClarification key={slug+'-'+module} courseSlug={slug} lessonNo={module}/>
   {!lesson.material?.sections?.length&&!!lesson.material?.learning&&!!lesson.material?.raw?.length&&<View style={{backgroundColor:'#fff',borderRadius:17,padding:21,borderWidth:1,borderColor:line,gap:13,marginBottom:16}}>
     <Text style={{color:'#49647A',fontWeight:'900',fontSize:12}}>WYJAŚNIENIA I PRZYKŁADY Z ŻYCIA</Text>
     {lesson.material.raw.slice(1).filter(paragraph=>typeof paragraph==='string'&&!/^(Źródło|Status nauczania w Polsce|Wersja edukacyjna|Materiał wstępny|Do sprawdzenia)/i.test(paragraph)&&!paragraph.includes(lesson.material?.learning?.situation||'____NO_MATCH____')&&!paragraph.includes(lesson.material?.learning?.task||'____NO_MATCH____')).slice(0,5).map((paragraph,i)=><Text key={i} style={{color:'#17354D',lineHeight:25,fontSize:15}}>{paragraph}</Text>)}
   </View>}
   {!carpentry&&requirements.length>0&&<View testID="lesson-requirements" accessibilityLiveRegion="polite" style={{backgroundColor:'#EFF3F8',padding:17,borderRadius:12,gap:9,marginVertical:12}}>
    <Text style={{fontWeight:'900',color:ink,fontSize:17}}>Do ukończenia tej lekcji: {requirements.length===1?'1 zadanie':requirements.length+' zadania'}</Text>
    {requirements.map((item,i)=><Text key={item.key} style={{color:ink,lineHeight:24}}>{item.passed?'✓':'○'} {i+1}. {item.label}{item.passed?' — zaliczone':' — do wykonania'}</Text>)}
    <Text style={{color:secondary,lineHeight:22}}>W pytaniu wybierz jedną odpowiedź. Rozmowa z Anielką jest opcjonalna.</Text>
   </View>}
   {carpentry&&<View onLayout={event=>{carpentryYRef.current=event.nativeEvent.layout.y}}>
    <CarpentryPracticeLab key={module+'-'+(lesson.updated_at??'')} lessonNo={module} alreadyPassed={passed.carpentry}
     onPassed={()=>markPassed(module,'carpentry')}
     onVerify={(answer)=>recordAttempt('carpentry',0,true,undefined,undefined,answer)}/>
   </View>}
    <View key={slug+'-'+module+'-'+(lesson.updated_at??'')} onLayout={(event)=>{exerciseYRef.current=event.nativeEvent.layout.y}}>
   {!!objective&&!!passed[objective]&&<Text style={{color:ink,marginVertical:8,fontWeight:'800'}}>✓ Odpowiedź do zadania zapisana</Text>}
   {lesson.material?.construction?
     <ConstructionLesson identity={slug+'-'+String(module)} lesson={lesson.material.construction} onAttempt={(index,correct)=>recordAttempt('construction',index,correct)}/>:
     <>
      {learning&&<CaseLesson data={learning} identity={slug+'-'+String(module)}
       hideSituation={!!learning.situation&&sections.some(section=>section?.text?.includes(learning.situation!))}
       hideTask={slug==='autocad-skroty'||!!learning.task&&sections.some(section=>section?.text?.includes(learning.task!))}
       onAttempt={(index,correct)=>recordAttempt('case',index,correct)}/>}
      {!lesson.material?.learning&&!lesson.material?.shortcuts?.length&&<View style={{backgroundColor:'white',borderRadius:17,padding:22,borderWidth:1,borderColor:line,gap:12}}>
       {(lesson.material?.raw||[]).filter((line,i)=>i>0&&!/https?:\/\/|^Źródło|^Do sprawdzenia|^Status nauczania|^Wersja edukacyjna|^Materiał wstępny|^Zastanów się, jak temat|^Ćwiczenie: przygotuj krótką listę|^Status: zarys dydaktyczny/i.test(line)).map((line,i)=><Text key={i} style={{color:'#17354D',fontSize:16,lineHeight:26}}>{line}</Text>)}
      </View>}
      {!lesson.material?.sections?.length&&!!lesson.material?.shortcuts?.length&&!!lesson.material?.raw?.[1]&&<View style={{backgroundColor:'#EFF3F8',borderColor:'#DCE4ED',borderWidth:1,padding:17,borderRadius:14,marginBottom:15,gap:8}}>
       <Text style={{color:'#17354D',fontWeight:'900',fontSize:13}}>CEL TEJ LEKCJI</Text>
       <Text style={{color:'#2C587B',fontSize:16,lineHeight:25}}>{lesson.material.raw[1]}</Text>
      </View>}
      <View onLayout={event=>{
       workshopYRef.current=exerciseYRef.current+event.nativeEvent.layout.y;
       if(pendingWorkshopRef.current){
        if(scrollToExcelGrid())pendingWorkshopRef.current=false;
        else if(slug!=='excel-skroty'||Platform.OS!=='web'){
         pendingWorkshopRef.current=false;
         scrollRef.current?.scrollTo({y:Math.max(0,workshopYRef.current-18),animated:true});
        }
       }
      }}>
       <KeyboardLesson key={slug+'-'+module} slug={slug} shortcuts={lesson.material?.shortcuts} tips={lesson.material?.quickTips} exercise={lesson.material?.exercise}
        alreadyVerified={passed.keyboard} onAttempt={(index,correct,activeCombo,selectedCombo)=>recordAttempt('keyboard',index,correct,activeCombo,selectedCombo)}/>
      </View>
     </>
   }
   </View>
   {isLogisticsCourse(slug)&&[9,19,29].includes(index)&&<LogisticsWorkshop key={slug+'-'+module} slug={slug} lessonNo={module}/>}

   <LessonHelp slug={slug} title={lesson.title_pl}/>
   <Pressable testID="anielka-help-toggle" accessibilityRole="button" accessibilityState={{expanded:coachOpen}}
     onPress={()=>setCoachOpen(v=>!v)} style={{marginTop:14,padding:15,backgroundColor:'#EFF3F8',borderRadius:12}}>
    <Text style={{color:ink,fontWeight:'900'}}>{slug==='ai-bez-tajemnic'?(coachOpen?'Zwiń pracownię z Anielką ↑':'Ćwicz z Anielką · wskazówki, próby i pytania ↓'):(coachOpen?'Zwiń rozmowę z Anielką ↑':'Nie rozumiesz? Zapytaj Anielkę ↓')}</Text>
   </Pressable>
   {coachOpen&&<View onLayout={event=>{coachYRef.current=event.nativeEvent.layout.y}}>
     <GuidedDialogue key={slug+'-'+module} courseSlug={slug} lessonNo={module} coachTask={lesson.material?.anielka} homeworkDraft={notes[String(module)]||''}/>
   </View>}
   <Pressable testID="lesson-finish" accessibilityRole="button" disabled={saving||noteSaving}
    onPress={()=>{if(canFinish)void finishLesson();else if(carpentry&&(!objective||passed[objective])&&!passed.carpentry)openCarpentry();else returnToExercise()}}
    style={{backgroundColor:canFinish?ink:'#E4EAF1',paddingVertical:19,paddingHorizontal:15,borderRadius:15,marginTop:14,opacity:saving?0.6:1}}>
    <Text style={{color:canFinish?'white':ink,fontWeight:'900',textAlign:'center',fontSize:17,lineHeight:25}}>
     {saving?'Zapisuję…':!canFinish?(carpentry?'Zaliczone '+passedCount+'/2 · dokończ zadanie ↑':missingRequirements[0]?.key==='stage'?'Otwórz sprawdzian etapu ↑':'↑ Pozostało zadań: '+missingRequirements.length):next!==undefined?'Dalej · lekcja '+(index+2)+' →':reviewMode?'Zakończ powtórkę →':'Przejdź do egzaminu →'}
    </Text>
    {canFinish&&next!==undefined&&<Text style={{color:'#E4EAF1',textAlign:'center',fontSize:12,marginTop:4}} numberOfLines={1}>{items[index+1]?.title_pl}</Text>}
   </Pressable>
   {!canFinish&&<Text style={{fontSize:12,color:'#53677D',lineHeight:19,marginTop:7,textAlign:'center'}}>{requirementMessage}</Text>}
   {lessonNavigation('bottom')}
   </>}
  </>}
  {!!msg&&<View style={{marginTop:15,padding:15,borderRadius:12,backgroundColor:'#EFF3F8'}}><Text style={{color:ink,fontWeight:'700',lineHeight:22}}>{msg}</Text></View>}
   </ScrollView>
  </View>
 </View>;
}
