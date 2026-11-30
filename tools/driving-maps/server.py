#!/usr/bin/env python3
"""Trenerki Driving maps: local ODbL extract, search and bounded road graph API.
Python 3.11+, SQLite RTree; importer additionally needs pyosmium.
No request forwarding to shared public map/geocoding APIs.
"""
import argparse, json, math, os, re, sqlite3, unicodedata
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from contextlib import closing
from pathlib import Path
from urllib.parse import urlparse, parse_qs

HIGHWAYS=set("motorway trunk primary secondary tertiary unclassified residential living_street service motorway_link trunk_link primary_link secondary_link tertiary_link".split())
ATTRS=("name","ref","highway","junction","oneway","lanes","dual_carriageway","motorroad","access","vehicle","motor_vehicle","motorcar","motorcycle","moped","mofa","hgv","bus","agricultural","maxweight","maxheight","maxwidth","maxaxleload","maxlength","maxspeed","source:maxspeed","maxspeed:type","zone:traffic","bridge","tunnel","layer")
CREDITS="© OpenStreetMap contributors — ODbL 1.0, https://www.openstreetmap.org/copyright"
def normalize(s):
    return " ".join(re.sub(r"[^a-z0-9]+"," ",unicodedata.normalize("NFKD",s.lower().replace("ł","l")).encode("ascii","ignore").decode()).split())
