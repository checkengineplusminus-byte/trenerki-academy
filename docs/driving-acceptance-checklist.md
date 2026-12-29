# Drive Academy — 20 obszarów odbioru P0, 07.12.2026

Nie zaliczać po samym commicie: wymagane testy przeglądarkowe, pomiar klatek i zgodny publiczny manifest oraz pliki wersji. Zachować zapisy, punkty, kursy i identyfikatory dróg.

| ID | Obszar | Stan |
|---|---|---|
| 01 | Publikacja PC/telefon, manifest, hash i iframe | OTWARTE: wcześniejszy live check wykrył poprzednią wersję mimo sukcesu Expo. |
| 02 | Płynność, sterowanie, FPS i czas klatki | KANDYDAT: adaptacyjny render, cache CPU, mniej kosztownych renderów, zachowane sterowanie przy długiej klatce; FPS niezmierzony. |
| 03 | Realistyczna grafika i pełne bryły | CZĘŚCIOWO: lżejsza geometria 16 modeli, 31,6% mniej trójkątów w oddali; pełna migracja GPU otwarta. |
| 04 | Nakładanie i wczytywanie budynków | KANDYDAT: 32 niezamierzone kolizje usunięte, 10 celowych połączeń kościelnych zachowane. |
| 05 | Miasta, wsie, osiedla, osobne nowe miasto | CZĘŚCIOWO: 12 miast/12 wsi/12 osiedli, 36 bloków, 4211 dodatków; nowe osobne miasto otwarte. |
| 06 | Nazwy ulic, połączone drogi i GPS | Testy izolowane: 23634 odcinki, 22053 węzły, kat. B; odbiór produkcyjny otwarty. |
| 07 | Przesuwanie i przybliżanie mapy | KANDYDAT: gesty pointer/touch, klawiatura, grupowanie renderów i poprawiony przycisk maksymalnego zoomu. |
| 08 | Piesi na chodnikach/poboczach | 4818 próbek wiejskich poprawnych; miejska nawigacja i unikanie pojazdów otwarte. |
| 09 | Stała tożsamość, kolory, dzień/noc | CZĘŚCIOWO: jeden zegar, poprawka roli pieszych, klucz cache uwzględniający kolor; odbiór otwarty. |
| 10 | Biegacze, psy na smyczy, cele pieszych | OTWARTE. |
| 11 | Rowerzyści i legalny płynny ruch | OTWARTE. |
| 12 | Płynne wjazdy/zjazdy z rond | OTWARTE: potwierdzona niepożądana krzywizna łączników. |
| 13 | Zgaszone światła zaparkowanych aut | KANDYDAT: 6 testów oświetlenia, zabezpieczenia GPU i CPU. |
| 14 | Pełne auto na lawecie, piesi poza dachami | 54 ujęcia i 660 pozycji sprawdzone izolowanie; odbiór produkcyjny otwarty. |
| 15 | Koła, wnętrza, kierunki, tramwaje, lusterka | OTWARTE: przegląd wszystkich modeli i obu lusterek. |
| 16 | Znaki, linie, górki, adresy, reklamy | OTWARTE: pełny audyt. |
| 17 | Zwierzęta, szkoły, służby, pogoda, CPN | OTWARTE: pełny audyt realizmu i reguł. |
| 18 | 100 misji, punkty, nagrody | OTWARTE: aktualnie 15 misji. |
| 19 | Egzamin, 20 tras i place każdej kategorii | OTWARTE: odbiór. |
| 20 | Rejestr obiektów w panelu admina i pełny odbiór | OTWARTE. |

Priorytet P0: płynna jazda i publiczne wdrożenie. Nie dodawać ciężkich modeli do stabilizacji. Nie uznawać jakości GTA za osiągniętą.
Izolowany test kandydata: {"layoutRepairs":32,"buildings":5358,"homeAccesses":5116,"roads":23634,"details":4211,"parkedLightCases":6,"softwareCacheCases":5}

