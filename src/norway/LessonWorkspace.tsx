import React, {useEffect, useRef, useState} from 'react';
import {Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import LessonPhotos from './LessonPhotos';
import LessonSupport from './LessonSupport';
import LessonActivities,{type LearningActivity} from './LessonActivities';
import WorkplaceDecisions,{decisionsLabel,type WorkplaceCheck} from './WorkplaceDecisions';
import type {Locale} from './studyClient';
import {PracticeArea} from './usePracticeAnswer';

type Material = {title:string; goal?:string; body:string; scenario?:string; steps?:string[];
 curiosity?:string|string[]; tips?:string[]; commonMistakes?:string|string[]; fields?:string[];
 studyChecks?:WorkplaceCheck[]; activities?:LearningActivity[]; exercise?:string; homework?:string; photoCount?:number; illustration?:{alt:string;svg:string}};
type Props = {course:string; lesson:number; locale:Locale; material:Material; initialWork?:boolean; library?:boolean; coursePlanVisible?:boolean;
 children:React.ReactNode; cases?:{title:string;brief?:string;description?:string}[]; onMove?:()=>void};
const words = {
 pl:{part:'Część',plan:'Plan lekcji',learn:'Wprowadzenie',example:'Przykład z pracy',facts:'Ciekawostki',work:'Twoje zadania',next:'Dalej',back:'Wstecz',goal:'Czego się nauczysz',review:'Przypomnij sobie',tips:'Wskazówki',errors:'Sprawdź swój tok rozumowania',observations:'Przyjrzyj się sytuacji',open:'Pokaż plan lekcji',close:'Zwiń plan lekcji'},
 nb:{part:'Del',plan:'Leksjonsplan',learn:'Innføring',example:'Eksempel fra arbeidshverdagen',facts:'Verdt å vite',work:'Dine oppgaver',next:'Neste',back:'Tilbake',goal:'Dette lærer du',review:'Repetisjon',tips:'Tips',errors:'Sjekk resonnementet ditt',observations:'Undersøk situasjonen',open:'Vis leksjonsplanen',close:'Skjul leksjonsplanen'},
 en:{part:'Section',plan:'Lesson outline',learn:'Introduction',example:'Workplace example',facts:'Worth knowing',work:'Your assignments',next:'Next',back:'Back',goal:'What you will learn',review:'Revisit the background',tips:'Tips',errors:'Check your reasoning',observations:'Explore the situation',open:'Show lesson outline',close:'Hide lesson outline'}
};
const paragraphs=(value?:string|string[])=> (Array.isArray(value)?value:(value||'').split(/\n\s*\n/)).map(x=>x.trim()).filter(Boolean);
const same=(a?:string,b?:string)=>Boolean(a&&b&&a.trim()===b.trim());
function Paragraphs({value}:{value?:string|string[]}){return <>{paragraphs(value).map((p,i)=><Text key={i} selectable style={styles.prose}>{p}</Text>)}</>}
function Disclosure({title,children}:{title:string;children:React.ReactNode}){
 const [open,setOpen]=useState(false);
 return <View><Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(!open)} style={styles.disclosure}><Text style={styles.link}>{open?'−':'+'}  {title}</Text></Pressable>{open&&<View style={styles.inset}>{children}</View>}</View>;
}
function Button({title,onPress,primary=false}:{title:string;onPress:()=>void;primary?:boolean}){
 return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button,primary&&styles.primary]}><Text style={[styles.buttonLabel,primary&&{color:'#fff'}]}>{title}</Text></Pressable>;
}

