import {buildCorePracticeProgress} from '../../../src/accounting/core-progress.js';
import {homeworkProgress} from '../../../src/accounting/homework-core.js';
import {auditMonthWorkflow,auditIntegratedMonth} from '../../../src/accounting/simulator-core.js';

export function accountingExamReadiness(materials, answers, homeworks, workspaces) {
  const topics = Array.from({length:100}, (_, index) => ({topic_no:index + 1}));
  const completeProgramme = materials.length === 100 &&
    new Set(materials.map(row => row.topic_no)).size === 100 &&
    materials.every(row => row.topic_no >= 1 && row.topic_no <= 100 &&
      Array.isArray(row.material?.exercises) && row.material.exercises.length === 8);
  const practice = buildCorePracticeProgress(topics, materials, answers, {
    materialsReady:true, answersReady:true
  });
  const homework = homeworkProgress(homeworks, topics.map(row => row.topic_no));
  const submitted = new Set(homework?.topics || []);
  const completed = topics.filter(row =>
    practice.byTopic[row.topic_no]?.passed && submitted.has(row.topic_no)).length;
  const scenario = materials.find(row => row.topic_no === 96)?.material?.scenario;
  let monthComplete = false;
  if (scenario) {
    monthComplete = workspaces.some(workspace => {
      try {
        return scenario.tax_model==='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending'
          ? auditIntegratedMonth(scenario,workspace.state).complete
          : auditMonthWorkflow(scenario,workspace.state).training_consistent;
      }
      catch { return false; }
    });
  }
  return {
    completed, total:100, month_complete:monthComplete,
    ready:completeProgramme && completed === 100 && monthComplete
  };
}

// The authored questions stay in the protected materials. Only the current
// question and shuffled options are returned by the exam endpoint.
export function accountingExamBank(materials) {
  return materials.flatMap(row => (row.material?.exercises || [])
    .filter(exercise => exercise.type === 'choice' &&
      typeof exercise.prompt === 'string' && exercise.prompt.trim() &&
      Array.isArray(exercise.choices) && exercise.choices.length >= 2 &&
      exercise.choices.length <= 6 &&
      exercise.choices.every(option => typeof option === 'string' && option.trim()) &&
      new Set(exercise.choices).size === exercise.choices.length &&
      Number.isInteger(exercise.correctIndex) && exercise.correctIndex >= 0 &&
      exercise.correctIndex < exercise.choices.length)
    .map(exercise => ({
      lesson_no:row.topic_no - 1,
      advanced:row.topic_no >= 91,
      question:exercise.prompt.trim().slice(0,1150),
      question_options:exercise.choices.map(option => option.trim().slice(0,450)),
      correct_option:exercise.correctIndex,
      expected_answer:(exercise.choices[exercise.correctIndex] + '. ' +
        (exercise.explanation || '')).slice(0,1100)
    })));
}

