import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {supabase} from '../supabase';
import type {Locale} from './studyClient';

type Props = {course:string; lesson:number; locale:Locale};
type Photo = {n:number; title:string; alt:string; width:number; height:number};
const labels = {
 pl:{before:'Poprzednie zdjęcie',after:'Następne zdjęcie',retry:'Spróbuj ponownie',error:'Nie udało się wczytać zdjęcia.',loading:'Wczytywanie zdjęcia'},
 nb:{before:'Forrige bilde',after:'Neste bilde',retry:'Prøv igjen',error:'Bildet kunne ikke lastes.',loading:'Laster bildet'},
 en:{before:'Previous photo',after:'Next photo',retry:'Try again',error:'Could not load the photo.',loading:'Loading photo'}
};
function Button({label,onPress,disabled=false}:{label:string;onPress:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.button,disabled&&styles.disabled]}>
  <Text style={styles.buttonText}>{label}</Text>
 </Pressable>;
}
function Gallery({course,lesson,locale}:Props){
 const t=labels[locale];
 const [photos,setPhotos]=useState<Photo[]>([]),[index,setIndex]=useState(0);
 const [picture,setPicture]=useState<{n:number;uri:string}|null>(null);
 const [failure,setFailure]=useState(false),[retry,setRetry]=useState(0);
 const current=photos[index];
 useEffect(()=>{
  let active=true;
  setFailure(false);
  void (async()=>{
   const {data,error}=await supabase.rpc('ta_no_lesson_photos',{p_course:course,p_lesson:lesson,p_lang:locale});
   if(active){if(error||!Array.isArray(data))setFailure(true);else setPhotos(data)}
  })().catch(()=>{if(active)setFailure(true)});
  return ()=>{active=false};
 },[course,lesson,locale,retry]);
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
 if(!current)return null;
 return <View style={styles.block}>
  <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{current.title}</Text>
  <View style={{width:'100%',aspectRatio:current.width/current.height,justifyContent:'center'}}>
   {picture?.n===current.n?<Image accessibilityLabel={current.alt} accessible resizeMode="contain" source={{uri:picture.uri}} style={{width:'100%',height:'100%'}} onError={()=>setFailure(true)}/>:<ActivityIndicator accessibilityLabel={t.loading}/>}
  </View>
  <Text selectable style={styles.alt}>{current.alt}</Text>
  <View style={styles.row}><Button label={t.before} disabled={!index} onPress={()=>setIndex(i=>i-1)}/>
   <Text>{index+1} / {photos.length}</Text><Button label={t.after} disabled={index===photos.length-1} onPress={()=>setIndex(i=>i+1)}/></View>
 </View>;
}
export default function LessonPhotos(props:Props){
 return <Gallery key={[props.course,props.lesson,props.locale].join('/')} {...props}/>;
}
const styles=StyleSheet.create({
 block:{gap:10,marginVertical:8},title:{fontSize:19,lineHeight:26,fontWeight:'700',color:'#173e35'},
 alt:{fontSize:15,lineHeight:22,color:'#294540'},row:{flexDirection:'row',alignItems:'center',gap:12,flexWrap:'wrap'},
 button:{paddingVertical:9,paddingHorizontal:12,borderWidth:1,borderColor:'#397060',borderRadius:7},disabled:{opacity:.36},buttonText:{color:'#194e42',fontWeight:'600'}
});
