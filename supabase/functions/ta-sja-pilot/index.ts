import {createClient} from 'npm:@supabase/supabase-js@2.86.0';
const origins=new Set(['https://trenerki.com','https://www.trenerki.com','https://trenerki-academy.expo.app']);
const actions=new Set(['state','lesson','submit_lesson','checkpoint','submit_checkpoint','submit_capstone','review_queue','review_read','review_decide','exam_start','exam_read','exam_submit']);
Deno.serve(async(req)=>{
 const origin=req.headers.get('origin')||'';
 const headers={'access-control-allow-origin':origins.has(origin)?origin:'https://trenerki.com','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type,x-client-info','vary':'Origin','cache-control':'no-store','content-type':'application/json'};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(origin&&!origins.has(origin))return reply({error:'origin_not_allowed'},403);
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!anon||!service)return reply({error:'service_unavailable'},503);
 const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
 if(!token)return reply({error:'login_required'},401);
 try{
  const auth=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error:authError}=await auth.auth.getUser(token);
  if(authError||!user?.id||!user.email_confirmed_at)return reply({error:'login_required'},401);
  if(Number(req.headers.get('content-length')||0)>64000)return reply({error:'request_too_large'},413);
  let body:any;try{const raw=await req.text();if(raw.length>64000)return reply({error:'request_too_large'},413);body=JSON.parse(raw)}catch{return reply({error:'invalid_input'},400)}
  if(!body||typeof body!=='object'||!actions.has(body.action)||!['nb','pl','en'].includes(body.locale)||!body.payload||typeof body.payload!=='object'||Array.isArray(body.payload))return reply({error:'invalid_input'},400);
  // Identity is derived from the verified session; never from the submitted payload.
  const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await db.rpc('ta_sja_pilot_v1',{p_actor:user.id,p_action:body.action,p_locale:body.locale,p_payload:body.payload});
  if(error||!data||typeof data!=='object')return reply({error:'pilot_unavailable'},503);
  if(data.error)return reply({error:data.error},['preview_only','reviewer_required','self_review_forbidden'].includes(data.error)?403:409);
  return reply(data);
 }catch{return reply({error:'pilot_unavailable'},503)}
});
