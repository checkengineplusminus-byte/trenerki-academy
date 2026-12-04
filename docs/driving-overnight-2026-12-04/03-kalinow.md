# Kalinów, 4 grudnia 2026, godz. 03:00

**20 000,104 m, bez kolizji i naruszeń odnotowanych przez grę.** Samochód kategorii B wyjechał na wschód Drogą Wzgórz, minął Sportową i Wschodnią, przejechał przez rondo obwodnicy, a dalej przez połączenia z Traktem Bednarzy, Drogą do Przystani i Drogą Starych Sadów. Na końcowej wersji odbył się jeden ciągły przejazd w Chromium z klawiaturą, kamerą, fizyką i ruchem NPC. Licznik w zapisie końcowym zgadza się z odometrem w raporcie. Ślad zawiera 429 próbek położenia, 91 odcinków i 10 węzłów drogowych. Największa zmiana pozycji między odczytami wyniosła 4,08 m. Powtórki pominięto w bilansie. [Ślad i odometr](03-survey.json) · [Checkpoint](03-checkpoint.json) · [Zrzut na mecie](03-meta.png).

## Postój obok rowerzysty

Przy 1,844 km auto i rowerzysta NPC stali przez 185 sekund czasu gry, chociaż rowerzysta miał miejsce po prawej. W odtworzonej scenie potraktował stojące obok auto jak pojazd blokujący jego tor. Po zmianie sprawdza kierunek nadwozia i rzeczywiste miejsce po prawej. Przy mijaniu zwalnia. W identycznym teście przez 10 sekund przejechał 17,52 m, bez kontaktu. Gdy samochód stał bezpośrednio przed rowerem albo był ustawiony skośnie i blokował przejazd, rowerzysta nadal czekał.

Pierwszy przejazd po wznowieniu z tych samych współrzędnych zakończył się przy 20 000,210 m. Wcześniej doszło do kontaktów z rowerzystą przy 1,592 km i z Jelczem przy 3,002 km, w obu przypadkach przy 11 km/h. W zapisie brakowało ostatnich sekund podejścia, kiedy kierowca korzystał z objazdu. Kierowca testowy zapisuje już także ten fragment, uwzględnia rowerzystów wjeżdżających z drogi rowerowej i zostawia większy odstęp na objeździe. W innym przejeździe przy 10,271 km odnotowano kontakt z Żukiem i chwilę później brak kierunkowskazu. Przyczyna kontaktu z Żukiem wymaga dalszej weryfikacji.

## Manewry i wygląd

Wszystkie 38 dodatkowych skrętów z różnych wlotów w Kalinowie zakończyło się na wybranej jezdni. Z kamery samochodu na Drodze Wzgórz widać wysepkę rozdzielającą, linię ustąpienia i wjazd na rondo. Panel gry rozpoznał C-12 i A-7. W oddzielnej próbie dwóch lawet na tej samej drodze obie załadowały wraki rozstawione o 32 m i odjechały. Przez 1500 klatek, w których były obecne jednocześnie, ich obrysy się nie nałożyły. [Nocny wjazd na rondo](03-rondo.png) · [Manewry i rejestr kontaktów](03-manewry.json).

Istniejący kościół w Kalinowie dostał drewnianą galerię z widocznymi dzwonami i zielonoszarym hełmem. Występuje na jednej wieży na mapie. Dzienne zdjęcie wykonano z drogi dojazdowej, aby pokazać detal. [Dzwonnica](03-dzwonnica.png).

## Publikacja

Publiczny ekran jazdy uruchamia stronę gry `39906e9d7192` z silnikiem `4fe363f3ee65`. Pobrane pliki odpowiadały przetestowanej wersji. W mobilnym Chromium samochód przyspieszył po dotknięciu gazu. Wersja publiczna zgłosiła jedną galerię dzwonów i zero błędów JavaScript. Test przeprowadzono na osobnym zapisie. [Gra](https://trenerki.com/driving) · [Zmiana na main](https://github.com/checkengineplusminus-byte/trenerki-academy/commit/5478bf3e6aa0be71822322a6975620a21dce9cdc).
