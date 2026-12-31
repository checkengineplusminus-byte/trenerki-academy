import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Image,Linking,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {Link,useLocalSearchParams,useRouter} from 'expo-router';
import {supabase} from '../src/supabase';
import {DocumentDecision} from '../src/accounting/DocumentDecision';
import {PhotoPractice} from '../src/accounting/PhotoPractice';
import {WorksheetDemo} from '../src/accounting/WorksheetDemo';
import {AccountingWalkthrough} from '../src/accounting/AccountingWalkthrough';
// @ts-ignore — walidatory czytnika są wspólne z wcześniejszymi lekcjami.
import {checkExercise,sourceURL,glossaryExplanation} from '../src/accounting/reader-core.js';
import {accountingSupplements} from '../src/accounting/topic-supplements.js';
// @ts-ignore — same read-only progress rules as the 100-topic programme.
import {buildCorePracticeProgress} from '../src/accounting/core-progress.js';
// @ts-ignore — pure homework validation; authority remains the Supabase RPC.
import {homeworkCanSubmit,homeworkSubmitted,homeworkVersion} from '../src/accounting/homework-core.js';
// @ts-ignore — offline, deterministic formative checks; not a grade.
import {draftGuidance} from '../src/accounting/homework-feedback.js';
// @ts-ignore — pure CSV template; no answers, private records, or keys are exported.
import {buildHomeworkCsv,homeworkSheetFilename} from '../src/accounting/homework-worksheet.js';
// @ts-ignore — only suggests the correct existing tab; auth remains server-side.
import {recommendedLabTab,LAB_TAB_NAMES} from '../src/accounting/lab-navigation.js';
// @ts-ignore — strictly validates in-house generated and locally bundled photo IDs.
import {topicPhotoAssetId} from '../src/accounting/topic-media.js';

// @ts-ignore — display only. Exercise indices and assessment records are unchanged.
import {displayChoices,nearbyTerms,readingBlocks,retryTip} from '../src/accounting/study-support.js';
// @ts-ignore — additional validation for a new submission, not retroactive grading.
import {submissionIssue} from '../src/accounting/submission-quality.js';

