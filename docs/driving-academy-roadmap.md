# TRENERKI Driving Academy — checklista rozbudowy

Stan: 2026-12-01. Jedna autorska mapa 100 × 100 km, czas i odległość w skali 1:1. Zmiany muszą przejść testy scripts/test-driving-world.mjs i produkcyjne kontrole Expo. Punkty treningowe nie są automatycznie punktami nagród.

## Wykonane / pokryte testami
- [x] 10 000 km², spójna sieć dróg, lasy, jeziora, 12 miejscowości, 22 stacje paliw i 12 rond.
- [x] Zegar urządzenia i przybliżone sezonowe oświetlenie; ruch lokalny także w czasie postoju gracza.
- [x] Rowerzyści, piesi, pojazdy o zróżnicowanym zachowaniu; wyprzedzanie i kontrola odstępu od rowerzysty (model podstawowy).
- [x] 24 linie autobusowe, 120 przystanków, 12 tras tramwajowych, 84 przecięcia z drogami (model podstawowy; nie symulacja całej sieci naraz).
- [x] 2026-12-01: rozróżnienie pierwszeństwa na skrzyżowaniach równorzędnych i oznakowanych, STOP od A-7, wykrywanie zablokowanego wylotu, hamowanie NPC bez nadpisania ograniczenia przez wyprzedzanie. Testy silnika i symulowanego interfejsu przeszły. Commit silnika 1cbd1173580f019eb33435bbfda0b5fc477eba1b; testy 14b6e6f07339d93aa520ac846bf26f374cf929a8. Podstawa: art. 25 PoRD, https://eli.gov.pl/api/acts/DU/2024/1251/text.html (sprawdzać nowelizacje).

- [x] 2026-12-01: model odstępu między zderzakami, dynamiczne ograniczenie prędkości NPC zależne od odstępu czasowego i hamowania, osobne pasy A/S i poprzednik na kolejnym prostym odcinku. Ostrzeżenie i jednorazowa wewnętrzna kara po 2 s utrzymywania zbyt małego odstępu na A/S, z wyjątkiem aktywnego wyprzedzania. Podstawa art. 19 ust. 2 pkt 3 i ust. 3a: https://eli.gov.pl/api/acts/DU/2024/1251/text.html. Testy regresji: 50 m przy 100 km/h, 60 m przy 120 km/h, osobny pas, kolejny odcinek, zmiana poprzednika, początek hamowania NPC. Model uproszczony, nie ocena prawna realnego zdarzenia.

- [x] 2026-12-01: wybór połączonego wylotu na podstawie zamiaru skrętu, pierwszeństwo przy skręcie w lewo (przeciwny kierunek na wprost/w prawo; uwzględnienie znaków i świateł), ostrzeżenie gracza przed skrętem, ocena przy rzeczywistej zmianie drogi, kierunkowskazy NPC i ograniczenie prędkości przed skrętem. Usunięto utratę reszty drogi przy zmianie odcinka. Testy regresji: przeciwne skręty w lewo, jazda na wprost, skręt w prawo, odległy pojazd i hamowanie NPC. Podstawa: art. 25 ust. 1 PoRD, https://eli.gov.pl/api/acts/DU/2024/1251/text.html. Nadal brak płynnych krzywych toru skrętu i pełnej oceny konfliktów; nie oznaczać jako ukończone.

- [x] 2026-12-01: płynne łączniki pasów dla typowych skrętów w lewo i w prawo NPC, próbkowane według długości łuku; płynny kierunek grafiki, reflektorów i kolizji, zachowana nadwyżka przebytej drogi oraz ochrona zajętego skrzyżowania. Testy końców krzywej, stycznych, skoku pozycji, rzeczywistego skrętu NPC i zajętego węzła. Nadal do sprawdzenia pełne scenariusze korków, ronda, zawracanie i wielopojazdowe konflikty.

- [x] 2026-12-01: mechanizm uprzejmego, sekwencyjnego ruszania NPC przy całkowicie zatrzymanym ruchu na skrzyżowaniu równorzędnym; stabilna rezerwacja przejazdu, blokada przy zajętym wylocie, ruchu nadjeżdżającym i obecności gracza na wlocie. Nie jest to nowa reguła pierwszeństwa ani kara gracza. Test czterech pojazdów, kolejności ruszania i opróżnienia skrzyżowania. Art. 25 PoRD: https://eli.gov.pl/api/acts/DU/1997/602/text.html.

- [x] 2026-12-01: ronda A-7/C-12 — wykrywanie pierwszeństwa na poprzednich krótkich odcinkach okręgu, odstęp mierzony po łuku, prędkość NPC na rondzie, wybór połączonego wylotu i dalszy obieg przy zablokowanym zjeździe. Testy pierwszeństwa, zajętego wlotu, przejazdu mimo oczekującego samochodu i wyboru wylotu. Podstawa § 36 ust. 2 rozporządzenia o znakach: https://eli.gov.pl/api/acts/DU/2019/454/text.html. Model podstawowy — pozostają pełne testy zjazdów, trajektorii i kolizji mieszanych.

