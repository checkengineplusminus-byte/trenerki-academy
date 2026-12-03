import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Image,Pressable,Text,View} from 'react-native';
import {supabase} from './supabase';
type Photo={n:number;title:string;alt:string;goal:string;width:number;height:number};
const ink='#17354D';
export default function LessonPhotographs({course,lesson}:{course:string;lesson:number}){
 const [photos,setPhotos]=useState<Photo[]>([]),[index,setIndex]=useState(0),[retry,setRetry]=useState(0),[pictureRetry,setPictureRetry]=useState(0);
 const [picture,setPicture]=useState<{n:number;uri:string}|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false);
 useEffect(()=>{
  let active=true;setPhotos([]);setIndex(0);setPicture(null);setBusy(true);setError(false);
  void (async()=>{try{
   const {data,error}=await supabase.rpc('ta_lesson_photographs',{p_course:course,p_lesson:lesson});
   if(error||!Array.isArray(data)||!data.length)throw Error();
   if(active)setPhotos(data);
  }catch{if(active){setError(true);setBusy(false);}}})();
  return()=>{active=false;};
 },[course,lesson,retry]);
 const current=photos[index];
 useEffect(()=>{
  if(!current)return;
  let active=true;setPicture(null);setBusy(true);setError(false);
  void (async()=>{try{
   const {data,error}=await supabase.rpc('ta_lesson_photographs',{p_course:course,p_lesson:lesson,p_photo:current.n});
   if(error||data?.n!==current.n||typeof data.image!=='string'||!data.image)throw Error();
   if(active){setPicture({n:current.n,uri:'data:image/webp;base64,'+data.image.replace(/\s/g,'')});setBusy(false);}
  }catch{if(active){setError(true);setBusy(false);}}})();
  return()=>{active=false;};
 },[course,lesson,current,pictureRetry]);
 const button=(label:string,onPress:()=>void,disabled=false)=><Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
  style={{minHeight:44,padding:12,justifyContent:'center',backgroundColor:'#EFF3F8',borderRadius:9,opacity:disabled?0.45:1}}><Text style={{fontWeight:'800',color:ink}}>{label}</Text></Pressable>;
 return <View testID="lesson-photographs" style={{marginVertical:16,gap:12,padding:15,borderRadius:14,borderWidth:1,borderColor:'#D8E2EB',backgroundColor:'white'}}>
  <Text accessibilityRole="header" style={{fontSize:20,fontWeight:'900',color:ink}}>Zobacz i przeanalizuj</Text>
  {!!current&&<>
   <Text accessibilityLiveRegion="polite" style={{color:ink,fontWeight:'800'}}>Zdjęcie {index+1}/{photos.length} · {current.title}</Text>
   {picture?.n===current.n&&<Image testID="lesson-photograph-image" source={{uri:picture.uri}} accessibilityLabel={current.alt}
    resizeMode="contain" onError={()=>{setError(true);setPicture(null);}} style={{width:'100%',aspectRatio:current.width/current.height,backgroundColor:'#EFF3F8',borderRadius:8}}/>}
   <Text style={{color:'#49647A',fontSize:14,lineHeight:23}}>{current.alt}</Text>
   <Text testID="lesson-photograph-task" style={{color:ink,fontSize:16,lineHeight:25}}>{current.goal}</Text>
   <View style={{flexDirection:'row',gap:10,flexWrap:'wrap'}}>
    {button('← Poprzednie zdjęcie',()=>setIndex(n=>Math.max(0,n-1)),busy||index===0)}
    {button('Następne zdjęcie →',()=>setIndex(n=>Math.min(photos.length-1,n+1)),busy||index===photos.length-1)}
   </View>
  </>}
  {busy&&<ActivityIndicator accessibilityLabel="Wczytywanie zdjęcia" color={ink}/>}
  {error&&<View style={{gap:8}}><Text accessibilityRole="alert" style={{color:'#934330'}}>Nie udało się wczytać zdjęcia. Sprawdź połączenie i spróbuj ponownie.</Text>
   {button('Wczytaj zdjęcia ponownie',()=>photos.length?setPictureRetry(n=>n+1):setRetry(n=>n+1))}</View>}
 </View>;
}
