# Polski Fiat 126p — odbiór modelu, 2026-12-06

**Status: W TRAKCIE, NIE PUBLIKOWAĆ.** PR #119, nie przechodzić do następnego modelu. Wersja: wczesny 650 z 1977 r. z chromowanymi zderzakami. 0/50 modeli w pełni odebranych w nowej kolejce; nie należy tego mylić z trzema istniejącymi autorskimi siatkami w main.

## Źródła i zakres
- https://commons.wikimedia.org/wiki/Category:Polski_Fiat_126p_(1973_-_1978) — zdjęcia wersji chromowanej, rozróżnienie 600 i 650.
- https://classicmoto.rs/auto/fiat-126-1977-9LVC4p.html — tylne 3/4, proporcje, światła i wloty, samochód po renowacji.
- https://auta5p.eu/srazy/hradec_2004/fiat_01.php — przednie 3/4 i bok, egzemplarz z modyfikacjami.
- https://sprzedajemy.pl/fiat-126p-77-rok-600-eksport-biernatow-4-6bea9f-nr72335341 — bok i wnętrze pokrewnej wersji 600, nie dowód wyposażenia 650.
- https://magazynauto.pl/wiadomosci/polski-fiat-126p-650-badanie-drogowe-motoru-z-1979-roku%2Caid%2C1861 — wymiary 3,054 × 1,377 × 1,335 m, rozstaw osi 1,840 m, rozstaw kół 1,142/1,203 m. Wysokość z pełnym obciążeniem według tego źródła; dane kontrolne gry.
- Powierzchnie nadwozia, krzywizny, detale i ich położenie są autorskimi przybliżeniami, nie pomiarami CAD fabryki. Zdjęcia nie są kopiowane jako tekstury.

## Zmiany w tej iteracji
- 6b98c92: dołączono gałąź Fiat do istniejącego workflow laboratoryjnego WebGL. Wcześniej wzorzec gałęzi nie obejmował PR #119.
- 92df4dc: większe obramowania lamp, rzeczywiste próbki szwów drzwi/maski, boczne wloty i korek, zachowana szerokość.
- 7b4478e: wloty pokrywy silnika dopasowane do rzeczywistej powierzchni, wycieraczki ponad szybą, dodatkowe detale tylnej ściany.
- 54f65d9: [diagnostyka sześciu ujęć CPU](driving-126p-cpu-review-2026-12-06.svg) z aktualnych wierzchołków. To nie zrzut z gry ani WebGL. Obejrzane sześć rzutów; nadwozie nadal zbyt kanciaste, przednia ściana i dach wymagają poprawy, a szyby są nieprzezroczyste.

## Checklista
- [x] Zgodność danych wymiarowych i identyfikacja wersji; zebrano źródła referencyjne.
- [ ] Ostateczny odbiór bryły względem zdjęć obu boków, przodu, tyłu, 3/4 i wnętrza.
- [ ] Ostateczny odbiór detali, krzywizn, lamp, wnętrza, emblematów, szyb.
- [ ] Indywidualne rejestracje PRL: WAR1267 jest TYLKO tymczasowym wzorcem, nie unikalnym numerem floty.
- [x] Bezpośredni test skryptowy: aktualna siatka high 10442 i low 5994 trójkątów; wymiary obu 3,054 × 1,377 × 1,335 m (tolerancja zmiennoprzecinkowa), skończone wierzchołki.
- [x] Bezpośredni test integracji danych silnika: 50 pojazdów w R.vehicles, trzy autorskie modele, brak rozbieżności porównanych parametrów 126p, 0–100 km/h 50,975 s (kalibracja), po 100 km 13,9 l z 21 l; punkty styku kół zgodne z rozstawem osi i kół. Test fizyki nie zastępuje jazdy.
- [ ] Pięć lakierów: dopiero po odbiorze geometrii. Brak zapisu wyboru.
- [ ] Zrzuty GPU desktop/mobile, garaż/jazda/oba lusterka i laweta: workflow [47666717847](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/47666717847) w toku w chwili zapisu. Nie uznawać zielonego CI za odbiór wizualny.
- [ ] Wydajność, zapis, punkty, mapa, testy regresji, Expo i manifest publiczny. Bez publikacji, publiczne URL niezweryfikowane. PR #117 nadal osobno, nie nadpisywać jego zmian.

## Następna iteracja
Pobrać artefakty z laboratorium WebGL z aktualnym kodem, sprawdzić obrazy, wykonać dalsze profilowanie krzywizn i dopracowanie frontu/tyłu, zaprojektować widoczność wnętrza i numery instancji. Nie scalać i nie rozpoczynać kolejnego pojazdu przed pełnym odbiorem. Nie nazywać kolorów fabrycznymi bez potwierdzenia.