type Lesson={topic_no:number;title_pl:string;learning_goal:string;editorial_status:string;legal_as_of:string|null;material:any;body_text:string};
type LearningStep='learn'|'example'|'practice'|'homework'|'summary';
const LESSON_STEPS:{id:LearningStep;icon:string;label:string;hint:string}[]=[
 {id:'learn',icon:'📗',label:'Poznaj',hint:'Zrozum temat'},
 {id:'example',icon:'💡',label:'Przykład',hint:'Zobacz rozwiązanie'},
 {id:'practice',icon:'✍️',label:'Ćwicz',hint:'Odpowiedz tutaj'},
 {id:'homework',icon:'🧰',label:'Zadanie',hint:'Wpisz własną pracę'},
 {id:'summary',icon:'✅',label:'Sprawdź',hint:'Podsumuj wyniki'},
];
const BEGINNER_GUIDES:Record<number,{intro:string;items:{icon:string;title:string;description:string}[]}>={
 1:{intro:'Najpierw poznaj definicję, historię i znaczenie księgowości, potem prosty przykład i dokumenty.',items:[
  {icon:'📘',title:'Księgowość',description:'Uporządkowany zapis zdarzeń gospodarczych oparty na dowodach.'},
  {icon:'📊',title:'Rachunkowość',description:'Szerszy system pomiaru, ewidencji i przedstawiania informacji finansowych.'},
  {icon:'💡',title:'Zdarzenie gospodarcze',description:'To, co dzieje się w działalności, np. sprzedaż, zakup lub powstanie długu.'}
 ]},
 2:{intro:'Jedna faktura może mieć kilka ważnych dat. Zanim zrobisz zapis, dowiedz się, kiedy nastąpiło zdarzenie.',items:[
  {icon:'📦',title:'Zdarzenie',description:'Co rzeczywiście się stało, np. firma odebrała towar.'},
  {icon:'🧾',title:'Dokument',description:'Dowód opisujący zdarzenie, np. faktura — ma własną datę.'},
  {icon:'💳',title:'Płatność',description:'Dzień zapłaty może być inny niż dzień dostawy i wystawienia faktury.'}
 ]},
 3:{intro:'Najpierw rozpoznaj majątek firmy oraz skąd pochodziły pieniądze na jego zakup.',items:[
  {icon:'📦',title:'Aktywa',description:'To, co firma posiada lub jej się należy, np. środki na rachunku i należności.'},
  {icon:'🧮',title:'Zobowiązania',description:'Kwoty, które firma ma zapłacić innym osobom lub firmom.'},
  {icon:'⚖️',title:'Bilans',description:'Porównuje majątek firmy ze źródłami jego finansowania.'}
 ]}
};
// Static require() is intentionally used for Expo Web, Android and iOS bundling.
// Assets never come from externally supplied URLs or user-generated HTML.
const GENERATED_PHOTO_ASSETS:Record<string,number>=Object.freeze({
 'accounting-desk-01':require('../assets/accounting/generated/accounting-desk-01.webp'),
 'accounting-archive-02':require('../assets/accounting/generated/accounting-archive-02.webp'),
 'accounting-sales-document-2026':require('../assets/accounting/generated/accounting-sales-document-2026.webp'),
 'accounting-digital-receipt-2026':require('../assets/accounting/generated/accounting-digital-receipt-2026.webp'),
 'accounting-advance-and-settlement-2026':require('../assets/accounting/generated/accounting-advance-and-settlement-2026.webp'),
 'accounting-invoice-correction-2026':require('../assets/accounting/generated/accounting-invoice-correction-2026.webp'),
 'accounting-retail-close-2026':require('../assets/accounting/generated/accounting-retail-close-2026.webp'),
 'accounting-stock-receipt-2026':require('../assets/accounting/generated/accounting-stock-receipt-2026.webp'),
 'accounting-purchase-match-2026':require('../assets/accounting/generated/accounting-purchase-match-2026.webp'),
});
function SectionPhoto({photo}:{photo:any}){
 const assetId=topicPhotoAssetId(photo);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{setFailed(false);},[assetId]);
 const source=assetId?GENERATED_PHOTO_ASSETS[assetId]:null;
 if(!source||failed)return null;
 return <Image accessible accessibilityLabel={photo.alt} source={source} onError={()=>setFailed(true)} resizeMode="cover" style={s.sectionPhoto}/>;
}
type Answer={exercise_id:string;answer:string};
type Homework={response:string;version:number;submitted_at:string|null;updated_at:string}|null;
type CoachResult={ok:true;verdict:'needs_revision'|'possibly_ready'|'uncertain';reply:string;next_step:string;agent_online?:boolean;math_error?:boolean};
type CoachMessage=CoachResult&{mode:'hint'|'review'};
function Fold({title,children}:{title:string;children:React.ReactNode}){
 const [open,setOpen]=useState(false);
 return <View style={s.fold}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} aria-expanded={open} style={s.accordionButton} onPress={()=>setOpen(v=>!v)}>
   <Text style={[s.label,{flex:1}]}>{title}</Text><Text style={s.label}>{open?'−':'+'}</Text>
  </Pressable>
  {open&&<View style={{gap:9,paddingBottom:10}}>{children}</View>}
 </View>;
}
function Terms({entries,passage}:{entries:any[];passage:string}){
 const nearby=nearbyTerms(entries,passage);
 if(!entries?.length)return null;
 const list=nearby.length?[...nearby,...entries.filter(g=>!nearby.includes(g))]:entries;
 return <Fold title={nearby.length?'Co to znaczy? Pojęcia z tego fragmentu':'Słownik tego tematu'}>
   {list.slice(0,4).map((g,i)=><View key={i} style={s.wordRow}><Text style={s.label}>{g.term}</Text><Text selectable style={s.bodySmall}>{glossaryExplanation(g)}</Text></View>)}
   {list.length>4&&<Fold title="Pozostałe pojęcia">{list.slice(4).map((g,i)=><View key={i} style={s.wordRow}><Text style={s.label}>{g.term}</Text><Text selectable style={s.bodySmall}>{glossaryExplanation(g)}</Text></View>)}</Fold>}
 </Fold>;
}
function Reading({groups,shown,onMore}:{groups:string[][];shown:number;onMore:()=>void}){
 return <View style={{gap:13}}>
  {groups.slice(0,shown).map((lines,i)=><View key={i} style={{gap:10}}>{lines.map((p,j)=><Text key={j} selectable style={s.body}>{p}</Text>)}</View>)}
  {shown<groups.length&&<Pressable accessibilityRole="button" style={s.primaryButton} onPress={onMore}>
    <Text style={s.primaryButtonText}>Czytaj dalej · fragment {shown+1} z {groups.length}</Text>
  </Pressable>}
 </View>;
}
function WorkedExample({example,index,total}:{example:{title:string;steps?:string[];result?:string;prediction?:string};index:number;total:number}){
 const steps=Array.isArray(example.steps)?example.steps:[];
 const [visible,setVisible]=useState(example.prediction?0:1);
 const finished=visible>steps.length;
 return <View style={s.card}>
  <Text style={s.eyebrowDark}>PRZYKŁAD {index+1} / {total}</Text>
  <Text accessibilityRole="header" style={s.h2}>{example.title}</Text>
  {example.prediction&&<View style={s.guideNotice}><Text style={s.label}>Zanim poznasz rozwiązanie</Text><Text selectable style={s.body}>{example.prediction}</Text></View>}
  {steps.slice(0,visible).map((part,i)=><View key={i} style={s.guidedStep}><Text style={s.guidedNumber}>{i+1}</Text><Text selectable style={[s.body,{flex:1}]}>{part}</Text></View>)}
  <Text accessibilityLiveRegion="polite" style={s.small}>{finished?'Rozwiązanie odkryte':`Widoczne kroki: ${Math.min(visible,steps.length)} z ${steps.length}`}</Text>
  {finished&&!!example.result&&<View style={s.resultBox}><Text style={s.label}>Wynik przykładu</Text><Text selectable style={s.body}>{example.result}</Text></View>}
  <View style={s.nextControls}>
   {finished?<Pressable accessibilityRole="button" style={s.backButton} onPress={()=>setVisible(example.prediction?0:1)}><Text style={s.buttonText}>Prześledź jeszcze raz</Text></Pressable>:
    <>
     <Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>setVisible(value=>Math.min(value+1,steps.length+1))}><Text style={s.primaryButtonText}>{visible===steps.length?'Sprawdź wynik przykładu':visible===0?'Zobacz pierwszy krok':'Odkryj następny krok'}</Text></Pressable>
     {visible<steps.length&&<Pressable accessibilityRole="button" style={s.backButton} onPress={()=>setVisible(steps.length+1)}><Text style={s.buttonText}>Pokaż całe rozwiązanie</Text></Pressable>}
    </>}
  </View>
 </View>;
}
function Task({exercise,topicNo,userId,initial,onSaved,starter,glossary,working,onEdit,onLock}:{starter:any;glossary:any[];working?:string;onEdit:(v:string)=>void;onLock:(lock:boolean)=>void;exercise:any;topicNo:number;userId:string;initial:string;onSaved:(id:string,answer:string)=>void}){
 const [order]=useState<number[]>(()=>displayChoices(exercise));
 const [answer,setAnswer]=useState(working??initial),[feedback,setFeedback]=useState<any>(()=>initial&&(working??initial)===initial ? checkExercise(exercise,initial) : null);
 const alreadyCorrect=!!initial&&checkExercise(exercise,initial).correct;
 const [saving,setSaving]=useState(false),[saved,setSaved]=useState(Boolean(initial)),[saveError,setSaveError]=useState('');
 const [hint,setHint]=useState(''),[hintBusy,setHintBusy]=useState(false),[hintError,setHintError]=useState('');
 const lock=useRef(false),hintLock=useRef(false);
 const change=(v:string)=>{if(lock.current||alreadyCorrect)return;onEdit(v);setAnswer(v);setFeedback(null);setSaved(false);setSaveError('');};
 async function askQuizHint(){
  if(hintLock.current||typeof exercise?.id!=='string')return;
  hintLock.current=true;setHintBusy(true);setHintError('');
  try{
   const {data,error:requestError}=await supabase.functions.invoke<{ok?:boolean;reply?:string}>('ta-accounting-lesson-coach',{
    body:{topic_no:topicNo,mode:'hint',exercise_id:exercise.id}
   });
   if(requestError||!data?.ok||!data.reply)throw new Error('Anielka jest chwilowo niedostępna. Możesz nadal ćwiczyć i poprawiać odpowiedź.');
   setHint(data.reply);
  }catch(e:any){setHintError(String(e?.message||'Nie udało się pobrać wskazówki.'))}
  finally{hintLock.current=false;setHintBusy(false);}
 }
 async function check(){
  if(lock.current||alreadyCorrect)return;
  const result=checkExercise(exercise,answer);
  setFeedback(result);setSaved(false);setSaveError('');
  if(!result.valid)return;
  lock.current=true;onLock(true);setSaving(true);
  try{
   const write=await supabase.from('ta_accounting_core_answers_v3').upsert(
    {user_id:userId,topic_no:topicNo,exercise_id:exercise.id,answer,updated_at:new Date().toISOString()},
    {onConflict:'user_id,topic_no,exercise_id'}
   ).select('updated_at').single();
   if(write.error)throw write.error;
   setSaved(true);
   onSaved(exercise.id,answer);
  }catch{setSaveError('Odpowiedź została sprawdzona lokalnie, ale nie zapisała się na koncie. Spróbuj ponownie.');}
  finally{lock.current=false;onLock(false);setSaving(false);}
 }
 return <View style={s.task}>
  <Text style={s.body}>{exercise.prompt}</Text>
  {exercise.type==='choice'?order.map(i=><Pressable key={i} accessibilityRole="radio" aria-checked={answer===String(i)} accessibilityState={{checked:answer===String(i),disabled:saving||alreadyCorrect}} disabled={saving||alreadyCorrect} onPress={()=>change(String(i))} style={[s.option,answer===String(i)&&s.selected]}>
   <Text style={s.body}>{answer===String(i)?(alreadyCorrect?'✓ ':'● '):'○ '}{exercise.choices[i]}</Text>
  </Pressable>):<View style={s.row}>
   <TextInput accessibilityLabel="Odpowiedź liczbowa" editable={!saving&&!alreadyCorrect} value={answer} onChangeText={v=>change(v.replace(/^−/,'-'))} inputMode="decimal"  maxLength={100} placeholder="Wpisz wynik" style={s.input}/>
   <Text style={s.small}>{exercise.unit||''}</Text>
   {/ujemn/i.test(exercise.prompt)&&!alreadyCorrect&&<Pressable accessibilityRole="button" disabled={saving} style={s.backButton} onPress={()=>change(answer.startsWith('-')?answer.slice(1):'-'+answer.replace(/^\+/,''))}><Text style={s.buttonText}>± Zmień znak</Text></Pressable>}
  </View>}
  {!alreadyCorrect&&<View style={s.coachActions}>
   <Pressable accessibilityRole="button" disabled={hintBusy||saving} onPress={()=>void askQuizHint()} style={s.coachButton}>
    <Text style={s.coachButtonText}>{hintBusy?'Anielka wyjaśnia…':'💡 Anielka — wyjaśnij pytanie'}</Text>
   </Pressable>
   <Pressable disabled={saving} accessibilityRole="button" onPress={()=>void check()} style={[s.homeworkButton,s.homeworkButtonPrimary]}>
    <Text style={s.homeworkButtonPrimaryText}>{saving?'Zapisywanie…':'Sprawdź odpowiedź →'}</Text>
   </Pressable>
  </View>}
  {!!hint&&<View style={s.coachFeedback}><Text style={s.label}>💬 Anielka podpowiada</Text><Text style={s.bodySmall}>{hint}</Text><Text style={s.small}>Ta wskazówka nie zalicza ćwiczenia.</Text></View>}
  {!!hintError&&<Text accessibilityRole="alert" style={s.warning}>{hintError}</Text>}
  {feedback&&<View accessibilityLiveRegion="polite" style={feedback.valid&&feedback.correct?s.success:s.warning}>
   <Text style={s.label}>{!feedback.valid?feedback.message:feedback.correct?'Poprawnie!':'Spróbuj jeszcze raz'}</Text>
   {feedback.valid&&feedback.correct&&<Text selectable style={s.body}>{feedback.explanation}</Text>}
   {feedback.valid&&!feedback.correct&&<Text style={s.body}>{exercise.hint||retryTip(exercise,starter,answer)}</Text>}
  </View>}
  {saved&&alreadyCorrect&&<Text style={s.small}>Poprawna odpowiedź zapisana na koncie.</Text>}
  {!alreadyCorrect&&<Terms entries={glossary} passage={exercise.prompt}/>}
  {!!saveError&&<Text accessibilityRole="alert" style={s.warning}>{saveError}</Text>}
 </View>;
}
// Short, ungraded checks stay local. They never write to the exercise or homework tables.
function Reflection({value}:{value:any}){
 const [choice,setChoice]=useState<number|null>(null);
 if(!value||typeof value.prompt!=='string'||!Array.isArray(value.options)||value.options.length<2||
    !Number.isInteger(value.correct)||!value.options[value.correct]||
    !value.options.every((x:any)=>typeof x?.text==='string'&&typeof x?.feedback==='string'))return null;
 return <View style={s.guideNotice}>
  <Text style={s.label}>Sprawdź się bez oceny</Text>
  <Text style={s.body}>{value.prompt}</Text>
  {value.options.map((opt:{text:string},i:number)=><Pressable key={i} accessibilityRole="button" accessibilityState={{selected:choice===i}} style={[s.option,choice===i&&s.selected]} onPress={()=>setChoice(i)}>
   <Text style={s.body}>{opt.text}</Text>
  </Pressable>)}
  {choice!==null&&<View accessibilityLiveRegion="polite" style={choice===value.correct?s.success:s.warning}>
   <Text style={s.label}>{choice===value.correct?'Dobrze!':'Spróbuj jeszcze raz'}</Text>
   <Text style={s.body}>{value.options[choice].feedback}</Text>
  </View>}
 </View>;
}
export default function TematKsiegowosci(){
 const params=useLocalSearchParams<{temat?:string;start?:string}>(),router=useRouter();
 const raw=typeof params.temat==='string'?params.temat:'',topic=/^(?:[1-9]|[1-9][0-9]|100)$/.test(raw)?Number(raw):null;
 const readIntro=topic===1&&params.start==='wstep';
 const [lesson,setLesson]=useState<Lesson|null>(null);
 const [answers,setAnswers]=useState<Record<string,string>>({});
 const [userId,setUserId]=useState('');
 const [homework,setHomework]=useState<Homework>(null);
 const [homeworkText,setHomeworkText]=useState('');
 const [coachMessage,setCoachMessage]=useState<CoachMessage|null>(null);
 const [coachDraft,setCoachDraft]=useState('');
 const [coachBusy,setCoachBusy]=useState(false),[coachError,setCoachError]=useState('');
 const homeworkTextRef=useRef(''),saveLock=useRef(false),coachLock=useRef(false);
 const [homeworkReady,setHomeworkReady]=useState(false);
 const [homeworkBusy,setHomeworkBusy]=useState(false);
 const [homeworkError,setHomeworkError]=useState('');
 const [homeworkMessage,setHomeworkMessage]=useState('');
 const [busy,setBusy]=useState(true),[error,setError]=useState(''),[warning,setWarning]=useState('');
 const compact=useWindowDimensions().width<650;
 const [plan,setPlan]=useState(false),[checking,setChecking]=useState(false);
 const [working,setWorking]=useState<Record<string,string>>({});
 const [step,setStep]=useState<LearningStep>('learn');
 const [sectionIndex,setSectionIndex]=useState(0),[exampleIndex,setExampleIndex]=useState(0),[quizIndex,setQuizIndex]=useState(0);
 const [introComplete,setIntroComplete]=useState(false);
 const [readThrough,setReadThrough]=useState<Record<number,number>>({});
 const [showExtraHomework,setShowExtraHomework]=useState(false),[showGlossary,setShowGlossary]=useState(false),[showSources,setShowSources]=useState(false);
 const [workshopIndex,setWorkshopIndex]=useState<number|null>(null);
 const [showFacts,setShowFacts]=useState(false);
 const scroll=useRef<React.ComponentRef<typeof ScrollView>>(null);
 const serial=useRef(0),owner=useRef('');
 const load=useCallback(async()=>{
  const run=++serial.current;setChecking(false);setWorking({});setReadThrough({});setPlan(false);setBusy(true);setLesson(null);setError('');setWarning('');setAnswers({});setHomework(null);setHomeworkText('');homeworkTextRef.current='';setHomeworkReady(false);setHomeworkError('');setHomeworkMessage('');
  setCoachMessage(null);setCoachDraft('');setCoachBusy(false);setCoachError('');
  try{
   if(topic===null)throw new Error('Nieprawidłowy numer tematu.');
   const u=await supabase.auth.getUser();
   if(run!==serial.current)return;
   if(u.error||!u.data.user){router.replace('/konto');return;}
   owner.current=u.data.user.id;setUserId(owner.current);
   const overview=await supabase.rpc('ta_accounting_overview');
   if(run!==serial.current)return;
   if(overview.error)throw new Error('Ten temat wymaga dostępu do kursu lub uprawnień właściciela.');
   const r=await supabase.from('ta_accounting_core_materials_v3')
     .select('topic_no,title_pl,learning_goal,editorial_status,legal_as_of,material,body_text').eq('topic_no',topic).maybeSingle();
   if(run!==serial.current)return;
   if(r.error)throw new Error('Nie udało się odczytać opracowania. Spróbuj ponownie.');
   if(!r.data)throw new Error('Ten temat nie ma jeszcze udostępnionej lekcji. Wróć do programu.');
   setLesson(r.data as Lesson);
   const a=await supabase.from('ta_accounting_core_answers_v3').select('exercise_id,answer')
     .eq('user_id',owner.current).eq('topic_no',topic);
   if(run!==serial.current)return;
   if(a.error)throw new Error('Nie udało się odczytać poprzednich odpowiedzi; zapis nowych jest wstrzymany, aby ich nie nadpisać.');
   const previousAnswers=Object.fromEntries(((a.data||[]) as Answer[]).map(v=>[v.exercise_id,v.answer]));
   setAnswers(previousAnswers);
   const h=await supabase.from('ta_accounting_core_homework_v3')
     .select('response,version,submitted_at,updated_at')
     .eq('user_id',owner.current).eq('topic_no',topic).maybeSingle();
   if(run!==serial.current)return;
   if(h.error)throw new Error('Nie udało się odczytać pracy domowej. Zapis jest zablokowany, aby nie nadpisać wcześniejszej wersji.');
   setHomework((h.data||null) as Homework);
   setHomeworkText(h.data?.response||'');homeworkTextRef.current=h.data?.response||'';
   setHomeworkReady(true);
   const exercises=Array.isArray(r.data.material?.exercises)?r.data.material.exercises:[];
   const firstOpen=exercises.findIndex((exercise:any)=>!checkExercise(exercise,previousAnswers[exercise.id]).correct);
   if(exercises.length && (Object.keys(previousAnswers).length || h.data)){
    setQuizIndex(Math.max(0,firstOpen));
    if(readIntro)setStep('learn');
    else if(firstOpen<0)setStep(homeworkSubmitted(h.data)?'summary':'homework');
    else setStep(Object.keys(previousAnswers).length?'practice':'learn');
   }
  }catch(e:any){if(run===serial.current)setError(e?.message||'Błąd odczytu lekcji.');}
  finally{if(run===serial.current)setBusy(false);}
 },[topic,router,readIntro]);
 useEffect(()=>{setStep('learn');setSectionIndex(0);setExampleIndex(0);setQuizIndex(0);setIntroComplete(false);setShowExtraHomework(false);setShowGlossary(false);setShowSources(false);setShowFacts(false);setWorkshopIndex(null);},[topic,readIntro]);
 useEffect(()=>{void load();return()=>{++serial.current;};},[load]);
 useEffect(()=>{
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
   if(owner.current && owner.current!==(session?.user?.id||'')){
    ++serial.current;owner.current='';setLesson(null);setAnswers({});setHomework(null);setHomeworkText('');homeworkTextRef.current='';setCoachMessage(null);setCoachDraft('');setCoachError('');setHomeworkReady(false);setUserId('');router.replace('/konto');
   }
  });
  return()=>subscription.unsubscribe();
 },[router]);
 async function askAnielka(mode:'hint'|'review'):Promise<CoachResult|null>{
  const draft=homeworkTextRef.current.trim();
  if(topic===null||!lesson||!userId||owner.current!==userId||coachLock.current)return null;
  const local=draftGuidance(draft);
  if(mode==='review'&&local.kind==='math_error'){
   const result:CoachResult={ok:true,verdict:'needs_revision',reply:local.message,next_step:'Popraw obliczenie, opisz dane i sprawdź ponownie.',agent_online:false,math_error:true};
   setCoachMessage({...result,mode});setCoachDraft(draft);setCoachError('');
   return result;
  }
  if(mode==='review'&&local.kind==='empty'){
   const result:CoachResult={ok:true,verdict:'needs_revision',reply:local.message,next_step:'Wpisz choć jedną próbę rozwiązania.',agent_online:false};
   setCoachMessage({...result,mode});setCoachDraft(draft);setCoachError('');
   return result;
  }
  coachLock.current=true;setCoachBusy(true);setCoachError('');
  const run=serial.current;
  try{
   const {data,error:invokeError}=await supabase.functions.invoke<CoachResult>('ta-accounting-lesson-coach',{
    body:{topic_no:topic,mode,draft:draft.slice(0,3200)}
   });
   if(invokeError||!data?.ok||typeof data.reply!=='string'){
    let code='coach_unavailable';
    try{const context=(invokeError as any)?.context;if(context?.json)code=String((await context.json())?.error||code);}catch{}
    const mapped:Record<string,string>={
     daily_limit:'Anielka ma dziś wykorzystany limit rozmów. Możesz nadal zapisać pracę i skorzystać z przykładów w lekcji.',
     omit_personal_identifiers:'Nie wysyłaj Anielce prawdziwych adresów, e-maili, numerów dokumentów ani danych klientów. Użyj fikcyjnego przykładu.',
     lesson_not_available:'Nie udało się potwierdzić dostępu do tej lekcji. Odśwież stronę po zalogowaniu.',
     retry_request:'Dwa sprawdzenia uruchomiły się równocześnie. Spróbuj ponownie.',
     coach_unavailable:'Anielka jest chwilowo niedostępna. Zapis szkicu i zwykłe ćwiczenia nadal działają.'
    };
    throw new Error(mapped[code]||mapped.coach_unavailable);
   }
   if(run!==serial.current||draft!==homeworkTextRef.current.trim())return null;
   setCoachMessage({...data,mode});setCoachDraft(draft);
   return data;
  }catch(e:any){
   if(run===serial.current)setCoachError(String(e?.message||'Anielka jest chwilowo niedostępna.'));
   return null;
  }finally{coachLock.current=false;if(run===serial.current)setCoachBusy(false);}
 }
 async function saveHomework(submit:boolean){
  if(saveLock.current||homeworkBusy||!homeworkReady||busy||topic===null||!lesson||!userId||owner.current!==userId)return;
  setHomeworkError('');setHomeworkMessage('');
  const local=draftGuidance(homeworkText);
  if(submit&&(!homeworkCanSubmit(homeworkText)||local.blocksSubmit)){
   setHomeworkError(local.message);
   return;
  }
  if(submit&&(sectionProgress?.passed!==true||qualityIssue)){
   setHomeworkError(qualityIssue||'Dokończ ćwiczenia przed oddaniem pracy. Możesz już zapisać szkic.');return;
  }
  const run=serial.current,activeUser=userId;
  saveLock.current=true;setHomeworkBusy(true);
  try{
   const answer=await supabase.rpc('ta_accounting_core_homework_save',{
    p_topic_no:topic,p_response:homeworkText,p_submit:submit,
    p_expected_version:homeworkVersion(homework)
   });
   if(run!==serial.current||owner.current!==activeUser)return;
   if(answer.error||!answer.data||answer.data.user_id!==activeUser||answer.data.topic_no!==topic)
    throw answer.error||new Error('Serwer nie potwierdził zapisu Twojej pracy.');
   setHomework(answer.data as Homework);
   setHomeworkText(answer.data.response);homeworkTextRef.current=answer.data.response;
   setHomeworkMessage(submit?'Praca oddana. Porównaj swoje obliczenia z kluczem poniżej.':
    'Szkic zapisany na Twoim koncie. '+(local.kind==='math_error'?'Uwaga: '+local.message:'Możesz poprosić Anielkę o wskazówkę.'));
  }catch(err:any){
   if(run===serial.current&&err?.code==='22023'){setHomeworkError(err.message);return;}
   if(run===serial.current)setHomeworkError((['PT409','40001'].includes(err?.code)?
     'Konflikt wersji — ktoś zapisał nowszą pracę w drugim oknie. Skopiuj własny tekst przed odświeżeniem. ':
     'Nie udało się zapisać pracy. Skopiuj tekst przed odświeżeniem. ')+(err?.message||''));
  }finally{saveLock.current=false;if(run===serial.current)setHomeworkBusy(false);}
 }
 function downloadHomeworkWorksheet(){
  if(topic===null||!lesson||!lesson.material?.practice)return;
  if(Platform.OS!=='web'||typeof document==='undefined'||typeof window==='undefined'){
   setHomeworkError('Arkusz CSV pobierzesz po otwarciu kursu w przeglądarce.');
   return;
  }
  try{
   const csv=buildHomeworkCsv(topic,lesson.title_pl,lesson.material.practice);
   const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
   const url=URL.createObjectURL(blob);
   const a=document.createElement('a');
   a.href=url;a.download=homeworkSheetFilename(topic);a.style.display='none';
   document.body.appendChild(a);
   a.click();a.remove();
   window.setTimeout(()=>URL.revokeObjectURL(url),5000);
   setHomeworkError('');
  }catch{
   setHomeworkError('Nie można przygotować arkusza. Skorzystaj z polecenia wyświetlonego w lekcji.');
  }
 }
 const m=lesson?.material||{};
 const extras=React.useMemo(()=>accountingSupplements(lesson?.material),[lesson?.material]);
 const savedRows=topic!==null?Object.entries(answers).map(([exercise_id,answer])=>({topic_no:topic,exercise_id,answer})):[];
 const progress=buildCorePracticeProgress(
  topic!==null&&lesson?[{topic_no:topic,status:lesson.editorial_status}]:[],
  topic!==null&&lesson?[{topic_no:topic,material:m}]:[],
  savedRows,{materialsReady:!!lesson,answersReady:!!userId});
 const sectionProgress=topic!==null?progress.byTopic[topic]:null;
 const hasHomework=homeworkReady&&homeworkSubmitted(homework)&&homeworkText===homework?.response;
 const nextReady=sectionProgress?.passed===true&&hasHomework;
 const draftCheck=draftGuidance(homeworkText);
 const qualityIssue=draftCheck.blocksSubmit||hasHomework?null:submissionIssue(homeworkText,m.practice?.task);
 const canHandIn=sectionProgress?.passed===true&&!hasHomework&&!qualityIssue&&!draftCheck.blocksSubmit&&homeworkCanSubmit(homeworkText);
 const starter=m.beginner?.focus&&m.beginner.scene&&m.beginner.why&&m.beginner.check&&m.beginner.answer?m.beginner:null;
 const currentCoachMessage=coachDraft===homeworkText.trim()?coachMessage:null;

 const sections=Array.isArray(m.sections)?m.sections:[];
 const currentSection=sections[Math.min(sectionIndex,Math.max(0,sections.length-1))];
 const blocks=readingBlocks(currentSection);
 const shown=readThrough[sectionIndex]||1;
 const sectionRead=shown>=blocks.length;
 const documentPractice=topic===1?introComplete&&sectionIndex===4&&sectionRead:!introComplete;
 const photoStart=Number.isInteger(m.photo_start_section)&&m.photo_start_section>0?m.photo_start_section-1:0;
 const photoIndex=(sectionIndex-photoStart)*2;
 const examples=Array.isArray(m.examples)?m.examples:[];
 const example=examples[exampleIndex];
 const tables=Array.isArray(m.tables)?m.tables:[];
 const currentTable=tables[exampleIndex];
 const exercises=Array.isArray(m.exercises)?m.exercises:[];
 const currentExercise=exercises[Math.min(quizIndex,Math.max(0,exercises.length-1))];
 const currentPassed=!!currentExercise&&checkExercise(currentExercise,answers[currentExercise.id]).correct;
 const firstMissing=exercises.findIndex((e:any)=>!checkExercise(e,answers[e.id]).correct);
 const guide=topic===null?null:BEGINNER_GUIDES[topic]||null;
 const position=LESSON_STEPS.findIndex(v=>v.id===step);
 function goStep(next:LearningStep){
  if(checking||homeworkBusy)return;
  setPlan(false);
  if(next==='practice'&&firstMissing>=0)setQuizIndex(firstMissing);
  setStep(next);
  scroll.current?.scrollTo({y:0,animated:false});
 }
 function changePart(kind:'section'|'example'|'quiz',next:number){
  if(checking||homeworkBusy)return;
  if(kind==='section')setSectionIndex(next);
  if(kind==='example')setExampleIndex(next);
  if(kind==='quiz')setQuizIndex(next);
  scroll.current?.scrollTo({y:0,animated:false});
 }
 return <ScrollView ref={scroll} style={s.page} contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
  <View style={s.topBar}><Link href={{pathname:'/program-ksiegowosci',params:topic===null?{}:{section:String(Math.ceil(topic/10))}}} style={s.link}>← Program kursu</Link><Text style={s.small}>Temat {topic||'—'} / 100</Text></View>
  {busy&&<ActivityIndicator accessibilityLabel="Odczytywanie lekcji"/>}
  { !!error&&<View style={s.card}><Text accessibilityRole="alert" style={s.warning}>{error}</Text><Pressable accessibilityRole="button" onPress={()=>void load()} style={s.button}><Text style={s.buttonText}>Wczytaj ponownie</Text></Pressable></View>}
  {!!warning&&<Text style={s.warning}>{warning}</Text>}
  {!busy&&lesson&&!error&&<View style={s.lessonBody}>
   {step==='learn'&&!introComplete?<View style={s.lessonHero}>
    <Text style={s.heroKicker}>KSIĘGOWOŚĆ OD PODSTAW</Text>
    <Text accessibilityRole="header" style={s.lessonTitle}>{starter?.focus||(lesson.topic_no===1?'Czym jest księgowość? Zacznijmy od zera':lesson.title_pl)}</Text>
    <Text style={s.lessonGoal}>{starter?.scene||guide?.intro||lesson.learning_goal}</Text>
   </View>:<Text accessibilityRole="header" style={s.topicLabel}>{lesson.title_pl}</Text>}
   {compact&&<Pressable accessibilityRole="button" accessibilityState={{expanded:plan}} aria-expanded={plan} style={s.plan} onPress={()=>setPlan(v=>!v)}>
    <Text style={s.label}>{position+1}/5 · {LESSON_STEPS[position]?.label}</Text>
    <Text style={s.buttonText}>{plan?'Zwiń plan −':'Plan lekcji +'}</Text>
   </Pressable>}
   {(!compact||plan)&&<View style={s.stepRail}>
    {LESSON_STEPS.map((item,i)=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.label+' — '+item.hint} accessibilityState={{selected:step===item.id}} aria-current={step===item.id?"step":undefined}
     disabled={checking||homeworkBusy} onPress={()=>goStep(item.id)} style={[s.stepTile,step===item.id&&s.stepTileActive]}>
     <Text style={[s.stepTitle,step===item.id&&s.stepTitleActive]}>{i+1}. {item.label}</Text>
    </Pressable>)}
   </View>}
   {step==='learn'&&<View style={s.stageBody}>
    {!introComplete&&<View style={s.card}>
     {starter?<><Text style={s.eyebrowDark}>JAK TO ROZUMIEĆ</Text>
      <Text selectable style={s.body}>{starter.why}</Text>
      {lesson.topic_no===1?<View style={s.challenge}>
       <Text style={s.label}>Na początek</Text>
       {sections.slice(0,4).map((part:any,i:number)=><Text key={i} style={s.bodySmall}>{part.heading}</Text>)}
      </View>:<View style={s.challenge}>
       <Text style={s.label}>A gdy zmieni się jeden szczegół?</Text>
       <Text style={s.body}>{starter.check}</Text>
       <Fold key={lesson.topic_no} title="Porównaj swój tok myślenia"><Text selectable style={s.body}>{starter.answer}</Text></Fold>
      </View>}</>:<>
       <Text style={s.h2}>Najpierw zrozum, o co chodzi</Text>
       <Text style={s.body}>{m.intro||lesson.learning_goal}</Text>
     </>}
     {guide?<Fold title="Podstawowe pojęcia">{guide.items.map((item,i)=><View key={i} style={s.wordRow}>
       <Text style={s.label}>{item.title}</Text><Text style={s.bodySmall}>{item.description}</Text>
     </View>)}</Fold>:<Terms entries={m.glossary} passage={(starter?.why||m.intro||'')+' '+lesson.title_pl}/>}
    </View>}
    {!introComplete&&<View style={s.nextControls}>
      <Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>{setIntroComplete(true);setSectionIndex(0);scroll.current?.scrollTo({y:0,animated:false});}}><Text style={s.primaryButtonText}>Rozumiem — pokaż pierwszą część →</Text></Pressable>
    </View>}
    {introComplete&&currentSection&&<View style={s.card}>
     <Text style={s.eyebrowDark}>CZĘŚĆ {sectionIndex+1} / {sections.length}</Text>
     <Text accessibilityRole="header" style={s.h2}>{String(currentSection.heading||'Poznaj temat').replace(/^\d+\.\s*/,'')}</Text>
     {sectionIndex===0&&!!m.intro&&<Fold title="Cel lekcji i wprowadzenie"><Text style={s.bodySmall}>{lesson.learning_goal}</Text><Text style={s.bodySmall}>{m.intro}</Text></Fold>}
     <Reading key={lesson.topic_no+'-'+sectionIndex} groups={blocks} shown={shown} onMore={()=>setReadThrough(prev=>({...prev,[sectionIndex]:(prev[sectionIndex]||1)+1}))}/>
     <Terms key={'terms'+sectionIndex} entries={m.glossary} passage={[currentSection.heading,...(currentSection.paragraphs||[])].join(' ')}/>
     {typeof currentSection.curiosity?.text==='string'&&!!currentSection.curiosity.text.trim()&&<View style={s.curiosityBox}>
      <Text style={s.curiosityTitle}>💡 Ciekawostka</Text><Text style={s.body}>{currentSection.curiosity.text}</Text>
     </View>}
     <SectionPhoto photo={currentSection.photo}/>
     {sectionRead&&currentSection.reflection&&<Reflection key={lesson.topic_no+'-review-'+sectionIndex} value={currentSection.reflection}/>}
     {photoIndex>=0&&Array.isArray(m.photo_practice)&&<PhotoPractice key={lesson.topic_no+'-section-'+sectionIndex} cards={m.photo_practice.slice(photoIndex,photoIndex+2)}/>}
    </View>}
    {documentPractice&&!!m.document_decision&&<Fold title="Przećwicz decyzję na dokumencie"><DocumentDecision key={lesson.topic_no} value={m.document_decision}/></Fold>}
    {documentPractice&&!!m.walkthrough&&<Fold title="Przejdź przez przykład z pomocą"><AccountingWalkthrough key={lesson.topic_no} value={m.walkthrough}/></Fold>}
    {introComplete&&<View style={s.nextControls}>
       {sectionIndex===0&&<Pressable accessibilityRole="button" style={s.backButton} onPress={()=>{setIntroComplete(false);scroll.current?.scrollTo({y:0,animated:false});}}><Text style={s.buttonText}>← Podstawy</Text></Pressable>}
       {sectionIndex>0&&<Pressable accessibilityRole="button" style={s.backButton} onPress={()=>changePart('section',sectionIndex-1)}><Text style={s.buttonText}>← Poprzednia część</Text></Pressable>}
       {shown<blocks.length?null:sectionIndex<sections.length-1?<Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>changePart('section',sectionIndex+1)}><Text style={s.primaryButtonText}>Następna część →</Text></Pressable>:
        <Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>goStep('example')}><Text style={s.primaryButtonText}>Zobacz przykład →</Text></Pressable>}
    </View>}
   </View>}
   {step==='example'&&<View style={s.stageBody}>
    {!example&&currentTable&&<Text style={s.bodySmall}>Sprawdź, co oznaczają nagłówki, a następnie przeczytaj jeden wiersz od lewej do prawej.</Text>}
    {example&&<WorkedExample key={lesson.topic_no+'-'+exampleIndex} example={example} index={exampleIndex} total={examples.length}/>}
    {currentTable&&<Fold key={exampleIndex} title="Zobacz tabelę do przykładu"><View style={s.card}><Text style={s.label}>{currentTable.title}</Text>
     <ScrollView horizontal><View><View style={s.tableRow}>{(currentTable.columns||currentTable.headers||[]).map((v:string,i:number)=><Text key={i} style={[s.cell,s.headCell]}>{v}</Text>)}</View>
      {(currentTable.rows||[]).map((row:any[],i:number)=><View key={i} style={s.tableRow}>{row.map((value:any,j:number)=><Text key={j} style={s.cell}>{String(value)}</Text>)}</View>)}
     </View></ScrollView>
    </View></Fold>}
    <View style={s.nextControls}>
     {exampleIndex>0&&<Pressable accessibilityRole="button" style={s.backButton} onPress={()=>changePart('example',exampleIndex-1)}><Text style={s.buttonText}>← Poprzedni przykład</Text></Pressable>}
     {exampleIndex<Math.max(examples.length,tables.length)-1?<Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>changePart('example',exampleIndex+1)}><Text style={s.primaryButtonText}>Następny przykład →</Text></Pressable>:
      <Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>goStep('practice')}><Text style={s.primaryButtonText}>Teraz spróbuj sam →</Text></Pressable>}
    </View>
    <Fold title="Dodatkowe przykłady, dokumenty i warsztaty">
     {m.photo_practice&&<PhotoPractice key={lesson.topic_no+'-photos'} cards={m.photo_practice}/>}
     {m.worksheet_demo&&<WorksheetDemo key={lesson.topic_no} value={m.worksheet_demo}/>}
    {extras.workshops.length>0&&<View style={s.card} testID="accounting-workshops">
     <Text accessibilityRole="header" style={s.h2}>Warsztaty krok po kroku</Text>
     {extras.workshops.map((w,i)=><View key={i} style={s.gloss}>
       <Pressable accessibilityRole="button" accessibilityState={{expanded:workshopIndex===i}} aria-expanded={workshopIndex===i}
         onPress={()=>setWorkshopIndex(workshopIndex===i?null:i)} style={s.accordionButton}>
         <Text style={[s.label,{flex:1}]}>{w.title}</Text><Text style={s.label}>{workshopIndex===i?'−':'+'}</Text>
       </Pressable>
       {workshopIndex===i&&<View style={{gap:10}}>
         {w.steps.map((line,j)=><View key={j} style={s.guidedStep}><Text style={s.guidedNumber}>{j+1}</Text><Text selectable style={[s.body,{flex:1}]}>{line.replace(/^\d+[.)]\s+/,'')}</Text></View>)}
         {!!w.result&&<View style={s.resultBox}><Text style={s.label}>Wynik warsztatu</Text><Text selectable style={s.body}>{w.result}</Text></View>}
       </View>}
     </View>)}
    </View>}
    </Fold>
   </View>}
   {step==='practice'&&<View style={s.stageBody}>
    <View style={s.card}>
     <Text accessibilityRole="header" style={s.label}>Tu rozwiązujesz ćwiczenia · {sectionProgress?.correct||0} poprawnych</Text>
     <Text style={s.eyebrowDark}>ĆWICZENIE {exercises.length?quizIndex+1:0} Z {(m.exercises||[]).length}</Text>
     {currentExercise?<Task key={lesson.topic_no+'-'+currentExercise.id} starter={starter} glossary={m.glossary} working={working[currentExercise.id]} onEdit={v=>setWorking(old=>({...old,[currentExercise.id]:v}))} onLock={setChecking} exercise={currentExercise} topicNo={lesson.topic_no} userId={userId} initial={answers[currentExercise.id]||''} onSaved={(id,answer)=>setAnswers(old=>({...old,[id]:answer}))}/>:<Text style={s.body}>W tym temacie nie ma ćwiczeń do zapisania.</Text>}
    </View>
    <View style={s.nextControls}>
     {quizIndex>0&&<Pressable accessibilityRole="button" style={s.backButton} onPress={()=>changePart('quiz',quizIndex-1)}><Text style={s.buttonText}>← Poprzednie ćwiczenie</Text></Pressable>}
     {currentPassed&&quizIndex<exercises.length-1&&<Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>changePart('quiz',quizIndex+1)}><Text style={s.primaryButtonText}>Następne ćwiczenie →</Text></Pressable>}
     {currentPassed&&quizIndex===exercises.length-1&&(sectionProgress?.passed?
      <Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>goStep('homework')}><Text style={s.primaryButtonText}>Przejdź do pracy domowej →</Text></Pressable>:
      <Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>goStep('practice')}><Text style={s.primaryButtonText}>Uzupełnij ćwiczenie {firstMissing+1} →</Text></Pressable>)}
    </View>
    {!currentPassed&&<Text style={s.small}>Kolejne ćwiczenie pojawi się po zapisaniu poprawnej odpowiedzi. Możesz wrócić do przykładu bez utraty swojej próby.</Text>}
   </View>}
   {step==='homework'&&<View style={s.stageBody}>
   {m.practice&&<View style={s.practice}>
    <Text accessibilityRole="header" style={s.h2}>Tu oddajesz rozwiązanie</Text>
    {!sectionProgress?.passed&&<View style={s.guideNotice}>
     <Text style={s.bodySmall}>Możesz zapisać szkic. Żeby oddać pracę, najpierw rozwiąż wszystkie ćwiczenia.</Text>
     <Pressable accessibilityRole="button" style={s.backButton} onPress={()=>goStep('practice')}><Text style={s.buttonText}>Wróć do ćwiczenia {firstMissing+1}</Text></Pressable>
    </View>}
    {!!m.practice.role&&<Text style={s.small}>{m.practice.role}</Text>}
    <Text style={s.body}>{m.practice.task}</Text>
    <Fold title="Jak zacząć odpowiedź?">
     {!!starter?.hint&&<Text style={s.body}>{starter.hint}</Text>}
     <Text style={s.bodySmall}>Zacznij od jednego dokumentu lub zdarzenia. Wskaż dane, na których się opierasz. Pokaż obliczenie albo uzasadnij decyzję. Na końcu opisz, jak sprawdzisz wynik.</Text>
    </Fold>
    {!homeworkReady?<Text style={s.warning}>Nie potwierdzono jeszcze odczytu Twojej wcześniejszej pracy. Zapis jest wyłączony.</Text>:<>
     <Text style={s.label}>Rozwiązanie pracy domowej</Text>
     <TextInput accessibilityLabel="Rozwiązanie pracy domowej" multiline textAlignVertical="top" maxLength={10000}
      editable={!homeworkBusy} value={homeworkText} onChangeText={value=>{homeworkTextRef.current=value;setHomeworkText(value);setHomeworkMessage('');setHomeworkError('');setCoachMessage(null);setCoachDraft('');setCoachError('');}}
      placeholder="Z dokumentu wynika… Dlatego… Sprawdzę to, porównując…"
      style={s.homeworkInput}/>
     <Text style={s.small}>{homeworkText.trim().length} znaków · minimum 120 do oddania. Szkic można zapisać wcześniej.</Text>
     {!!qualityIssue&&<Text accessibilityLiveRegion="polite" style={s.warning}>{qualityIssue}</Text>}
     {homeworkText.trim().length>0&&draftCheck.blocksSubmit&&<View accessibilityLiveRegion="polite" style={[s.coachFeedback,draftCheck.kind==='math_error'?s.coachErrorBox:s.coachSoftBox]}>
      <Text style={s.label}>{draftCheck.kind==='math_error'?'⚠️ Błąd w obliczeniu':'📝 Uzupełnij swoją próbę'}</Text>
      <Text style={s.bodySmall}>{draftCheck.message}</Text>
     </View>}
     <View style={s.coachActions}>
      <Pressable accessibilityRole="button" accessibilityLabel="Anielka: daj wskazówkę do zadania" disabled={coachBusy||homeworkBusy} onPress={()=>void askAnielka('hint')} style={s.coachButton}>
       <Text style={s.coachButtonText}>💡 Podpowiedź Anielki</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Anielka: sprawdź moją próbę przed oddaniem" disabled={coachBusy||homeworkBusy} onPress={()=>void askAnielka('review')} style={s.coachButton}>
       <Text style={s.coachButtonText}>{coachBusy?'Anielka sprawdza…':'🔍 Sprawdź z Anielką'}</Text>
      </Pressable>
     </View>
     {coachBusy&&<View style={s.coachWaiting}><ActivityIndicator color="#A87929"/><Text style={s.bodySmall}>Anielka czyta polecenie i Twoją próbę…</Text></View>}
     {!!currentCoachMessage&&<View accessibilityLiveRegion="polite" style={[s.coachFeedback,currentCoachMessage.verdict==='needs_revision'&&currentCoachMessage.mode==='review'?s.coachErrorBox:s.coachSoftBox]}>
      <Text style={s.label}>💬 Anielka: {currentCoachMessage.mode==='hint'?'wskazówka':currentCoachMessage.verdict==='needs_revision'?'co poprawić':'informacja zwrotna'}</Text>
      <Text style={s.bodySmall}>{currentCoachMessage.reply}</Text>
      {!!currentCoachMessage.next_step&&<Text style={s.coachNext}>Następny krok: {currentCoachMessage.next_step}</Text>}
      <Text style={s.small}>To pomoc w nauce, nie ocena egzaminu ani potwierdzenie poprawności.</Text>
     </View>}
     {!!coachError&&<Text accessibilityRole="alert" style={s.warning}>{coachError}</Text>}
     <View style={s.homeworkButtons}>
      <Pressable accessibilityRole="button" disabled={homeworkBusy||busy} onPress={()=>void saveHomework(false)} style={[s.homeworkButton,s.homeworkButtonSoft]}>
       <Text style={s.buttonText}>{homeworkBusy?'Zapisywanie…':'💾 Zapisz szkic'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button"
       disabled={homeworkBusy||busy||!canHandIn} accessibilityState={{disabled:homeworkBusy||busy||!canHandIn}}
       onPress={()=>void saveHomework(true)} style={[s.homeworkButton,s.homeworkButtonPrimary,!canHandIn&&s.dim]}>
       <Text style={s.homeworkButtonPrimaryText}>{homeworkBusy?'Sprawdzanie…':'Oddaj pracę →'}</Text>
      </Pressable>
     </View>
     {homeworkMessage!==''&&<Text style={s.notice}>{homeworkMessage}</Text>}
     {homeworkError!==''&&<Text accessibilityRole="alert" style={s.warning}>{homeworkError}</Text>}
     {hasHomework?<Text style={s.notice}>Praca oddana do własnego przeglądu. Zapis na koncie potwierdzony. Nie jest to automatyczna ocena ani dyplom.</Text>:
       <Text style={s.small}>Praca jeszcze nieoddana. Samo zapisanie szkicu nie odblokowuje następnego tematu.</Text>}
     {hasHomework&&typeof m.practice.expected_output==='string'&&
       <View style={s.notice}><Text style={s.label}>Porównaj swój wynik z przykładowym kluczem</Text>
        <Text style={s.body}>{m.practice.expected_output}</Text>
        <Text style={s.small}>Klucz służy do samokontroli. Jeśli wynik się różni, popraw swoją pracę i oddaj ponownie. Rzeczywiste przepisy sprawdzaj w aktualnych źródłach.</Text>
       </View>}
    </>}

    {extras.homework.length>0&&
     <View style={s.card}>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:showExtraHomework}} aria-expanded={showExtraHomework} onPress={()=>setShowExtraHomework(v=>!v)} style={s.accordionButton}>
       <Text style={s.h2}>Dodatkowe polecenia</Text><Text style={s.label}>{showExtraHomework?'−':'+'}</Text>
      </Pressable>
      {showExtraHomework&&<>
      {extras.homework.map((h,i)=><View key={i} style={s.gloss}>
        <Text style={s.label}>Zadanie {i+1}{h.title?' · '+h.title:''}</Text>
        {h.paragraphs.map((line,j)=><Text key={j} selectable style={s.body}>{line}</Text>)}
        {!!h.deliverable&&<Text style={s.small}>Co przygotować: {h.deliverable}</Text>}
        {!!h.hint&&<Text style={s.small}>Wskazówka: {h.hint}</Text>}
        {!!h.criteria&&<Text style={s.small}>Sprawdź w swojej pracy: {h.criteria}</Text>}
        {hasHomework&&!!h.answer&&<Text selectable style={s.small}>Klucz do samokontroli: {h.answer}</Text>}
       </View>)}
      </>}
     </View>}
    <Fold title="Biuro ćwiczeniowe i arkusz do pobrania">
    <Link href={{pathname:'/biuro-ksiegowe',params:{tab:recommendedLabTab(topic)}}} style={s.link}>
     Otwórz ćwiczenie: {LAB_TAB_NAMES[recommendedLabTab(topic)]}
    </Link>
    {[54,55,98].includes(lesson.topic_no)&&<Link href="/majatek-ksiegowy" style={s.link}>Otwórz kartotekę środków trwałych</Link>}
    {[24,47,48].includes(lesson.topic_no)&&<Link href="/formularze-ksiegowego" style={s.link}>Otwórz ćwiczenia z formularzami</Link>}
    <Text style={s.label}>Opcjonalnie: arkusz Excel</Text>
    <Text style={s.bodySmall}>Możesz pobrać arkusz, wykonać w nim obliczenia, a potem wpisać swoje wnioski do pola „Rozwiązanie pracy domowej” na tej stronie.</Text>
    {Platform.OS==='web'&&<Pressable accessibilityRole="button" onPress={downloadHomeworkWorksheet} style={s.button}>
     <Text style={s.buttonText}>Pobierz arkusz pracy domowej (Excel / CSV)</Text>
    </Pressable>}
    <Text style={s.small}>Plik jest tylko szablonem. Nie wysyła danych na serwer. Pracuj na danych fikcyjnych.</Text>
    </Fold>
   </View>}

    {!m.practice&&<Text style={s.body}>W tej lekcji nie przewidziano pisemnej pracy domowej.</Text>}
    {nextReady&&<Pressable accessibilityRole="button" style={s.primaryButton} onPress={()=>goStep('summary')}><Text style={s.primaryButtonText}>Przejdź do podsumowania →</Text></Pressable>}
   </View>}
   {step==='summary'&&<View style={s.stageBody}>
    {extras.facts.length>0&&<View style={s.card} testID="accounting-additional-facts">
     <Pressable accessibilityRole="button" accessibilityState={{expanded:showFacts}} aria-expanded={showFacts} onPress={()=>setShowFacts(!showFacts)} style={s.accordionButton}>
      <Text style={s.h2}>Ciekawostki do tematu</Text><Text style={s.label}>{showFacts?'−':'+'}</Text>
     </Pressable>
     {showFacts&&extras.facts.map((f,i)=>{const url=sourceURL(f.source);return <View key={i} style={s.gloss}>
       {!!f.title&&<Text style={s.label}>{f.title}</Text>}<Text selectable style={s.body}>{f.text}</Text>
       {url&&<Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(url).catch(()=>setWarning('Nie udało się otworzyć źródła.'))}>
        <Text style={s.link}>{f.sourceTitle||'Źródło'}{f.checked?' · '+f.checked:''}</Text></Pressable>}
     </View>;})}
    </View>}
    <View style={s.card}><Text style={s.h2}>Co zapamiętać?</Text>
     {(m.takeaways||[]).map((v:string,i:number)=><View key={i} style={s.takeawayRow}><Text style={s.checkIcon}>✓</Text><Text style={[s.body,{flex:1}]}>{v}</Text></View>)}
     {!(m.takeaways||[]).length&&<Text style={s.body}>{lesson.learning_goal}</Text>}
    </View>
    {(m.glossary||[]).length>0&&<View style={s.card}>
     <Pressable accessibilityRole="button" accessibilityState={{expanded:showGlossary}} aria-expanded={showGlossary} onPress={()=>setShowGlossary(v=>!v)} style={s.accordionButton}><Text style={s.label}>📖 Słownik pojęć ({(m.glossary||[]).length})</Text><Text style={s.label}>{showGlossary?'−':'+'}</Text></Pressable>
     {showGlossary&&(m.glossary||[]).map((g:any,i:number)=><View key={i} style={s.wordRow}><Text style={s.label}>{g.term}</Text><Text style={s.bodySmall}>{glossaryExplanation(g)}</Text></View>)}
    </View>}
    <View style={s.card}>
     <Pressable accessibilityRole="button" accessibilityState={{expanded:showSources}} aria-expanded={showSources} onPress={()=>setShowSources(v=>!v)} style={s.accordionButton}><Text style={s.label}>🔎 Źródła i aktualność przepisów</Text><Text style={s.label}>{showSources?'−':'+'}</Text></Pressable>
     {showSources&&<View style={{gap:8}}><Text style={s.bodySmall}>Data odniesienia: {lesson.legal_as_of||'nie podano'}. Sama data nie potwierdza weryfikacji prawnej ani aktualności odnośników. Przed rzeczywistymi rozliczeniami sprawdź obowiązujące przepisy.</Text>
      {(m.sources||[]).map((v:any,i:number)=>{const url=sourceURL(v.url);return <View key={i} style={s.gloss}><Text style={s.label}>{v.title}</Text>{v.scope&&<Text style={s.small}>{v.scope}</Text>}{url&&<Pressable accessibilityRole="button" style={s.button} onPress={()=>void Linking.openURL(url).catch(()=>setWarning('Nie udało się otworzyć źródła.'))}><Text style={s.buttonText}>Otwórz źródło</Text></Pressable>}</View>;})}
     </View>}
    </View>
   <View style={s.card}>
    <Text accessibilityRole="header" style={s.h2}>{nextReady?'Ćwiczenia zapisane i praca oddana':'Co zostało do zrobienia?'}</Text>
    <View style={s.progressChecklist}>
     <Text style={s.label}>{sectionProgress?.passed===true?'✅':'◻️'} Ćwiczenia: {sectionProgress?sectionProgress.correct+'/'+sectionProgress.total+' poprawnych':'nie udało się potwierdzić wyniku'}</Text>
     <Text style={s.label}>{hasHomework?'✅':'◻️'} Praca domowa: {hasHomework?'oddana do samokontroli':homeworkReady?(homeworkText.trim()?'zapisz i oddaj swoją próbę':'jeszcze nieoddana'):'oczekiwanie na odczyt'}</Text>
    </View>
    {!nextReady&&<View style={s.guideNotice}>
     <Text style={s.label}>Co zrobić, aby przejść dalej?</Text>
     {sectionProgress?.passed!==true&&<Pressable accessibilityRole="button" onPress={()=>{const missing=exercises.findIndex((e:any)=>!checkExercise(e,answers[e.id]).correct);setQuizIndex(Math.max(0,missing));goStep('practice');}} style={s.coachButton}><Text style={s.coachButtonText}>✍️ Wróć i popraw ćwiczenia →</Text></Pressable>}
     {!hasHomework&&<Pressable accessibilityRole="button" onPress={()=>goStep('homework')} style={s.coachButton}><Text style={s.coachButtonText}>🧰 Otwórz pracę domową →</Text></Pressable>}
     <Text style={s.small}>Następny temat odblokuje się po poprawnym zapisaniu wymaganych ćwiczeń i oddaniu pracy. Sama rozmowa z Anielką nie zalicza tematu.</Text>
    </View>}
    {nextReady&&topic!==null&&topic<100&&
     <Link href={{pathname:'/temat-ksiegowosci',params:{temat:String(topic+1)}}} style={s.link}>Przejdź do tematu {topic+1} z 100</Link>}
    {nextReady&&topic===100&&<>
     <Text style={s.small}>Uzgodnij miesiąc w biurze ćwiczeniowym. Po wykonaniu wszystkich ćwiczeń i prac domowych przejdź do egzaminu końcowego w programie kursu.</Text>
     <Link href="/biuro-ksiegowe" style={s.link}>Otwórz biuro — Zestawienia i sprawdzian końcowy</Link>
     <Link href="/program-ksiegowosci" style={s.link}>Sprawdź gotowość do egzaminu końcowego</Link>
    </>}
    <Link href={{pathname:'/program-ksiegowosci',params:topic===null?{}:{section:String(Math.ceil(topic/10))}}} style={s.link}>Wróć do programu i swoich wyników</Link>
   </View>

   </View>}
   <View style={s.bottomNav}>
    {position>0&&<Pressable accessibilityRole="button" onPress={()=>goStep(LESSON_STEPS[position-1].id)} style={s.backButton}><Text style={s.buttonText}>← {LESSON_STEPS[position-1].label}</Text></Pressable>}

   </View>
   <Text style={s.legalLine}>Ćwiczenia służą nauce i wykorzystują fikcyjne dane. Nie zastępują porady księgowej ani podatkowej.</Text>
  </View>}
 </ScrollView>;
}

