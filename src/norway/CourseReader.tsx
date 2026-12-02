import LessonSupport from './LessonSupport';
import LessonPhotos from './LessonPhotos';
import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {supabase} from '../supabase';
import {saveDiplomaFile} from '../diplomaApi';

type Locale = 'pl' | 'nb' | 'en';
type Course = {slug:string; title:string; count:number};
type Entry = {number:number; stage:number; title:string};
type Contents = {stages:string[]; lessons:Entry[]};
type Lesson = {
 title:string; goal:string; body:string; scenario?:string; steps?:string[];
 exercise:string; homework:string; tips:string[]; curiosity:string; commonMistakes?:string|string[];
 cases?:{title:string;brief:string}[]; fields?:string[]; question:string; options?:string[]; modelAnswer:string; feedback?:string;
 illustration?:{alt:string; svg:string};
};
const copy = {
 pl:{title:'Kursy norweskie',back:'Wszystkie kursy',contents:'Spis lekcji',stage:'Etap',goal:'Cel',scenario:'Sytuacja',steps:'Przebieg',tips:'Wskazówki',fact:'Warto wiedzieć',mistakes:'Typowe błędy',exercise:'Ćwiczenie',homework:'Praca domowa',check:'Sprawdź swoją odpowiedź',answer:'Twoja odpowiedź',show:'Porównaj z omówieniem',next:'Następna lekcja',previous:'Poprzednia lekcja',error:'Nie udało się wczytać materiału.',retry:'Spróbuj ponownie',note:'Prywatny podgląd redakcyjny. Odpowiedź służy do samokontroli.'},
 nb:{title:'Norske kurs',back:'Alle kurs',contents:'Leksjonsoversikt',stage:'Trinn',goal:'Mål',scenario:'Situasjon',steps:'Fremgangsmåte',tips:'Tips',fact:'Verdt å vite',mistakes:'Vanlige feil',exercise:'Øvelse',homework:'Hjemmeoppgave',check:'Sjekk svaret ditt',answer:'Ditt svar',show:'Sammenlign med forklaringen',next:'Neste leksjon',previous:'Forrige leksjon',error:'Materialet kunne ikke lastes.',retry:'Prøv igjen',note:'Privat redaksjonell forhåndsvisning. Svaret er til egenkontroll.'},
 en:{title:'Norwegian courses',back:'All courses',contents:'Contents',stage:'Stage',goal:'Objective',scenario:'Situation',steps:'Steps',tips:'Tips',fact:'Worth knowing',mistakes:'Common mistakes',exercise:'Exercise',homework:'Homework',check:'Check your answer',answer:'Your answer',show:'Compare with the explanation',next:'Next lesson',previous:'Previous lesson',error:'The material could not be loaded.',retry:'Try again',note:'Private editorial preview. Answers are for self-check.'}
} as const;
function Button({label,onPress,selected=false,disabled=false}:{label:string;onPress:()=>void;selected?:boolean;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled}
  onPress={onPress} style={[styles.button,selected&&styles.active,disabled&&styles.disabled]}>
  <Text style={[styles.buttonText,selected&&styles.onActive]}>{label}</Text>
 </Pressable>;
}
function Section({label,value}:{label:string;value?:string|string[]}){
 if(!value?.length)return null;
 return <View style={styles.section}><Text style={styles.label}>{label}</Text>
  <Text selectable style={styles.body}>{Array.isArray(value)?value.map(v=>'• '+v).join('\n'):value}</Text></View>;
}
export default function CourseReader(){
 const [locale,setLocale]=useState<Locale>('pl');
 const [slug,setSlug]=useState<string|null>(null);
 const [number,setNumber]=useState<number|null>(null);
 const [catalogue,setCatalogue]=useState<Course[]>([]);
 const [contents,setContents]=useState<Contents|null>(null);
 const [lesson,setLesson]=useState<Lesson|null>(null);
 const [loading,setLoading]=useState(true);
 const [failed,setFailed]=useState(false);
 const [attempt,setAttempt]=useState('');
 const [reveal,setReveal]=useState(false);
 const [retry,setRetry]=useState(0);
 const [pdfBusy,setPdfBusy]=useState(false);
 const [pdfError,setPdfError]=useState(false);
 const pdfLock=useRef(false);
 const top=useRef<React.ComponentRef<typeof View>>(null);
 const t=copy[locale];
 useEffect(()=>{
  let alive=true;
  setLoading(true);setFailed(false);setPdfError(false);setLesson(null);setAttempt('');setReveal(false);
  async function read(){
   try{
    const {data,error}=await supabase.rpc('ta_no_reader',{p_locale:locale,p_course:slug,p_lesson:number});
    if(!alive)return;
    if(error||!data)throw new Error('read');
    if(!slug)setCatalogue(data as Course[]);
    else if(number===null)setContents(data as Contents);
    else setLesson(data as Lesson);
   }catch{if(alive)setFailed(true)}
   finally{if(alive)setLoading(false)}
  }
  void read();
  return ()=>{alive=false};
 },[locale,slug,number,retry]);
 function go(n:number|null){
  setNumber(n);
  const element=top.current as unknown as {scrollIntoView?:(opts:object)=>void};
  element?.scrollIntoView?.({block:'start'});
 }
 async function previewPdf(language:'nb'|'en'){
  if(!slug||pdfLock.current)return;
  pdfLock.current=true;setPdfBusy(true);setPdfError(false);
  try{
   const {data,error}=await supabase.functions.invoke('ta-no-diploma-preview',{body:{slug,language}});
   if(error||!data?.pdf||!data.filename)throw new Error('preview');
   saveDiplomaFile(data.filename,data.pdf);
  }catch{setPdfError(true)}finally{pdfLock.current=false;setPdfBusy(false)}
 }
 const position=contents?.lessons.findIndex(l=>l.number===number)??-1;
 return <View ref={top} style={styles.panel}>
  <Text accessibilityRole="header" style={styles.header}>{t.title}</Text>
  <View style={styles.row}>{(['pl','nb','en'] as Locale[]).map((l,i)=><Button key={l} label={['Polski','Norsk','English'][i]} selected={locale===l} onPress={()=>setLocale(l)}/>)}</View>
  <Text style={styles.note}>{t.note}</Text>
  {slug&&<View style={styles.row}><Button label={t.back} onPress={()=>{setSlug(null);go(null);setContents(null)}}/>
   {number!==null&&<Button label={t.contents} onPress={()=>go(null)}/>}</View>}
  {slug&&number===null&&!loading&&!failed&&Platform.OS==='web'&&<View style={styles.row}>
   {(['nb','en'] as const).map(l=><Button key={l} label={({'pl':'Wzór dyplomu','nb':'Eksempel på kursbevis','en':'Sample certificate'})[locale]+' · PDF '+l.toUpperCase()} disabled={pdfBusy} onPress={()=>void previewPdf(l)}/>)}
   {pdfError&&<Text accessibilityRole="alert">{t.error}</Text>}
  </View>}
  {loading?<ActivityIndicator accessibilityLabel={t.title}/>:failed?<View><Text accessibilityRole="alert">{t.error}</Text><Button label={t.retry} onPress={()=>setRetry(v=>v+1)}/></View>
   :!slug?catalogue.map(c=><Button key={c.slug} label={c.title+' · '+c.count} onPress={()=>{setContents(null);setSlug(c.slug)}}/>)
   :number===null&&contents?contents.stages.map((stage,i)=><View key={i} style={styles.section}>
     <Text accessibilityRole="header" style={styles.label}>{t.stage} {i+1} · {stage}</Text>
     {contents.lessons.filter(l=>l.stage===i+1).map(l=><Button key={l.number} label={l.number+'. '+l.title} onPress={()=>go(l.number)}/>)}</View>)
   :lesson?<View style={styles.section}>
    <Text accessibilityRole="header" style={styles.header}>{number}. {lesson.title}</Text>
    <Section label={t.goal} value={lesson.goal}/>
    <Text selectable style={styles.body}>{lesson.body}</Text>
    {slug&&number&&<LessonPhotos course={slug} lesson={number} locale={locale}/>}
    {lesson.illustration?.svg&&<Image accessibilityLabel={lesson.illustration.alt} resizeMode="contain" style={styles.image}
      source={{uri:'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(lesson.illustration.svg)}}/>}
    <Section label={t.scenario} value={lesson.body.startsWith((lesson.scenario??'')+'\n')?undefined:lesson.scenario}/>
    {lesson.cases?.map((c,i)=><Section key={i} label={c.title} value={c.brief}/>)}
    <Section label={t.exercise} value={lesson.fields}/><Section label={t.steps} value={lesson.steps}/><Section label={t.tips} value={lesson.tips}/>
    <Section label={t.fact} value={lesson.curiosity}/><Section label={t.mistakes} value={lesson.commonMistakes}/>
    <Section label={t.exercise} value={lesson.exercise}/><Section label={t.homework} value={lesson.homework}/>
    <LessonSupport key={[slug,number,locale].join('-')} locale={locale} material={lesson}/>
    <Section label={t.check} value={lesson.question}/>
    {Array.isArray(lesson.options)?lesson.options.map((option,i)=><Button key={i} label={option} selected={attempt===option} onPress={()=>{setAttempt(option);setReveal(false)}}/>)
     :<TextInput accessibilityLabel={t.answer} placeholder={t.answer} value={attempt} multiline
      onChangeText={v=>{setAttempt(v);setReveal(false)}} style={styles.input}/>}
    <Button label={t.show} disabled={!attempt.trim()} onPress={()=>setReveal(true)}/>
    {reveal&&<Text accessibilityLiveRegion="polite" selectable style={styles.body}>{[...new Set([lesson.modelAnswer,lesson.feedback].filter(Boolean))].join('\n')}</Text>}
    <View style={styles.row}>
     {contents&&position>0&&<Button label={t.previous} onPress={()=>go(contents.lessons[position-1].number)}/>}
     {contents&&position>=0&&position+1<contents.lessons.length&&<Button label={t.next} onPress={()=>go(contents.lessons[position+1].number)}/>}
    </View>
   </View>:null}
 </View>;
}
const styles=StyleSheet.create({
 panel:{padding:16,gap:12,backgroundColor:'#f4f8f8',borderRadius:12,marginBottom:22},
 header:{fontSize:22,fontWeight:'800',color:'#163446'},row:{flexDirection:'row',gap:8,flexWrap:'wrap'},
 note:{fontSize:13,color:'#425967'},section:{gap:9,marginVertical:5},
 label:{fontSize:17,fontWeight:'700',color:'#163446'},body:{fontSize:16,lineHeight:25,color:'#203745'},
 button:{paddingHorizontal:13,paddingVertical:11,backgroundColor:'#fff',borderRadius:8,borderWidth:1,borderColor:'#a4b6bf'},
 active:{backgroundColor:'#194952'},disabled:{opacity:.55},onActive:{color:'#fff'},buttonText:{color:'#153f4a',fontWeight:'600'},
 image:{width:'100%',height:210},input:{borderWidth:1,borderColor:'#94a9b2',borderRadius:8,minHeight:80,padding:12,backgroundColor:'#fff',color:'#243747'}
});
