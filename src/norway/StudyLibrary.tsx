import React, {useEffect,useState} from 'react';
import {ActivityIndicator,Image,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {supabase} from '../supabase';
import LessonPhotos from './LessonPhotos';
import LessonActivities,{type LearningActivity} from './LessonActivities';
import type {Locale} from './studyClient';

const copy={
 pl:{library:'Baza wiedzy i testy',practice:'Wróć do zaliczania kursu',stage:'Etap',lessons:'Spis lekcji',next:'Następna lekcja',prev:'Poprzednia lekcja',quiz:'Test etapu',mock:'Egzamin próbny',again:'Powtórz test',show:'Pokaż odpowiedź i omówienie',hide:'Ukryj odpowiedź',case:'Sytuacja z pracy',steps:'Jak postąpić',tips:'Wskazówki',facts:'Warto wiedzieć',errors:'Typowe błędy',task:'Ćwiczenie',home:'Praca własna',check:'Pytania i odpowiedzi',written:'Twoja odpowiedź pisemna',model:'Porównaj odpowiedź z przykładem',score:'Wynik części wyboru',finish:'Sprawdź odpowiedzi',why:'Omówienie',choose:'Odpowiedz na pytania wyboru i pytania otwarte.',mockInfo:'Trening z wynikiem i omówieniem. Egzamin końcowy otwiera się po zdaniu egzaminu ósmego działu.',error:'Nie udało się pobrać lekcji.',retry:'Spróbuj ponownie',duration:'Wersja do nauki. Czas przejścia programu czeka na pomiar.'},
 nb:{library:'Kunnskapsbank og tester',practice:'Tilbake til innleveringene',stage:'Trinn',lessons:'Leksjonsoversikt',next:'Neste leksjon',prev:'Forrige leksjon',quiz:'Trinntest',mock:'Prøveeksamen',again:'Prøv på nytt',show:'Vis svar og forklaring',hide:'Skjul svaret',case:'Eksempel fra arbeidshverdagen',steps:'Fremgangsmåte',tips:'Tips',facts:'Verdt å vite',errors:'Vanlige feil',task:'Øvelse',home:'Egenarbeid',check:'Spørsmål og svar',written:'Ditt skriftlige svar',model:'Sammenlign med eksempelsvaret',score:'Resultat for flervalg',finish:'Se resultatet',why:'Forklaring',choose:'Svar på flervalgsspørsmålene og de åpne oppgavene.',mockInfo:'Øving med resultat og forklaring. Slutteksamen åpnes når du har bestått prøven i trinn åtte.',error:'Leksjonene kunne ikke lastes.',retry:'Prøv igjen',duration:'Øvingsversjon. Tiden deltakerne bruker på programmet er ennå ikke målt.'},
 en:{library:'Knowledge base and tests',practice:'Return to assessed work',stage:'Stage',lessons:'Lesson contents',next:'Next lesson',prev:'Previous lesson',quiz:'Stage test',mock:'Mock exam',again:'Try again',show:'Show answer and explanation',hide:'Hide answer',case:'Workplace case',steps:'How to proceed',tips:'Tips',facts:'Worth knowing',errors:'Common mistakes',task:'Exercise',home:'Independent work',check:'Questions and answers',written:'Your written answer',model:'Compare with the model answer',score:'Multiple-choice score',finish:'Check answers',why:'Explanation',choose:'Answer both the multiple-choice and written questions.',mockInfo:'Practice with scoring and explanations. The final exam opens when you pass the eighth stage exam.',error:'The lessons could not be loaded.',retry:'Try again',duration:'Practice edition. Learner completion time has yet to be measured.'}
};
const assessmentCopy={
 pl:{exam:'Przejdź do egzaminu zaliczeniowego',status:'Sprawdź stan zaliczenia',result:'Zobacz wynik egzaminu'},
 nb:{exam:'Gå til sluttprøven',status:'Se hva som gjenstår for å fullføre',result:'Se prøveresultatet'},
 en:{exam:'Go to the final exam',status:'Check my assessed progress',result:'View my exam result'}
};
export const libraryLabel=(lang:Locale)=>copy[lang].library;
type Check={q:string;yes:string;no:string;why:string};
type Lesson={n:number;stage:number;title:string;body:string;goal:string;scenario?:string;steps?:string[];tips?:string[];facts?:string|string[];mistakes?:string|string[];exercise:string;homework:string;checks:Check[];activities?:LearningActivity[];selfCheck?:{q:string;answer:string;why:string};illustration?:{svg?:string;alt?:string};photoCount:number};
type Book={title:string;stages:string[];lessons:Lesson[]};
function Button({label,click,selected=false,disabled=false}:{label:string;click:()=>void;selected?:boolean;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} onPress={click} disabled={disabled} style={[s.button,selected&&s.active,disabled&&s.disabled]}><Text style={[s.link,selected&&s.white]}>{label}</Text></Pressable>;
}
function Section({heading,value}:{heading?:string;value?:string|string[]}){
 if(!value?.length)return null;
 return <View style={s.group}>{heading&&<Text accessibilityRole="header" style={s.subtitle}>{heading}</Text>}<Text selectable style={s.prose}>{Array.isArray(value)?value.join('\n\n'):value}</Text></View>;
}
function Review({q,answer,why,lang}:{q:string;answer:string;why:string;lang:Locale}){
 const [open,setOpen]=useState(false);const t=copy[lang];
 return <View style={s.card}><Text style={s.subtitle}>{q}</Text><Button label={open?t.hide:t.show} click={()=>setOpen(!open)}/>{open&&<Section value={[answer,why].filter(Boolean)}/>}</View>;
}
function shuffled<T,>(array:T[]){
 const result=array.slice();
 for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
 return result;
}
type PracticeQuestion = {q:string; answer:string; why:string; options?:string[]};
function drawQuestions(lessons:Lesson[], mock:boolean):PracticeQuestion[]{
 const stages = [...new Set(lessons.map(l=>l.stage))];
 const result:PracticeQuestion[] = [];
 for(const stage of stages){
  const units=lessons.filter(l=>l.stage===stage);
  const choices=shuffled(units.flatMap(l=>l.checks)).map(c=>({q:c.q,answer:c.yes,why:c.why,options:shuffled([c.yes,c.no])}));
  const written=shuffled(units.flatMap(l=>l.selfCheck?.q && l.selfCheck.answer ? [l.selfCheck] : []));
  result.push(...(mock ? choices.slice(0,1) : choices),...(mock ? written.slice(0,1) : written));
 }
 const unique=new Map(result.map(item=>[item.q,item]));
 return shuffled([...unique.values()]);
}
function Quiz({lessons,mock,lang,exit,assessmentLabel,openAssessment,nextStage}:{lessons:Lesson[];mock:boolean;lang:Locale;exit:()=>void;assessmentLabel:string;openAssessment:()=>void;nextStage?:{label:string;open:()=>void}}){
 const t=copy[lang];
 const [questions,setQuestions]=useState(()=>drawQuestions(lessons,mock));
 const [answers,setAnswers]=useState<Record<number,string>>({});
 const [done,setDone]=useState(false);
 const choices=questions.filter(q=>q.options);
 const score=questions.filter((q,i)=>q.options && answers[i]===q.answer).length;
 function answer(i:number,value:string){setAnswers(current=>({...current,[i]:value}));}
 function retry(){setQuestions(drawQuestions(lessons,mock));setAnswers({});setDone(false);}
 return <View style={s.card}><Text style={s.prose}>{t.mockInfo}</Text>
 {questions.map((item,i)=><View key={item.q} style={s.group}>
 <Text style={s.subtitle}>{i+1}. {item.q}</Text>
 {item.options ? item.options.map(option=><Button key={option} label={option} selected={answers[i]===option} disabled={done} click={()=>answer(i,option)}/>) :
 <TextInput multiline editable={!done} style={s.written} accessibilityLabel={t.written+' '+(i+1)} placeholder={t.written} value={answers[i]||''} onChangeText={value=>answer(i,value)}/>}
 {done&&<Text selectable style={s.prose}>{item.options?(answers[i]===item.answer?'✓':'✗'):t.model}{'\n'}{item.answer}{'\n'}{item.why}</Text>}
 </View>)}
 {done?<>{choices.length>0&&<Text accessibilityLiveRegion="polite" style={s.title}>{t.score} {score} / {choices.length}</Text>}{nextStage&&score===choices.length&&<Button label={nextStage.label} click={nextStage.open}/>}<Button label={assessmentLabel} click={openAssessment}/><Button label={t.again} click={retry}/><Button label={t.lessons} click={exit}/></>:<><Text>{t.choose}</Text><Button label={t.finish} disabled={!questions.length||questions.some((_,i)=>!answers[i]?.trim())} click={()=>setDone(true)}/></>}
 </View>;
}
export default function StudyLibrary({course,lang,start,onExit,onMove,assessment,assessedStage}:{course:string;lang:Locale;start:number;onExit:()=>void;onMove:()=>void;assessment:'exam'|'result'|'status';assessedStage?:number}){
 const t=copy[lang];const [book,setBook]=useState<Book|null>(null);const [failed,setFailed]=useState(false);const [retry,setRetry]=useState(0);
 const [n,setN]=useState(start);const [toc,setToc]=useState(false);const [test,setTest]=useState<'stage'|'course'|null>(null);
 useEffect(()=>{let live=true;setBook(null);setFailed(false);
 supabase.rpc('ta_no_course_library',{p_course:course,p_lang:lang}).then(({data,error})=>{
 if(live){if(error||!data?.lessons?.length)setFailed(true);else setBook(data);}
 },()=>{if(live)setFailed(true)});return()=>{live=false};},[course,lang,retry]);
 if(failed)return <View style={s.group}><Text accessibilityRole="alert">{t.error}</Text><Button label={t.retry} click={()=>setRetry(x=>x+1)}/><Button label={t.practice} click={onExit}/></View>;
 if(!book)return <ActivityIndicator/>;
 const l=book.lessons.find(x=>x.n===n)??book.lessons[0],group=book.lessons.filter(x=>x.stage===l.stage);
 const hasQuestions=(units:Lesson[])=>units.some(x=>x.checks.length>0||Boolean(x.selfCheck?.q&&x.selfCheck.answer));
 const stageAvailable=hasQuestions(group),mockAvailable=hasQuestions(book.lessons);
 const assessmentLabel=assessmentCopy[lang][assessment];
 const nextLesson=book.lessons.find(x=>x.n===l.n+1);
 const nextStage=book.lessons.find(x=>x.stage===l.stage+1);
 const atStageEnd=nextLesson?.stage!==l.stage;
 const stageExam={pl:'Przejdź do egzaminu działu',nb:'Gå til trinnprøven',en:'Take the stage exam'}[lang]+' '+l.stage;
 const back={pl:'Cofnij do lekcji',nb:'Tilbake til leksjonen',en:'Back to the lesson'}[lang];
 function move(num:number){setN(num);setTest(null);setToc(false);onMove();}
 return <View style={s.group}><Text accessibilityRole="header" style={s.title}>{t.library}</Text>
 {course==='no-verneombud-40'&&<Text style={s.prose}>{t.duration}</Text>}
 <View style={s.row}><Button label={t.lessons} selected={toc} click={()=>{setToc(!toc);setTest(null)}}/><Button label={t.mock} selected={test==='course'} disabled={!mockAvailable} click={()=>{setTest('course');setToc(false);onMove()}}/><Button label={t.practice} click={onExit}/></View>
 {(test||toc)&&<Button label={back} click={()=>{setTest(null);setToc(false);onMove()}}/>}
 {toc?<View style={s.card}>{book.stages.map((name,i)=><View key={i} style={s.group}><Text style={s.subtitle}>{t.stage} {i+1} · {name}</Text>{book.lessons.filter(x=>x.stage===i+1).map(x=><Button key={x.n} label={x.n+'. '+x.title} selected={x.n===n} click={()=>move(x.n)}/>)}</View>)}</View>:test?<><Text style={s.subtitle}>{test==='stage'?t.quiz+' '+l.stage:t.mock}</Text><Quiz assessmentLabel={assessedStage===l.stage&&test==='stage'?stageExam:assessmentLabel} openAssessment={onExit} nextStage={test==='stage'&&assessedStage!==l.stage&&atStageEnd&&nextStage?{label:t.next+' · '+t.stage+' '+nextStage.stage,open:()=>move(nextStage.n)}:undefined} key={test+'-'+l.stage} lessons={test==='stage'?group:book.lessons} mock={test==='course'} lang={lang} exit={()=>{setTest(null);setToc(true);onMove()}}/></>:<>
 <Text>{t.stage} {l.stage} / 8 · {l.n} / {book.lessons.length}</Text><Text accessibilityRole="header" style={s.title}>{l.title}</Text>
 <Section value={l.goal}/><Section value={l.body.replace(/\n\n(?:Decyzja na budowie|Valg på arbeidsplassen|Decision on site)\n[^\n]*\nA\. [^\n]*\nB\. [^\n]*\n[^\n]*/g,'')}/>{l.photoCount>0?<LessonPhotos course={course} locale={lang} lesson={l.n} library/>:l.illustration?.svg?<Image accessible accessibilityLabel={l.illustration.alt} resizeMode="contain" style={{height:240,width:'100%'}} source={{uri:'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(l.illustration.svg)}}/>:null}
 <Section heading={t.case} value={l.scenario}/><Section heading={t.steps} value={l.steps}/><Section heading={t.tips} value={l.tips}/><Section heading={t.facts} value={l.facts}/><Section heading={t.errors} value={l.mistakes}/>
 <LessonActivities key={l.n} activities={l.activities} locale={lang}/>
 <Text accessibilityRole="header" style={s.subtitle}>{t.check}</Text>
 {l.selfCheck&&<Review key={l.selfCheck.q} q={l.selfCheck.q} answer={l.selfCheck.answer} why={l.selfCheck.why} lang={lang}/>}
 {l.checks.map(c=><Review key={c.q} q={c.q} answer={c.yes} why={c.why} lang={lang}/>)}
 <Section heading={t.task} value={l.exercise}/><Section heading={t.home} value={l.homework}/>
 <View style={s.row}>{l.n>1&&<Button label={t.prev} click={()=>move(l.n-1)}/>}{atStageEnd&&assessedStage===l.stage&&<Button label={stageExam} click={onExit}/>}<Button label={t.quiz+' '+l.stage} disabled={!stageAvailable} click={()=>{setTest('stage');onMove()}}/>{!atStageEnd&&nextLesson&&<Button label={t.next} click={()=>move(nextLesson.n)}/>}
 {!nextLesson&&<><Button label={assessmentLabel} click={onExit}/><Button label={t.mock} disabled={!mockAvailable} click={()=>{setTest('course');onMove()}}/></>}</View>
 </>}</View>;
}
const s=StyleSheet.create({written:{minHeight:80,padding:12,fontSize:16,borderWidth:1,borderColor:'#78928a',borderRadius:6,textAlignVertical:'top'},group:{gap:12},row:{flexDirection:'row',flexWrap:'wrap',gap:8},card:{backgroundColor:'white',padding:18,borderRadius:12,borderWidth:1,borderColor:'#c8d8d2',gap:12},title:{fontSize:27,fontWeight:'800',color:'#163d33'},subtitle:{fontSize:18,fontWeight:'700',color:'#204b40'},prose:{fontSize:17,lineHeight:27,color:'#263c33',maxWidth:850},button:{minHeight:44,justifyContent:'center',paddingHorizontal:14,paddingVertical:9,borderWidth:1,borderRadius:7,borderColor:'#70958a',backgroundColor:'#fff'},active:{backgroundColor:'#205346'},disabled:{opacity:.65},link:{color:'#204b40',fontWeight:'600'},white:{color:'#fff'}});
