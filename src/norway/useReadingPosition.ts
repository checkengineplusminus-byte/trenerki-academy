import {useCallback,useEffect,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// The reading bookmark is independent of the participant's assessed course record.
export default function useReadingPosition(user:string|null|undefined,course:string){
 const key=user&&course?'ta:norway-reading:'+user+':'+course:'';
 const [position,setPosition]=useState<{key:string;lesson:number}|null>(null);
 const revision=useRef(0);
 useEffect(()=>{
  let active=true;
  const initialRevision=revision.current;
  if(key)void AsyncStorage.getItem(key).then(raw=>{
   const lesson=Number(raw);
   if(active&&initialRevision===revision.current&&Number.isInteger(lesson)&&lesson>=1&&lesson<=30)setPosition({key,lesson});
  }).catch(()=>{});
  return ()=>{active=false};
 },[key]);
 const remember=useCallback((lesson:number)=>{
  if(!key||!Number.isInteger(lesson)||lesson<1||lesson>30)return;
  revision.current++;
  setPosition({key,lesson});
  void AsyncStorage.setItem(key,String(lesson)).catch(()=>{});
 },[key]);
 return {lesson:position?.key===key?position.lesson:undefined,remember};
}
