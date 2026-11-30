#!/usr/bin/env python3
"""Build small, versioned road-window packs from actual Geofabrik OSM extracts.
No invented road coordinates or signs. Pilot coverage only; production uses server.py.
"""
import argparse, datetime, json, math, pathlib, sqlite3, subprocess, sys, tempfile
from contextlib import closing
from server import import_pbf, graph, bounds, normalize, CREDITS
CITIES=[
 ("opole","Opole","opolskie",50.6751,17.9213),
 ("krakow","Kraków","malopolskie",50.0647,19.9450),
 ("zakopane","Zakopane","malopolskie",49.2992,19.9496),
 ("gdansk","Gdańsk","pomorskie",54.3520,18.6466),
 ("warszawa","Warszawa","mazowieckie",52.2297,21.0122),
]
STEP=900
RADIUS=1250
def write(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
def shift(lat,lon,dx,dy):
    return lat+dy/111320.,lon+dx/(111320.*math.cos(math.radians(lat)))
def make_city(out,cache,city):
    slug,name,region,lat,lon=city
    src=cache/(region+".osm.pbf")
    if not src.exists():
        url="https://download.geofabrik.de/europe/poland/"+region+"-latest.osm.pbf"
        subprocess.run(["curl","--fail","--location","--retry","3","--max-time","900","-o",str(src)+".part",url],check=True)
        pathlib.Path(str(src)+".part").replace(src)
    with tempfile.TemporaryDirectory() as d:
        d=pathlib.Path(d);small=d/"area.osm.pbf";database=d/"area.sqlite"
        lo1,lo2,la1,la2=bounds(lat,lon,STEP+RADIUS+400)
        subprocess.run(["osmium","extract","--strategy","complete_ways","--bbox",f"{lo1},{la1},{lo2},{la2}","--output",str(small),str(src)],check=True)
        import_pbf(small,database)
        with closing(sqlite3.connect(database)) as db:
            tiles=[]
            for iy in (-1,0,1):
                for ix in (-1,0,1):
                    la,lo=shift(lat,lon,ix*STEP,iy*STEP)
                    tile=graph(db,la,lo,RADIUS)
                    if not any(e["type"]=="way" for e in tile["elements"]):
                        continue
                    key=f"{slug}/{ix+1}-{iy+1}.json"
                    tile["coverage"]={"lat":la,"lon":lo,"radius":RADIUS}
                    write(out/key,tile)
                    tiles.append({"lat":la,"lon":lo,"path":key})
            if not tiles:raise RuntimeError("No road data: "+name)
            # Street index limited to published tile coverage. A search does not invent house numbers.
            x1,x2,y1,y2=bounds(lat,lon,STEP+400)
            streets={}
            for street,norm,la,lo in db.execute("SELECT name,norm,lat,lon FROM streets WHERE lon BETWEEN ? AND ? AND lat BETWEEN ? AND ?",(x1,x2,y1,y2)):
                d=(la-lat)**2+((lo-lon)*math.cos(math.radians(lat)))**2
                if norm not in streets or d<streets[norm][0]:streets[norm]=(d,street,la,lo)
            return {"id":slug,"name":name,"lat":lat,"lon":lon,"tiles":tiles,"streets":[{"name":s,"norm":n,"lat":la,"lon":lo} for n,(_,s,la,lo) in sorted(streets.items())]}
def main():
    p=argparse.ArgumentParser();p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--cache",type=pathlib.Path,required=True);p.add_argument("--cities",nargs="+",default=[c[0] for c in CITIES]);a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=True);a.cache.mkdir(parents=True,exist_ok=True)
    wanted=set(a.cities);cities=[c for c in CITIES if c[0] in wanted]
    if not cities or len(cities)!=len(wanted):raise ValueError("Unknown city")
    packs=[make_city(a.out,a.cache,c) for c in cities]
    write(a.out/"manifest.json",{"version":1,"created_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"attribution":CREDITS,"source":"Geofabrik OpenStreetMap extracts","pilot":True,"packs":packs})
    (a.out/"LICENSE.txt").write_text(CREDITS+"\nDatabase: Open Database License 1.0 https://opendatacommons.org/licenses/odbl/1-0/\nSource: https://download.geofabrik.de/europe/poland.html\n",encoding="utf-8")
    print("Generated",len(packs),"city packs and",sum(len(p["tiles"]) for p in packs),"road windows.")
if __name__=="__main__":main()
