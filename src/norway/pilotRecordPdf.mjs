export const recordCopy={
 pl:{button:'Pobierz potwierdzenie wyniku (PDF)',theory:'Potwierdzenie ukończenia części teoretycznej',theoryScope:'Dokument potwierdza wykonanie zadań teoretycznych i zaliczenie egzaminu. Praktykę, zakres uprawnień i czas uczestnictwa dokumentuje się osobno.',title:'Potwierdzenie zaliczenia pilotażu',holder:'Konto uczestnika',date:'Data zaliczenia',lessons:'Ukończone lekcje',stages:'Zaliczone etapy',questions:'Pytania egzaminacyjne',score:'Wynik egzaminu',id:'Identyfikator podejścia',scope:'Dokument dotyczy pilotażu programu. Uprawnienia zawodowe, szkolenie praktyczne i liczba godzin uczestnictwa wymagają odrębnego potwierdzenia.',alt:'Schemat lub tabelę możesz oddać jako opis tekstowy. Podaj elementy i opisz, jak się ze sobą łączą.'},
 nb:{button:'Last ned resultatbekreftelse (PDF)',theory:'Bekreftelse på fullført teoridel',theoryScope:'Dokumentet bekrefter gjennomførte teorioppgaver og bestått prøve. Praksis, fullmakter og deltakertid dokumenteres separat.',title:'Bekreftelse på bestått pilotkurs',holder:'Deltakerkonto',date:'Bestått dato',lessons:'Fullførte leksjoner',stages:'Godkjente etapper',questions:'Eksamensspørsmål',score:'Eksamensresultat',id:'Forsøks-ID',scope:'Dokumentet gjelder utprøving av kursopplegget. Yrkeskompetanse, praktisk opplæring og oppmøtetimer må dokumenteres separat.',alt:'Du kan levere en skisse eller tabell som tekst. Oppgi delene og forklar sammenhengene.'},
 en:{button:'Download result record (PDF)',theory:'Theory component completion record',theoryScope:'This record confirms completion of the theory assignments and a passing exam result. Practical training, authorisations and attendance hours are documented separately.',title:'Pilot course completion record',holder:'Participant account',date:'Completion date',lessons:'Lessons completed',stages:'Stages passed',questions:'Exam questions',score:'Exam score',id:'Attempt ID',scope:'This record covers the course pilot. Occupational qualifications, practical training and attendance hours require separate documentation.',alt:'You may submit a diagram or table as text. Identify each element and explain how the elements connect.'}
};
export function pilotRecordDefinition(r,lang){
 const c=recordCopy[lang];
 const paidTheory=r.type==='theory_completion';
 const title=paidTheory?c.theory:c.title;
 const date=new Intl.DateTimeFormat({nb:'nb-NO',pl:'pl-PL',en:'en-GB'}[lang],{dateStyle:'long',timeZone:'Europe/Oslo'}).format(new Date(r.completedAt));
 const row=(title,value)=>[{text:title,color:'#445454',margin:[0,5,12,5]},{text:String(value),bold:true,margin:[0,5,0,5]}];
 return {pageSize:'A4',pageMargins:[50,56,50,45],defaultStyle:{font:'Roboto',color:'#153c3c',fontSize:11},info:{title,subject:r.title,author:'TRENERKI'},
  content:[{text:'TRENERKI  /  NORGE',fontSize:12,bold:true,color:'#356c60',margin:[0,0,0,34]},
   {text:title,fontSize:24,bold:true,margin:[0,0,0,10]},{text:r.title,fontSize:17,margin:[0,0,0,24]},
   {layout:'lightHorizontalLines',table:{widths:['auto','*'],body:[row(c.holder,r.holder),row(c.date,date),row(c.lessons,r.lessons),row(c.stages,r.checkpoints),row(c.questions,r.questions),row(c.score,r.score+' / '+r.total)]}},
   {text:paidTheory?c.theoryScope:c.scope,fontSize:10,margin:[0,24,0,20]},{text:c.id+'  '+r.id,fontSize:8,color:'#586767'}]};
}
