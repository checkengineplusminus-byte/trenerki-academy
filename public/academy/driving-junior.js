/* Local educational mode. Does not collect dates of birth or grant licences.
   Road safety references: Policja, Dzień Dziecka – Bezpieczeństwo to nasza wspólna sprawa (261408);
   gov.pl, Wiedza moją Tarczą; PKP PLK, Bezpieczny Przejazd. */
var drivingJunior=(function(){
 "use strict";
 const items=[
 ["Jaki kolor światła dla pieszych oznacza „stój”?","Czerwony","Zielony","Niebieski","Na czerwonym świetle czekamy na chodniku."],
 ["Gdzie można bezpiecznie poczekać na zielone światło?","Na chodniku, z dala od krawędzi","Na środku ulicy","Na ścieżce rowerowej","Na chodniku jest miejsce dla pieszych."],
 ["Co robisz, zanim wejdziesz na pasy?","Zatrzymuję się i rozglądam","Zamykam oczy","Patrzę tylko pod nogi","Spójrz w lewo, w prawo i jeszcze raz w lewo. Upewnij się, że możesz przejść."],
 ["Piłka wytoczyła się na ulicę. Co robisz?","Zostaję na chodniku i proszę dorosłego o pomoc","Biegnę za nią","Wołam kolegę, żeby po nią wbiegł","Nagle wbiegającego dziecka kierowca może nie zauważyć."],
 ["Co schowasz do kieszeni przed przejściem przez ulicę?","Telefon","Kask","Plecak","Patrz na drogę i słuchaj, co się dzieje wokół ciebie."],
 ["Którędy idziesz, gdy obok jezdni jest chodnik?","Chodnikiem","Środkiem jezdni","Po linii między autami","Chodnik jest przeznaczony dla pieszych."],
 ["Jak nazywamy białe pasy do przechodzenia przez ulicę?","Zebra","Żyrafa","Panda","Pasy na przejściu przypominają umaszczenie zebry."],
 ["Zielone światło już świeci. Co jeszcze sprawdzisz?","Czy auta się zatrzymały i droga jest wolna","Czy mam w kieszeni kredkę","Która jest godzina","Rozglądaj się także na zielonym świetle."],
 ["Dlaczego nie wychodzimy na jezdnię zza autobusu?","Autobus zasłania widok","Autobus jest za głośny","Autobus ma dużo siedzeń","Poczekaj, aż będziesz dobrze widzieć drogę, i idź do przejścia."],
 ["Co pomaga kierowcy zauważyć cię po zmroku?","Odblask","Czarny szalik","Ciemny plecak","Odblask odbija światło reflektorów."],
 ["Gdzie umieścisz odblask?","Na widocznej części ubrania","Pod kurtką","W zamkniętym piórniku","Światło powinno trafiać prosto na odblask."],
 ["Co zrobisz, jeśli plecak zasłania odblask?","Przepnę odblask na wierzch","Zostawię go pod plecakiem","Schowam go w torbie","Kierowcom łatwiej dostrzec widoczny odblask."],
 ["Gdzie najlepiej pobawić się w berka?","Na placu zabaw z dala od aut","Na parkingu","Na przejściu","Wybieraj miejsce oddzielone od ruchu pojazdów."],
 ["Z kim małe dziecko powinno przechodzić przez ruchliwą ulicę?","Z dorosłym opiekunem","Samo, biegiem","Z zabawką w ręku","Opiekun pomoże ocenić, kiedy można przejść."],
 ["Za bramą słychać silnik. Co może się wydarzyć?","Może wyjechać auto","Na pewno nic nie wyjedzie","Pojawi się sygnalizator","Przy wyjeździe z posesji warto się zatrzymać i rozejrzeć."],
 ["Co zrobisz przy opuszczonym szlabanie na torach?","Poczekam w bezpiecznym miejscu","Przejdę pod szlabanem","Obejdę szlaban bokiem","Na tory można wejść tylko na przejściu, kiedy jest to bezpieczne i dozwolone."],
 ["Pociąg przejechał, ale czerwone światła nadal migają. Co robisz?","Dalej czekam","Wbiegam na tory","Staję między torami","Może nadjechać drugi pociąg. Czekaj, aż światła zgasną i rogatki całkiem się podniosą."],
 ["Gdzie wolno przejść na drugą stronę torów?","Na wyznaczonym, otwartym przejściu po rozejrzeniu się","W dowolnym miejscu","Pod stojącym wagonem","Na skróty przez tory jest niebezpiecznie."],
 ["Gdzie poczekasz na pociąg?","Na peronie za linią bezpieczeństwa","Przy samej krawędzi","Na torach","Zachowaj odstęp od krawędzi peronu."],
 ["Co porusza się po szynach?","Tramwaj","Rower","Autobus miejski","Stalowe koła tramwaju toczą się po szynach."],
 ["Co zapinasz w aucie przed ruszeniem?","Pas bezpieczeństwa","Zamek plecaka","Pasek od zegarka","Poproś dorosłego, żeby sprawdził pas i odpowiedni fotelik."],
 ["Gdzie trzymasz ręce podczas jazdy samochodem?","W środku auta","Za otwartym oknem","Na oczach kierowcy","Trzymaj ręce i głowę wewnątrz pojazdu."],
 ["Jak pomożesz kierowcy skupić się na drodze?","Rozmawiam spokojnie","Krzyczę mu do ucha","Zasłaniam lusterko","Spokojny pasażer pomaga kierowcy się skoncentrować."],
 ["Auto jeszcze jedzie. Kiedy otworzysz drzwi?","Po zatrzymaniu, gdy dorosły sprawdzi drogę","Już teraz","Na każdym zakręcie","Przed otwarciem drzwi trzeba też sprawdzić, czy nie jedzie rowerzysta."],
 ["Z której strony najlepiej wysiąść z auta przy chodniku?","Od strony chodnika z pomocą dorosłego","Od strony jadących aut","Przez bagażnik","Wybierz drzwi po bezpiecznej stronie, z dala od ruchu."],
 ["Gdzie położyć ciężką torbę na czas jazdy autem?","W zabezpieczonym bagażniku","Na desce przed szybą","Na głowie pasażera","Luźne przedmioty mogą polecieć do przodu podczas hamowania."],
 ["Którą część rowerzysty chroni kask?","Głowę","Kolana","Łokcie","Dobrze dopasowany i zapięty kask pomaga chronić głowę."],
 ["Jak powinien leżeć kask na rowerze?","Równo na głowie, z zapiętym paskiem","Na kierownicy","Luźno na plecaku","Poproś dorosłego o dopasowanie kasku."],
 ["Która część roweru pomaga się zatrzymać?","Hamulec","Siodełko","Dzwonek","Przed jazdą sprawdź hamulce z dorosłym."],
 ["Co robisz, gdy w rowerze nie działa hamulec?","Proszę o naprawę przed jazdą","Jadę szybciej","Zjeżdżam z górki","Zaczekaj z jazdą do naprawy roweru."],
 ["Co pozwala ostrzec kogoś dźwiękiem na rowerze?","Dzwonek","Bidon","Błotnik","Dzwonek pozwala dać krótki sygnał."],
 ["Co sprawdzisz, gdy opona roweru jest miękka?","Czy trzeba ją napompować","Czy dzwonek dzwoni","Czy siodełko jest czerwone","Dorosły pomoże sprawdzić ciśnienie i szczelność opony."],
 ["Chcesz przejść z rowerem po zwykłej zebrze. Co robisz?","Zsiadam i prowadzę rower","Przyspieszam","Jadę slalomem","Na przejściu dla pieszych rower prowadzimy pieszo."],
 ["Co zrobić z długimi sznurówkami przed jazdą rowerem?","Zawiązać i schować końce","Owinąć wokół pedału","Zostawić rozwiązane","Luźna sznurówka może wkręcić się w łańcuch."],
 ["Gdzie czekasz na autobus?","Na przystanku, z dala od jezdni","Na pasie dla aut","Na środku ulicy","Poczekaj w bezpiecznej odległości, aż autobus stanie."],
 ["Kto pierwszy przechodzi przez drzwi na przystanku?","Osoby wysiadające","Wszyscy naraz","Tylko osoby z plecakiem","Najpierw daj pasażerom wysiąść."],
 ["Co zrobisz, gdy w autobusie nie ma wolnego miejsca do siedzenia?","Trzymam się uchwytu","Biegam między siedzeniami","Opieram się o drzwi","Uchwyt pomaga utrzymać równowagę przy hamowaniu."],
 ["Gdzie sprawdzisz godzinę odjazdu autobusu?","W rozkładzie jazdy","Na oponie","Na siedzeniu","W rozkładzie znajdziesz linie i godziny odjazdu."],
 ["Autobus zamyka drzwi. Co robisz na przystanku?","Czekam na następny","Wkładam rękę między drzwi","Biegnę obok autobusu","Spóźnienie jest lepsze niż uraz."],
 ["Co sprawdzisz przed wejściem do autobusu?","Numer linii i kierunek","Kolor siedzeń","Liczbę okien","Ta sama linia może jechać w dwóch kierunkach."],
 ["Który numer służy do wezwania pilnej pomocy w Polsce?","112","123","321","Numer 112 służy do zgłaszania zagrożeń, na przykład pożaru lub wypadku."],
 ["Kiedy dzwonimy pod 112?","Gdy ktoś potrzebuje pilnej pomocy","Dla żartu","Żeby spytać o autobus","Zostaw linię wolną dla osób w niebezpieczeństwie."],
 ["Co podasz podczas zgłaszania wypadku pod 112?","Gdzie jesteś i co się stało","Tylko kolor kurtki","Nazwę ulubionej gry","Podaj miejsce, opisz zdarzenie i słuchaj pytań operatora."],
 ["Co pomoże opisać ratownikom miejsce zdarzenia w mieście?","Nazwa ulicy i numer domu","Imię kolegi","Kolor butów","Dokładne miejsce pomaga służbom szybciej dotrzeć."],
 ["Co zrobisz, gdy zobaczysz wypadek z chodnika?","Zostanę w bezpiecznym miejscu i wezwę pomoc","Wbiegnę między auta","Podejdę zrobić zdjęcie","Zadbaj o swoje bezpieczeństwo. Poproś dorosłego o pomoc lub zadzwoń pod 112."],
 ["Kto przyjeżdża karetką?","Ratownicy medyczni","Piekarze","Listonosze","Zespół ratownictwa medycznego pomaga chorym i rannym."],
 ["Który pojazd wozi sprzęt do gaszenia pożaru?","Wóz strażacki","Taksówka","Autobus","Strażacy mają między innymi węże i pompy."],
 ["Kiedy kończysz rozmowę z operatorem 112?","Gdy operator powie, że można","Zaraz po podaniu imienia","Po pierwszym pytaniu","Operator może potrzebować jeszcze kilku informacji."],
 ["Po czym poznasz jadącą na sygnale karetkę?","Po migających niebieskich światłach i syrenie","Po torbie na dachu","Po cichym dzwonku rowerowym","Światła i syrena ostrzegają innych o nadjeżdżającym pojeździe."],
 ["Co robisz, gdy na drodze widzisz zerwany przewód?","Trzymam się z daleka i wołam dorosłego","Dotykam go","Przesuwam go patykiem","Przewód może być pod napięciem. Z bezpiecznej odległości wezwij pomoc."],
 ["Co oznacza znak STOP dla kierowcy?","Trzeba się zatrzymać","Trzeba przyspieszyć","Trzeba zatrąbić","Przy STOP kierowca zatrzymuje pojazd i sprawdza, czy może jechać."],
 ["Ile boków ma znak STOP?","Osiem","Cztery","Trzy","Ośmiokąt ma osiem boków."],
 ["Jaki kształt ma koło roweru?","Okrągły","Trójkątny","Kwadratowy","Okrągłe koło może się płynnie toczyć."],
 ["Co oznacza litera P na niebieskim znaku parkingu?","Miejsce do parkowania","Piekarnię","Pocztę","Przy tym znaku kierowcy szukają miejsca postojowego."],
 ["Po co w aucie są lusterka?","Żeby widzieć, co dzieje się z tyłu i z boku","Żeby mierzyć prędkość","Żeby zmienić bieg","Lusterka pomagają obserwować otoczenie pojazdu."],
 ["Co pokazuje kierunkowskaz?","W którą stronę kierowca zamierza skręcić","Ile paliwa zostało","Jakie jest ciśnienie w kołach","Miganie kierunkowskazu sygnalizuje zamiar zmiany kierunku lub pasa."],
 ["Co usuwa krople deszczu z przedniej szyby?","Wycieraczki","Kierownica","Lusterka","Gumowe pióra wycieraczek zgarniają wodę."],
 ["Co mierzy prędkościomierz?","Jak szybko jedzie pojazd","Temperaturę pizzy","Liczbę pasażerów","Na liczniku prędkości zobaczysz między innymi oznaczenie km/h."],
 ["Co oznacza skrót km?","Kilometr","Kilogram","Minutę","Kilometr to tysiąc metrów."],
 ["Co oznacza skrót km/h?","Kilometry na godzinę","Kilogramy na godzinę","Minuty na kilometr","Przy stałej prędkości 30 km/h pojazd przejedzie 30 km w godzinę."],
 ["Dlaczego kierowca zwalnia we mgle?","Widać krótszy odcinek drogi","Słońce mocniej świeci","Auto jest lżejsze","Mgła utrudnia dostrzeżenie innych osób i pojazdów."],
 ["Na jakiej nawierzchni łatwiej się poślizgnąć?","Na lodzie","Na suchym asfalcie","Na suchej, szorstkiej ścieżce","Na lodzie koła i buty mają mniejszą przyczepność."],
 ["Po co samochód ma reflektory?","Oświetlają drogę","Otwierają drzwi","Pompują koła","Reflektory pomagają widzieć drogę w ciemności."],
 ["Który pojazd zbiera śmieci z pojemników?","Śmieciarka","Laweta","Tramwaj","Śmieciarka przewozi odpady do miejsc ich przetwarzania."],
 ["Do czego służy laweta?","Do przewożenia pojazdów","Do koszenia trawy","Do malowania pasów","Na platformie można przewieźć uszkodzone auto."],
 ["W jakim miejscu zmienisz kolor samochodu?","W lakierni","W bibliotece","Na peronie","W lakierni nakłada się na karoserię nową warstwę lakieru."],
 ["Co robi pług śnieżny?","Odgarnia śnieg","Sadzi drzewa","Sprzedaje bilety","Pług spycha śnieg z drogi na bok."],
 ["Jak nazywamy osobę, która prowadzi tramwaj?","Motorniczy","Maszynista pociągu","Konduktor","Motorniczy prowadzi tramwaj po wyznaczonej trasie."],
 ["Kto w autobusie jest pasażerem?","Osoba, którą wiezie kierowca","Osoba czekająca w domu","Osoba idąca chodnikiem","Pasażer korzysta z przejazdu."],
 ["Co pomaga odnaleźć ulicę na planie miasta?","Jej nazwa","Kolor kurtki kierowcy","Numer buta","Na mapie można odszukać nazwy ulic i ważne budynki."],
 ["Autobus wiezie 4 osoby. Wsiadają jeszcze 2. Ile osób teraz wiezie?","6","2","8","Dodajemy pasażerów. 4 + 2 = 6."],
 ["Z 8 pasażerów wysiadło 3. Ilu zostało?","5","11","6","Odejmujemy tych, którzy wysiedli. 8 − 3 = 5."],
 ["Masz 3 pizze. Jedną już dostarczono. Ile zostało?","2","4","1","Po oddaniu jednej pizzy w torbie zostają dwie."],
 ["Masz 10 TR i znajdujesz 5 TR. Ile masz razem?","15 TR","5 TR","10 TR","Do stanu portfela dodajemy znalezione Tryby."],
 ["Autobus odjeżdża o 8.10. Jest 8.00. Ile minut poczekasz?","10","5","20","Od pełnej godziny do 8.10 mija dziesięć minut."],
 ["Do mety jest 5 km. Przejeżdżasz 2 km. Ile jeszcze zostało?","3 km","7 km","2 km","5 km minus 2 km to 3 km."],
 ["Ile kół mają razem dwa zwykłe rowery bez bocznych kółek?","4","2","6","Każdy ma dwa koła. 2 + 2 = 4."],
 ["Która droga jest najkrótsza?","100 metrów","200 metrów","300 metrów","Porównujemy odległości w tej samej jednostce. 100 to najmniejsza liczba."],
 ["Na mapie północ jest u góry. Gdzie jest wschód?","Po prawej","Po lewej","Na dole","Wschód jest po prawej stronie tak ustawionej mapy."],
 ["Twój autobus ma numer 17. Na który czekasz?","Na siedemnastkę","Na siódemkę","Na siedemdziesiątkę","Sprawdź cały numer linii i nazwę przystanku końcowego."]
 ];
 const ids=items.map((_,i)=>i);
 const valid=i=>Number.isInteger(i)&&i>=0&&i<items.length;
 const state=g=>g.junior??={seen:[],recent:[],pending:{}};
 function restore(g,raw){
  const a=raw?.junior;
  const array=(v,n)=>Array.isArray(v)?[...new Set(v.filter(valid))].slice(-n):[];
  const s=g.junior={seen:array(a?.seen,items.length),recent:array(a?.recent,20),pending:{}};
  for(const kind of ["road","fuel","aid","mission"]){
   const q=a?.pending?.[kind];
   if(q&&valid(q.id)&&validOrder(q.order)&&typeof q.key==="string"&&q.key.length<80)s.pending[kind]={id:q.id,order:q.order.slice(),key:q.key};
  }
 }
 const validOrder=o=>Array.isArray(o)&&o.length===3&&[0,1,2].every(i=>o.includes(i));
 function draw(g,rng=Math.random){
  const s=state(g),pick=n=>Math.max(0,Math.min(n-1,Math.floor(rng()*n)));
  let pool=ids.filter(i=>!s.seen.includes(i));
  if(!pool.length){s.seen=[];pool=ids;}
  // Draw from a full deck before reuse. Also keep a cooldown over deck boundaries.
  const safe=pool.filter(i=>!s.recent.includes(i));
  const deck=safe.length?safe:pool;
  const id=deck[pick(deck.length)],order=[0,1,2];
  for(let n=2;n>0;n--){const k=pick(n+1);[order[n],order[k]]=[order[k],order[n]];}
  s.recent.push(id);if(s.recent.length>20)s.recent.shift();s.seen.push(id);
  return {id,order};
 }
 function read(id,order){
  if(!valid(id)||!validOrder(order))return null;
  const row=items[id];
  return {id,text:row[0],options:order.map(k=>row[k+1]),correct:order.indexOf(0),explanation:row[4],law:"Mały odkrywca",junior:true};
 }
 function question(g,kind,key){
  const s=state(g);let q=s.pending[kind];
  if(!q||q.key!==String(key))q=s.pending[kind]={...draw(g),key:String(key)};
  return read(q.id,q.order);
 }
 function clear(g,kind){if(g.junior)delete g.junior.pending[kind];}
 function round(g,family,now,rng=Math.random,optional=false){
  const list=Array.from({length:10},()=>draw(g,rng));
  return {junior:true,optional,centre:null,family,ids:list.map(q=>q.id),orders:list.map(q=>q.order),answers:[],start:now,since:now,reading:false,selected:null};
 }
 function resume(a){
  if(!a?.junior||!Array.isArray(a.ids)||a.ids.length!==10||!a.ids.every(valid)||new Set(a.ids).size!==10||
    !Array.isArray(a.orders)||a.orders.length!==10||!a.orders.every(validOrder)||!Array.isArray(a.answers)||a.answers.length>10||
    !a.answers.every(i=>[0,1,2].includes(i)))return null;
  return {...a,centre:null,reading:false,optional:a.optional===true,selected:[0,1,2].includes(a.selected)?a.selected:null};
 }
 return {count:items.length,read,draw,question,clear,restore,round,resume};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=drivingJunior;
