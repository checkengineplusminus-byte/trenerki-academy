import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { buildDiplomaPdf } from '../supabase/functions/ta-diplomas/lib/pdf.ts';
const source=await Deno.readTextFile(new URL('../public/academy/norge-catalog.js',import.meta.url));
const courses=JSON.parse(source.slice(source.indexOf('['),source.lastIndexOf(']')+1));
Deno.test('eight Norwegian course titles produce two valid sample PDFs each', async()=>{
 if(courses.length!==8)throw new Error('catalog size');
 for(const course of courses){
  for(const language of ['nb','en'] as const){
   const data=await buildDiplomaPdf({id:'preview',certificate_no:'DEMO',holder_name:'Testdeltaker',title_pl:'',title_nb:course.title.nb,
    title_en:course.title.en,scope_nb:'Teoretisk del',scope_en:'Theory component',is_demo:true,issued_at:'2026-12-02T12:00:00Z'},language);
   const doc=await PDFDocument.load(data);
   if(doc.getPageCount()!==1 || !doc.getTitle()?.includes('DEMO') || data.length<4000)throw new Error(course.slug+' / '+language);
  }
 }
});
