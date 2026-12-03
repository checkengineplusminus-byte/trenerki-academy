import React,{useEffect,useRef,useState} from 'react';
import {Linking,Platform,Pressable,Text,View} from 'react-native';
import {supabase} from './supabase';

export type ProcessClip = {title:string; transcript:string; sha256:string};

export default function LessonProcessClip({course,lesson,clip}:{course:string; lesson:number; clip:ProcessClip}) {
  const [uri,setUri]=useState('');
  const [loading,setLoading]=useState(false);
  const [failed,setFailed]=useState(false);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);

  async function openClip() {
    setFailed(false);
    setLoading(true);
    try {
      if(Platform.OS!=='web') {
        await Linking.openURL('https://trenerki.com/nauka?course='+encodeURIComponent(course)+'&lesson='+(lesson+1));
        return;
      }
      const mediaType=document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"')?'mp4':'webm';
      const {data,error}=await supabase.rpc('ta_lesson_process_clip',{p_course:course,p_lesson:lesson,p_format:mediaType});
      if(error||typeof data!=='string'||!data)throw Error();
      if(mounted.current)setUri('data:video/'+mediaType+';base64,'+data.replace(/\s/g,''));
    } catch {
      if(mounted.current)setFailed(true);
    } finally {
      if(mounted.current)setLoading(false);
    }
  }
  return <View testID="lesson-process-clip" style={{gap:10,marginVertical:16,padding:15,backgroundColor:'white',borderRadius:12}}>
    <Text accessibilityRole="header" style={{color:'#17354D',fontSize:20,fontWeight:'800'}}>{clip.title}</Text>
    {uri?React.createElement('video',{
      controls:true,playsInline:true,preload:'metadata',src:uri,'aria-label':clip.title,
      style:{width:'100%',maxWidth:960,aspectRatio:'16/9',backgroundColor:'#132b40'},
      onError:()=>{setUri('');setFailed(true);}
    }):<Pressable accessibilityRole="button" disabled={loading} onPress={openClip} style={{minHeight:44,padding:12}}>
      <Text style={{color:'#234F70',fontWeight:'700'}}>{loading?'Wczytywanie…':failed?'Spróbuj ponownie':'Otwórz nagranie ćwiczenia'}</Text>
    </Pressable>}
    {failed&&<Text accessibilityRole="alert">Nie udało się otworzyć nagrania.</Text>}
    <Text selectable style={{color:'#3B5265',lineHeight:23}}>{clip.transcript}</Text>
  </View>;
}
