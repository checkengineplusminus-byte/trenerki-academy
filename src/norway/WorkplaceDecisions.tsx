import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import type {Locale} from './studyClient';

export type WorkplaceCheck={q:string;yes:string;no:string;why:string};
export const decisionsLabel={pl:'Co zrobisz w tej sytuacji?',nb:'Hva gjør du i denne situasjonen?',en:'What would you do in this situation?'};
const response={
 pl:{right:'Trafna decyzja.',wrong:'Zastanów się nad konsekwencją tej decyzji.'},
 nb:{right:'God vurdering.',wrong:'Tenk gjennom konsekvensen av dette valget.'},
 en:{right:'Good judgement.',wrong:'Consider the consequence of this choice.'}
};
function Decision({check,locale}:{check:WorkplaceCheck;locale:Locale}){
 const [choice,setChoice]=useState<string>();
 const [options]=useState(()=>Math.random()<0.5?[check.yes,check.no]:[check.no,check.yes]);
 return <View style={{gap:8}}>
  <Text style={{fontSize:17,fontWeight:'700'}}>{check.q}</Text>
  {options.map(option=><Pressable key={option} accessibilityRole="button" accessibilityState={{selected:choice===option}}
   onPress={()=>setChoice(option)} style={{minHeight:44,justifyContent:'center',padding:12,borderRadius:8,borderWidth:1,borderColor:'#67867a',backgroundColor:choice===option?'#dcece4':'white'}}>
   <Text style={{fontSize:16,color:'#18372c'}}>{option}</Text></Pressable>)}
  {!!choice&&<Text accessibilityLiveRegion="polite" selectable style={{fontSize:16,lineHeight:24}}>{choice===check.yes?response[locale].right:response[locale].wrong} {check.why}</Text>}
 </View>;
}
export default function WorkplaceDecisions({checks,locale}:{checks:WorkplaceCheck[];locale:Locale}){
 return <View style={{gap:16}}>{checks.map(check=><Decision key={check.q} check={check} locale={locale}/>)}</View>;
}
