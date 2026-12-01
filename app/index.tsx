import React,{useEffect} from 'react';
import {Platform,View,Text,Pressable,Linking} from 'react-native';
import {getInitialAuthCallbackHash} from '../src/supabase';

import {marketEntry,MARKET_PICKER} from '../src/marketEntry.mjs';

export function generateMetadata(){
  return {
    title:'Trenerki Academy — kursy online i praktyczna nauka',
    description:'Poznaj kursy online Trenerki Academy: budownictwo, technologie, biznes, rzemiosło i codzienne umiejętności. Ucz się we własnym tempie.',
  };
}

// Expo Hosting serves the original, fully restored HTML design from /public/academy.
// The course material remains protected by Supabase RLS; this public entry only shows a catalog.
export default function Home(){
  useEffect(()=>{
    if(Platform.OS==='web' && typeof window!=='undefined'){
      // Auth callbacks, including expired email links, belong on the account page.
      window.location.replace(marketEntry(window.location.search,window.location.hash,getInitialAuthCallbackHash()));
    }
  },[]);
  return <View style={{flex:1,backgroundColor:'#fcfcf7',alignItems:'center',justifyContent:'center',padding:24}}>
    <Text style={{fontSize:28,fontWeight:'900',color:'#173228',marginBottom:18}}>TRENERKI Academy</Text>
    <Text style={{color:'#567362',fontSize:16,marginBottom:14,textAlign:'center'}}>Wybierz kraj kursów / Velg kursland / Choose your course country.</Text>
    <Pressable onPress={()=>Linking.openURL('https://trenerki.com'+MARKET_PICKER)}
      style={{backgroundColor:'#173228',borderRadius:12,paddingHorizontal:22,paddingVertical:15}}>
      <Text style={{color:'white',fontWeight:'800'}}>Wybierz kraj →</Text>
    </Pressable>
  </View>;
}