// Independent final assessment; exercises remain separate from the exam.
export function accountingAssessmentBank(){
 const bank=[];
 const fmt=n=>new Intl.NumberFormat('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100)+' zł';
 const cash=(topic,prompt,right,wrong,explanation)=>{
  if(![right,...wrong].every(Number.isSafeInteger))throw Error('Invalid amounts: '+prompt);
  const unique=[...new Set([right,...wrong])];
  for(let j=1;unique.length<4;j++){const v=right+j*13700;if(!unique.includes(v))unique.push(v);}
  const values=unique.slice(0,4).map(fmt);
  bank.push({lesson_no:topic-1,advanced:topic>=91,question:prompt,question_options:values,correct_option:0,expected_answer:values[0]+'. '+explanation});
 };
 const choice=(topic,prompt,options,explanation)=>{
  if(options.length!==4||new Set(options).size!==4)throw Error('Invalid accounting assessment choice');
  bank.push({lesson_no:topic-1,advanced:topic>=91,question:prompt,question_options:options,correct_option:0,expected_answer:options[0]+'. '+explanation});
 };
 for(let i=0;i<6;i++){
  const n=(i+1)*10000;
  cash(3,`Firma ma ${fmt(200000+n)} aktywów i ${fmt(75000+n)} zobowiązań. Nie ma innych pasywów. Ile wynosi kapitał własny?`,125000,[275000+2*n,75000+n,200000+n],'Kapitał = aktywa minus zobowiązania.');
  cash(4,`Wykonano usługę za ${fmt(150000+n)} i poniesiono koszt ${fmt(40000+n)} w tym samym miesiącu. Klient zapłaci później. Jaki jest wynik memoriałowy bez VAT?`,110000,[150000+n,40000+n,190000+2*n],'Wynik to przychód minus koszt, niezależnie od daty zapłaty.');
  cash(13,`Kontrakt opiewa na ${fmt(900000+n)} brutto. Przed wykonaniem klient wpłacił zaliczkę ${fmt(240000)} brutto, którą rozliczono w fakturze końcowej. Ile pozostaje do zapłaty?`,660000+n,[900000+n,1140000+n,240000],'Od pełnej wartości odejmujemy już rozliczoną zaliczkę.');
  cash(20,`Należność wynosi ${fmt(150000+n)}. Klient płaci ${fmt(50000)} przelewem, a następnie skutecznie potrącono ${fmt(30000)} wzajemnego zobowiązania. Ile pozostaje należności?`,70000+n,[100000+n,120000+n,150000+n],'Obie formy rozliczenia zmniejszają należność, tylko przelew zmienia bank.');
  cash(23,`VAT należny wynosi ${fmt(92000+n)}, a VAT naliczony, który w całości wolno odliczyć na podstawie danych zadania, ${fmt(36800)}. Jaka jest różnica do rozliczenia?`,55200+n,[92000+n,128800+n,36800],'VAT należny minus odliczany podatek naliczony.');
  cash(28,`W fikcyjnym przykładzie dochód podatkowy spółki wynosi ${fmt(2000000+n*10)}. Przyjmij stawkę 19%, bez ulg i zaliczek. Ile wynosi podatek?`,(2000000+n*10)*19/100,[(2000000+n*10)*9/100,(2000000+n*10)*81/100,2000000+n*10],'Mnożymy podaną podstawę przez stawkę przyjętą w zadaniu.');
  const eur=700+i*100;
  cash(39,`Faktura zakupu ma wartość ${eur} EUR. Kurs ćwiczeniowy w dniu ujęcia to 4,20 PLN/EUR, a przy zapłacie 4,35 PLN/EUR. O ile w PLN wzrosła kwota potrzebna na zapłatę?`,eur*15,[eur*420,eur*435,eur*30],'Różnica to liczba EUR razy różnica 0,15 PLN; nie ustalamy tutaj kwalifikacji podatkowej.');
  cash(35,`Fikcyjna firma kupiła reklamę za ${fmt(100000+n)}. W odrębnym zadaniu przyjęto prawidłowo ustaloną podstawę i VAT należny 23%. Ile wynosi VAT należny?`,(100000+n)*23/100,[100000+n,(100000+n)*123/100,(100000+n)*8/100],'Podatek wynika z podstawy i założonej stawki; faktyczne miejsce opodatkowania wymaga osobnej analizy.');
  cash(44,`Modelowa lista płac zawiera ${fmt(500000+n)} brutto i potrącenia pracownika ${fmt(110000)}. Bez innych zmian ile wynosi kwota do wypłaty?`,390000+n,[500000+n,610000+n,110000],'Netto w modelu to brutto minus wszystkie podane potrącenia.');
  cash(47,`Pracownik ma otrzymać ${fmt(350000+n)} netto. Przelew zrealizowano tylko na ${fmt(300000)}. Ile wynosi nierozliczone zobowiązanie z tytułu wypłaty?`,50000+n,[350000+n,300000,650000+n],'Wypłata zmniejsza zobowiązanie; nie nalicza wynagrodzenia ponownie.');
  cash(56,`Maszyna w księgach modelowych ma wartość początkową ${fmt(1200000+n)}, umorzenie ${fmt(300000)} oraz odpis utraty wartości ${fmt(100000)}. Jaka jest wartość bilansowa netto?`,800000+n,[900000+n,1600000+n,400000],'Wartość początkowa minus umorzenie i odpis utraty wartości.');
  cash(58,`Przyjęto do magazynu materiały za ${fmt(900000+n)}. Zużyto materiały za ${fmt(550000)}. Nie ma innych operacji. Jaka jest końcowa wartość zapasów?`,350000+n,[900000+n,1450000+n,550000],'Przyjęcie powiększa zapas, rozchód go zmniejsza.');
  choice(65,`Zarząd fikcyjnej spółki ${i+1} postanowił zwiększyć kapitał, ale wspólnik nie wykonał jeszcze przelewu. Co należy zweryfikować przed zaksięgowaniem wpłaty na bank?`,['Rzeczywisty wpływ, dokumenty uchwały i właściwy moment ujęcia kapitału.','Samą uchwałę traktujemy jak wyciąg bankowy.','Całą kwotę zawsze ujmujemy jako sprzedaż.','Nie sprawdzamy dokumentów, jeżeli kwota jest okrągła.'],'Uchwała nie jest potwierdzeniem przelewu.');
  choice(69,`Przejmujesz dokumenty nowej fikcyjnej jednostki ${i+1}. W segregatorze jest faktura z danymi innej spółki. Co robisz?`,['Oddzielam dokument i weryfikuję właściwą jednostkę i kontrahenta.','Księguję na nowej spółce, ponieważ dokument jest w jej segregatorze.','Zmieniam nazwę kontrahenta na fakturze samodzielnie.','Ujmuję go jako koszt obu spółek.'],'Każda jednostka wymaga własnych, prawidłowo przypisanych dowodów.');
  cash(73,`Fikcyjna firma usługowa wystawiła faktury na ${fmt(500000+n)}, otrzymała ${fmt(320000)} oraz poniosła koszty ${fmt(180000)}. Ile wynosi należność z tych faktur przed innymi korektami?`,180000+n,[320000,500000+n,140000],'Saldo należności zależy od zapłaty, nie od kosztów.');
  choice(79,`W firmie handlowej ${i+1} plik wyciągu zawiera identyczne ID, datę, kwotę i opis tego samego przelewu dwa razy. Jaka jest właściwa kontrola?`,['Weryfikuję źródło, identyfikuję duplikat i zachowuję ślad importu.','Obie linie księguję jako niezależne zdarzenia.','Usuwam cały wyciąg bez zapisu historii.','Przypisuję drugą linię do dowolnej faktury.'],'Nie można zwiększać obrotów przez powtórny import.');
  cash(85,`Fikcyjny twórca otrzymał od platformy ${fmt(200000+n)} po potrąceniu prowizji ${fmt(25000)}. Przyjmij, że raport platformy pokazuje sprzedaż brutto przed prowizją. Jaka jest jej wartość przed potrąceniem?`,225000+n,[200000+n,175000+n,25000],'Raportowaną wartość przed prowizją odtwarzamy jako wpływ plus potrąconą prowizję; nie ustalamy tu VAT ani PIT.');
  cash(87,`Pożyczka w fikcyjnym modelu to ${fmt(1000000+n)}. Firma spłaciła ${fmt(200000)} kapitału i ${fmt(20000)} odsetek. Ile pozostaje kapitału do spłaty?`,800000+n,[780000+n,1000000+n,220000],'Odsetki nie zmniejszają kapitału pożyczki.');
  cash(96,`Na początku miesiąca bank wynosi ${fmt(500000+n)}. Wpłacono kapitał ${fmt(600000)}, otrzymano zaliczkę ${fmt(150000)}, zapłacono dostawcy ${fmt(200000)} i spłacono kapitał pożyczki ${fmt(50000)}. Ile wynosi bank końcowy?`,1000000+n,[1050000+n,750000+n,500000+n],'Bank = saldo otwarcia + wszystkie rzeczywiste wpływy − wszystkie wypływy.');
  cash(97,`W miesiącu rozpoznano sprzedaż ${fmt(800000+n)}, korektę zmniejszającą ${fmt(70000)}, zużycie materiałów ${fmt(200000)}, płace ${fmt(250000)} i odsetki ${fmt(10000)}. Jaki jest wynik przed podatkiem w modelu?`,270000+n,[340000+n,280000+n,730000+n],'Od sprzedaży po korekcie odejmujemy wszystkie podane koszty, także odsetki.');
  cash(98,`Fikcyjna jednostka ma bank ${fmt(600000+n)}, należności ${fmt(120000)}, zapasy ${fmt(80000)} oraz maszynę netto ${fmt(400000)}. Zobowiązania wynoszą ${fmt(300000)}. Ile wynosi kapitał własny?`,900000+n,[1200000+n,1500000+n,300000],'Kapitał własny = suma aktywów minus zobowiązania.');
  cash(99,`Po poprawnej korekcie sprzedaży faktura wynosi ${fmt(300000+n)}. Klient wpłacił ${fmt(150000)}, a w CSV drugi raz zaimportowano tę samą wpłatę. Jakie jest prawidłowe saldo należności?`,150000+n,[n,300000+n,450000+n],'Zalicza się jeden rzeczywisty wpływ. Kopia zapłaty nie jest drugą zapłatą.');
  choice(100,`W zamknięciu fikcyjnego miesiąca ${i+1} suma Wn i Ma się zgadza, ale brakuje faktury źródłowej i nie uzgodniono banku. Co robisz?`,['Wstrzymuję zatwierdzenie, szukam dowodu i uzgadniam bank z dziennikiem.','Zatwierdzam, bo bilans matematyczny wystarcza.','Dopisuję kwotę do przychodu, by wyrównać raport.','Usuwam niezgodną operację bez historii.'],'Równość stron nie dowodzi kompletności i prawidłowości źródeł.');
 }
 return bank;
}
