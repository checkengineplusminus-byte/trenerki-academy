# Driving Academy — rejestr świata (2026-12-07)

Rejestr jest danymi autorskiej mapy 100 × 100 km, a nie telemetrią wspólnego serwera.
Snapshot 3b645cd4fe9a80dd92170310762371e41f61fdb5: 53 904 rekordów, status complete, zgodność z eksportem silnika. Poprzedni snapshot zachowany.
- 5 359 budynków, wszystkie mają unikatowy dotychczasowy numer, nazwę ulicy/drogi i ID odcinka. Miejscowość jest opcjonalna na terenach niezabudowanych. Numer jest stabilnym globalnym numerem budynku, nie jeszcze nową numeracją parzystą/nieparzystą w obrębie ulic.
- Dokładnie 10 kościołów i 10 cmentarzy. Dwa parcele w Zaciszu oraz Kamiennych Łąkach zachowały geometrię drogową i ID; przeznaczone na domy kultury, biblioteki i świetlice.
- 23 634 odcinki dróg, 15 420 znaków, 74 ronda, 864 przystanki, 22 CPN, 56 mostów/wiaduktów, 16 placów manewrowych.
- 1 477 ewidencjonowanych pojazdów i maszyn: 824 parkingowe, 160 szkoleniowych, 323 rolnicze, 72 autobusy liniowe, 24 tramwaje, 12 szkolnych, 12 śmieciarek, 50 transportowych. Trasy autobusowe/tramwajowe nie są dodawane drugi raz do liczby pojazdów. Pozycje odniesienia, nie aktualna telemetria.
- 706 obszarów lasów (mogą się nakładać, to nie licznik pojedynczych drzew), 3 jeziora, 12 miast, 12 wsi, 12 przysiółków i dalsza infrastruktura.

Admin: /admin?section=drive-world. Wybór kompletnego snapshotu, liczby kategorii, wyszukiwanie i podgląd obiektów. Odczyt tylko dla właściciela (istniejący mechanizm ta_drive_private.is_owner). Anon bez uprawnień, zalogowany bez autoryzacji zwrócił 0 rekordów. Widok agregacji używa security_invoker. Zapis tylko po stronie zaufanego operatora.

Reguła wydania: worldRegistry() wylicza katalog z konkretnego commitu; przed publikacją nowych wersji mapy należy wygenerować nowy snapshot i porównać kompletność/unikatowość ID, adresy i liczbę obiektów. Snapshoty starszych wersji pozostają nienaruszone. Testy skryptowe w scripts/test-driving-world.mjs.

Ograniczenia: zmienny ruch lokalny, służby zdarzeniowe, proceduralne piesze/zwierzęta i pojedyncze drzewa nie są jeszcze w pełnej ewidencji indywidualnych, trwałych encji. Zwykły ruch nadal używa lokalnego generatora poza widokiem kamery. Nie przedstawiać go jako skończonego, autorytatywnego multiplayera. Następny etap wymaga skończonej floty, utrzymania jej pozycji i tras niezależnie od kamery, trwałych checkpointów oraz serwera strefowego. Dane graczy pozostają prywatne. Nie zmieniono punktów, kont ani płatności.
