import React,{useEffect,useRef} from 'react';
import {norwayMenu} from './norway/marketMenu';
import {useGlobalSearchParams,usePathname} from 'expo-router';

const {academyMenuMarkup,bindAcademyDisclosure}=require('../public/academy/course-share.js');

export default function AcademyDesktopNav({signedIn}:{signedIn:boolean}){
 const pathname=usePathname();
 const params=useGlobalSearchParams();
 const html=norwayMenu(pathname,params,signedIn)??academyMenuMarkup(signedIn,pathname);
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>bindAcademyDisclosure(host.current?.querySelector('details')),[html]);
 return <div ref={host} style={{position:'relative',zIndex:65,flexShrink:0}}
  dangerouslySetInnerHTML={{__html:html}}/>;
}