const s=StyleSheet.create({
 plan:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:44,paddingHorizontal:12,borderRadius:10,backgroundColor:'#E4ECEF'},
 fold:{paddingHorizontal:12,borderRadius:10,backgroundColor:'#F0F4F5',borderWidth:1,borderColor:'#D9E3E6'},
 challenge:{borderLeftWidth:3,borderLeftColor:'#B77B20',paddingLeft:12,gap:9},
 topicLabel:{fontSize:18,lineHeight:25,color:'#17344A',fontWeight:'800'},
 dim:{backgroundColor:'#62747D'},
 success:{padding:13,gap:6,borderRadius:10,backgroundColor:'#E7F5EB'},
 progressChecklist:{backgroundColor:'#F1F5F9',borderRadius:12,padding:13,gap:9,borderWidth:1,borderColor:'#DDE5EF'},
 coachActions:{flexDirection:'row',flexWrap:'wrap',gap:9,marginTop:5},
 coachButton:{minHeight:47,flexGrow:1,justifyContent:'center',paddingHorizontal:13,paddingVertical:11,borderRadius:12,borderWidth:1,borderColor:'#D8E2EB',backgroundColor:'#F8F6F1'},
 coachButtonText:{fontWeight:'800',fontSize:13,color:'#75501D',textAlign:'center'},
 coachFeedback:{borderWidth:1,borderRadius:13,padding:12,gap:8,marginVertical:4},
 coachErrorBox:{borderColor:'#e5b99b',backgroundColor:'#fff4eb'},
 coachSoftBox:{borderColor:'#D8E2EB',backgroundColor:'#F1F5F9'},
 coachNext:{fontSize:14,fontWeight:'700',lineHeight:22,color:'#9B7026'},
 coachWaiting:{flexDirection:'row',alignItems:'center',gap:9,padding:6},
 homeworkButtons:{flexDirection:'row',flexWrap:'wrap',gap:10,alignItems:'stretch'},
 homeworkButton:{minHeight:50,borderRadius:12,padding:12,flexGrow:1,alignItems:'center',justifyContent:'center'},
 homeworkButtonSoft:{backgroundColor:'#EFF3F8'},
 homeworkButtonPrimary:{backgroundColor:'#21485D'},
 homeworkButtonPrimaryText:{color:'white',fontSize:14,fontWeight:'900'},

 lessonBody:{gap:10},
 topBar:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:10,paddingVertical:3},
 lessonHero:{padding:20,backgroundColor:'#17344A',borderRadius:16,gap:7},
 heroKicker:{fontSize:11,letterSpacing:1.2,color:'#F4CD8B',fontWeight:'800'},lessonTitle:{fontSize:24,lineHeight:31,fontWeight:'900',color:'#FFFFFF'},
 lessonGoal:{fontSize:15,lineHeight:23,color:'#DFEAF2'},
 stepRail:{flexDirection:'row',gap:6,flexWrap:'wrap'},
 stepTile:{flexGrow:1,flexBasis:90,alignItems:'center',justifyContent:'center',minHeight:44,paddingHorizontal:4,paddingVertical:9,borderWidth:1,borderColor:'#C9D4DD',borderRadius:9,backgroundColor:'#fff'},
 stepTileActive:{backgroundColor:'#21485D',borderColor:'#21485D'},
 stepTitle:{fontSize:13,fontWeight:'700',color:'#324D60'},stepTitleActive:{color:'#fff'},stepIntroHint:{fontSize:13,fontWeight:'600',color:'#415C6C'},
 stageBody:{gap:10},
 primerList:{gap:9,marginTop:4},primerCard:{backgroundColor:'#EFF3F4',borderRadius:12,padding:11,flexDirection:'row',gap:11,alignItems:'flex-start'},
 primerIcon:{fontSize:25},bodySmall:{fontSize:14,lineHeight:22,color:'#425969'},
 wordRow:{paddingVertical:9,borderTopWidth:1,borderTopColor:'#EFF3F8',gap:4},
 nextControls:{flexDirection:'row',justifyContent:'space-between',gap:9,flexWrap:'wrap'},
 primaryButton:{backgroundColor:'#21485D',padding:14,minHeight:49,borderRadius:12,alignSelf:'flex-start',justifyContent:'center'},
 primaryButtonText:{fontSize:14,fontWeight:'900',color:'#fff'},
 backButton:{backgroundColor:'#E8EFF2',padding:12,minHeight:45,borderRadius:12,justifyContent:'center'},
 guidedStep:{flexDirection:'row',gap:12,paddingVertical:9,borderTopWidth:1,borderTopColor:'#EFF3F8'},
 guidedNumber:{backgroundColor:'#EFF3F8',width:28,height:28,borderRadius:9,textAlign:'center',textAlignVertical:'center',fontWeight:'900',color:'#17354D',fontSize:13,overflow:'hidden'},
 resultBox:{backgroundColor:'#EFF3F8',padding:13,borderRadius:13,gap:6},
 guideNotice:{backgroundColor:'#F7F9FC',borderRadius:13,padding:14,gap:7,borderWidth:1,borderColor:'#D8E2EB'},
 takeawayRow:{flexDirection:'row',gap:10,paddingTop:8},
 checkIcon:{fontSize:20,fontWeight:'900',color:'#49647A'},
 accordionButton:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12,minHeight:44},
 bottomNav:{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:10,marginTop:12},
 nextMini:{backgroundColor:'#EFF3F8',padding:12,minHeight:45,borderRadius:12,justifyContent:'center'},
 legalLine:{fontSize:11,lineHeight:18,color:'#49647A',marginTop:12},

 page:{flex:1,backgroundColor:'#F8F6F1'},wrap:{width:'100%',maxWidth:830,alignSelf:'center',padding:14,paddingBottom:65,gap:14},
 row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:12,marginBottom:12},
 link:{fontSize:14,fontWeight:'800',color:'#17354D',paddingVertical:6},
 header:{borderRadius:20,backgroundColor:'#14263B',padding:25,gap:11,marginBottom:14},
 eyebrow:{fontSize:11,fontWeight:'800',letterSpacing:1,color:'#D8E2EB'},eyebrowDark:{fontSize:11,letterSpacing:.8,fontWeight:'800',color:'#486173'},
 h1:{fontSize:29,lineHeight:38,fontWeight:'900',color:'white'},heroBody:{fontSize:16,lineHeight:25,color:'#EFF3F8'},
 h2:{fontSize:20,lineHeight:28,fontWeight:'800',color:'#14263B'},
 body:{fontSize:16,lineHeight:26,color:'#334960'},small:{fontSize:12,lineHeight:20,color:'#49647A'},
 label:{fontSize:14,fontWeight:'800',color:'#17354D'},
 card:{borderRadius:15,borderWidth:1,borderColor:'#D4DDE1',padding:18,backgroundColor:'white',gap:13,marginBottom:14},
 curiosityBox:{backgroundColor:'#FFF4DC',borderRadius:12,padding:14,gap:5,marginVertical:12,borderLeftWidth:4,borderLeftColor:'#B77722'},
 curiosityTitle:{fontWeight:'800',color:'#724914',fontSize:13,letterSpacing:0.8},
 curiositySource:{color:'#17354D',fontSize:12,fontWeight:'600'},
 sectionPhoto:{width:'100%',aspectRatio:16/9,borderRadius:12,backgroundColor:'#F1F5F9'},
 practice:{padding:20,borderRadius:15,backgroundColor:'#F1F4F8',gap:12,marginBottom:14},
 result:{fontSize:16,lineHeight:26,fontWeight:'800',color:'#17354D',backgroundColor:'#EFF3F8',padding:13,borderRadius:10},
 tableRow:{flexDirection:'row'},cell:{width:210,padding:12,borderBottomWidth:1,borderBottomColor:'#EFF3F8',fontSize:14,lineHeight:22,color:'#334960'},
 headCell:{fontWeight:'800',backgroundColor:'#F1F5F9'},
 task:{gap:12,borderTopWidth:1,borderColor:'#EFF3F8',paddingVertical:18},
 option:{borderWidth:1,borderColor:'#D8E2EB',borderRadius:10,padding:12},
 selected:{backgroundColor:'#E6F1F2',borderColor:'#21485D'},
 button:{alignSelf:'flex-start',paddingHorizontal:15,paddingVertical:12,borderRadius:10,backgroundColor:'#EFF3F8'},
 buttonText:{fontWeight:'800',color:'#17354D'},
 input:{fontSize:16,padding:12,minWidth:160,borderColor:'#D8E2EB',borderWidth:1,borderRadius:10,color:'#14263B'},
 homeworkInput:{fontSize:16,lineHeight:24,minHeight:220,padding:14,borderWidth:1,borderRadius:12,borderColor:'#ADBDCC',backgroundColor:'#fff',color:'#14263B'},
 notice:{padding:13,borderRadius:9,backgroundColor:'#EFF3F8',gap:7},
 warning:{backgroundColor:'#fff0e5',padding:13,borderRadius:10,color:'#813d25',fontSize:14,lineHeight:22,marginBottom:12},
 gloss:{gap:6,borderTopWidth:1,borderColor:'#EFF3F8',paddingTop:9},
});