Aktualizacja 07.12.2026: CI 47922477331 wykrył zjazd z jezdni w skręcie na podjazd 2660 (wąska ulica regionalna 5,6 m). Poszerzono istniejący kielich wjazdu z 7,6 do 8,8 m dla ulic regionalnych poniżej 6 m, z zachowaniem wspólnej geometrii wizualnej i fizycznej. 64/64 skręty po zmianie; wszystkie krawędzie podjazdów bez kolizji z budynkami i wodą. Produkcja i pełne CI nadal do potwierdzenia.

Aktualizacja 07.12.2026: CI 47928835940 / job 147011412827: zaliczone testy fizyki, klawiatury, dotyku, czterech rozmiarów ekranu i lusterka 390 px. Desktop 1280 px: niezaliczony test „vehicles ahead are excluded” (test-driving-close-view.mjs:83). Ograniczenie odświeżania lusterek do 250 ms mogło utrzymywać obraz pojazdu po opuszczeniu pola widzenia. Dodano unieważnianie bufora po zmianie zestawu widocznych pojazdów, strony lub koloru; drobny ruch pozostaje ograniczony czasowo. 60 prób izolowanych; ponowny Chromium i publikacja pozostają otwarte. Nie zmieniono asercji przeglądarkowej. Aktualny cel egzaminu: 120 tras w osobnej niepublikowanej gałęzi; minimum dekoracji po korekcie podjazdu: 4210.


### Kontrola publikacji — limit wykonania CI
CI 47931554612: controls PASS, wszystkie 10 środowisk renderowania, 6 widoków podjazdów, 12 scen żywego świata, garaż na 390/1280 px oraz 12 prób zestawów z przyczepą PASS. Scenery przerwany przy decode zdjęcia w chwili osiągnięcia 15-minutowego limitu całego joba; nie jest to zaliczenie ani dowód wadliwego zdjęcia. Wszystkie 19 odrębnych plików WebP użytych przez 32 pytania istnieją w drzewie Git. Podzielono przebiegi na controls, scenery, vehicles, education (równoległe) z limitem 30 minut na job; wszystkie 30 poleceń testowych zachowano. Test zdjęć wymaga ukończonego ładowania oczekiwanego obrazu i dekodowania, raportuje dokładny adres i wymiary przy błędzie. Kod gry, zapis użytkowników i bramki wydania bez zmian. Odbiór nowego CI i publicznego wdrożenia pozostają otwarte.

### 08.12.2026 — wydanie P0
PR #123 scalony do main `18d17d0de0f2e1911a831e3aca8758b304694fc3` po 4/4 workflow PR PASS. Main: 5/6 workflow PASS, ostatnia bramka manifestu początkowo FAIL przed zakończeniem Expo (00:06:02 CET vs 00:07:40 CET). Ponowiony test 47939584635 / 147096532041 zakończył się LIVE PASS 08.12.2026 01:23:25 CET: publiczna strona https://trenerki.com/academy/driving-world.1752dc658322.html, hash źródeł `559e08f214de96764cdcabb34dc1b3014bf57312ed36333114175c358f4c533e`, zgodne HTML, silnik i oba moduły pojazdów. Punkt 01: publiczna zgodność wydania PASS; realny przejazd i pomiar FPS nadal otwarte (punkt 02). Osobna gałąź QA zawiera tylko test publicznej wersji, bez kodu gry i bez nowego wdrożenia. Pomiar Chromium w środowisku CI nie zastępuje testu fizycznego telefonu.

