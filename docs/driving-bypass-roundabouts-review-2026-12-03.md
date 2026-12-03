# Ronda na wjazdach do miast

Poprawka publicznej mapy z 3 grudnia 2026 obejmuje zgłoszone skrzyżowanie Obwodnicy Owidza 701 przy km 5,9 i 47 podobnych wjazdów do miast. Trzydzieści sześć miejsc ma sześć ramion, a dwanaście ma pięć ramion. Cała mapa zawiera teraz 72 ronda.

Przyjęto jednopasową jezdnię o szerokości 7,2 m i promieniu osi 30 m. Wyspę otacza pierścień o szerokości 2,4 m. Na dojazdach są wyspy dzielące, A-7 i C-12. Odstępy do istniejących wyjazdów z posesji zostały zachowane, a ich połączenia z ulicą pozostają prostopadłe. Rozwiązanie odnosi się do elementów rond opisanych w wytycznych Ministerstwa Infrastruktury. [WR-D-31-3](https://www.gov.pl/web/infrastruktura/wrd-30-skrzyzowania-i-wezly)

Geometria ma rewizję 7. Identyfikatory dotychczasowych dróg są zachowane. Migracja jest składana z poprzednimi zmianami miast i ulicy Rzemieślniczej. Zachowuje paliwo, saldo, dystans, zadania i obsługiwane wraki. Zaktualizowano przebieg linii autobusowych, odcinki dróg rowerowych, cele GPS i miejsca postojowe przy przebudowanych odcinkach.

Wykonane kontrole obejmują następujące próby.

- `test-driving-bypass-roundabouts.mjs` sprawdza 48 nowych rond, 276 ramion i tras GPS, 44 016 kroków pełnych okrążeń, 64 zapisane stany z rewizji 5 i 6, 128 łuków wjazdowych i 14 400 kroków pojazdów długich lub z przyczepą.
- `test-driving-bypass-roundabouts-browser.mjs` otwiera rzeczywistą stronę i wczytuje zapis sprzed przebudowy. Dziesięć rozmiarów ekranu obejmuje dotyk, klawiaturę, dzień, noc, widok 2.5D, ruch samochodu i ciszę lektora podczas swobodnej jazdy. To emulacja Chromium. Zrzuty telefonu i komputera obejrzano pod kątem położenia wyspy, nawierzchni i znaków.
- `test-driving-settlements.mjs` zalicza wszystkie 348 wjazdów i 348 zjazdów sterowaniem gracza, testy pierwszeństwa, przejazdów drogowych i 64 scenariusze brzegowe. Przegląd sieci jest automatycznym próbkowaniem geometrii i fizyki.
- `test-driving-world.mjs` zalicza pełny istniejący zestaw, w tym oznakowanie, kierunki ruchu, płynność przejazdów, zapis, misje, autobusy i wszystkie 72 ronda.
- Testy posesji, życia miasta, lawety, garażu i skrzyżowania przy Rzemieślniczej zaliczyły regresję. Pozostają 72 linie autobusowe, 60 tras rowerowych i 5124 dostępne posesje.

Przegląd jednego wykonawcy objął pięć perspektyw. Kursant otrzymuje czytelny obwód ronda. Kierowca długiego pojazdu ma sprawdzony przejazd i pierścień przy wyspie. Ruch drogowy korzysta z poprawionych tras i pierwszeństwa. Nawigacja prowadzi po legalnym obwodzie. Kontrola danych obejmuje migrację oraz zachowanie postępu. Sylwetki w podglądach gry mają dotychczasowy uproszczony wygląd bez rysów twarzy.
