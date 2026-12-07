# Kontrola mapy, pieszych i lawety — 2026-12-07

{"groundCases":660,"recoveryFrames":54,"minimumVisibleWreckPixels":507,"nearPlaneCases":1,"depthTests":2}

Zmieniono widoczność całej bryły zestawu przy płaszczyźnie kamery, a nie jedynie jego środka. Test odróżnia piksele samochodu i lawety. Kontrola pozycji pieszych obejmuje pojazdy, tramwaje, akcje ratunkowe, gospodarstwa i stałą zabudowę; oba widoki używają pozycji na gruncie. Maskowanie głębokości używa konserwatywnych brył zasłaniających. Jeżeli bezpieczna pozycja nie jest dostępna, nie rysujemy błędnie umieszczonej postaci. Nie zmieniono grafu dróg ani kont. Próby izolowane PASS. Poprzedni browser CI 47912169356: niezaliczony mobilny skręt, stan accident=quiz; przyczyna wymaga dalszego potwierdzenia na nowym wydaniu. Nie uznawać za potwierdzoną publikację ani pełny test na telefonie.