### 08.12.2026 — publiczny przejazd i wydajność
CI [47953489551](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/47953489551), oba joby PASS, wersja 1752dc658322 i sourceHash 559e08f214de96764cdcabb34dc1b3014bf57312ed36333114175c358f4c533e ponownie LIVE PASS. Chromium headless na runnerze Ubuntu: desktop 1280×760 — 42,30 m, 45 km/h, 113 klatek / 8,918 s = 12,67 FPS, p95 106,7 ms; emulacja telefonu 390×760 — 39,88 m, 44 km/h, 159 klatek / 7,089 s = 22,43 FPS, p95 65,1 ms. W obu przypadkach 0 przerw >=250 ms, 0 błędów strony i 0 prób przywrócenia renderu. Oba lusterka mają niezerowe wymiary (nie dowodzi to pełnej jakości obrazu). Test używa syntetycznego hosta konta, ale pobiera publiczne pliki gry; nie dotyka kont graczy. Punkt 01 PASS dla publicznego artefaktu, punkt 02 częściowo: jazda działa, wydajność poniżej roboczego celu 30 FPS, fizyczny telefon/PC nadal niezweryfikowane. Następna diagnostyka: oddzielny przejazd z profilem CPU Chromium, ranking self/inclusive, pomiar bez profilera pozostaje osobno. Żadnych zmian kodu gry ani main w tym kroku. Profil JS nie mierzy bezpośrednio czasu GPU.

### 08.12.2026 — profil CPU i kandydat ograniczający kopie obrazu
CI [47961325152](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/47961325152): oba joby PASS, publiczny hash 559e08f214de96764cdcabb34dc1b3014bf57312ed36333114175c358f4c533e ponownie zgodny. Bez profilera: desktop 14,42 FPS, p95 104,5 ms; emulacja telefonu 22,09 FPS, p95 62,1 ms. Zero zacięć >=250 ms i błędów renderu. Profil: drawImage 28,7%/25,3% czasu próbkowanego; putImageData 6,7%/2,2%; fizyka step 4,4% w obu. Nie jest to bezpośredni pomiar GPU. Kandydat: prezentacja zakończonej klatki w natywnej rozdzielczości bufora zamiast dodatkowego skalowania w Canvas (CSS skaluje do niezmienionego widoku); zmiana rozmiaru ekranu dopiero po ukończeniu renderu. Cache CPU pojazdów: bezpośredni upload do docelowego obrazu zamiast dodatkowej kopii canvas. Próba izolowana: 4/4 identyczne piksele względem main, 2→0 dodatkowych kopii, brak utraty koloru i cache hit. Desktop 1280×760 quality=0: 799929→380000 pikseli docelowego bufora na klatkę. To nie jest pomiar FPS. Pełny CI i porównanie publicznej jazdy pozostają otwarte; nie zmieniono fizyki, mapy, danych graczy ani kursów. Punkt 02 nadal otwarty.


### 08.12.2026 — zgłoszenie użytkownika: niepełne i migające sylwetki
Potwierdzony błąd: odrzucanie widocznych brył na podstawie położenia środka względem płaszczyzny kamery, oraz wybór ścian prostych brył z rzutu środka. Kandydat PR #125: konserwatywny test pełnego AABB względem pięciu płaszczyzn kamery; rzeczywiste ściany od strony obserwatora; dachy/iglice w zakresie widoczności; uporządkowanie kolejki w głębi świata, bez zmiany fizyki i danych. Test geometrii uruchomiony izolowanie przed commitem: 147 840 przypadków, 82 571 brył przecinających kadr, 0 odrzuconych widocznych brył; wśród nich 598 brył ze środkiem za płaszczyzną (14 ludzi, 40 aut, 314 brył budynków i 230 wież). To wynik syntetycznej geometrii, nie pomiar FPS ani potwierdzenie usunięcia wszystkich problemów z zasłanianiem obiektów. Dodano regresję do wymaganego CI scenery wraz z istniejącymi testami stabilności i lawety. Pełny Chromium, publiczne wdrożenie i odbiór na urządzeniach otwarte. Liczba obiektów świata bez zmian.

