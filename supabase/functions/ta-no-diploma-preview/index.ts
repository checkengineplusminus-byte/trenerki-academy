import { createClient } from 'npm:@supabase/supabase-js@2.86.0';
import { buildDiplomaPdf, pdfBase64 } from '../ta-diplomas/lib/pdf.ts';

const scope = {
 practice: ['Teoretisk del. Praktisk opplæring og kompetanse på arbeidsplassen vurderes separat.',
            'Theory component. Practical training and workplace competence are assessed separately.'],
 site: ['Brukerteori. Opplæring i det aktuelle stillaset kreves i tillegg.',
        'User theory. Training on the actual scaffold is also required.'],
 verne: ['Program for verneombud og AMU. Eksempelet dokumenterer ingen gjennomførte timer.',
         'Safety representative and committee programme. This sample records no completed hours.'],
 general: ['Teoretisk kurs med skriftlige caseoppgaver.', 'Theory course with written case assignments.']
} as const;
const origins = new Set(['https://trenerki.com','https://www.trenerki.com','https://trenerki-academy.expo.app']);
Deno.serve(async req=>{
 const origin=req.headers.get('origin');
 const headers={'cache-control':'no-store','vary':'Origin','content-type':'application/json',
   'access-control-allow-headers':'authorization,apikey,content-type,x-client-info','access-control-allow-methods':'POST,OPTIONS',
   ...(origin && origins.has(origin)?{'access-control-allow-origin':origin}:{})};
 const reply=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(origin && !origins.has(origin))return reply({error:'forbidden'},403);
 const auth=req.headers.get('authorization');
 if(!auth?.startsWith('Bearer '))return reply({error:'login_required'},401);
 const url=Deno.env.get('SUPABASE_URL'), key=Deno.env.get('SUPABASE_ANON_KEY');
 if(!url||!key)return reply({error:'unavailable'},503);
 const client=createClient(url,key,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const input=await req.json();
  if(!input || typeof input.slug!=='string'||!/^no-[a-z0-9-]{1,64}$/.test(input.slug)||!['nb','en'].includes(input.language))return reply({error:'invalid_request'},400);
  // The same private owner-only RPC used by the editorial reader resolves course titles.
  const [nb,en]=await Promise.all(['nb','en'].map(l=>client.rpc('ta_no_reader',{p_locale:l})));
  if(nb.error||en.error)return reply({error:'access_denied'},403);
  const find=(data:Array<{slug:string;title:string}>)=>data.find(c=>c.slug===input.slug)?.title;
  const title_nb=find(nb.data),title_en=find(en.data);
  if(!title_nb||!title_en)return reply({error:'course_unavailable'},404);
  const kind=input.slug==='no-stillas-stiger-bruker'?'site':input.slug==='no-verneombud-40'?'verne':
    ['no-lift-teori','no-fallsikring-teori'].includes(input.slug)?'practice':'general';
  const sample={id:'preview',certificate_no:'DEMO',holder_name:input.language==='nb'?'Testdeltaker':'Test participant',
    title_pl:'',title_nb,title_en,scope_nb:scope[kind][0],scope_en:scope[kind][1],is_demo:true,issued_at:new Date().toISOString()};
  const bytes=await buildDiplomaPdf(sample,input.language);
  return reply({filename:input.slug+'-DEMO-'+input.language+'.pdf',pdf:pdfBase64(bytes)});
 }catch{return reply({error:'preview_unavailable'},400)}
});
