import React,{useState} from 'react';
import {Linking,Pressable,Text,View} from 'react-native';
import type {Locale} from './studyClient';

const copy={
 pl:{help:'Pomoc Anielki',goal:'Od czego zacząć?',tips:'Co sprawdzić podczas ćwiczenia?',mistakes:'Jakiej pomyłki unikać?',source:'Źródło lekcji · Arbeidstilsynet'},
 nb:{help:'Hjelp fra Anielka',goal:'Hvor begynner jeg?',tips:'Hva skal jeg sjekke under øvelsen?',mistakes:'Hvilken feil bør jeg unngå?',source:'Kilde til leksjonen · Arbeidstilsynet'},
 en:{help:'Help from Anielka',goal:'Where do I start?',tips:'What should I check during the exercise?',mistakes:'Which mistake should I watch for?',source:'Lesson source · Arbeidstilsynet'}
};
type Hint='goal'|'tips'|'mistakes';
type Material={goal?:string;tips?:string[];commonMistakes?:string|string[];source?:string};
export default function LessonSupport({locale,material}:{locale:Locale;material:Material}){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<Hint>('goal');
 const t=copy[locale],options={goal:material.goal,tips:material.tips,mistakes:material.commonMistakes};
 const answer=options[selected],source=material.source;
 return <View style={{gap:8}}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(v=>!v)} style={{paddingVertical:8}}>
   <Text style={{fontWeight:'700',color:'#185c51'}}>{t.help}</Text>
  </Pressable>
  {open&&<View style={{gap:8,padding:14,borderRadius:10,backgroundColor:'#edf3ef'}}>
   {(Object.keys(options) as Hint[]).filter(k=>options[k]?.length).map(k=><Pressable key={k} accessibilityRole="button" accessibilityState={{selected:selected===k}} onPress={()=>setSelected(k)} style={{paddingVertical:6}}>
    <Text style={{color:'#17483f',fontWeight:k===selected?'700':'500'}}>{t[k]}</Text>
   </Pressable>)}
   <Text accessibilityLiveRegion="polite" selectable style={{fontSize:16,lineHeight:24}}>{Array.isArray(answer)?answer.join('\n'):answer}</Text>
  </View>}
  {source&&/^https:\/\/www\.arbeidstilsynet\.no\//.test(source)&&<Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(source)} style={{paddingVertical:8}}>
   <Text style={{color:'#185c51',textDecorationLine:'underline'}}>{t.source}</Text>
  </Pressable>}
 </View>;
}
