# Trenerki Driving maps — pilot 0.7

## Status
Client and map server code are implemented. No countrywide database has been imported
or deployed yet. The training map is fictional; the actual OSM database must be imported
before live search works. This is a road-centerline pilot, not a complete lane-level simulator.

## Local / dedicated server
Requires Python 3.11+, SQLite with RTree, sufficient memory/disk space, and pyosmium for the import.
Plan disk and RAM for the regional extract and location index before importing the entire country.
Start with a smaller regional Geofabrik extract to validate capacity. No paid resources are provisioned by these commands themselves.

```sh
python -m venv .venv
. .venv/bin/activate
pip install osmium
curl --fail --location --output poland.osm.pbf https://download.geofabrik.de/europe/poland-latest.osm.pbf
python tools/driving-maps/server.py import poland.osm.pbf poland.sqlite
python tools/driving-maps/server.py serve poland.sqlite --port 8787
```

Open http://127.0.0.1:8787/ — the web client uses /api/driving-map/ by default.
For production, put an HTTPS reverse proxy with per-client rate limits, response-size limits, and caching
in front of this pilot. Keep the API read-only and the database file outside the web root. Route
/api/driving-map/ to the map server; Expo can continue serving the rest of the academy unchanged.
Alternatively configure the map API address in the game, with an explicit allowed origin on the map server.
Do not expose the Python development HTTP server directly to the internet.

## Verification
```sh
python tools/driving-maps/test_server.py
node scripts/test-driving-poland.mjs
node scripts/test-driving.mjs
curl --fail 'http://127.0.0.1:8787/api/driving-map/health'
curl --fail 'http://127.0.0.1:8787/api/driving-map/search?q=Krakow'
```

Search accepts "city, street", not arbitrary house numbers. Place and street matching is approximate
based on OSM place nodes and street proximity; selecting a result displays its coordinates.
The API supplies bounded road graphs, original OSM node IDs and mapped node-via turn restrictions.
Via-way and time-dependent restrictions, complete signage, simulation traffic, lane geometry, and
verified real routes require further development. Unknown rules must not be scored as known.
The client switches map windows while maintaining the same coordinate origin and driving state.
For nationwide travel, replace the local tangent projection with a geodesic / suitable projected
coordinate approach and verify long-distance distances and map streaming before claiming coverage.
Data: https://download.geofabrik.de/europe/poland/ (OpenStreetMap, ODbL).
Publish required attribution and make the relevant derived map database available under ODbL
where required. Keep proprietary game and training content separate from OSM-derived map data.
No Nominatim or public Overpass API is used as the production backend.
