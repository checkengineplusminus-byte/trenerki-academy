import {supabase} from '../supabase';
import {pilotRecordDefinition} from './pilotRecordPdf.mjs';
import type {Locale} from './studyClient';

export async function downloadPilotRecord(course:string,language:Locale,paidAttempt?:string){
 const {data,error}=await supabase.rpc('ta_no_study_result',{p_course:course,p_lang:language});
 if(error||!['pilot_result','theory_completion'].includes(data?.type))throw Error('record_unavailable');
 if(paidAttempt!==undefined&&(data.type!=='theory_completion'||data.id!==paidAttempt))throw Error('record_unavailable');
 const [pdfModule,fontModule]=await Promise.all([import('pdfmake/build/pdfmake'),import('pdfmake/build/vfs_fonts')]);
 const pdfMake=(pdfModule as any).default||pdfModule;
 const fonts=(fontModule as any).default||fontModule;
 pdfMake.addVirtualFileSystem(fonts.pdfMake?.vfs||fonts);
 await pdfMake.createPdf(pilotRecordDefinition(data,language)).download('TRENERKI-'+course+'-'+language+'-'+data.id+'.pdf');
}