### 08.12.2026 — bramka wydania i kabina
CI 48014496057: wszystkie 4 pakiety Chromium PASS na abba6aa. CI 48014496104/job 147300234528: końcowy eas_parity_checks FAIL, ReferenceError queueObject w izolowanym teście wyposażenia osiedli, po zmianie nazwy rzeczywistej kolejki renderowania. Dostosowano wstrzyknięcie funkcji w teście bez zmiany asercji; ponowny izolowany test istniejących typów wyposażenia w trzech skalach PASS. Dodatkowo potwierdzono rysowanie sylwetek przednich pasażerów na tylnej szybie w awaryjnym rendererze Canvas oraz duplikację kierowcy na pustym fotelu po prawej. Usunięto te błędne nakładki; zachowano przednie i właściwe boczne szyby oraz fizyczną geometrię kierowców modeli autorskich. 7 nowych prób izolowanych PASS; test wizualny wszystkich modeli, pełne CI i publikacja nadal wymagane. Bez zmian zapisów graczy, mapy i pozostałych kursów.

### 08.12.2026 — awaryjne wydanie P0
PR #125, commit 7940b59: 4/4 workflow PASS; Chromium controls/vehicles/scenery/education i eas_parity_checks PASS. Użytkownik nakazał pilną publikację gotowych napraw. Przeniesiono wszystkie zmiany stabilizacyjne z zakresu 288371c..7940b59 na bazę produkcyjną fd3696a w jednym wydaniu naprawczym, bez prototypu egzaminu oraz bez ingerencji w inne kursy, konta, zapisy i mapę. Wszystkie 19 pozostałych hunks HTML zastosowano bez zmian; konflikt kontekstu pierwszego hunka wyłącznie z kodem egzaminu rozstrzygnięto przez przeniesienie identycznego HUD. Test geometrii i kabin ponownie PASS w izolacji. Wymagane pełne CI na dokładnej wersji bez egzaminu, potem publiczny manifest i faktyczny przejazd. PR #125 pozostaje draftem przyszłej rozbudowy. Pełne P0 otwarte.

### 29.12.2026 — kampania, praca, piesi i egzamin

Ten wpis aktualizuje stan z 7 grudnia. Dotyczy testów symulatora przed wydaniem.

- Punkt 18. Kampania obejmuje 100 misji, 20 rozdziałów i oddzielny postęp dla 16 kategorii. Misja o numerze N wymaga przynajmniej N km aktywnej jazdy. Po wykonaniu etapów poprawna odpowiedź daje N punktów, błędna odejmuje jeden. Pauza, jazda inną kategorią i pościg nie doliczają drogi do wstrzymanego zadania. Testy obejmują wznowienie, stare zapisy i blokadę powtórnej nagrody.
- Trasy. Dla misji 1–5 sprawdzono 80 planów z wymaganymi zdarzeniami. Dla misji 6–100 test w czterech grupach kategorii wyznaczył 5688 odcinków GPS i sprawdził 4704 czynności, w tym 1600 dojść pieszych. Dystans odtwarzano z trasy, bez ręcznego przejazdu każdego kilometra.
- Punkty 08–10. Lokalny rejestr łączy przechodniów z miejscem zamieszkania i porą dnia. W spotkaniach przy awarii gracz pobiera właściwy przedmiot i wraca do kierowcy. W mieście działają zlecenia pięciu firm przy istniejących obiektach, po trzy dostawy na inwestycję. Rozliczenia działają tylko w grze. To lokalna symulacja, nie wspólna gospodarka serwerowa.
- Punkt 19. Sprawdzono 120 tras i 16 kategorii. Poprawiono czas jazdy na trasie, dobór kolejnej trasy, rozpoznawanie obu stron pojazdu oraz schematy jednośladów. Egzamin ma charakter treningowy.
- Testy interfejsu wykonano w Chromium z klawiaturą i emulacją dotyku. Odbiór na fizycznym telefonie, długotrwała wydajność oraz publiczny manifest wymagają odrębnej weryfikacji.