- [x] 2026-12-01: powrót NPC po wyprzedzeniu wymaga wolnego pasa docelowego; kontrola odstępu między zderzakami i przewidywanego zbliżenia z przodu i tyłu, zachowanie kierunkowskazu i wstrzymanie ruchu poprzecznego przy zajętym pasie. Regresja: 8 nowych asercji, pełny zestaw 612 asercji silnika i symulowanego interfejsu w środowisku JS z zastępczym odczytem plików i assert; rzeczywisty Node/Expo do potwierdzenia w CI. Pozostają wyprzedzanie przy końcu odcinka, widoczność i nagłe pojazdy z przeciwka.

- [x] 2026-12-01: przed rozpoczęciem wyprzedzania gracz i NPC sprawdzają kierunkowskazy pojazdu z przodu oraz pojazd z tyłu, który rozpoczął lub sygnalizuje wyprzedzanie; odległość oceny zależy od prędkości zbliżania. Gracz dostaje konkretne ostrzeżenie. Parametry odległości są przybliżeniem szkoleniowym, nie przepisem. Art. 24 ust. 1 PoRD: https://eli.gov.pl/api/acts/DU/2024/1251/text.html. Regresja: 12 nowych asercji, 624 łącznie w środowisku JS z zastępczymi fs/assert; obejmuje symulowany interfejs i rzeczywiste kroki NPC. Node/Expo do potwierdzenia przez CI. Nadal do zrobienia pełna widoczność na łukach, wzniesienia i ocena czasu zakończenia manewru.

- [x] 2026-12-01: przewidywanie całego okna wyprzedzania na zwykłej drodze dwukierunkowej — względna prędkość, długości pojazdów, zapas powrotu, czas manewru i prędkość pojazdu z przeciwka; zachowawcza granica widoczności na końcu aktualnego odcinka. Gracz dostaje ostrzeżenie przed zmianą pasa, NPC nie rozpoczyna ryzykownego manewru. Model nie symuluje jeszcze wzniesień ani przeszkód terenowych, a odległości są parametrami szkoleniowymi, nie ustawowymi. Art. 24 ust. 1 pkt 1 PoRD: https://eli.gov.pl/api/acts/DU/2024/1251/text.html. Regresja: 9 nowych asercji, 633 łącznie (silnik i symulowany interfejs, JS z zastępczym assert/odczytem plików). Node/Expo do potwierdzenia przez CI.

- [x] 2026-12-01: pojazd z przeciwka pojawiający się po rozpoczęciu wyprzedzania — ocena czasu zbliżenia i zmiany pasa, przerwanie manewru NPC, kierunkowskaz w prawo, kontrola wolnego pasa i hamowanie przy jego zajęciu. Priorytetowy komunikat HUD i anulowanie manewru gracza po powrocie na prawy pas. Parametry szkoleniowe, bez nowych kar. Regresja: 16 nowych asercji, 649 łącznie (JS, zastępczy assert/odczyt plików, symulowany interfejs). Node/Expo do potwierdzenia w CI. Art. 24 ust. 1–2 PoRD: https://eli.gov.pl/api/acts/DU/2024/1251/text.html. Pozostaje widoczność między odcinkami, wzniesienia i złożone konflikty.

## Następne zadania (kolejność priorytetów)
- [ ] Skrzyżowania: rozszerzenie modelu rozwiązywania zakleszczeń na inne typy węzłów, dłuższe kolejki i ruch mieszany z graczem; dalsze testy łączników na rondach, przy zawracaniu, z autobusami i ruchem z kilku stron.
- [ ] Kolejki: dalsze testy zatłoczonych dróg, reakcja na nagłe włączenie się pojazdu do pasa, ruch poza zasięgiem i rozładowywanie korków.
- [ ] Wyprzedzanie: widoczność w zakrętach i na wzniesieniach, bezpieczny powrót na pas, ciągłe linie, zakazy i wyjątki, reakcja na nieprzewidywalny ruch.
- [ ] Rowerzyści: przejazdy rowerowe, drogi rowerowe, skręt przez drogę dla rowerów, przepisy i oznakowanie.
- [ ] Piesi: różne tempo i zachowania, osoby starsze, dzieci, wchodzący na przejście, omijanie pojazdu zatrzymanego przed przejściem.
- [ ] Autobusy/tramwaje: stabilna ciągłość tras po oddaleniu gracza, synchronizacja, bezpieczne włączenie do ruchu, konflikty na skrzyżowaniach, pasażerowie, przystanki.
- [ ] Nowe odcinki i sytuacje: przejazdy kolejowe, roboty, awarie, zdarzenia drogowe, pojazdy uprzywilejowane, pogoda i widoczność.
- [ ] Katalog oznakowania: inwentaryzacja brakujących polskich znaków; wdrażanie w prawdziwym kontekście i min. 10 odrębnych miejsc na typ. Uzupełniać poziome oznakowanie i sygnalizację.
- [ ] Pełne testy przeglądarkowe na telefonie i PC, wydajność, kontrola widoczności znaków i HUD.
- [ ] Weryfikacja z aktualnym ELI/ISAP przed każdą zmianą reguł; punkty za naruszenia to wyłącznie wewnętrzne punkty szkoleniowe.

Nie zmieniać cen, kursów, płatności, RLS ani mechanizmu nagród. Nie przywracać selektora tras ani map zewnętrznych. Zachować bak 50 l, rezerwę 60 km, tankowanie −10 pkt, zapis konta i jednorazową premię za udostępnienie. Po każdym przebiegu dopisać rzeczywiście wykonane pozycje i wyniki testów; nie oznaczać całej funkcji jako ukończonej po teście wycinka.
