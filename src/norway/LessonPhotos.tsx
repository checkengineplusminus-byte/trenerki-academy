import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import {supabase} from '../supabase';
import type {Locale} from './studyClient';
import WorkplaceDecisions,{type WorkplaceCheck} from './WorkplaceDecisions';
import WrittenReview,{type Observation} from './WrittenReview';
import {PracticeArea,usePracticeScope,usePracticeAnswer,useEarlierPhotoChoices} from './usePracticeAnswer';

type Props = {course:string; lesson:number; locale:Locale; fallback?:React.ReactNode; initialPhoto?:number; library?:boolean};
type Photo = {n:number; title:string; alt:string; width:number; height:number; motion?:string; check?:WorkplaceCheck|Observation};
const labels = {
 pl:{showMotion:'Przejdź do ćwiczenia z animacją',watch:'Otwórz animację',hide:'Zamknij animację',pending:'Wczytywanie animacji',filmError:'Nie udało się wczytać animacji.',before:'Poprzednie zdjęcie',after:'Następne zdjęcie',retry:'Spróbuj ponownie',error:'Nie udało się wczytać zdjęcia.',loading:'Wczytywanie zdjęcia'},
 nb:{showMotion:'Gå til øvelsen med animasjon',watch:'Åpne animasjonen',hide:'Lukk animasjonen',pending:'Laster animasjonen',filmError:'Animasjonen kunne ikke lastes.',before:'Forrige bilde',after:'Neste bilde',retry:'Prøv igjen',error:'Bildet kunne ikke lastes.',loading:'Laster bildet'},
 en:{showMotion:'Go to the animation exercise',watch:'Open animation',hide:'Close animation',pending:'Loading animation',filmError:'Could not load the animation.',before:'Previous photo',after:'Next photo',retry:'Try again',error:'Could not load the photo.',loading:'Loading photo'}
};
function Button({label,onPress,disabled=false}:{label:string;onPress:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.button,disabled&&styles.disabled]}>
  <Text style={styles.buttonText}>{label}</Text>
 </Pressable>;
}
// The player is mounted only on demand. Unmount on navigation so playback,
// retries and late responses cannot follow the learner to another exercise.
function LessonMotion({course,lesson,locale,photo,description}:{course:string;lesson:number;locale:Locale;photo:number;description:string}){
 const t=labels[locale];
 const [session,setSession]=useState(0);
 const [uri,setUri]=useState('');
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  if(session===0)return;
  let active=true;
  void (async()=>{
   const {data,error}=await supabase.rpc('ta_no_lesson_motion',{p_course:course,p_lesson:lesson,p_lang:locale,p_photo:photo});
   if(!active)return;
   if(error||typeof data!=='string'||!data){setFailed(true);return}
   setUri('data:video/mp4;base64,'+data);
  })().catch(()=>{if(active)setFailed(true)});
  return ()=>{active=false};
 },[course,lesson,locale,photo,session]);
 function toggle(){setUri('');setFailed(false);setSession(s=>s?0:1)}
 return <View style={styles.block}>
  <Button label={session?t.hide:t.watch} onPress={toggle}/>
  {session>0&&<>
   <Text selectable style={styles.alt}>{description}</Text>
   {failed?<View style={styles.block}><Text accessibilityRole="alert">{t.filmError}</Text>
    <Button label={t.retry} onPress={()=>{setFailed(false);setUri('');setSession(s=>s+1)}}/>
   </View>:uri?<video key={session} controls playsInline muted preload="metadata" aria-label={description}
    style={{display:'block',width:'100%',height:'auto',aspectRatio:'16 / 9',backgroundColor:'#101e29',borderRadius:7}}
    src={uri} onError={()=>setFailed(true)}/>:<ActivityIndicator accessibilityLabel={t.pending}/>}
  </>}
 </View>;
}
function EarlierChoices({prompt,locale}:{prompt:string;locale:Locale}){
 const rows=useEarlierPhotoChoices(prompt);
 const [open,setOpen]=useState(false);
 if(!rows.length)return null;
 const label={pl:'Twoje odpowiedzi na wcześniejsze wersje pytania',nb:'Svarene dine på tidligere versjoner av spørsmålet',en:'Your answers to earlier versions of this question'}[locale];
 return <View style={styles.block}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} style={styles.button} onPress={()=>setOpen(!open)}>
   <Text style={styles.buttonText}>{label} {open?'▴':'▾'}</Text>
  </Pressable>
  {open&&rows.map(row=><View key={row.question}><Text style={styles.alt}>{row.question}</Text>
   <Text style={styles.alt} selectable>{row.choice}</Text></View>)}
 </View>;
}
function Gallery({course,lesson,locale,fallback,initialPhoto=1,library=false,remember}:Props&{remember?:(n:number)=>void}){
 const t=labels[locale];
 const [picking,setPicking]=useState(false),[listed,setListed]=useState(false);
 const [photos,setPhotos]=useState<Photo[]>([]),[index,setIndex]=useState(0);
 const [picture,setPicture]=useState<{n:number;uri:string}|null>(null);
 const [failure,setFailure]=useState(false),[retry,setRetry]=useState(0),[listRetry,setListRetry]=useState(0);
 const touch=useRef<{x:number;y:number}|null>(null);
 const current=photos[index];
 const movieIndex=Platform.OS==='web'?photos.findIndex(p=>p.motion?.trim()):-1;
 function select(i:number){
  if(!photos[i])return;
  setIndex(i);
  remember?.(photos[i].n);
  setPicking(false);
 }
 function move(delta:number){select(index+delta)}
 const photoRpc=library?'ta_no_library_photos':'ta_no_lesson_photos';
 useEffect(()=>{
  let active=true;
  setFailure(false);
  void (async()=>{
   const {data,error}=await supabase.rpc(photoRpc,{p_course:course,p_lesson:lesson,p_lang:locale});
   if(!active)return;
   if(error||!Array.isArray(data)){setFailure(true);return}
   const list:Photo[]=data;
   setPhotos(list);setListed(true);
   const i=list.findIndex(p=>p.n===initialPhoto);setIndex(i>=0?i:0);
   // The library index omits motion descriptions. Get just the permitted
   // lesson index, never the video bytes, until the user selects a clip.
   if(library&&Platform.OS==='web'&&list.length&&!list.some(p=>p.motion)){
    try{
     const extra=await supabase.rpc('ta_no_lesson_photos',{p_course:course,p_lesson:lesson,p_lang:locale});
     if(!active||extra.error||!Array.isArray(extra.data))return;
     const descriptions=new Map<number,string>();
     for(const p of extra.data)if(typeof p?.motion==='string'&&p.motion.trim())descriptions.set(p.n,p.motion);
     if(descriptions.size)setPhotos(list.map(p=>({...p,motion:descriptions.get(p.n)})));
    }catch{/* Optional clip metadata must not interrupt the gallery. */}
   }
  })().catch(()=>{if(active)setFailure(true)});
  return ()=>{active=false};
 },[course,lesson,locale,initialPhoto,listRetry,photoRpc]);
 useEffect(()=>{
  if(!current)return;
  let active=true;
  setFailure(false);
  void (async()=>{
   const {data,error}=await supabase.rpc(photoRpc,{p_course:course,p_lesson:lesson,p_lang:locale,p_photo:current.n});
   if(active){if(error||typeof data!=='string'||!data)setFailure(true);else setPicture({n:current.n,uri:'data:image/webp;base64,'+data})}
  })().catch(()=>{if(active)setFailure(true)});
  return ()=>{active=false};
 },[course,lesson,locale,current?.n,retry,photoRpc]);
 if(failure)return <View style={styles.block}><Text accessibilityRole="alert">{t.error}</Text><Button label={t.retry} onPress={()=>listed?setRetry(x=>x+1):setListRetry(x=>x+1)}/></View>;
 if(!current)return listed?<>{fallback}</>:<ActivityIndicator accessibilityLabel={t.loading}/>;
 return <View style={styles.block}>
  <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{current.title}</Text>
  <View testID="lesson-photo-frame" onTouchStart={e=>{const t=e.nativeEvent.touches;touch.current=t.length===1?{x:t[0].pageX,y:t[0].pageY}:null}}
   onTouchCancel={()=>{touch.current=null}}
   onTouchEnd={e=>{const start=touch.current;touch.current=null;if(!start||!e.nativeEvent.changedTouches.length)return;
    const end=e.nativeEvent.changedTouches[0],dx=end.pageX-start.x,dy=end.pageY-start.y;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.8)move(dx<0?1:-1);
   }} style={{width:'100%',aspectRatio:current.width/current.height,justifyContent:'center'}}>
   {picture?.n===current.n?<Image accessibilityLabel={current.alt} accessible resizeMode="contain" source={{uri:picture.uri}} style={{width:'100%',height:'100%'}} onError={()=>setFailure(true)}/>:<ActivityIndicator accessibilityLabel={t.loading}/>}
  </View>
  {current.alt.trim().replace(/\.$/,'')!==current.title.trim().replace(/\.$/,'')&&<Text selectable style={styles.alt}>{current.alt}</Text>}
  {photos.length>1&&<View style={styles.row}><Button label={t.before} disabled={!index} onPress={()=>move(-1)}/>
   <Pressable accessibilityRole="button" accessibilityLabel={({pl:'Wybierz zdjęcie',nb:'Velg bilde',en:'Choose a photo'})[locale]} accessibilityState={{expanded:picking}} onPress={()=>setPicking(!picking)} style={styles.button}><Text style={styles.buttonText}>{index+1} / {photos.length} ▾</Text></Pressable><Button label={t.after} disabled={index===photos.length-1} onPress={()=>move(1)}/></View>}
  {picking&&<View style={{gap:5}}>{photos.map((p,i)=><Pressable key={p.n} accessibilityRole="button" accessibilityState={{selected:i===index}} style={styles.button} onPress={()=>select(i)}><Text style={styles.buttonText}>{p.n}. {p.title}</Text></Pressable>)}</View>}
  {movieIndex>=0&&(current.motion?.trim()
   ?<LessonMotion key={'motion:'+current.n} course={course} lesson={lesson} locale={locale} photo={current.n} description={current.motion}/>
   :<Button label={t.showMotion} onPress={()=>select(movieIndex)}/>)}
  {current.check&&<PracticeArea key={current.n} id={'photo:'+current.n}>{'answer' in current.check
   ?<WrittenReview key={current.n} question={current.check} lang={locale}/>
   :<WorkplaceDecisions key={current.n} checks={[current.check]} locale={locale}/>}
   {course==='no-sja-risikovurdering'&&'yes' in current.check&&<EarlierChoices key={current.check.q} prompt={current.check.q} locale={locale}/>}
  </PracticeArea>}
 </View>;
}
function ResumeGallery(props:Props){
 const [position,save,ready]=usePracticeAnswer('gallery:'+props.lesson,'position-v1',1,
  (n):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>0&&n<=20);
 // Capture the entry point once. Subsequent clicks must not refetch the list.
 const entry=useRef<number|undefined>(undefined);
 if(!ready)return <ActivityIndicator accessibilityLabel={labels[props.locale].loading}/>;
 if(entry.current===undefined)entry.current=props.initialPhoto??position;
 return <Gallery {...props} initialPhoto={entry.current} remember={save}/>;
}
export default function LessonPhotos(props:Props){
 const scope=usePracticeScope();
 if(scope&&props.course==='no-sja-risikovurdering'){
  return <ResumeGallery key={JSON.stringify([scope,props.lesson,props.initialPhoto])} {...props}/>;
 }
 return <Gallery key={[props.course,props.lesson,props.locale,props.initialPhoto].join('/')} {...props}/>;
}
const styles=StyleSheet.create({
 block:{gap:10,marginVertical:8},title:{fontSize:19,lineHeight:26,fontWeight:'700',color:'#173e35'},
 alt:{fontSize:15,lineHeight:22,color:'#294540'},row:{flexDirection:'row',alignItems:'center',gap:12,flexWrap:'wrap'},
 button:{minHeight:44,justifyContent:'center',paddingVertical:9,paddingHorizontal:12,borderWidth:1,borderColor:'#397060',borderRadius:7},disabled:{opacity:.36},buttonText:{color:'#194e42',fontWeight:'600'}
});
