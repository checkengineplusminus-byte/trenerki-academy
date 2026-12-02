import {workplaceCourse,formLanguages,reviewNotice} from '../norge-practice.mjs';
(() => {
  'use strict';
  const texts = {
    nb: {title:'Praksisbekreftelse for fallsikring',prepare:'Fyll ut og signer',instructions:'Bruk deltakerens personlige skjema, eller last ned skjemaet nedenfor og før inn referansen. Noter arbeidssted, utstyr, øvelsene du observerte og resultatet. Signer som instruktør og gi arbeidsgiveren en kopi.',codeLabel:'Skjemareferanse',blank:'Last ned praksisskjema (PDF)',sendHeading:'Lever til deltakerens kurs',uploadLabel:'Velg det signerte dokumentet',format:'PDF, JPG eller PNG, inntil 4 MB. Samle flere sider i én PDF.',send:'Send signert skjema',sent:'Dokumentet er mottatt. Deltakeren ser statusen i kurset etter innsending og kontroll.',bad:'Velg en gyldig PDF, JPG eller PNG på inntil 4 MB.',offline:'Vi fikk ikke kontakt. Sjekk forbindelsen og prøv på nytt.',unavailable:'Lenken er utløpt eller ikke lenger aktiv. Be deltakeren dele en ny lenke fra kurset.',loading:'Åpner skjemaet …',sending:'Sender dokumentet …',retry:'Prøv igjen'},
    pl: {title:'Potwierdzenie praktyki ochrony przed upadkiem',prepare:'Wypełnij i podpisz formularz',instructions:'Użyj formularza od kursanta albo pobierz wzór poniżej i przepisz numer. Wpisz miejsce, sprzęt, ćwiczenia wykonane na Twoich oczach i wynik. Podpisz jako prowadzący i przekaż pracodawcy kopię.',codeLabel:'Numer formularza',blank:'Pobierz formularz praktyki (PDF)',sendHeading:'Prześlij do kursu pracownika',uploadLabel:'Wybierz podpisany dokument',format:'PDF, JPG lub PNG, do 4 MB. Kilka stron prześlij jako jeden PDF.',send:'Prześlij podpisany formularz',sent:'Dokument wpłynął. Kursant zobaczy na koncie status zgłoszenia, a po weryfikacji jego wynik.',bad:'Wybierz prawidłowy PDF, JPG lub PNG o rozmiarze do 4 MB.',offline:'Nie udało się połączyć. Sprawdź połączenie i spróbuj ponownie.',unavailable:'Ten link wygasł lub przestał być aktywny. Poproś kursanta o nowy link z kursu.',loading:'Otwieranie formularza…',sending:'Przesyłanie dokumentu…',retry:'Spróbuj ponownie'},
    en: {title:'Fall protection practical training record',prepare:'Complete and sign the form',instructions:'Use the learner’s personal form, or download the template below and enter the reference. Record the site, equipment, exercises you observed and outcome. Sign as the instructor and give the employer a copy.',codeLabel:'Form reference',blank:'Download practice form (PDF)',sendHeading:'Submit to the learner’s course',uploadLabel:'Choose the signed document',format:'PDF, JPG or PNG, up to 4 MB. Combine multiple pages into one PDF.',send:'Submit signed form',sent:'Document received. The learner can see the submission status and subsequent review outcome in the course.',bad:'Choose a valid PDF, JPG or PNG up to 4 MB.',offline:'Could not connect. Check the connection and try again.',unavailable:'This link has expired or is no longer active. Ask the learner to share a new link from the course.',loading:'Opening form…',sending:'Submitting document…',retry:'Try again'}
  };
  const el = id => document.getElementById(id);
  const token = new URLSearchParams(location.hash.slice(1)).get('k');
  const selected = new URLSearchParams(location.search).get('lang');
  let lang = Object.hasOwn(texts, selected) ? selected : 'nb';
  let message = 'loading';
  let status = 'loading';
  let course = null;
  let running = false;
  function render() {
    const t = {...texts[lang]};
    const label={nb:'Praksisbekreftelse',pl:'Potwierdzenie praktyki',en:'Practical training record'}[lang];
    t.title=course?label+' · '+course[lang].name:label;
    document.documentElement.lang = lang;
    document.title = t.title + ' · Trenerki Academy';
    el('language').value = lang;
    el('privacy').textContent=reviewNotice[lang];
    for (const key of ['title','prepare','instructions','codeLabel','blank','sendHeading','uploadLabel','format','send']) el(key).textContent = t[key];
    el('notice').textContent = message ? t[message] : '';
    if(course){
      const links=Object.entries(formLanguages).map(([code,name])=>{
        const link=document.createElement('a');
        link.href='./'+course.form+'-praksis-'+code+'.pdf';
        link.lang=code;link.hreflang=code;link.textContent=name+' (PDF)';link.download='';
        return link;
      });
      el('formLanguages').replaceChildren(...links);
    }
    el('active').hidden = status !== 'open';
    el('send').disabled = running || !el('file').files.length;
    el('file').disabled = running;
    el('retry').textContent = t.retry;
    el('retry').hidden = status !== 'error';
  }
  async function request(fields={}) {
    const response = await fetch('https://kcvvixcjuwglfvdpypzs.supabase.co/rest/v1/rpc/ta_no_instructor_upload', {
      method:'POST',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json',apikey:'sb_publishable_wpRp2JuWNW_WcjZdWXwIRQ_HfCPlxrj'},
      body:JSON.stringify({p_token:token,...fields})
    });
    const value = await response.json();
    if (!response.ok) throw new Error(value.message || 'network');
    return value;
  }
  function show(value) {
    if (value.status === 'received') {
      status = 'sent'; message = 'sent'; el('file').value = ''; el('reference').textContent = '';
    } else {
      course=workplaceCourse(value.course||'no-fallsikring-teori');
      if (!course) throw new Error('link_unavailable');
      status = 'open'; message = ''; el('reference').textContent = value.ref;
    }
  }
  function errorState(error, uploading) {
    if (error.message === 'link_unavailable') {status='unavailable'; message='unavailable';}
    else if (uploading) {message=error.message === 'invalid_file' ? 'bad' : 'offline';}
    else {status='error'; message='offline';}
  }
  async function load() {
    if (running) return;
    if (!/^[0-9a-f]{64}$/.test(token || '')) {status='unavailable';message='unavailable';render();return;}
    running = true; status='loading'; message='loading'; render();
    try {show(await request());} catch (error) {errorState(error,false);}
    finally {running=false;render();}
  }
  async function send() {
    if (running || status !== 'open') return;
    const file = el('file').files[0];
    const suffix = file?.name.split('.').pop().toLowerCase();
    const mime = ({pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png'})[suffix];
    if (!mime || !file.size || file.size>4194304) {message='bad';render();return;}
    running=true;message='sending';render();
    try {
      const base64 = await new Promise((resolve,reject) => {
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result).split(',')[1]);
        reader.onerror=()=>reject(new Error('invalid_file'));
        reader.readAsDataURL(file);
      });
      show(await request({p_mime:mime,p_data:base64}));
    } catch (error) {errorState(error,true);}
    finally {running=false;render();}
  }
  const retry=document.createElement('button');
  retry.type='button';retry.id='retry';retry.hidden=true;
  el('notice').after(retry);retry.addEventListener('click',load);
  el('language').addEventListener('change',e=>{lang=e.target.value;render();});
  el('file').addEventListener('change',()=>{message='';render();});
  el('send').addEventListener('click',send);
  // A second invitation can open in the same tab with only a different fragment.
  window.addEventListener('hashchange',()=>window.location.reload());
  load();
})();
