# Driving Academy — kontrola kategorii i przyczep, 03.12.2026

## Obserwacja w opublikowanej grze

Przy zwykłym sterowaniu w przeglądarce odtworzono sztywną przyczepę B+E: skręt podczas cofania obracał cały zestaw bez zmiany kąta na zaczepie. Próba odbyła się na zapisanej jeździe, bez przestawiania pojazdu w danych. Przed nią ukończono zastane trzy pytania po wypadku. Długie przytrzymanie klawiszy/przycisku przez narzędzie przeglądarkowe nie dało ciągłego gazu; krótkie normalne naciśnięcia pozwoliły ruszyć i wykonać cofanie. Nie traktujemy tego ograniczenia zdalnego sterowania jako potwierdzonego błędu fizycznej klawiatury użytkownika.

## Poprawka

- Pojazd ciągnący i przyczepa mają osobne pozycje, kierunki, koła oraz obrysy. Zachowano dotychczasowy punkt odniesienia zapisanej jazdy i kolejność indeksów pojazdów.
- Kąt przyczepy wynika z ruchu zaczepu i długości do osi. W jeździe do przodu przyczepa ścina łuk i stopniowo się prostuje. W cofaniu początkowy błąd ustawienia rośnie, wymaga kontrowania i ewentualnego podjazdu do przodu. Postój nie prostuje zestawu automatycznie.
- Przy zbliżeniu do złożenia lub styku nadwozi próba pogłębienia złamania zatrzymuje zestaw bez kończenia misji i bez wymyślonej kary. Podjazd do przodu pozostaje możliwy.
- Przy spóźnionym uruchomieniu asysty skrętu ograniczany jest rzeczywisty obrót pojazdu ciągnącego, jeśli żądany skręt spowodowałby zetknięcie nadwozi. Nie prostuje to przyczepy sztucznie ani nie przestawia pojazdu na drogę. Dodano odtworzenia C+E: ul. Szkolna (2235) → Droga Regionalna 4 (341) oraz Obwodnica Południowa (212) → Wjazd S7 (2518). Naczepa C+E obraca się nad niską ramą ciągnika; kolizję własnych członów ocenia się z kabiną, a nie z dozwolonym nakładaniem rzutu ramy.
- Renderowanie pokazuje zaczep i dyszel, niezależnie obróconą przyczepę oraz jej tylne światła. Lusterka znajdują się przy pojeździe ciągnącym i uwzględniają własną przyczepę.
- Obrys gracza obejmuje oba człony przy kontakcie z pojazdami, zaparkowanymi autami, pieszymi i zwierzętami. Oś przyczepy uczestniczy w kontakcie z dziurami i podwójną linią ciągłą. Awaria tylnej osi i kąt zaczepu mogą być zapisane i przywrócone.
- Uwzględniono B+E, C1+E, C+E, D1+E, D+E i T. To uproszczony model kinematyczny szkoleniowy, bez certyfikowanej dynamiki zawieszenia, poślizgu i osobnego wózka skrętnego przyczepy wieloosiowej.

## Wykonane sprawdzenia

- Normalna próba w interfejsie publicznej strony ujawniła pierwotny błąd B+E. Ponowne próby opublikowanej poprawki dokumentuje dalsza weryfikacja po publikacji.
- Test kinematyczny sześciu zestawów: 4176 próbek, skręt w obie strony, ścinanie łuku, cofanie, 12 prób złożenia, odzyskanie ustawienia przez jazdę do przodu, postój, stała odległość zaczep–oś, kolizje rzeczywistych członów, sześć kół, zapis i zmiana kategorii.
- Sprawdzenie całej dostępnej sieci dla 18 podstawowych wariantów w 16 kategoriach: 665 852 dozwolone kierunki, 1 997 556 pozycji i 7 990 224 kroki fizyki. To krótkie próbki w trzech miejscach każdego odcinka, bez ruchu, a nie pełny ręczny przejazd mapy ani ciągła jazda od końca do końca.
- Testy Chromium pokazują faktyczny skręt zestawów zwykłymi klawiszami, osobne obrysy i zachowanie kąta po zapisaniu zatrzymanego zestawu oraz przeładowaniu strony. Sześć zestawów, dwa rozmiary ekranu. Zrzuty oceniono osobno.
- Pełny dotychczasowy test silnika oraz regresja projekcji, lusterek, warunków drogowych, ruchu wahadłowego i pakowania wydania.

Nie wykonano ręcznej jazdy każdą ulicą w każdej kategorii. Przejazdy kontrolowane skryptem i próby zwykłym interfejsem są opisane oddzielnie.
