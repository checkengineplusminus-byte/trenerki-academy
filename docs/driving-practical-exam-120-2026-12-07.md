# TRENERKI — praktyczny egzamin na prawo jazdy
Status: DRAFT, niepublikowany. 07.12.2026. Osobna gałąź; awaria P0 ma pierwszeństwo.
## Zakres zatwierdzony przez Adriana
- Przycisk EGZAMIN; start na placu właściwym dla wybranej kategorii; dwie losowane czynności obsługowe na obrazie, polecenia po polsku; przygotowanie do jazdy; plac; miasto; arkusz błędów.
- 120 stałych, oryginalnych tras, nie oficjalne trasy WORD. 16 kategorii: AM/A1/A2/A/B1/B/B+E/T po 8, pozostałe C1/C1+E/C/C+E/D1/D1+E/D/D+E po 7.
- Trasy zapisane w pliku driving-practical-routes.js, identyfikatory OW-001…OW-120, rewizja geometrii 8. Wszystkie zaczynają się i kończą przy właściwym placu w Owidzu. Sprawdzono unikatowość kierunkowych sekwencji, dostępność dla pojazdu, spójność grafu, przejścia dla pieszych, ronda, skręty w obu kierunkach, sygnalizację i stop. Nie są jeszcze potwierdzone pełnym przejazdem kierowcy.
- Minimalny czas ruchu drogowego według zał. 1 tabeli 7 rozporządzenia: AM 10 min; A1/A2/A/B+E/T 25 min; B1/B 40 min; C1/C1+E/C/C+E/D1/D1+E/D/D+E 45 min. Zegar ścienny monotoniczny, nie czas symulacji; ukryta karta, drogi placu i oczekiwanie po zakończeniu trasy nie naliczają czasu. Zbyt krótki przejazd nie daje zaliczenia. Część techniczna maks. 5 min. Przepisy przewidują wyjątki; w prototypie nie stosujemy skrócenia czasu.
- Podstawa: https://eli.gov.pl/api/acts/DU/2023/2659/text.html ; akt zmieniający https://eli.gov.pl/eli/DU/2025/696/ogl . Tabele 1–3, 6–7 i 9 wymagają pełnej weryfikacji wraz z aktualnymi zmianami przed wydaniem.
## Co jest w kodzie
- Rdzeń etapów, losowanie, geometryczne strefy dotykowe, limit czasu, blokady kolejności, przypisane zadania placu, sekwencyjne pokonywanie odcinków, polecenia głosowe, rejestr błędów i stan do weryfikacji.
- Testowa integracja w driving-world.html?examBeta=1; moduły są ładowane dopiero po rozpoczęciu egzaminu. Egzamin ma odizolowany stan, nie zastępuje zapisu konta ani nie przyznaje punktów zwykłej jazdy.
- Autorskie diagramy techniczne są zastępcze, nie fotorealistyczne zdjęcia. Mają kalibrowane obszary dotyku. Nie są końcowym materiałem edukacyjnym. Dalsza praca: obrazy z ChatGPT bez twarzy, osobne modele pojazdów, przyrządy i poprawne funkcje zależne od wyposażenia, pełna obsługa dostępności.
## Warunki ukończenia i dopuszczenia
- [x] 120 zapisanych kierunkowych tras na grafie; walidacja wszystkich kategorii.
- [x] Rdzeń i testowe GUI; zegar, dwa pytania, przygotowanie, plac i faza jazdy.
- [ ] Pełny test przeglądarkowy i fizyczne przejazdy wszystkich 120 tras, z rzeczywistymi czasami. Sprawdzić legalność skrętów również dla naczep, faktyczne zdarzenia przy przejściach, miejsca parkowania i zawracania oraz wszystkie wymagane manewry drogowe. Uzupełnić brakujące odcinki / zadania.
- [ ] Dokładne kryteria placu wg kategorii, losowanie zestawów ciężkich, sprzęganie/rozprzęganie, obsługa podpórki motocykla, linie/pachołki, pełne sprawdzenie lusterek, prędkości i hamowania, obsługa fotela/pasów, popełnione błędy i zasady powtórzeń/niebezpiecznych zachowań. Obecne waypointy i deklaratywne przygotowanie NIE wystarczają.
- [ ] Fotorealistyczne obrazy elementów wszystkich 16 kategorii; 5 rund testów, w tym poprawność stref. Bez widocznych ludzkich twarzy.
- [ ] Serwerowa walidacja wyników; konto i trwała lista zdanych kategorii, autorska karta kierowcy TRENERKI (wyraźny napis: dokument wirtualny, nie jest dokumentem państwowym i nie uprawnia do jazdy). Brak wydawania w prototypie. Nie przechowywać wrażliwych dokumentów/zdjęć twarzy.
- [ ] Ochrona dotychczasowego postępu, przerwanie/odtworzenie egzaminu i zapis wyników; brak cofania/teleportacji podczas prób.
- [ ] Pomiar wydajności, 10 środowisk, 64 scenariusze przeciwbłędowe; test realnej strony po scaleniu P0, wersjonowanie nowych zasobów i manifest, pełna bramka produkcyjna. Dopiero wtedy publikacja.
