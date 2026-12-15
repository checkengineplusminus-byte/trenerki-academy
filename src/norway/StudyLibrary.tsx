import React, {useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import LessonWorkspace from './LessonWorkspace';
import WrittenReview from './WrittenReview';
import type {LearningActivity} from './LessonActivities';
import type {Locale} from './studyClient';
import {usePracticeAnswer} from './usePracticeAnswer';
import {drawQuestions,quizRevision,validPracticeAttempt,type PracticeAttempt} from './practiceQuiz';

const copy={
 pl:{lesson:'Lekcja',library:'Baza wiedzy i testy',practice:'Wróć do zaliczania kursu',stage:'Etap',lessons:'Spis lekcji',next:'Następna lekcja',prev:'Poprzednia lekcja',quiz:'Test etapu',mock:'Egzamin próbny',again:'Powtórz test',show:'Pokaż odpowiedź i omówienie',hide:'Ukryj odpowiedź',case:'Sytuacja z pracy',steps:'Jak postąpić',tips:'Wskazówki',facts:'Warto wiedzieć',errors:'Typowe błędy',task:'Ćwiczenie',home:'Praca własna',check:'Pytania i odpowiedzi',written:'Twoja odpowiedź pisemna',model:'Porównaj odpowiedź z przykładem',score:'Wynik części wyboru',finish:'Sprawdź odpowiedzi',why:'Omówienie',choose:'Odpowiedz na pytania wyboru i pytania otwarte.',mockInfo:'Trening z wynikiem i omówieniem. Egzamin końcowy otwiera się po zdaniu egzaminu ósmego działu.',error:'Nie udało się pobrać lekcji.',retry:'Spróbuj ponownie',duration:'Wersja do nauki. Czas przejścia programu czeka na pomiar.'},
 nb:{lesson:'Leksjon',library:'Kunnskapsbank og tester',practice:'Tilbake til innleveringene',stage:'Trinn',lessons:'Leksjonsoversikt',next:'Neste leksjon',prev:'Forrige leksjon',quiz:'Trinntest',mock:'Prøveeksamen',again:'Prøv på nytt',show:'Vis svar og forklaring',hide:'Skjul svaret',case:'Eksempel fra arbeidshverdagen',steps:'Fremgangsmåte',tips:'Tips',facts:'Verdt å vite',errors:'Vanlige feil',task:'Øvelse',home:'Egenarbeid',check:'Spørsmål og svar',written:'Ditt skriftlige svar',model:'Sammenlign med eksempelsvaret',score:'Resultat for flervalg',finish:'Se resultatet',why:'Forklaring',choose:'Svar på flervalgsspørsmålene og de åpne oppgavene.',mockInfo:'Øving med resultat og forklaring. Slutteksamen åpnes når du har bestått prøven i trinn åtte.',error:'Leksjonene kunne ikke lastes.',retry:'Prøv igjen',duration:'Øvingsversjon. Tiden deltakerne bruker på programmet er ennå ikke målt.'},
 en:{lesson:'Lesson',library:'Knowledge base and tests',practice:'Return to assessed work',stage:'Stage',lessons:'Lesson contents',next:'Next lesson',prev:'Previous lesson',quiz:'Stage test',mock:'Mock exam',again:'Try again',show:'Show answer and explanation',hide:'Hide answer',case:'Workplace case',steps:'How to proceed',tips:'Tips',facts:'Worth knowing',errors:'Common mistakes',task:'Exercise',home:'Independent work',check:'Questions and answers',written:'Your written answer',model:'Compare with the model answer',score:'Multiple-choice score',finish:'Check answers',why:'Explanation',choose:'Answer both the multiple-choice and written questions.',mockInfo:'Practice with scoring and explanations. The final exam opens when you pass the eighth stage exam.',error:'The lessons could not be loaded.',retry:'Try again',duration:'Practice edition. Learner completion time has yet to be measured.'}
};
const practiceNotice={
 pl:'Trening służy do powtórki. Aby zaliczyć lekcję, wróć do bieżącego zadania i oddaj pracę.',
 nb:'Her kan du øve. Gå tilbake til gjeldende oppgave og lever besvarelsen for å fullføre leksjonen.',
 en:'This is practice. To complete a lesson, return to your current assignment and submit your work.'
};
const assessmentCopy={
 pl:{exam:'Przejdź do egzaminu zaliczeniowego',status:'Sprawdź stan zaliczenia',result:'Zobacz wynik egzaminu'},
 nb:{exam:'Gå til sluttprøven',status:'Se hva som gjenstår for å fullføre',result:'Se prøveresultatet'},
 en:{exam:'Go to the final exam',status:'Check my assessed progress',result:'View my exam result'}
};
export const libraryLabel=(lang:Locale)=>copy[lang].library;
type Check={q:string;yes:string;no:string;why:string};
type Lesson={locked?:boolean;n:number;stage:number;title:string;body:string;goal:string;scenario?:string;steps?:string[];tips?:string[];facts?:string|string[];mistakes?:string|string[];exercise:string;homework:string;checks:Check[];activities?:LearningActivity[];selfCheck?:{q:string;answer:string;why:string};illustration?:{svg?:string;alt?:string};photoCount:number};
export type Book={unlockedThrough?:number;title:string;stages:string[];lessons:Lesson[]};
function Button({label,click,selected=false,disabled=false}:{label:string;click:()=>void;selected?:boolean;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} onPress={click} disabled={disabled} style={[s.button,selected&&s.active,disabled&&s.disabled]}><Text style={[s.link,selected&&s.white]}>{label}</Text></Pressable>;
}
function Section({heading,value}:{heading?:string;value?:string|string[]}){
 if(!value?.length)return null;
 return <View style={s.group}>{heading&&<Text accessibilityRole="header" style={s.subtitle}>{heading}</Text>}<Text selectable style={s.prose}>{Array.isArray(value)?value.join('\n\n'):value}</Text></View>;
}
type QuizReport={stage:number;score:number;total:number;items:{q:string;answer:string;given:string;why:string}[]};
const flow={
 pl:{practice:'Test treningowy działu',complete:'Zakończono trening działu',review:'Omówienie zakończonego testu',remaining:'Brakuje odpowiedzi na pytania',written:'Odpowiedź pisemna',your:'Twoja odpowiedź',example:'Odpowiedź wzorcowa'},
 nb:{practice:'Øvingstest for trinn',complete:'Øvingstesten er fullført for trinn',review:'Gjennomgang av øvingstesten',remaining:'Det mangler svar på spørsmål',written:'Skriftlig svar',your:'Ditt svar',example:'Eksempelsvar'},
 en:{practice:'Practice test for stage',complete:'Practice completed for stage',review:'Review the completed practice test',remaining:'Questions still to answer',written:'Written response',your:'Your answer',example:'Model answer'}
};
function Quiz({lessons,mock,lang,exit,assessmentLabel,openAssessment,onPass}:{lessons:Lesson[];mock:boolean;lang:Locale;exit:()=>void;assessmentLabel:string;openAssessment:()=>void;onPass?:(report:QuizReport)=>void}){
 const t=copy[lang];
 const [initial]=useState<PracticeAttempt>(()=>({questions:drawQuestions(lessons,mock),answers:{},done:false}));
 const [attempt,setAttempt,ready]=usePracticeAnswer(mock?'quiz:course':'quiz:stage:'+lessons[0].stage,quizRevision(lessons,mock),initial,
  (value):value is PracticeAttempt=>validPracticeAttempt(value,lessons,mock));
 const {questions,answers,done}=attempt;
 const choices=questions.filter(q=>q.options);
 const score=questions.filter(q=>q.options&&answers[q.q]===q.answer).length;
 function answer(q:string,value:string){setAttempt(current=>({...current,answers:{...current.answers,[q]:value}}));}
 const missing=questions.flatMap((q,i)=>answers[q.q]?.trim()?[]:[i+1]);
 const report=()=>({stage:lessons[0].stage,score,total:choices.length,items:questions.map(q=>({q:q.q,given:answers[q.q],answer:q.answer,why:q.why}))});
 function finish(){
  if(!ready||missing.length)return;
  setAttempt(current=>({...current,done:true}));
  if(onPass&&choices.length>0&&score===choices.length){
   onPass(report());
  }
 }
 function retry(){setAttempt({questions:drawQuestions(lessons,mock),answers:{},done:false});}
 if(!ready)return <ActivityIndicator/>;
 return <View style={s.card} testID="norway-practice-quiz"><Text style={s.prose}>{t.mockInfo}</Text>
 {questions.map((item,i)=><View key={item.q} testID={'practice-question-'+i} style={s.group}>
 <Text style={s.subtitle}>{i+1}. {item.q}</Text>
 {item.options ? item.options.map(option=><Button key={option} label={option} selected={answers[item.q]===option} disabled={done} click={()=>answer(item.q,option)}/>) :
 <TextInput multiline maxLength={20000} editable={!done} style={s.written} accessibilityLabel={t.written+' '+(i+1)} placeholder={t.written} value={answers[item.q]||''} onChangeText={value=>answer(item.q,value)}/>}
 {done&&<Text selectable style={s.prose}>{item.options?(answers[item.q]===item.answer?'✓':'✗'):t.model}{'\n'}{item.answer}{'\n'}{item.why}</Text>}
 </View>)}
 {done?<>{choices.length>0&&<Text accessibilityLiveRegion="polite" style={s.title}>{t.score} {score} / {choices.length}</Text>}{onPass&&(choices.length===0||score===choices.length)&&<Button label={t.next} click={()=>onPass(report())}/>}<Button label={assessmentLabel} click={openAssessment}/><Button label={t.again} click={retry}/><Button label={t.lessons} click={exit}/></>:<><Text accessibilityLiveRegion="polite">{missing.length?flow[lang].remaining+' '+missing.join(', '):t.choose}</Text><Button label={t.finish} disabled={!questions.length||missing.length>0} click={finish}/></>}
 </View>;
}
export default function StudyLibrary({course,lang,start,test:requestedTest=null,onTest,onLesson,onChooseLesson,onRead,onExit,onMove,assessment,finalUnlocked,assessedStage,activeLesson,openContents,book,failed,onRetry,coursePlanVisible=false}:{course:string;lang:Locale;start:number;test?:'stage'|'course'|null;onTest:(mode:'stage'|'course'|null)=>void;onLesson:(n:number)=>void;onChooseLesson:(n:number)=>void;onRead:(n:number)=>void;onExit:()=>void;onMove:()=>void;assessment:'exam'|'result'|'status';finalUnlocked:boolean;assessedStage?:number;activeLesson?:number;openContents?:boolean;book:Book|null;failed:boolean;onRetry:()=>void;coursePlanVisible?:boolean}){
 const t=copy[lang];
 const [test,setTest]=useState(requestedTest);
 useEffect(()=>{setTest(requestedTest)},[requestedTest,start]);
 function changeTest(mode:'stage'|'course'|null){setTest(mode);onTest(mode);}
 const [previous,setPrevious]=useState<QuizReport|null>(null),[showReview,setShowReview]=useState(false);
 const n=start;const [toc,setToc]=useState(!test&&!!openContents&&!coursePlanVisible);
 useEffect(()=>{if(coursePlanVisible)setToc(false)},[coursePlanVisible]);
 useEffect(()=>{setToc(!!openContents&&!coursePlanVisible)},[start,openContents]);
 useEffect(()=>{
  if(!toc&&!test&&book?.lessons.some(unit=>unit.n===start&&!unit.locked))onRead(start);
 },[book,start,toc,test,onRead]);
 if(failed)return <View style={s.group}><Text accessibilityRole="alert">{t.error}</Text><Button label={t.retry} click={onRetry}/><Button label={t.practice} click={onExit}/></View>;
 if(!book)return <ActivityIndicator/>;
 const lockedText={pl:'Zaliczenie poprzednich lekcji i egzaminu działu odblokuje ten materiał.',nb:'Fullfør tidligere leksjoner og bestå trinnprøven for å åpne dette innholdet.',en:'Complete the previous lessons and pass the stage exam to unlock this material.'}[lang];
 const l=book.lessons.find(x=>x.n===n);
 if(!l||l.locked)return <View style={s.card}><Text accessibilityRole="alert">{lockedText}</Text><Button label={t.practice} click={onExit}/></View>;
 const group=book.lessons.filter(x=>x.stage===l.stage&&!x.locked);
 const allUnlocked=book.lessons.filter(x=>!x.locked);
 const hasQuestions=(units:Lesson[])=>units.some(x=>(x.checks?.length??0)>0||Boolean(x.selfCheck?.q&&x.selfCheck.answer));
 const stageAvailable=hasQuestions(group),mockAvailable=finalUnlocked&&allUnlocked.length===book.lessons.length&&hasQuestions(allUnlocked);
 const visibleTest=test==='course'&&!mockAvailable?null:test==='stage'&&!stageAvailable?null:test;
 const active=book.lessons.find(lesson=>lesson.n===activeLesson);
 const resume=active?t.practice+' · '+active.n+' / '+book.lessons.length:t.practice;
 const assessmentLabel=assessment==='status'&&active?resume:assessmentCopy[lang][assessment];
 const nextLesson=book.lessons.find(x=>x.n===l.n+1);
 const nextStage=book.lessons.find(x=>x.stage===l.stage+1&&!x.locked);
 const atStageEnd=nextLesson?.stage!==l.stage;
 const stageExam={pl:'Przejdź do egzaminu działu',nb:'Gå til trinnprøven',en:'Take the stage exam'}[lang]+' '+l.stage;
 const back={pl:'Cofnij do lekcji',nb:'Tilbake til leksjonen',en:'Back to the lesson'}[lang];
 function finishPractice(report:QuizReport){
  if(assessedStage===l.stage||(!nextStage&&assessment==='exam')){onExit();return;}
  setPrevious(report);setShowReview(false);
  if(nextStage)move(nextStage.n);
 }
 function move(num:number){if(!book?.lessons.some(x=>x.n===num&&!x.locked))return;setTest(null);setToc(false);onLesson(num);onMove();}
 return <View style={s.group}><Text accessibilityRole="header" style={s.title}>{book.title}</Text>
 {previous&&!test&&!toc&&<View style={s.card}><Text accessibilityLiveRegion="polite" style={s.subtitle}>{flow[lang].complete} {previous.stage}{previous.total?' · '+previous.score+' / '+previous.total:''}</Text>
 <Button label={flow[lang].review} selected={showReview} click={()=>setShowReview(!showReview)}/>
 {showReview&&previous.items.map(item=><Section key={item.q} heading={item.q} value={[flow[lang].your+' · '+item.given,flow[lang].example+' · '+item.answer,item.why]}/>)}</View>}
 {!!active&&<Text style={s.prose}>{practiceNotice[lang]}</Text>}
 {course==='no-verneombud-40'&&<Text style={s.prose}>{t.duration}</Text>}
 <View style={s.row}>{!coursePlanVisible&&<Button label={t.lessons} selected={toc} click={()=>{setToc(!toc);changeTest(null)}}/>}<Button label={t.mock} selected={test==='course'} disabled={!mockAvailable} click={()=>{changeTest('course');setToc(false);onMove()}}/><Button label={resume} click={onExit}/></View>
 {(test||toc)&&<Button label={back} click={()=>{changeTest(null);setToc(false);onMove()}}/>}
 {toc?<View style={s.card}>{book.stages.map((name,i)=><View key={i} style={s.group}><Text style={s.subtitle}>{t.stage} {i+1} · {name}</Text>{book.lessons.filter(x=>x.stage===i+1).map(x=><Button key={x.n} label={(x.locked?'🔒 ':'')+x.n+'. '+x.title} disabled={x.locked} selected={x.n===n} click={()=>{setToc(false);onChooseLesson(x.n)}}/>)}</View>)}</View>:visibleTest?<><Text style={s.subtitle}>{test==='stage'?flow[lang].practice+' '+l.stage:t.mock}</Text><Quiz assessmentLabel={assessedStage===l.stage&&test==='stage'?stageExam:assessmentLabel} openAssessment={onExit} onPass={test==='stage'&&(nextStage||assessedStage===l.stage||assessment==='exam')?finishPractice:undefined} key={test+'-'+l.stage+quizRevision(test==='stage'?group:allUnlocked,test==='course')} lessons={test==='stage'?group:allUnlocked} mock={test==='course'} lang={lang} exit={()=>{changeTest(null);setToc(true);onMove()}}/></>:<>
 <Text>{t.stage} {l.stage} / 8 · {t.lesson} {l.n} / {book.lessons.length}</Text><Text accessibilityRole="header" style={s.title}>{l.title}</Text>
 <LessonWorkspace key={l.n} course={course} lesson={l.n} locale={lang} library coursePlanVisible={coursePlanVisible}
  material={{...l,curiosity:l.facts,commonMistakes:l.mistakes,studyChecks:l.checks,
   illustration:l.illustration?.svg&&l.illustration.alt?{svg:l.illustration.svg,alt:l.illustration.alt}:undefined}} onMove={onMove}>
 <Text accessibilityRole="header" style={s.subtitle}>{t.check}</Text>
 {l.selfCheck&&<WrittenReview key={l.selfCheck.q} question={l.selfCheck} lang={lang}/>}
 <Section heading={t.task} value={l.exercise}/><Section heading={t.home} value={l.homework}/>
 {activeLesson===l.n&&<Button label={t.practice} click={onExit}/>}
 </LessonWorkspace>
 <View style={s.row}>{l.n>1&&<Button label={t.prev} click={()=>move(l.n-1)}/>}{assessedStage===l.stage&&<Button label={stageExam} click={onExit}/>}<Button label={flow[lang].practice+' '+l.stage} disabled={!stageAvailable} click={()=>{changeTest('stage');onMove()}}/>{!atStageEnd&&nextLesson&&<Button label={t.next} disabled={nextLesson.locked} click={()=>move(nextLesson.n)}/>}
 {!nextLesson&&<><Button label={assessmentLabel} click={onExit}/><Button label={t.mock} disabled={!mockAvailable} click={()=>{changeTest('course');onMove()}}/></>}</View>
 </>}</View>;
}
const s=StyleSheet.create({written:{minHeight:80,padding:12,fontSize:16,borderWidth:1,borderColor:'#78928a',borderRadius:6,textAlignVertical:'top'},group:{gap:12},row:{flexDirection:'row',flexWrap:'wrap',gap:8},card:{backgroundColor:'white',padding:18,borderRadius:12,borderWidth:1,borderColor:'#c8d8d2',gap:12},title:{fontSize:27,fontWeight:'800',color:'#163d33'},subtitle:{fontSize:18,fontWeight:'700',color:'#204b40'},prose:{fontSize:17,lineHeight:27,color:'#263c33',maxWidth:850},button:{minHeight:44,maxWidth:'100%',flexShrink:1,justifyContent:'center',paddingHorizontal:14,paddingVertical:9,borderWidth:1,borderRadius:7,borderColor:'#70958a',backgroundColor:'#fff'},active:{backgroundColor:'#205346'},disabled:{opacity:.65},link:{flexShrink:1,color:'#204b40',fontWeight:'600'},white:{color:'#fff'}});
