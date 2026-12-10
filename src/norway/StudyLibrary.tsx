import React, {useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,StyleSheet,Text,View} from 'react-native';
import {supabase} from '../supabase';
import LessonPhotos from './LessonPhotos';
import type {Locale} from './studyClient';

const copy={
 pl:{library:'Baza wiedzy i testy',practice:'Wróć do zaliczania kursu',stage:'Etap',lessons:'Spis lekcji',next:'Następna lekcja',prev:'Poprzednia lekcja',quiz:'Test etapu',mock:'Egzamin próbny',again:'Powtórz test',show:'Pokaż odpowiedź i omówienie',hide:'Ukryj odpowiedź',case:'Sytuacja z pracy',steps:'Jak postąpić',tips:'Wskazówki',facts:'Warto wiedzieć',errors:'Typowe błędy',task:'Ćwiczenie',home:'Praca własna',check:'Pytania i odpowiedzi',score:'Wynik',finish:'Sprawdź odpowiedzi',why:'Omówienie',choose:'Wybierz odpowiedź na każde pytanie.',mockInfo:'Trening z wynikiem i omówieniem. Egzamin zaliczeniowy otwiera się po oddaniu prac i zatwierdzeniu ostatniego etapu.',error:'Nie udało się pobrać lekcji.',retry:'Spróbuj ponownie',duration:'Wersja do nauki. Czas przejścia programu czeka na pomiar.'},
 nb:{library:'Kunnskapsbank og tester',practice:'Tilbake til innleveringene',stage:'Trinn',lessons:'Leksjonsoversikt',next:'Neste leksjon',prev:'Forrige leksjon',quiz:'Trinntest',mock:'Prøveeksamen',again:'Prøv på nytt',show:'Vis svar og forklaring',hide:'Skjul svaret',case:'Eksempel fra arbeidshverdagen',steps:'Fremgangsmåte',tips:'Tips',facts:'Verdt å vite',errors:'Vanlige feil',task:'Øvelse',home:'Egenarbeid',check:'Spørsmål og svar',score:'Resultat',finish:'Se resultatet',why:'Forklaring',choose:'Velg et svar på hvert spørsmål.',mockInfo:'Øving med resultat og forklaring. Slutteksamen åpnes når innleveringene er levert og siste trinn er godkjent.',error:'Leksjonene kunne ikke lastes.',retry:'Prøv igjen',duration:'Øvingsversjon. Tiden deltakerne bruker på programmet er ennå ikke målt.'},
 en:{library:'Knowledge base and tests',practice:'Return to assessed work',stage:'Stage',lessons:'Lesson contents',next:'Next lesson',prev:'Previous lesson',quiz:'Stage test',mock:'Mock exam',again:'Try again',show:'Show answer and explanation',hide:'Hide answer',case:'Workplace case',steps:'How to proceed',tips:'Tips',facts:'Worth knowing',errors:'Common mistakes',task:'Exercise',home:'Independent work',check:'Questions and answers',score:'Score',finish:'Check answers',why:'Explanation',choose:'Choose an answer to every question.',mockInfo:'Practice with scoring and explanations. The assessed exam opens once assignments have been submitted and the last stage approved.',error:'The lessons could not be loaded.',retry:'Try again',duration:'Practice edition. Learner completion time has yet to be measured.'}
};
export const libraryLabel=(lang:Locale)=>copy[lang].library;
type Check={q:string;yes:string;no:string;why:string};
type Lesson={n:number;stage:number;title:string;body:string;goal:string;scenario?:string;steps?:string[];tips?:string[];facts?:string|string[];mistakes?:string|string[];exercise:string;homework:string;checks:Check[];selfCheck?:{q:string;answer:string;why:string};photoCount:number};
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
function Quiz({items,lang,exit}:{items:Check[];lang:Locale;exit:()=>void}){
 const t=copy[lang];
 const draw=()=>shuffled(items).map(item=>({item,options:shuffled([item.yes,item.no])}));
 const [questions,setQuestions]=useState(draw);
 const [answers,setAnswers]=useState<Record<number,string>>({});const [done,setDone]=useState(false);
 const total=questions.length,score=questions.filter(({item},i)=>answers[i]===item.yes).length;
 return <View style={s.card}><Text style={s.prose}>{t.mockInfo}</Text>
 {questions.map(({item,options},i)=><View key={item.q} style={s.group}><Text style={s.subtitle}>{i+1}. {item.q}</Text>{options.map(option=><Button key={option} label={option} selected={answers[i]===option} disabled={done} click={()=>setAnswers(a=>({...a,[i]:option}))}/>)}{done&&<Text selectable style={s.prose}>{answers[i]===item.yes?'✓':'✗'} {item.yes}{'\n'}{item.why}</Text>}</View>)}
 {done?<><Text accessibilityLiveRegion="polite" style={s.title}>{t.score} {score} / {total}</Text><Button label={t.again} click={()=>{setQuestions(draw());setAnswers({});setDone(false)}}/><Button label={t.lessons} click={exit}/></>:<><Text>{t.choose}</Text><Button label={t.finish} disabled={!total||Object.keys(answers).length!==total} click={()=>setDone(true)}/></>}
 </View>;
}
export default function StudyLibrary({course,lang,start,onExit,onMove}:{course:string;lang:Locale;start:number;onExit:()=>void;onMove:()=>void}){
 const t=copy[lang];const [book,setBook]=useState<Book|null>(null);const [failed,setFailed]=useState(false);const [retry,setRetry]=useState(0);
 const [n,setN]=useState(start);const [toc,setToc]=useState(false);const [test,setTest]=useState<'stage'|'course'|null>(null);
 useEffect(()=>{let live=true;setBook(null);setFailed(false);
 supabase.rpc('ta_no_course_library',{p_course:course,p_lang:lang}).then(({data,error})=>{
 if(live){if(error||!data?.lessons?.length)setFailed(true);else setBook(data);}
 },()=>{if(live)setFailed(true)});return()=>{live=false};},[course,lang,retry]);
 if(failed)return <View style={s.group}><Text accessibilityRole="alert">{t.error}</Text><Button label={t.retry} click={()=>setRetry(x=>x+1)}/><Button label={t.practice} click={onExit}/></View>;
 if(!book)return <ActivityIndicator/>;
 const l=book.lessons.find(x=>x.n===n)??book.lessons[0],group=book.lessons.filter(x=>x.stage===l.stage);
 const stageItems=group.flatMap(x=>x.checks);
 const allItems=book.lessons.flatMap(x=>x.checks);
 function move(num:number){setN(num);setTest(null);setToc(false);onMove();}
 return <View style={s.group}><Text accessibilityRole="header" style={s.title}>{t.library}</Text>
 {course==='no-verneombud-40'&&<Text style={s.prose}>{t.duration}</Text>}
 <View style={s.row}><Button label={t.lessons} selected={toc} click={()=>{setToc(!toc);setTest(null)}}/><Button label={t.mock} selected={test==='course'} disabled={!allItems.length} click={()=>{setTest('course');setToc(false);onMove()}}/><Button label={t.practice} click={onExit}/></View>
 {toc?<View style={s.card}>{book.stages.map((name,i)=><View key={i} style={s.group}><Text style={s.subtitle}>{t.stage} {i+1} · {name}</Text>{book.lessons.filter(x=>x.stage===i+1).map(x=><Button key={x.n} label={x.n+'. '+x.title} selected={x.n===n} click={()=>move(x.n)}/>)}</View>)}</View>:test?<><Text style={s.subtitle}>{test==='stage'?t.quiz+' '+l.stage:t.mock}</Text><Quiz key={test+'-'+l.stage} items={test==='stage'?stageItems:allItems} lang={lang} exit={()=>{setTest(null);setToc(true);onMove()}}/></>:<>
 <Text>{t.stage} {l.stage} / 8 · {l.n} / {book.lessons.length}</Text><Text accessibilityRole="header" style={s.title}>{l.title}</Text>
 <Section value={l.goal}/><Section value={l.body}/>{!!l.photoCount&&<LessonPhotos course={course} locale={lang} lesson={l.n} library/>}
 <Section heading={t.case} value={l.scenario}/><Section heading={t.steps} value={l.steps}/><Section heading={t.tips} value={l.tips}/><Section heading={t.facts} value={l.facts}/><Section heading={t.errors} value={l.mistakes}/>
 <Text accessibilityRole="header" style={s.subtitle}>{t.check}</Text>
 {l.selfCheck&&<Review key={l.selfCheck.q} q={l.selfCheck.q} answer={l.selfCheck.answer} why={l.selfCheck.why} lang={lang}/>}
 {l.checks.map(c=><Review key={c.q} q={c.q} answer={c.yes} why={c.why} lang={lang}/>)}
 <Section heading={t.task} value={l.exercise}/><Section heading={t.home} value={l.homework}/>
 <View style={s.row}>{l.n>1&&<Button label={t.prev} click={()=>move(l.n-1)}/>}<Button label={t.quiz+' '+l.stage} disabled={!stageItems.length} click={()=>{setTest('stage');onMove()}}/>{l.n<book.lessons.length?<Button label={t.next} click={()=>move(l.n+1)}/>:<Button label={t.mock} disabled={!allItems.length} click={()=>{setTest('course');onMove()}}/>}</View>
 </>}</View>;
}
const s=StyleSheet.create({group:{gap:12},row:{flexDirection:'row',flexWrap:'wrap',gap:8},card:{backgroundColor:'white',padding:18,borderRadius:12,borderWidth:1,borderColor:'#c8d8d2',gap:12},title:{fontSize:27,fontWeight:'800',color:'#163d33'},subtitle:{fontSize:18,fontWeight:'700',color:'#204b40'},prose:{fontSize:17,lineHeight:27,color:'#263c33',maxWidth:850},button:{minHeight:42,justifyContent:'center',paddingHorizontal:14,paddingVertical:9,borderWidth:1,borderRadius:7,borderColor:'#70958a',backgroundColor:'#fff'},active:{backgroundColor:'#205346'},disabled:{opacity:.65},link:{color:'#204b40',fontWeight:'600'},white:{color:'#fff'}});
