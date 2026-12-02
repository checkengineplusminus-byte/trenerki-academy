import {supabase} from '../supabase';
import type {Locale} from './studyClient';

export async function practice(action:string,language:Locale,arg:Record<string,unknown>={}){
 const {data,error}=await supabase.rpc('ta_no_fall_practice',{p_action:action,p_lang:language,p_arg:arg});
 if(error)throw Error(error.message);return data;
}
export async function workplaceAwards(){
 const {data,error}=await supabase.rpc('ta_no_my_workplace_awards');
 if(error)throw Error(error.message);
 return data as {id:string;course:string;ref:string;issuedAt:string;practice:any;theory:any}[];
}
export async function createInstructorLink(locale:Locale,course:string){
 const {data,error}=await supabase.rpc('ta_no_course_practice_invite',{p_course:course});
 if(error)throw Error(error.message);
 const link=new URL('/academy/forms/fallsikring-instruktor.html',window.location.origin);
 link.searchParams.set('lang',locale);
 link.hash='k='+data.token;
 return link.toString();
}
export async function downloadPracticePdf(definition:any,name:string){
 const [pdf,fonts]=await Promise.all([import('pdfmake/build/pdfmake'),import('pdfmake/build/vfs_fonts')]);
 const maker=(pdf as any).default||pdf, files=(fonts as any).default||fonts;
 maker.addVirtualFileSystem(files.pdfMake?.vfs||files);
 await maker.createPdf(definition).download(name+'.pdf');
}
export function downloadSigned(r:{data:string;mime:string;ref:string}){
 const ext=({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'} as Record<string,string>)[r.mime];
 if(!ext)throw Error('invalid_file');
 const bytes=Uint8Array.from(atob(r.data),c=>c.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes],{type:r.mime}));const a=document.createElement('a');
 a.href=url;a.download='Trenerki-praksis-'+r.ref+'.'+ext;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
