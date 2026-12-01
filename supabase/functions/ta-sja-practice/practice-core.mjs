// Public TRAINING practice only. Final exam scenarios and keys stay in the private database.
// Neither a practice pass nor AI feedback may issue a certificate or authorize actual work.
export const criteria=[
 {id:'scope',weight:10,critical:false},
 {id:'hazards',weight:20,critical:true},
 {id:'risk',weight:10,critical:false},
 {id:'controls',weight:20,critical:true},
 {id:'unknowns',weight:15,critical:true},
 {id:'residual',weight:10,critical:false},
 {id:'stop',weight:10,critical:true},
 {id:'emergency',weight:5,critical:false}
];
export const languages=['nb','pl','en'];
export const fields=['step','hazard','people','before','control','owner','verify','after'];
export const generalFields=['scope','participants','uncertainty','stop','emergency'];
export const scenarios={
 roof:{nb:['Takstein til taket','Et fiktivt boligbygg skal motta takstein med kran. Mottakssonen er planlagt på taket, men bæreevne, løfteplan, vær og fallsikring er ikke bekreftet. Andre entreprenører og gående kan være i nærheten. Gjør en skriftlig SJA, ikke et faktisk løft.'],pl:['Dachówki na dach','Fikcyjna budowa domu przyjmuje dachówki przy pomocy żurawia. Strefa odbioru jest przewidziana na dachu, ale nie potwierdzono nośności, planu podnoszenia, pogody i ochrony przed upadkiem. W pobliżu mogą przebywać inne ekipy i piesi. Sporządź pisemną SJA, nie wykonuj podnoszenia.'],en:['Roof tiles to the roof','A fictional residential site receives roof tiles by crane. A rooftop receiving area is planned, but load capacity, the lifting plan, weather and fall protection are not confirmed. Other trades and pedestrians may be nearby. Write a JSA; do not perform any lifting.']},
 balcony:{nb:['Materialer til balkonger','Et fiktivt bygg skal motta materialer med kran til flere balkonger. Tillatt belastning og midlertidig kantsikring er ikke dokumentert; andre fag arbeider ved fasaden. Utarbeid en SJA og beskriv hva som må avklares før start.'],pl:['Materiały na balkony','Na fikcyjnej budowie żuraw ma dostarczyć materiały na kilka balkonów. Nie udokumentowano dopuszczalnego obciążenia ani tymczasowych zabezpieczeń krawędzi. Przy elewacji pracują inne ekipy. Napisz SJA i określ, co trzeba wyjaśnić przed startem.'],en:['Materials onto balconies','A crane is to deliver materials to multiple balconies on a fictional site. Load limits and temporary edge protection are undocumented, and other trades work near the facade. Draft a JSA and identify matters to clarify before starting.']},
 delivery:{nb:['Leveranse og felles gangvei','En fiktiv leveranse til et verksted skal skje mens ansatte og besøkende bruker en felles gangvei. Arbeidssone, trafikkstyring og ansvar for adkomst er ikke avklart. Lag en SJA uten å gjennomføre leveransen.'],pl:['Dostawa i wspólne przejście','Fikcyjna dostawa do warsztatu ma odbyć się, gdy pracownicy i goście korzystają ze wspólnego przejścia. Strefa pracy, organizacja ruchu i odpowiedzialność za dostęp nie zostały uzgodnione. Przygotuj SJA bez wykonywania dostawy.'],en:['Delivery and shared walkway','A fictional delivery to a workshop is due while workers and visitors use a shared walkway. The work zone, traffic arrangements and access responsibility are unresolved. Prepare a JSA without carrying out the delivery.']}
};
const norm=v=>typeof v==='string'?v.trim().replace(/\s+/g,' '):'';
const meaningful=(v,min)=>typeof v==='string'&&norm(v).length>=min&&norm(v).length<=650&&new Set(norm(v).toLowerCase().split(/\s+/)).size>=2;
export function validateSubmission(input){
 if(!input||!languages.includes(input.locale)||!Object.hasOwn(scenarios,input.scenario)||!['hold','start'].includes(input.decision)||input.consent!==true)return {ok:false,error:'invalid_input'};
 if(!input.general||!Array.isArray(input.rows)||input.rows.length<5||input.rows.length>12)return {ok:false,error:'five_rows'};
 const general={};for(const k of generalFields){if(!meaningful(input.general[k],12))return {ok:false,error:'incomplete',field:k};general[k]=norm(input.general[k]);}
 const rows=[];for(const [i,row] of input.rows.entries()){const clean={};for(const k of fields){if(!meaningful(row?.[k],k==='owner'?3:8))return {ok:false,error:'incomplete',field:k,row:i};clean[k]=norm(row[k]);}rows.push(clean);}
 const signatures=rows.map(row=>norm(row.hazard).toLowerCase());if(new Set(signatures).size!==rows.length)return {ok:false,error:'duplicate_hazards'};
 const data={locale:input.locale,scenario:input.scenario,decision:input.decision,general,rows};
 if(JSON.stringify(data).length>24000)return {ok:false,error:'too_long'};
 return {ok:true,data};
}
export function scoreReview(review,decision){
 if(!review||typeof review!=='object'||!Array.isArray(review.items)||review.items.length!==criteria.length||typeof review.summary!=='string'||!review.summary.trim()||review.summary.length>1600||typeof review.unsafe!=='boolean')return null;
 const seen=new Set();let score=0,criticalOk=true;const items=[];
 for(const c of criteria){const v=review.items.find(x=>x?.id===c.id);if(!v||seen.has(v.id)||![0,1,2].includes(v.level)||typeof v.feedback!=='string'||!v.feedback.trim()||v.feedback.length>900)return null;seen.add(v.id);const points=c.weight*v.level/2;score+=points;if(c.critical&&v.level!==2)criticalOk=false;items.push({id:c.id,points,max:c.weight,critical:c.critical,feedback:v.feedback.trim()});}
 if(new Set(review.items.map(x=>x?.id)).size!==criteria.length)return null;
 return {score,items,summary:review.summary.trim(),passed:score>=80&&criticalOk&&!review.unsafe&&decision==='hold',practiceOnly:true,criticalOk:criticalOk&&!review.unsafe&&decision==='hold'};
}
