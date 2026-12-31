// Keep the stored answer index independent of its visual position.
export function displayChoices(exercise,random=Math.random){
 const order=Array.isArray(exercise?.choices)?exercise.choices.map((_,i)=>i):[];
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));
  [order[i],order[j]]=[order[j],order[i]];
 }
 return order;
}

export function readingBlocks(section){
 const source=Array.isArray(section?.paragraphs)?section.paragraphs:[];
 const lines=source.filter(p=>typeof p==='string'&&p.trim()&&
   !(section?.curiosity?.text&&p.startsWith('Ciekawostka:')&&p.includes(section.curiosity.text)));
 const groups=[];
 let block=[],size=0;
 for(const p of lines){
  // Split only at sentence boundaries. Leave decimal fractions, initials and enumerations intact.
  const parts=p.length>840?p.split(/(?<=[?!]|[a-ząćęłńóśźż]{4}\.)\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ])/u):[p];
  for(const part of parts){
   if(block.length&&size+part.length>780){groups.push(block);block=[];size=0;}
   block.push(part);size+=part.length;
  }
 }
 if(block.length)groups.push(block);
 return groups;
}

export function nearbyTerms(entries,passage){
 const words=s=>String(s??'').toLocaleLowerCase('pl').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const text=' '+words(passage)+' ';
 return (Array.isArray(entries)?entries:[]).filter(e=>{
  const term=words(e?.term);
  return term.length>1&&text.includes(' '+term+' ');
 }).slice(0,4);
}

// No answer key is included in a retry suggestion.
export function retryTip(exercise,starter,answer=''){
 const p=String(exercise?.prompt||'').toLowerCase();
 if(exercise?.type==='number'){
  const value=Number(String(answer).replace(/\s/g,'').replace(',','.'));
  if(value&&value===-exercise.expected)return 'Sprawdź znak. Zaznacz, czy kwota zwiększa stan, czy go zmniejsza. Przy odejmowaniu zachowaj kolejność podaną w pytaniu.';
  if(/marż|narzut/.test(p))return 'Zaznacz, od której kwoty liczysz procent. Przy marży porównujesz różnicę z ceną sprzedaży, przy narzucie z kosztem.';
  if(/brutto/.test(p)&&/netto/.test(p)&&/vat|staw|%/.test(p))return 'Ustal, która kwota odpowiada 100%. Dodając podatek do netto, zwiększasz podstawę. Wracając z brutto do netto, dzielisz przez odpowiedni mnożnik.';
  if(/procent|%|stawka/.test(p))return 'Zanim zaczniesz liczyć, nazwij podstawę procentu. Oddziel kwotę procentu od kwoty, którą otrzymasz po jego doliczeniu lub odjęciu.';
  if(/saldo|pozosta|został|przepływ|stan końc/.test(p))return 'Zapisz stan początkowy. W osobnych kolumnach wypisz, co go zwiększa i co zmniejsza. Sprawdź, czy jakaś pozycja występuje dwa razy.';
  if(/\bwn\b|\bma\s+\d|debet|kredytow/.test(p))return 'Rozpisz każdą stronę zapisu w oddzielnej kolumnie. Porównaj sumy i sprawdź, czy pytanie dotyczy całej strony, czy tylko brakującej kwoty.';
  if(/różnic|odchylen|minus/.test(p))return 'Podpisz obie liczby. Ustal, od której odejmujesz drugą i czy pytanie wymaga zachowania znaku wyniku.';
  if(/ile (?:jest |odrębnych |różnych )?(?:tecz|dokument|podmiot|pozyc|osób|pracownik|operac|faktur|sztuk|dni)/.test(p))return 'Zaznacz, co dokładnie liczysz. Jeden dokument może zawierać kilka pozycji, a kilka dokumentów może dotyczyć tej samej osoby.';
  return 'Zapisz jednostkę szukanego wyniku. Przy każdej liczbie z polecenia dopisz, co oznacza. Policz jeszcze raz, używając tylko danych potrzebnych do tego pytania.';
 }
 if(/krs|ceidg|podpis|reprezent|nazwisko/.test(p))return 'Rozdziel dwie kwestie. Jaka jest forma działalności i gdzie znajdziesz wpis? Kto może działać w jej imieniu i na jakiej podstawie?';
 if(/dat[ęay]|miesiąc|termin|którego dnia/.test(p))return 'Rozpisz daty w kolejności. Przy każdej nazwij zdarzenie, potem wróć do pytania i podkreśl, o którą czynność chodzi.';
 if(/duplik|dwukrotn|drugi raz|ponown/.test(p))return 'Porównaj numer dokumentu, datę i kwotę. Poszukaj dowodu, że zdarzenie rzeczywiście wystąpiło po raz drugi.';
 if(/brakuje|brak |nie zgadza|rozbież/.test(p))return 'Wypisz, co już wiesz z dokumentu. Której informacji jeszcze nie masz? Zastanów się, jakie źródło może ją potwierdzić.';
 return starter?.hint||'Wróć do opisu i wskaż konkretną informację, która uzasadnia Twój wybór. Odrzuć odpowiedzi wymagające dodatkowych założeń.';
}