export default function LessonWorkspace({course,lesson,locale,material:m,initialWork,library=false,coursePlanVisible=false,children,cases,onMove}:Props){
 const t=words[locale],{width}=useWindowDimensions();
 const [layoutWidth,setLayoutWidth]=useState(0),[openPlan,setOpenPlan]=useState(false);
 const anchors=useRef<(HTMLElement|null)[]>([]);
 const continuous=Platform.OS==='web';
 const checks=m.studyChecks||[];
 const blocks=paragraphs(m.body).filter(block=>!checks.length||!/^(Decyzja na budowie|Valg på arbeidsplassen|Decision on site)\n/.test(block));
 const split=blocks.findIndex(p=>/^(Powiązane wyjaśnienie|Related background|Faglig bakgrunn)\s*[—–-]/.test(p));
 const background=split<0?[]:blocks.slice(split);
 const core=(split<0?blocks:blocks.slice(0,split)).filter(p=>!same(p,m.scenario));
 const structured=core.length>0&&core.every(p=>p.indexOf('\n')>0&&p.indexOf('\n')<100);
 const concepts=structured?core.map(p=>({title:p.slice(0,p.indexOf('\n')),body:p.slice(p.indexOf('\n')+1)})):[{title:t.learn,body:core.join('\n\n')}];
 const facts=paragraphs(m.curiosity);
 const activitiesLabel={pl:'Przećwicz i sprawdź',nb:'Undersøk og prøv',en:'Explore and practise'}[locale];
 const sections=[...concepts.map(c=>c.title),...(m.scenario||m.steps?.length||cases?.length||m.fields?.length?[t.example]:[]),...(m.activities?.length?[activitiesLabel]:[]),...(checks.length?[decisionsLabel[locale]]:[]),...(facts.length?[t.facts]:[]),...(m.tips?.length?[t.tips]:[]),t.work];
 const final=sections.length-1;
 const linkedPhoto=Platform.OS==='web'&&typeof window!=='undefined'?Number(new URLSearchParams(window.location.search).get('foto')):0;
 const mediaPage=sections.indexOf(t.example)>=0?sections.indexOf(t.example):0;
 const firstPage=initialWork?final:linkedPhoto>0?mediaPage:0;
 const [page,setPage]=useState(firstPage);
 const contentWidth=layoutWidth||width;
 const desktop=contentWidth>=920&&!coursePlanVisible, sideBySide=contentWidth>=(coursePlanVisible?1000:1170);
 function jump(index:number,focus:boolean){
  const element=anchors.current[index];
  element?.scrollIntoView?.({block:'start',behavior:'instant'});
  if(focus)element?.focus?.({preventScroll:true});
 }
 useEffect(()=>{
  if(!continuous||!firstPage)return;
  const frame=requestAnimationFrame(()=>jump(firstPage,false));
  return ()=>cancelAnimationFrame(frame);
 },[]);
 useEffect(()=>{
  if(!continuous||typeof IntersectionObserver==='undefined')return;
  const nodes=anchors.current.filter((el):el is HTMLElement=>!!el);
  const observer=new IntersectionObserver(entries=>{
   const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);
   if(visible.length)setPage(nodes.indexOf(visible[0].target as HTMLElement));
  },{rootMargin:'0px 0px -60% 0px'});
  nodes.forEach(node=>observer.observe(node));
  return ()=>observer.disconnect();
 },[continuous,sections.length]);
 function go(i:number){
  setPage(i);setOpenPlan(false);
  if(continuous)requestAnimationFrame(()=>jump(i,true));else onMove?.();
 }
 const fallback=m.illustration?.svg?<Image accessible accessibilityLabel={m.illustration.alt} resizeMode="contain" style={styles.art} source={{uri:'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(m.illustration.svg)}}/>:null;
 const navigation=<View style={styles.nav}>{sections.map((name,i)=><Pressable key={i} accessibilityRole="button" accessibilityState={{selected:i===page}} onPress={()=>go(i)} style={[styles.navItem,i===page&&styles.navCurrent]}>
  <Text style={[styles.index,i===page&&styles.white]}>{i+1}</Text><Text style={[styles.navText,i===page&&styles.white]}>{name}</Text></Pressable>)}</View>;
 return <PracticeArea id={'lesson:'+lesson}><View onLayout={e=>setLayoutWidth(e.nativeEvent.layout.width)} style={[styles.shell,desktop&&styles.columns]}>
  {desktop?<View testID="lesson-outline" style={styles.rail}><Text style={styles.railTitle}>{t.plan}</Text>{navigation}
   {!!m.goal&&!same(m.goal,m.exercise)&&<View style={styles.outcome}><Text style={styles.link}>{t.goal}</Text><Text style={styles.small}>{m.goal}</Text></View>}</View>:
   <View style={styles.group}>{!!m.goal&&!same(m.goal,m.exercise)&&<View style={styles.goal}><Text style={styles.link}>{t.goal}</Text><Text style={styles.prose}>{m.goal}</Text></View>}<Pressable accessibilityRole="button" accessibilityState={{expanded:openPlan}} onPress={()=>setOpenPlan(v=>!v)} style={styles.mobileNav}><Text style={styles.link}>{openPlan?t.close:t.open}</Text><Text style={styles.small}>{t.part} {page+1} / {sections.length}</Text></Pressable>{openPlan&&navigation}</View>}
  <View style={[styles.main,desktop&&{flexGrow:1,flexBasis:0}]}>
   {sections.map((selected,i)=>{
    if(!continuous&&i!==page)return null;
    const concept=concepts[i],hasMedia=i===mediaPage&&(m.photoCount!==0||Boolean(fallback));
    // A late practice section must not remount the task fields while someone is typing.
    return <View key={concept?i:selected} ref={node=>{anchors.current[i]=node as unknown as HTMLElement|null}} tabIndex={-1}
     style={[styles.study,sideBySide&&hasMedia&&styles.columns]}>
    <View testID="lesson-reading" style={styles.reading}>
     <Text accessibilityRole="header" style={styles.heading}>{selected}</Text>
     {concept?<><Paragraphs value={concept.body}/>{i===concepts.length-1&&background.length>0&&<Disclosure title={t.review}><Paragraphs value={background.map((b,i)=>i===0?b.replace(/^[^\n]+[—–-]\s*/, ''):b)}/></Disclosure>}</>:
      selected===t.example?<><Paragraphs value={m.scenario}/>{cases?.map((c,i)=><View key={i} style={styles.group}><Text style={styles.subheading}>{c.title}</Text><Paragraphs value={c.brief||c.description}/></View>)}
       {!!m.steps?.length&&<View style={styles.group}><Text style={styles.subheading}>{t.observations}</Text>{m.steps.map((s,i)=><View style={styles.fact} key={i}><Text style={styles.small}>{i+1}</Text><Text style={[styles.prose,{flex:1}]}>{s}</Text></View>)}</View>}
       <Paragraphs value={m.fields}/></>:
      selected===activitiesLabel?<LessonActivities activities={m.activities} locale={locale}/>:selected===decisionsLabel[locale]?<WorkplaceDecisions checks={checks} locale={locale}/>:selected===t.facts?<>{facts.map((fact,i)=>{const br=fact.indexOf('\n');return <View key={i} style={styles.factCard}>{br>0&&<Text style={styles.subheading}>{fact.slice(0,br)}</Text>}<Paragraphs value={br>0?fact.slice(br+1):fact}/></View>})}</>:
      selected===t.tips?<Paragraphs value={m.tips}/>:<>{children}{!!m.commonMistakes?.length&&<Disclosure title={t.errors}><Paragraphs value={m.commonMistakes}/></Disclosure>}
       <LessonSupport locale={locale} material={m}/></>}
    </View>
    {hasMedia&&<View testID="lesson-media" style={[styles.media,sideBySide&&styles.mediaWide]}>{m.photoCount===0?fallback:<LessonPhotos course={course} lesson={lesson} locale={locale} fallback={fallback} initialPhoto={linkedPhoto>0?linkedPhoto:undefined} library={library}/>}</View>}
   </View>;
   })}
   {!continuous&&<View style={styles.pager}>{page>0&&<Button title={'‹  '+t.back} onPress={()=>go(page-1)}/>}
    {page<final&&<Button title={t.next+'  ›'} primary onPress={()=>go(page+1)}/>}</View>}
  </View>
 </View></PracticeArea>;
}
const styles=StyleSheet.create({
 shell:{gap:18,alignItems:'stretch'},columns:{flexDirection:'row',alignItems:'flex-start'},rail:{width:216,flexShrink:0,gap:12},
 railTitle:{fontSize:20,fontWeight:'800',color:'#193b36'},nav:{gap:4},navItem:{minHeight:44,flexDirection:'row',alignItems:'center',gap:11,padding:10,borderRadius:7},
 navCurrent:{backgroundColor:'#164c42'},index:{fontSize:13,fontWeight:'700',color:'#416b5e',minWidth:14},navText:{flex:1,fontSize:15,lineHeight:20,color:'#25453e',fontWeight:'600'},white:{color:'#fff'},
 main:{minWidth:0,gap:14},study:{gap:18,backgroundColor:'#fff',borderWidth:1,borderColor:'#d5e2dc',borderRadius:16,padding:20},reading:{gap:15,flexGrow:1,flexBasis:'auto',flexShrink:1,minWidth:0},
 heading:{fontSize:27,lineHeight:34,color:'#15372f',fontWeight:'800'},subheading:{fontSize:18,lineHeight:25,fontWeight:'700',color:'#23483e'},prose:{fontSize:17,lineHeight:28,color:'#243a34',maxWidth:760},
 small:{fontSize:14,lineHeight:21,color:'#476156'},link:{fontSize:15,fontWeight:'700',color:'#1d5947'},media:{width:'100%',minWidth:0},mediaWide:{width:'39%',maxWidth:500,flexShrink:0},
 art:{width:'100%',aspectRatio:16/9,borderRadius:10},pager:{flexDirection:'row',gap:9,justifyContent:'flex-end'},button:{paddingHorizontal:23,paddingVertical:11,borderWidth:1,borderColor:'#adc4bc',borderRadius:7,backgroundColor:'#fff'},buttonLabel:{color:'#224d42',fontSize:15,fontWeight:'700'},primary:{backgroundColor:'#174d40',borderColor:'#174d40'},
 group:{gap:9},goal:{gap:6,padding:16,backgroundColor:'#edf3f8',borderRadius:12,borderWidth:1,borderColor:'#dce4ed'},fact:{flexDirection:'row',gap:12,alignItems:'baseline'},factCard:{paddingLeft:15,borderLeftWidth:3,borderLeftColor:'#cea647',gap:3},
 disclosure:{paddingVertical:9},inset:{gap:8,paddingVertical:8},mobileNav:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:12,backgroundColor:'#e3eee8',borderRadius:7},outcome:{borderTopWidth:1,borderColor:'#c9d9cf',paddingTop:15,gap:6}
});
