export const workplaceCourses = {
  'no-fallsikring-teori': {
    form:'fallsikring', source:'https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/',
    nb:{name:'Fallsikring',rule:'For å få dokumentasjon på både teori og praksis gjennomfører du øvelser med utstyret på arbeidsplassen. En kompetent instruktør utpekt av arbeidsgiveren beskriver øvelsene og signerer resultatet.'},
    pl:{name:'Ochrona przed upadkiem',rule:'Do zaświadczenia obejmującego teorię i praktykę potrzebujesz ćwiczeń na sprzęcie używanym w pracy. Kompetentny prowadzący wyznaczony przez pracodawcę opisuje wykonane próby i podpisuje ich wynik.'},
    en:{name:'Fall protection',rule:'The combined theory and practice record requires supervised exercises with the equipment used at work. A competent instructor appointed by the employer records what you demonstrated and signs the result.'}
  },
  'no-lift-teori': {
    form:'lift', source:'https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/bruk-av-personlofter/',
    nb:{name:'Bruk av personløfter (lift)',rule:'Praktisk opplæring kreves for gruppen og typen lift du skal bruke. Instruktøren dokumenterer utstyret, arbeidsoppgavene du har øvd på og resultatet. Opplæringen tar utgangspunkt i produsentens bruksanvisning.',gear:'Gruppe og type lift, produsent og modell',exercise:'Arbeidsoppgaver deltakeren utførte på liften under veiledning',rescue:'Gjennomgang av beredskap og nødfunksjoner for denne modellen'},
    pl:{name:'Obsługa podestu ruchomego (lift)',rule:'Wymagana jest praktyka na podnośniku z grupy i typu, którego będziesz używać. Prowadzący dokumentuje sprzęt, przećwiczone zadania i wynik. Podstawą szkolenia jest instrukcja producenta.',gear:'Grupa i typ podestu, producent i model',exercise:'Zadania wykonane samodzielnie na tym podeście pod nadzorem',rescue:'Omówione funkcje awaryjne tej maszyny i organizacja pomocy'},
    en:{name:'Operating a mobile elevating work platform',rule:'Practical training is required for the group and type of lift you will use. The instructor records the equipment, the work tasks you practised and the result. Training follows the manufacturer’s instructions.',gear:'Lift group and type, manufacturer and model',exercise:'Work tasks personally performed on this lift under supervision',rescue:'Emergency arrangements and emergency functions covered for this model'}
  },
  'no-stillas-stiger-bruker': {
    form:'stillas', source:'https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/montering-og-bruk-av-stillas/',
    nb:{name:'Bruk av stillas',rule:'Som bruker skal du få opplæring i det aktuelle stillaset og gjennomgå veiledningen før arbeidet starter. Trenerki krever signert praksis på dette stillaset for samlet dokumentasjon. Kurset gjelder brukerens oppgaver. Montering, endring og demontering krever egen opplæring.',gear:'Stillasets type, plassering og identifikasjon på arbeidsstedet',exercise:'Hvilken veiledning ble gjennomgått? Hva demonstrerte brukeren på stillaset?',rescue:'Atkomst, tillatte belastninger, bruksgrenser og melding om feil'},
    pl:{name:'Użytkowanie rusztowania',rule:'Przed pracą pracodawca zapewnia szkolenie na konkretnym rusztowaniu i omówienie jego instrukcji. Do wspólnego zaświadczenia Trenerki wymaga podpisanej praktyki na tym rusztowaniu. Montaż, przebudowa i demontaż wymagają odrębnego przeszkolenia.',gear:'Typ, miejsce i oznaczenie rusztowania na budowie',exercise:'Jaką instrukcję omówiono? Co uczestnik zademonstrował jako użytkownik?',rescue:'Dojście, dopuszczalne obciążenie, ograniczenia użycia i zgłaszanie usterek'},
    en:{name:'Using a scaffold',rule:'Before work starts, the employer must provide training on the actual scaffold and review its instructions. Trenerki requires signed workplace practice on that scaffold for its combined record. Erecting, altering and dismantling scaffolds require separate training.',gear:'Scaffold type, location and identification on site',exercise:'Which instructions were reviewed? What did the learner demonstrate as a user?',rescue:'Access, permitted loads, limits of use and reporting defects'}
  }
};
export function workplaceCourse(slug) {
  return Object.hasOwn(workplaceCourses,slug) ? workplaceCourses[slug] : null;
}

export const reviewNotice = {
  nb:'Les om behandling av praksisskjemaet',
  pl:'Jak przetwarzamy formularz praktyki',
  en:'How we process the practice form'
};
export const formLanguages = Object.freeze({nb:'Norsk',pl:'Polski',en:'English'});
