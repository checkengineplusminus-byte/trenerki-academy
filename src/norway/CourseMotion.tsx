import React from 'react';
import {Image,Platform,Text,View} from 'react-native';
import type {Locale} from './studyClient';

const examples:Record<string,{lessons:number[]; captions:Record<Locale,string>}> = {
 'no-hms-for-ledere':{lessons:[1,7,22],captions:{pl:'Kierownik i pracownik wskazują lukę w zabezpieczeniu krawędzi. Po wykonaniu poprawki sprawdzają ten sam odcinek.',nb:'Leder og arbeidstaker finner et hull i kantsikringen. Etter utbedring kontrollerer de samme strekning.',en:'The supervisor and worker identify a gap in edge protection. After the repair they check the same section.'}},
 'no-verneombud-40':{lessons:[1,5,9],captions:{pl:'Dwie zmiany przekazują odrębne obserwacje. Przedstawiciel zbiera oba zgłoszenia do wspólnego omówienia.',nb:'To skift leverer hver sin observasjon. Verneombudet samler begge til felles gjennomgang.',en:'Two shifts contribute separate observations. Their representative brings both together for discussion.'}},
 'no-lift-teori':{lessons:[4,11,17],captions:{pl:'Podwozie pozostaje w miejscu, a platforma podnosi się pionowo. Obserwuj, jak podczas ruchu zmienia się położenie kosza względem przejścia.',nb:'Understellet står stille mens plattformen går loddrett opp. Se hvordan kurven beveger seg i forhold til gangveien.',en:'The chassis stays still as the platform rises vertically. Follow the basket relative to the pedestrian route.'}},
 'no-fallsikring-teori':{lessons:[1,4,29],captions:{pl:'Trzy uchwyty są montowane na elemencie leżącym na stole. Wskaż, którą część zadania przeniesiono z wysokości na ziemię.',nb:'Tre beslag monteres mens elementet ligger på arbeidsbenken. Hvilken del av oppgaven er flyttet fra høyden til bakken?',en:'Three brackets are fitted with the element on a bench. Identify the part of the task moved from height to ground level.'}},
 'no-stillas-stiger-bruker':{lessons:[1,15,17],captions:{pl:'Na górnym pomoście leżą drobne przedmioty. Strefa pod luką pozostaje wygrodzona, a na krawędzi pojawia się uzupełniona bortnica.',nb:'Smågjenstander ligger på øverste plattform. Området under åpningen er sperret, og fotlisten på kanten blir komplettert.',en:'Small objects lie on the upper platform. The area below the gap stays cordoned off as the missing toe board is restored.'}},
 'no-sja-risikovurdering':{lessons:[1,15,26],captions:{pl:'Na planie dostawa przecina przejście. Pojawia się wygrodzenie i osobna trasa piesza. Prześledź jej przebieg od początku do końca.',nb:'Leveringsruten krysser gangveien. Det kommer sperring og egen gangrute. Følg den nye ruten fra start til slutt.',en:'A delivery route crosses the walkway. A barrier and a separate pedestrian route appear. Follow the new route from end to end.'}},
 'no-grunnleggende-hms':{lessons:[1,9,14],captions:{pl:'Czerwony pas leży w poprzek przejścia. Zobacz, kiedy droga zostaje oczyszczona i kiedy pracownik przechodzi przez to miejsce.',nb:'En rød stropp ligger på tvers av gangveien. Se når den fjernes, og når personen passerer stedet.',en:'A red strap lies across a walkway. Observe when the route is cleared and when the worker passes the location.'}},
 'no-internkontroll':{lessons:[1,5,16],captions:{pl:'Dwie wersje instrukcji znajdują się na stanowisku. Starsza kopia zostaje wycofana, a obowiązująca pozostaje tam, gdzie wykonuje się pracę.',nb:'To instruksversjoner finnes ved arbeidsstedet. Den utdaterte kopien trekkes tilbake, og gjeldende utgave blir liggende ved bruksstedet.',en:'Two instruction versions are present at the workstation. The superseded copy is withdrawn and the current version remains at point of use.'}}
};

export default function CourseMotion({course,lesson,locale}:{course:string;lesson:number;locale:Locale}){
 const example=examples[course];
 if(!example?.lessons.includes(lesson))return null;
 const caption=example.captions[locale];
 const path='/academy/norge-media/'+course;
 return <View style={{gap:8,marginVertical:4}}>
   {Platform.OS==='web'?React.createElement('video',{key:course+'-'+lesson,controls:true,playsInline:true,preload:'none',poster:path+'.webp',
      src:path+'.mp4','aria-label':caption,style:{width:'100%',aspectRatio:'16 / 9',borderRadius:10,background:'#e1e8e3',display:'block'}})
    :<Image accessibilityLabel={caption} resizeMode="contain" source={{uri:'https://trenerki.com'+path+'.webp'}} style={{width:'100%',aspectRatio:16/9}}/>}
   <Text selectable style={{fontSize:15,lineHeight:22,color:'#264540'}}>{caption}</Text>
 </View>;
}