## Iteracja 17:28–, 6 grudnia 2026 — odbiór zrzutów WebGL i poprawa ST
- Pobrano i obejrzano rzeczywisty atlas WebGL pięciu ujęć, garaż mobile oraz widok jazdy desktop z [artefaktu 15994233648](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/47666717847/artifacts/15994233648), rewizja 7b4478e. Atlas jest ten sam w obu rozdzielczościach, więc nie jest niezależnym dowodem obu urządzeń. Garaż/jazda mają osobne zrzuty. W atlasie samochód jest rozpoznawalny, ale zbyt kanciasty, z płaskim zderzakiem, małymi reflektorami i ostrymi narożnikami szyb; wnętrze wciąż niewidoczne. Na zrzucie jazdy HUD sygnalizuje zatrzymanie z powodu wydajności. Nie zaliczono jazdy ani lusterek (w kadrze brak badanego auta w obu lusterkach).
- Uściślenie wariantu: ST drugiej serii po lipcu 1977 r. z silnikiem 650 i chromowanymi zderzakami. Źródło https://rezerwa126p.pl/?page_id=22590 (romb emblematu, zmiana pokrywy silnika, charakterystyczne koła i wyposażenie), https://www.francolembo.com/en/car/fiat-126-1977-adriatic-blue-650-cc/ (pomocnicza referencja włoskiego 650, nie tożsamy egzemplarz), https://otoklasyki.pl/fiat-126p-1977-64858ef8d59f2 (kształt szyb i boczne przetłoczenia). Geometria detali to przybliżenie.
- Commit 3596db8: wyprofilowane chromowane zderzaki z bocznymi powrotami zamiast płaskich belek, bez czarnej listwy; większe zaokrąglone ramki reflektorów, zaokrąglone obramowanie szyb przedniej i tylnej z jasnym klinem, romboidalny emblemat ST II, przednia szczelina maski, subtelne malowane przetłoczenie zamiast długiej chromowanej listwy.
- Bezpośredni test wykonania JS w obu LOD po zmianach: 11122 / 6674 trójkątów, 0 nieskończonych współrzędnych, obwiednia 3,054 × 1,377 × 1,335 m, minimalne z praktycznie 0. Nie jest to nowy test graficzny.
- Poprzedni CI: kursy i premium zakończone sukcesem; [browser 47666970422](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/47666970422) nie przeszedł testu sterowania dotykowego w scripts/test-driving-browser.mjs:197 (stan accident:quiz, dystans 13,287 m, signed side -0,922 m). Nie ustalono przyczyny, nie osłabiano testu. [Nowy browser CI](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/47673372588) rozpoczęty.
- PR 117 pozostaje otwarty; nie scalano żadnego PR. 0/50 odebranych, 0/50 opublikowanych w tej kolejce. Pięć kolorów nadal odłożone do odbioru geometrii. Następne: render najnowszej rewizji, wnętrze/szyby, indywidualne tablice, testy wydajności oraz faktycznej jazdy, usunięcie blokera CI.

## Korekta sylwetki na podstawie czterech referencji właściciela — 6 grudnia
- 6f9898b: przebudowano górną linię nadwozia, dolne progi, maskę, pokrywę silnika, stacje kabiny i dwie ciągłe zaokrąglone szyby boczne z każdej strony. Kąt przedniego słupka względem poziomu zmniejszono z około 54,1° do 47,3°, tylnego z 48,4° do 40,7°. Wysokość dolnej krawędzi bocznych szyb podniesiono z około 0,76 m do 0,83 m; wysokość korony dachu pozostaje 1,335 m. Są to oszacowane współrzędne artystyczne, nie pomiary fabryczne. Referencje właściciela przedstawiają późniejszą stylistykę 650 E (czarne zderzaki); wykorzystano je do proporcji, zachowano dotychczasową wersję ST z chromowanymi zderzakami.
- Bezpośrednie wykonanie aktualnego kodu JS: high 11706, low 6922 trójkąty; obie obwiednie 3,054 × 1,377 × 1,335 m, wszystkie współrzędne skończone; nie zmieniono specyfikacji osi ani parametrów fizyki. Odbiór proporcji nadal otwarty.
- [Porównanie rzeczywistych wierzchołków przed/po w trzech identycznych ujęciach](driving-126p-profile-review-2026-12-06.svg) — CPU, nie zrzut WebGL ani produkcji. Czerwony lakier wyłącznie na potrzeby diagnostyki. Nie jest to gotowy zestaw pięciu wariantów.
- [CI przeglądarkowe rewizji geometrii](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/47677385176) uruchomione. Nadal bez scalenia i bez publicznego wdrożenia; pozostają weryfikacja wizualna GPU, wnętrze, indywidualne tablice, pięć kolorów, jazda i wydajność. Nie przechodzić do kolejnego modelu.