def schema(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS nodes(id INTEGER PRIMARY KEY,lat REAL,lon REAL,tags TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS segments(id INTEGER PRIMARY KEY,way INTEGER NOT NULL,a INTEGER NOT NULL,b INTEGER NOT NULL,tags TEXT NOT NULL);
    CREATE VIRTUAL TABLE IF NOT EXISTS segment_bounds USING rtree(id,min_lon,max_lon,min_lat,max_lat);
    CREATE TABLE IF NOT EXISTS places(id INTEGER PRIMARY KEY,name TEXT NOT NULL,norm TEXT NOT NULL,lat REAL,lon REAL,kind TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS places_norm ON places(norm);
    CREATE TABLE IF NOT EXISTS streets(id INTEGER PRIMARY KEY,norm TEXT NOT NULL,name TEXT NOT NULL,lat REAL,lon REAL);
    CREATE INDEX IF NOT EXISTS streets_norm ON streets(norm);
    CREATE TABLE IF NOT EXISTS restrictions(id INTEGER PRIMARY KEY,tags TEXT,members TEXT);
    CREATE TABLE IF NOT EXISTS restriction_ways(way INTEGER NOT NULL,rid INTEGER NOT NULL,PRIMARY KEY(way,rid));
    CREATE INDEX IF NOT EXISTS segments_a ON segments(a);
    CREATE INDEX IF NOT EXISTS segments_b ON segments(b);
    CREATE TABLE IF NOT EXISTS fuel_stations(id INTEGER PRIMARY KEY,osm_id TEXT NOT NULL UNIQUE,lat REAL NOT NULL,lon REAL NOT NULL,tags TEXT NOT NULL);
    CREATE VIRTUAL TABLE IF NOT EXISTS fuel_bounds USING rtree(id,min_lon,max_lon,min_lat,max_lat);
    """)
def road_tags(tags):
    return {k:v for k,v in tags if k in ATTRS or k.startswith(("maxspeed:","access:","oneway:","vehicle:","motor_vehicle:","motorcar:","motorcycle:","moped:","hgv:","bus:","agricultural:","maxweight:","maxheight:","maxwidth:","maxaxleload:","maxlength:","traffic_sign:"))}
def node_tags(tags):
    return {k:v for k,v in tags if k in ("traffic_sign","traffic_sign:forward","traffic_sign:backward","highway","crossing","crossing:signals","barrier","place","name")}
def fuel_tags(tags):
    return {k:v for k,v in tags if k in ("amenity","name","brand","operator","access","opening_hours") or k.startswith("fuel:")}
def save_station(db,osm_id,lat,lon,tags):
    db.execute("INSERT OR IGNORE INTO fuel_stations(osm_id,lat,lon,tags) VALUES(?,?,?,?)",(osm_id,lat,lon,json.dumps(fuel_tags(tags),ensure_ascii=False)))
    row=db.execute("SELECT id FROM fuel_stations WHERE osm_id=?",(osm_id,)).fetchone()
    db.execute("INSERT OR REPLACE INTO fuel_bounds VALUES(?,?,?,?,?)",(row[0],lon,lon,lat,lat))
def bounds(lat,lon,r):
    dy=r/111320.;dx=r/(111320.*max(.1,math.cos(math.radians(lat))))
    return lon-dx,lon+dx,lat-dy,lat+dy
def in_poland(lat,lon):
    return math.isfinite(lat) and math.isfinite(lon) and 48.9<=lat<=55.1 and 13.8<=lon<=24.3
def graph(db,lat,lon,r):
    x1,x2,y1,y2=bounds(lat,lon,r)
    rows=db.execute("""SELECT s.id,s.way,s.a,s.b,s.tags FROM segment_bounds b JOIN segments s ON s.id=b.id
      WHERE b.max_lon>=? AND b.min_lon<=? AND b.max_lat>=? AND b.min_lat<=? LIMIT 18001""",(x1,x2,y1,y2)).fetchall()
    if len(rows)>18000: raise ValueError("Obszar zbyt gęsty; zmniejsz promień.")
    ids={a for _,_,a,b,_ in rows}|{b for _,_,a,b,_ in rows}
    nodes=[]
    seq=list(ids)
    for i in range(0,len(seq),700):
        part=seq[i:i+700]
        for nid,la,lo,t in db.execute("SELECT id,lat,lon,tags FROM nodes WHERE id IN ("+",".join("?"*len(part))+")",part):
            nodes.append(dict(type="node",id=nid,lat=la,lon=lo,tags=json.loads(t)))
    # Each segment retains the original OSM node IDs, avoiding false intersections at bridges.
    ways=[dict(type="way",id=sid,osm_way_id=wid,nodes=[a,b],tags=json.loads(t)) for sid,wid,a,b,t in rows]
    # Carry mapped node-based turn restrictions. Do not invent rules for via-way restrictions.
    by_way={wid for _,wid,_,_,_ in rows}
    rels=[]
    ids=set()
    seq=list(by_way)
    for i in range(0,len(seq),700):
        part=seq[i:i+700]
        ids.update(x[0] for x in db.execute("SELECT DISTINCT rid FROM restriction_ways WHERE way IN ("+",".join("?"*len(part))+")",part))
    seq=list(ids)
    for i in range(0,len(seq),700):
        part=seq[i:i+700]
        for rid,tags,members in db.execute("SELECT id,tags,members FROM restrictions WHERE id IN ("+",".join("?"*len(part))+")",part):
            rels.append(dict(type="relation",id=rid,tags=json.loads(tags),members=json.loads(members)))
    stations=[]
    for osm_id,la,lo,tags in db.execute("""SELECT f.osm_id,f.lat,f.lon,f.tags FROM fuel_bounds b JOIN fuel_stations f ON f.id=b.id
        WHERE b.max_lon>=? AND b.min_lon<=? AND b.max_lat>=? AND b.min_lat<=? LIMIT 501""",(x1,x2,y1,y2)):
        stations.append(dict(id=osm_id,lat=la,lon=lo,tags=json.loads(tags)))
    return {"elements":nodes+ways+rels,"stations":stations[:500],"attribution":CREDITS,"source":"Geofabrik / OpenStreetMap","radius":r}
def lookup(db,q):
    q=q.strip()
    if len(q)<2 or len(q)>120:return []
    parts=[normalize(p) for p in q.split(",") if normalize(p)]
    if not parts:return []
    name=parts[0]
    towns=db.execute("SELECT name,lat,lon,kind FROM places WHERE norm=? ORDER BY CASE kind WHEN 'city' THEN 0 WHEN 'town' THEN 1 ELSE 2 END LIMIT 20",(name,)).fetchall()
    if not towns:
        towns=db.execute("SELECT name,lat,lon,kind FROM places WHERE norm LIKE ? ORDER BY norm LIMIT 20",(name+"%",)).fetchall()
    results=[]
    if len(parts)>1:
        street=re.sub(r"^(ul|ulica|aleja|al|plac|pl) ","",parts[1])
        for town,lat,lon,kind in towns:
            x1,x2,y1,y2=bounds(lat,lon,18000 if kind=="city" else 9000)
            found=db.execute("""SELECT name,lat,lon FROM streets WHERE norm=? AND lon BETWEEN ? AND ? AND lat BETWEEN ? AND ? LIMIT 150""",(street,x1,x2,y1,y2)).fetchall()
            if found:
                best=min(found,key=lambda x:(x[1]-lat)**2+((x[2]-lon)*math.cos(math.radians(lat)))**2)
                results.append(dict(display_name=town+", "+best[0],lat=best[1],lon=best[2]))
    else:results=[dict(display_name=n,lat=la,lon=lo,kind=k) for n,la,lo,k in towns]
    return results[:10]
def import_pbf(src,target):
    import osmium
    target=Path(target);tmp=target.with_suffix(".building.sqlite")
    if tmp.exists():raise RuntimeError("Istnieje niedokończona baza .building.sqlite; usuń ją świadomie przed ponownym importem.")
    db=sqlite3.connect(tmp);schema(db)
    db.execute("PRAGMA journal_mode=DELETE");db.execute("PRAGMA synchronous=NORMAL")
    class Import(osmium.SimpleHandler):
        def __init__(self):
            super().__init__();self.sid=0;self.count=0
        def node(self,n):
            if not n.location.valid():return
            t=node_tags(n.tags);la,lo=n.location.lat,n.location.lon
            if n.tags.get("amenity")=="fuel":save_station(db,"n"+str(n.id),la,lo,n.tags)
            if t.get("place") in ("city","town","village","hamlet","suburb") and t.get("name"):
                db.execute("INSERT OR REPLACE INTO places VALUES(?,?,?,?,?,?)",(n.id,t["name"],normalize(t["name"]),la,lo,t["place"]))
            if t.get("traffic_sign") or t.get("highway") or t.get("barrier"):
                db.execute("INSERT OR REPLACE INTO nodes VALUES(?,?,?,?)",(n.id,la,lo,json.dumps(t,ensure_ascii=False)))
        def way(self,w):
            if w.tags.get("amenity")=="fuel":
                coords=[(n.location.lat,n.location.lon) for n in w.nodes if n.location.valid()]
                if coords:
                    # Approximate centre of the mapped station outline, not the location of a roadside sign.
                    if len(coords)>1 and coords[0]==coords[-1]:coords=coords[:-1]
                    save_station(db,"w"+str(w.id),sum(a for a,b in coords)/len(coords),sum(b for a,b in coords)/len(coords),w.tags)
            if w.tags.get("highway") not in HIGHWAYS:return
            points=[(n.ref,n.location.lat,n.location.lon) for n in w.nodes if n.location.valid()]
            # Broken geometries must not be bridged across missing OSM nodes.
            if len(points)!=len(w.nodes) or len(points)<2:return
            t=road_tags(w.tags);encoded=json.dumps(t,ensure_ascii=False,separators=(",",":"))
            db.executemany("INSERT OR IGNORE INTO nodes VALUES(?,?,?,'{}')",points)
            for (a,la,lo),(b,lb,lp) in zip(points,points[1:]):
                if a==b or (la,lo)==(lb,lp):continue
                self.sid+=1
                db.execute("INSERT INTO segments VALUES(?,?,?,?,?)",(self.sid,w.id,a,b,encoded))
                db.execute("INSERT INTO segment_bounds VALUES(?,?,?,?,?)",(self.sid,min(lo,lp),max(lo,lp),min(la,lb),max(la,lb)))
            if t.get("name"):
                _,la,lo=points[len(points)//2]
                norm=re.sub(r"^(ul|ulica|aleja|al|plac|pl) ","",normalize(t["name"]))
                db.execute("INSERT OR REPLACE INTO streets VALUES(?,?,?,?,?)",(w.id,norm,t["name"],la,lo))
            self.count+=1
            if self.count%10000==0:db.commit()
        def relation(self,r):
            if r.tags.get("type")!="restriction":return
            db.execute("INSERT OR REPLACE INTO restrictions VALUES(?,?,?)",(r.id,json.dumps(dict(r.tags)),json.dumps([dict(type=m.type,ref=m.ref,role=m.role) for m in r.members])))
            db.executemany("INSERT OR IGNORE INTO restriction_ways VALUES(?,?)",[(m.ref,r.id) for m in r.members if m.type=="w"])
    handler=Import();handler.apply_file(str(src),locations=True,idx=os.environ.get("DRIVING_OSM_INDEX","flex_mem"))
    db.execute("INSERT OR REPLACE INTO meta VALUES('source',?)",(str(src),))
    db.commit();db.close();os.replace(tmp,target)
    print("Imported",handler.count,"ways and",handler.sid,"segments into",target)
def serve(path,host,port,origin,web_dir):
    path=Path(path).resolve();web_dir=Path(web_dir).resolve()
    if not path.is_file():raise FileNotFoundError(path)
    class Handler(BaseHTTPRequestHandler):
        def send(self,data,status=200,content_type="application/json; charset=utf-8"):
            payload=data if isinstance(data,bytes) else json.dumps(data,ensure_ascii=False,separators=(",",":")).encode()
            self.send_response(status);self.send_header("Content-Type",content_type);self.send_header("Content-Length",str(len(payload)))
            if origin:self.send_header("Access-Control-Allow-Origin",origin);self.send_header("Vary","Origin")
            self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("Cache-Control","public, max-age=300" if status==200 else "no-store")
            self.end_headers();self.wfile.write(payload)
        def do_GET(self):
            u=urlparse(self.path);p=parse_qs(u.query)
            try:
                if u.path in ("/","/driving-poland.html","/driving.html"):
                    file=web_dir/("driving-poland.html" if u.path=="/" else u.path[1:])
                    return self.send(file.read_bytes(),content_type="text/html; charset=utf-8")
                route=u.path.removeprefix("/api/driving-map") or "/"
                with closing(sqlite3.connect(path.as_uri()+"?mode=ro",uri=True)) as db:
                    if route=="/health":return self.send({"ok":True,"attribution":CREDITS,"segments":db.execute("SELECT count(*) FROM segments").fetchone()[0]})
                    if route=="/search":return self.send(lookup(db,p.get("q",[""])[0]))
                    if route=="/roads":
                        la,lo=float(p["lat"][0]),float(p["lon"][0]);r=int(p.get("radius",["700"])[0])
                        if not in_poland(la,lo) or not 200<=r<=1500:raise ValueError("Nieprawidłowe współrzędne lub promień")
                        return self.send(graph(db,la,lo,r))
                self.send({"error":"Not found"},404)
            except (ValueError,KeyError,IndexError):self.send({"error":"Nieprawidłowe zapytanie lub zbyt gęsty obszar."},400)
            except Exception:self.send({"error":"Serwer map chwilowo niedostępny."},503)
    ThreadingHTTPServer((host,port),Handler).serve_forever()
def main():
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest="cmd",required=True)
    a=sub.add_parser("import");a.add_argument("pbf");a.add_argument("db")
    b=sub.add_parser("serve");b.add_argument("db");b.add_argument("--host",default="127.0.0.1");b.add_argument("--port",type=int,default=8787);b.add_argument("--origin",default="");b.add_argument("--web-dir",default="public/academy")
    args=p.parse_args()
    if args.cmd=="import":import_pbf(args.pbf,args.db)
    else:serve(args.db,args.host,args.port,args.origin,args.web_dir)
if __name__=="__main__":main()
