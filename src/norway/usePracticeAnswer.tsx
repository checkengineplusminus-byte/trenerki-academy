import React,{createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Formative work stays on this device and never writes assessed course records.
const Scope=createContext<string|null>(null);
const pending=new Map<string,Promise<void>>();
export function PracticeAccount({user,course,locale,children}:{user?:string|null;course:string;locale:string;children:React.ReactNode}){
 const scope=user&&course?JSON.stringify([user,course,locale]):null;
 return <Scope.Provider value={scope}>{children}</Scope.Provider>;
}
export function PracticeArea({id,children}:{id:string;children:React.ReactNode}){
 const parent=useContext(Scope);
 return <Scope.Provider value={parent?parent+'|'+JSON.stringify(id):null}>{children}</Scope.Provider>;
}
export function usePracticeAnswer<T>(id:string,revision:string,initial:T,validate:(value:unknown)=>value is T){
 const scope=useContext(Scope);
 const key=scope?'ta:norway-practice:v1:'+scope+'|'+JSON.stringify(id):'';
 const identity=key+'|'+revision;
 const [entry,setEntry]=useState({identity,value:initial,ready:!key});
 const current=useRef(entry),changed=useRef(0),validator=useRef(validate);
 validator.current=validate;
 if(current.current.identity!==identity)current.current=entry.identity===identity?entry:{identity,value:initial,ready:!key};
 useEffect(()=>{
  let active=true;
  const before=changed.current;
  if(!key)return;
  void (async()=>{
   let value=initial;
   try{
    await pending.get(key);
    const raw=await AsyncStorage.getItem(key);
    const saved=raw?JSON.parse(raw):null;
    if(saved?.revision===revision&&validator.current(saved.value))value=saved.value;
   }catch{/* Restricted or full storage must not prevent practising. */}
   if(active&&current.current.identity===identity&&changed.current===before){
    const restored={identity,value,ready:true};current.current=restored;setEntry(restored);
   }
  })();
  return()=>{active=false};
 },[identity]);
 const update=useCallback((next:T|((value:T)=>T))=>{
  if(current.current.identity!==identity||!current.current.ready)return;
  const value=typeof next==='function'?(next as (value:T)=>T)(current.current.value):next;
  changed.current++;
  const updated={identity,value,ready:true};current.current=updated;setEntry(updated);
  if(key){
   const raw=JSON.stringify({revision,value});
   const write=(pending.get(key)||Promise.resolve()).then(()=>AsyncStorage.setItem(key,raw)).catch(()=>{});
   pending.set(key,write);
   void write.then(()=>{if(pending.get(key)===write)pending.delete(key)});
  }
 },[identity,key,revision]);
 const visible=entry.identity===identity?entry:{identity,value:initial,ready:!key};
 return [visible.value,update,visible.ready] as const;
}
