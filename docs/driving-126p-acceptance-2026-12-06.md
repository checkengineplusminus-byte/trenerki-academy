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
