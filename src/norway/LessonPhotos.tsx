import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Image, Linking, Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import {supabase} from '../supabase';
import type {Locale} from './studyClient';

type Props = {course:string; lesson:number; locale:Locale; fallback?:React.ReactNode; initialPhoto?:number};
type Photo = {n:number; title:string; alt:string; width:number; height:number; motion?:string};
const labels = {
 pl:{showMotion:'Przejdź do ćwiczenia z animacją',watch:'Otwórz animację',filmError:'Nie udało się wczytać animacji.',before:'Poprzednie zdjęcie',after:'Następne zdjęcie',retry:'Spróbuj ponownie',error:'Nie udało się wczytać zdjęcia.',loading:'Wczytywanie zdjęcia'},
 nb:{showMotion:'Gå til øvelsen med animasjon',watch:'Åpne animasjonen',filmError:'Animasjonen kunne ikke lastes.',before:'Forrige bilde',after:'Neste bilde',retry:'Prøv igjen',error:'Bildet kunne ikke lastes.',loading:'Laster bildet'},
 en:{showMotion:'Go to the animation exercise',watch:'Open animation',filmError:'Could not load the animation.',before:'Previous photo',after:'Next photo',retry:'Try again',error:'Could not load the photo.',loading:'Loading photo'}
};
function Button({label,onPress,disabled=false}:{label:string;onPress:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.button,disabled&&styles.disabled]}>
  <Text style={styles.buttonText}>{label}</Text>
 </Pressable>;
}
function Motion({course,lesson,locale,photo}:{photo:Photo}&Props){
 const [uri,setUri]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const t=labels[locale];
 async function show(){
  if(Platform.OS!=='web'){
   await Linking.openURL('https://trenerki.com/norge-pilot?lang='+locale+'&kurs='+encodeURIComponent(course)+'&foto='+photo.n);
   return;
  }
  setBusy(true);setError(false);
  try{
   const {data,error:problem}=await supabase.rpc('ta_no_lesson_motion',{p_course:course,p_lesson:lesson,p_lang:locale,p_photo:photo.n});
   if(problem||typeof data!=='string'||!data)throw Error();
   setUri('data:video/mp4;base64,'+data);
  }catch{setError(true)}finally{setBusy(false)}
 }
 return <View style={styles.block}>
  <Text selectable style={styles.alt}>{photo.motion}</Text>
  {uri?React.createElement('video',{controls:true,playsInline:true,autoPlay:false,src:uri,'aria-label':photo.motion,
   style:{display:'block',width:'100%',maxWidth:960,aspectRatio:'16 / 9'},onError:()=>{setUri('');setError(true)}})
   :<Button label={t.watch} disabled={busy} onPress={()=>void show().catch(()=>setError(true))}/>}
  {busy&&<ActivityIndicator/>}{error&&<Text accessibilityRole="alert">{t.filmError}</Text>}
 </View>;
}
function Gallery({course,lesson,locale,fallback,initialPhoto=1}:Props){
 const t=labels[locale];
 const [picking,setPicking]=useState(false),[listed,setListed]=useState(false);
 const [photos,setPhotos]=useState<Photo[]>([]),[index,setIndex]=useState(0);
 const [picture,setPicture]=useState<{n:number;uri:string}|null>(null);
 const [failure,setFailure]=useState(false),[retry,setRetry]=useState(0);
 const current=photos[index];
 const motionIndex=photos.findIndex(photo=>!!photo.motion);
 useEffect(()=>{
  let active=true;
  setFailure(false);
  void (async()=>{
   const {data,error}=await supabase.rpc('ta_no_lesson_photos',{p_course:course,p_lesson:lesson,p_lang:locale});
   if(active){if(error||!Array.isArray(data))setFailure(true);else {setPhotos(data);setListed(true);const i=data.findIndex(p=>p.n===initialPhoto);setIndex(i>=0?i:0)}}
  })().catch(()=>{if(active)setFailure(true)});
  return ()=>{active=false};
 },[course,lesson,locale,initialPhoto,retry]);
 useEffect(()=>{
  if(!current)return;
  let active=true;
  setFailure(false);
  void (async()=>{
   const {data,error}=await supabase.rpc('ta_no_lesson_photos',{p_course:course,p_lesson:lesson,p_lang:locale,p_photo:current.n});
   if(active){if(error||typeof data!=='string'||!data)setFailure(true);else setPicture({n:current.n,uri:'data:image/webp;base64,'+data})}
  })().catch(()=>{if(active)setFailure(true)});
  return ()=>{active=false};
 },[course,lesson,locale,current?.n,retry]);
 if(failure)return <View style={styles.block}><Text accessibilityRole="alert">{t.error}</Text><Button label={t.retry} onPress={()=>setRetry(x=>x+1)}/></View>;
 if(!current)return listed?<>{fallback}</>:<ActivityIndicator accessibilityLabel={t.loading}/>;
 return <View style={styles.block}>
  <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{current.title}</Text>
  <View style={{width:'100%',aspectRatio:current.width/current.height,justifyContent:'center'}}>
   {picture?.n===current.n?<Image accessibilityLabel={current.alt} accessible resizeMode="contain" source={{uri:picture.uri}} style={{width:'100%',height:'100%'}} onError={()=>setFailure(true)}/>:<ActivityIndicator accessibilityLabel={t.loading}/>}
  </View>
  <Text selectable style={styles.alt}>{current.alt}</Text>
  {current.motion?<Motion key={current.n} course={course} lesson={lesson} locale={locale} photo={current}/>:motionIndex>=0&&<Button label={t.showMotion} onPress={()=>setIndex(motionIndex)}/>}
  <View style={styles.row}><Button label={t.before} disabled={!index} onPress={()=>setIndex(i=>i-1)}/>
   <Pressable accessibilityRole="button" accessibilityLabel={({pl:'Wybierz zdjęcie',nb:'Velg bilde',en:'Choose a photo'})[locale]} accessibilityState={{expanded:picking}} onPress={()=>setPicking(!picking)} style={styles.button}><Text style={styles.buttonText}>{index+1} / {photos.length} ▾</Text></Pressable><Button label={t.after} disabled={index===photos.length-1} onPress={()=>setIndex(i=>i+1)}/></View>
  {picking&&<View style={{gap:5}}>{photos.map((p,i)=><Pressable key={p.n} accessibilityRole="button" accessibilityState={{selected:i===index}} style={styles.button} onPress={()=>{setIndex(i);setPicking(false)}}><Text style={styles.buttonText}>{p.n}. {p.title}</Text></Pressable>)}</View>}
 </View>;
}
export default function LessonPhotos(props:Props){
 return <Gallery key={[props.course,props.lesson,props.locale,props.initialPhoto].join('/')} {...props}/>;
}
const styles=StyleSheet.create({
 block:{gap:10,marginVertical:8},title:{fontSize:19,lineHeight:26,fontWeight:'700',color:'#173e35'},
 alt:{fontSize:15,lineHeight:22,color:'#294540'},row:{flexDirection:'row',alignItems:'center',gap:12,flexWrap:'wrap'},
 button:{paddingVertical:9,paddingHorizontal:12,borderWidth:1,borderColor:'#397060',borderRadius:7},disabled:{opacity:.36},buttonText:{color:'#194e42',fontWeight:'600'}
});
