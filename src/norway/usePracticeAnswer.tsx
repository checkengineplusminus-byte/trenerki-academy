import React,{createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {restoreLiftPrompt} from './liftPromptCompatibility';

// Formative work stays on this device and never writes assessed course records.
const Scope=createContext<string|null>(null);
const pending=new Map<string,Promise<void>>();
// Only editorial corrections with unchanged meaning and scoring may reuse a
// local answer. These are SHA-256 pairs for SJA lesson 13 photos 6 and 14.
// No course text, answer keys or learner data in the bundle.
const compatibleChoices = new Map<string,string>([
 ['7b916c2cf19ba7a231732ac008906312d29a2050fe0d1936df5ee7be494bfd99','e39461b2141fe62e878e4226785134c959c0716878a141c87f44a5e49d14919e'],
 ['4570bf23dfc5b7b454d8fea34859fef99f479018864a1992f2af704963f1875c','1181392417ad0807d3d4f4a9669b108ab6e322eca35b74d8a401eac842081c66'],
 ['f9bf867872a9601bbed8c62aa31c3eb8f7ea37193bb1febb204bc612d6558948','5566140d434e747beb5745a950c8bcc9862fe070ec0bb563106753009c45bcc8'],
 ['b04caa24e3bcdb73deec2ecd4886767ce2e03226bc766c635354b77ec3f85f2c','5566140d434e747beb5745a950c8bcc9862fe070ec0bb563106753009c45bcc8'],
 ['251bb92462ab806c239f033ee576095fe4e934e088b1ba48b8586f47b6e5166e','56f047fc3ab3bef09a0b23b6b7dd13dd747d4e7d31e53a81d7083bcd316275d9'],
 ['93e888079800f169f05c69e17d619207e586d7eaf2c1e0a593aa009ef8a677bd','56f047fc3ab3bef09a0b23b6b7dd13dd747d4e7d31e53a81d7083bcd316275d9']
]);
async function fingerprint(text:string){
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
async function compatiblePhoto(scope:string,id:string,revision:string,saved:any){
 if(scope.includes(',"no-lift-teori",'))return restoreLiftPrompt(scope,id,revision,saved,async prefix=>{
  const rows:{key:string;raw:string}[]=[];
  for(const key of await AsyncStorage.getAllKeys()){
   if(!key.startsWith(prefix))continue;
   await pending.get(key);
   const raw=await AsyncStorage.getItem(key);
   if(raw)rows.push({key,raw});
  }
  return rows;
 });
 if(!scope.includes(',"no-sja-risikovurdering",'))return;
 // Preserve the ungraded response to the same question across one reviewed
 // Polish terminology correction. Hash a tuple independent of JSON key order.
 if(scope.endsWith(',"no-sja-risikovurdering","pl"]|"lesson:13"|"photo:9"')&&
    id.startsWith('written:')&&typeof saved?.revision==='string'&&globalThis.crypto?.subtle){
  const old=JSON.parse(saved.revision),current=JSON.parse(revision);
  const digest=(item:{q:string;answer:string;why:string})=>fingerprint(JSON.stringify([item.q,item.answer,item.why]));
  if(old.q===current.q&&id==='written:'+current.q&&
     Object.keys(old).sort().join(',')==='answer,q,why'&&Object.keys(current).sort().join(',')==='answer,q,why'&&
     await digest(old)==='56ca2aa9ca3a2063f11c9694bbdb0f254064edce05c10ba1a2713af12c3f22be'&&
     await digest(current)==='f08ed34a9acea1731f1812cdbc97d74d2e971c589914c950f0f6cfc2d0d4cd4f')return saved.value;
 }
 // An explanation is shown after the attempt. Keep the same local answer
 // only when the prompt, key, options and every other field still match.
 if(/\|"lesson:8"\|"photo:(?:[2-9]|1\d|20)"$/.test(scope)&&typeof saved?.revision==='string'){
  const old=JSON.parse(saved.revision),current=JSON.parse(revision);
  const field=id.startsWith('written:')?'why':id.startsWith('activity:')?'explanation':null;
  if(field&&typeof old?.[field]==='string'&&typeof current?.[field]==='string'){
   delete old[field];delete current[field];
   if(JSON.stringify(old)===JSON.stringify(current))return saved.value;
  }
 }
 if(id.startsWith('written:')&&scope.endsWith('|"photo:1"')&&typeof saved?.revision==='string'){
  const old=JSON.parse(saved.revision),current=JSON.parse(revision);
  if(old.q===current.q&&old.answer===current.answer&&typeof old.answer==='string'&&old.why===old.answer)
   return saved.value;
 }
 if(!id.startsWith('activity:')||!/(?:^|\|)"lesson:13"\|"photo:(6|14)"$/.test(scope)||!globalThis.crypto?.subtle)return;
 const target=await fingerprint(revision);
 if(!Array.from(compatibleChoices.values()).includes(target))return;
 if(saved)return typeof saved.revision==='string'&&compatibleChoices.get(await fingerprint(saved.revision))===target?saved.value:undefined;
 // The old prompt was also part of the key. Only read this exact account,
 // language, lesson and photo. Never move or delete an earlier entry.
 const prefix='ta:norway-practice:v1:'+scope+'|"activity:';
 for(const key of await AsyncStorage.getAllKeys()){
  if(!key.startsWith(prefix))continue;
  await pending.get(key);
  const raw=await AsyncStorage.getItem(key);
  if(!raw)continue;
  const prior=JSON.parse(raw);
  if(typeof prior?.revision==='string'&&compatibleChoices.get(await fingerprint(prior.revision))===target)return prior.value;
 }
}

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
    const candidate=saved?.revision===revision?saved.value:await compatiblePhoto(scope!,id,revision,saved);
    if(validator.current(candidate))value=candidate;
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

export function usePracticeScope(){
 return useContext(Scope);
}

// Earlier, ungraded answers belong to their original prompt. Never transfer
// a choice to a rewritten question or read a different account's work.
export function useEarlierPhotoChoices(prompt:string){
 const scope=usePracticeScope();
 const [rows,setRows]=useState<{scope:string;prompt:string;entries:{question:string;choice:string}[]}>();
 useEffect(()=>{
  if(!scope||!scope.includes(',"no-sja-risikovurdering",')||!/[|]"photo:[0-9]+"$/.test(scope))return;
  let active=true;
  const prefix='ta:norway-practice:v1:'+scope+'|';
  void (async()=>{
   const entries:{question:string;choice:string}[]=[];
   const keys=await AsyncStorage.getAllKeys();
   for(const key of keys){
    if(!active)return;
    if(!key.startsWith(prefix+'"activity:')||key===prefix+JSON.stringify('activity:'+prompt))continue;
    try{
     await pending.get(key);
     const raw=await AsyncStorage.getItem(key);
     if(!raw)continue;
     const saved=JSON.parse(raw),old=JSON.parse(saved.revision);
     if(old.kind!=='choice'||typeof old.id!=='string'||old.id!==old.title||old.id===prompt||
       key!==prefix+JSON.stringify('activity:'+old.id)||!Array.isArray(saved.value?.selected)||
       saved.value.selected.length!==1||!Array.isArray(old.options))continue;
     const choice=old.options.find((o:{id:string})=>o.id===saved.value.selected[0])?.text;
     if(typeof choice==='string'&&choice.trim())entries.push({question:old.title,choice});
    }catch{/* Ignore a malformed local entry. */}
   }
   if(active)setRows({scope,prompt,entries});
  })().catch(()=>{});
  return ()=>{active=false};
 },[scope,prompt]);
 return rows&&rows.scope===scope&&rows.prompt===prompt?rows.entries:[];
}
