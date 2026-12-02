import React,{useState} from 'react';
import {Image,Platform,StyleSheet,View} from 'react-native';
import manifest from '../public/academy/course-photo-manifest.json';

type CoursePhoto={file:string;alt:string;iconBundle:number;credits?:boolean;width?:number;height?:number};
const photos:Record<string,CoursePhoto>=manifest.courses;
const web=Platform.OS==='web';

export default function CourseIntroPhoto({slug,title}:{slug:string;title:string}){
 const [failedSlug,setFailedSlug]=useState<string|null>(null);
 const failed=failedSlug===slug;
 const photo=photos[slug];
 if(!photo?.file||photo.file!==slug+'.webp'||(failed&&!web))return null;

 const path='/academy/photos/'+photo.file+'?v=20261202-cover-hd-ludwisarz-introligator';
 return <View testID="course-intro-photo" style={styles.frame}>
  {failed?
   <svg role="img" aria-label={'Ikona kursu: '+title} viewBox="0 0 256 256" width={128} height={128}>
    <use href={'/academy/course-icons-'+photo.iconBundle+'.svg#course-'+slug}/>
   </svg>:
   web?
   <img src={path} alt={photo.alt} width={photo.width??960} height={photo.height??540} decoding="async" fetchPriority="high"
    style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'}} onError={()=>setFailedSlug(slug)}/>:
   <Image accessible accessibilityLabel={photo.alt} source={{uri:'https://trenerki.com'+path}}
    resizeMode="cover" style={styles.photo} onError={()=>setFailedSlug(slug)}/>}
 </View>;
}

const styles=StyleSheet.create({
 frame:{width:'100%',aspectRatio:16/9,marginBottom:13,position:'relative',overflow:'hidden',
  alignItems:'center',justifyContent:'center',backgroundColor:'#EFF3F8',borderRadius:17,borderWidth:1,borderColor:'#DCE4ED'},
 photo:{position:'absolute',top:0,left:0,width:'100%',height:'100%'},
});
