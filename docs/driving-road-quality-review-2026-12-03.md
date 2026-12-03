# Driving Academy — poprawki widoku i warunków drogowych, 03.12.2026

## Wdrożone zachowanie

- Wspólne przycinanie geometrii asfaltu i oznakowania w przestrzeni świata przed rzutowaniem perspektywicznym. Usunięto niezależne ograniczanie głębokości wierzchołków, które deformowało długą drogę inaczej niż krótkie linie. Kamera zachowuje widoczną nawierzchnię pod autem w pięciu rozmiarach ekranu.
- Dwa niezależne boczne lusterka: pozycja przy właściwym boku, kierunek odchylony na zewnątrz, własny stożek widzenia i pojedyncze odbicie obrazu. Widać pojazd jadący obok, bez kopiowania go do przeciwnego lusterka. Bok auta stanowi punkt odniesienia.
- Domy z dachami dwuspadowymi zamiast prostych brył w otoczeniu, okna ze szprosami i parapetami, drzwi, cokoły, rynny, kominy na połaci. Bliska nawierzchnia ma stabilne kruszywo; pola i trawniki otrzymały detale roślinności o stałych współrzędnych i pamięć podręczną.
- 48 miejsc z ubytkami/koleinami: 36 dziur oraz 12 dłuższych odcinków kolein. Kontakt dziury jest liczony po drodze każdego koła między krokami fizyki. Wpływ zależy od prędkości i głębokości; jedno przejechanie kołem nie nalicza wielu uderzeń. Koleiny poruszają zawieszeniem i lekko kierunkiem jazdy. Uszkodzenie koła ogranicza prędkość do 25 km/h; zatrzymany kierowca może użyć serwisu kół na stacji. Awaria jest zachowana w zapisie.
- 24 sceny robót: 8 na poboczu, 8 frezowań i 8 wykopów. Pachołki, pracownicy, maszyny, A-14, tymczasowe 30 km/h i jego odwołanie. W 16 zwężeniach sygnalizacja wahadłowa z okresem obustronnego czerwonego i sprawdzeniem zajętości. Autobusy i ciężarówki usługowe również respektują zwężenie. Linie zatrzymania stoją poza odcinkiem powrotu na własny pas; GPS prowadzi po tymczasowym torze. Legalny tor przy robotach nie uruchamia kary za jazdę przeciwnym pasem lub białe oznaczenia zakryte organizacją tymczasową.

## Wykonane testy

| Zakres | Wynik i granice |
|---|---|
| Ciągły przejazd fizyki całej sieci kat. B | 37 170 skierowanych odcinków, 10 047 504 kroków, 8419,960 km; bez ruchu, aby izolować ciągłość drogi. Dodatkowo 24 pełne okrążenia rond, 384 sektory, 12 060 kroków. |
| Próbki z aktywnym ruchem na każdej drodze | 37 554 kierunki, 112 662 pozycje, 450 648 kroków i 467 532 próbki aktorów. To krótkie próby w trzech miejscach, nie ciągły przejazd całej mapy z pełnym ruchem. Jedna próba rozpoczęła się przy pieszym na wyjeździe ul. Warsztatowej i uruchomiła obsługę pierwszej pomocy. |
| Rzeczywiste sterowanie na skrzyżowaniach | 160 skrętów; 312 wyjazdów z posesji/stacji i 619 podejść z ruchem poprzecznym; 72 wjazdy i 72 zjazdy z rond; 40 włączeń do głównych jezdni oraz 48 wyjazdów z łącznic. |
| Ruch wahadłowy | 32 przejazdy przez wszystkie 16 zwężeń, 18 zatrzymań, 5947 kroków i zero kolizji. Test odtworzył blokowanie wyjazdu przez kolejkę; odsunięto zatrzymanie poza cały odcinek powrotu. |
| Geometria i fizyka | 3900 projekcji kamery, 64 kierunki lusterek, 6912 próbek faz robót; wolny/szybki przejazd przez dziurę, ominięcie, kontakt kolejnych kół, bujanie, uszkodzenie, serwis i zachowanie zapisu. |
| Prawdziwy Canvas w Chromium | Niezależne samochody z lewej i prawej w lusterkach przy 390 i 1280 px, zmiana koloru aktora na żywo, odrzucenie aut z przodu, izolacja menu i brak skoku czasu po zablokowanej klatce. Faktyczne odświeżenie strony zachowuje awarię; przycisk serwisu usuwa ją i naprawa pozostaje zapisana po kolejnym odświeżeniu. |
| 10 środowisk renderowania | Pięć układów 390×760, 1280×760, 852×330, 390×500, 1920×1080; każdy dzień/noc. Miasto, las/koleiny, roboty, dziury i domy. Zrzuty przejrzano osobno. Mediana 16,7 ms dla 16 klatek w tych statycznych próbach, nie pomiar na fizycznym telefonie. |
| Regresja | Pełny test silnika i symulowanego interfejsu; pakowanie niezmiennych adresów wydania; misje; ostatnio minięte znaki; iframe 390×300, 390×700, 852×330 i 1280×720; rzeczywista klawiatura i dotyk w przeglądarce. Zestaw miejscowości zawiera 64 scenariusze adversarialne. |

Przegląd przeprowadzono z pięciu perspektyw: spójność geometrii, zachowanie ruchu, reakcje fizyki, czytelność interfejsu i ochrona zapisanej jazdy. To przegląd implementacji i testów, bez deklarowania niezależnej certyfikacji eksperckiej.

## Granice potwierdzenia

Nie wykonano ręcznego przejazdu 8420 km ani testu na fizycznym iPhonie. Grafika pozostaje autorską grafiką proceduralną 2.5D. Stan nie oznacza ukończenia wszystkich 100 misji ani całego programu egzaminacyjnego platformy. Raport dotyczy wskazanych poprawek symulatora; publikację potwierdza się osobno na podstawie stanu Expo i faktycznej strony.
