import React from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import type {Locale} from './studyClient';
import {usePracticeAnswer} from './usePracticeAnswer';

const words={
 pl:{write:'Twoja odpowiedź pisemna',compare:'Porównaj odpowiedź z przykładem',hide:'Ukryj odpowiedź',example:'Przykładowe rozumowanie'},
 nb:{write:'Ditt skriftlige svar',compare:'Sammenlign med eksempelsvaret',hide:'Skjul svaret',example:'Eksempel på begrunnelse'},
 en:{write:'Your written answer',compare:'Compare with the model answer',hide:'Hide answer',example:'Example reasoning'}
};
export type Observation={q:string;answer:string;why?:string};
export default function WrittenReview({question,lang}:{question:Observation;lang:Locale}){
 const [answer,setAnswer,ready]=usePracticeAnswer('written:'+question.q,JSON.stringify(question),{draft:'',show:false},(value):value is {draft:string;show:boolean}=>{
  if(!value||typeof value!=='object')return false;
  const v=value as {draft:unknown;show:unknown};
  return typeof v.draft==='string'&&v.draft.length<=20000&&typeof v.show==='boolean'&&(!v.show||!!v.draft.trim());
 });
 const {draft,show}=answer;
 const t=words[lang],empty=!draft.trim();
 return <View style={s.card}>
  <Text accessibilityRole="header" style={s.title}>{question.q}</Text>
  <TextInput multiline editable={ready} maxLength={20000} accessibilityLabel={t.write} placeholder={t.write} style={s.input} value={draft}
   onChangeText={draft=>setAnswer({draft,show:false})}/>
  <Pressable accessibilityRole="button" accessibilityState={{disabled:empty||!ready,expanded:show}} disabled={empty||!ready}
   onPress={()=>setAnswer(current=>({...current,show:!current.show}))} style={[s.button,(empty||!ready)&&s.disabled]}><Text style={s.link}>{show?t.hide:t.compare}</Text></Pressable>
  {show&&<View accessibilityLiveRegion="polite" style={s.feedback}><Text style={s.link}>{t.example}</Text>
   <Text selectable style={s.prose}>{question.answer}</Text>{!!question.why&&question.why!==question.answer&&<Text selectable style={s.prose}>{question.why}</Text>}</View>}
 </View>;
}
const s=StyleSheet.create({card:{gap:10,padding:16,backgroundColor:'#f4f8f5',borderRadius:10,borderWidth:1,borderColor:'#b8cfc3'},title:{fontSize:18,lineHeight:26,fontWeight:'700',color:'#163d33'},input:{minHeight:82,borderWidth:1,borderRadius:6,borderColor:'#78928a',backgroundColor:'#fff',padding:12,fontSize:16,textAlignVertical:'top'},button:{minHeight:44,borderWidth:1,borderColor:'#70958a',borderRadius:7,padding:10,justifyContent:'center'},disabled:{opacity:.5},link:{fontSize:16,fontWeight:'600',color:'#204b40'},feedback:{gap:7},prose:{fontSize:17,lineHeight:26,color:'#243b33'}});
