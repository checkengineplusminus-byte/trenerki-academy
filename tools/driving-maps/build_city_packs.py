#!/usr/bin/env python3
"""Build small, versioned road-window packs from actual Geofabrik OSM extracts.
No invented road coordinates or signs. Pilot coverage only; production uses server.py.
"""
import argparse, datetime, json, math, pathlib, sqlite3, subprocess, sys, tempfile
from contextlib import closing
from server import import_pbf, graph, bounds, normalize, CREDITS
CATALOG=pathlib.Path(__file__).resolve().parents[2]/"public/academy/driving-exam-cities.json"
def catalog():
    return json.loads(CATALOG.read_text(encoding="utf-8"))["cities"]
def regional_extract(cache,region):
    src=cache/(region+".osm.pbf")
    if not src.exists():
        url="https://download.geofabrik.de/europe/poland/"+region+"-latest.osm.pbf"
        subprocess.run(["curl","--fail","--location","--retry","3","--max-time","900","-o",str(src)+".part",url],check=True)
        pathlib.Path(str(src)+".part").replace(src)
    return src
def resolve_centres(src,cities):
    import osmium
    wanted={normalize(c["name"]) for c in cities};centres={}
    class Places(osmium.SimpleHandler):
        def node(self,n):
            rank={"city":3,"town":2,"village":1}.get(n.tags.get("place"),0)
            if not rank or not n.location.valid():return
            name=normalize(n.tags.get("name",""))
            if name not in wanted:return
            old=centres.get(name);pop=n.tags.get("population","0").replace(" ","")
            score=(rank,int(pop) if pop.isdigit() else 0)
            if old is None or score>old[0]:centres[name]=(score,n.location.lat,n.location.lon)
    Places().apply_file(str(src),locations=False)
    return centres
STEP=900
RADIUS=1250
def write(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
def shift(lat,lon,dx,dy):
    return lat+dy/111320.,lon+dx/(111320.*math.cos(math.radians(lat)))
def make_city(out,cache,city):
    slug,name,region,lat,lon=city
    src=regional_extract(cache,region)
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
                    try:tile=graph(db,la,lo,RADIUS)
                    except ValueError:tile=graph(db,la,lo,900)
                    if not any(e["type"]=="way" for e in tile["elements"]):
                        continue
                    key=f"{slug}/{ix+1}-{iy+1}.json"
                    tile["coverage"]={"lat":la,"lon":lo,"radius":tile["radius"]}
                    write(out/key,tile)
                    tiles.append({"lat":la,"lon":lo,"path":key,"radius":tile["radius"]})
            if not tiles:raise RuntimeError("No road data: "+name)
            # Street index limited to published tile coverage. A search does not invent house numbers.
            x1,x2,y1,y2=bounds(lat,lon,STEP+400)
            streets={}
            for street,norm,la,lo in db.execute("SELECT name,norm,lat,lon FROM streets WHERE lon BETWEEN ? AND ? AND lat BETWEEN ? AND ?",(x1,x2,y1,y2)):
                d=(la-lat)**2+((lo-lon)*math.cos(math.radians(lat)))**2
                if not any(math.hypot((la-t["lat"])*111320,(lo-t["lon"])*111320*math.cos(math.radians(la)))<=min(950,t["radius"]*.8) for t in tiles):continue
                if norm not in streets or d<streets[norm][0]:streets[norm]=(d,street,la,lo)
            return {"id":slug,"name":name,"lat":lat,"lon":lon,"tiles":tiles,"streets":[{"name":s,"norm":n,"lat":la,"lon":lo} for n,(_,s,la,lo) in sorted(streets.items())]}
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--cache",type=pathlib.Path,required=True)
    p.add_argument("--region");p.add_argument("--cities",nargs="+")
    a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=True);a.cache.mkdir(parents=True,exist_ok=True)
    cities=[c for c in catalog() if (not a.region or c["region"]==a.region) and (not a.cities or c["id"] in a.cities)]
    if not cities:raise ValueError("No matching city")
    packs=[];failures=[]
    for region in sorted({c["region"] for c in cities}):
        group=[c for c in cities if c["region"]==region]
        src=regional_extract(a.cache,region);centres=resolve_centres(src,group)
        for c in group:
            try:
                center=centres.get(normalize(c["name"]))
                if not center:raise ValueError("No matched OSM city/town node")
                _,lat,lon=center
                pack=make_city(a.out,a.cache,(c["id"],c["name"],region,lat,lon))
                pack["region"]=region;pack["examStatus"]=c["examStatus"]
                packs.append(pack);print("READY",c["name"],flush=True)
            except Exception as exc:
                import shutil
                shutil.rmtree(a.out/c["id"],ignore_errors=True)
                failures.append({"id":c["id"],"name":c["name"],"error":str(exc)})
                print("FAILED",c["name"],str(exc),file=sys.stderr,flush=True)
    write(a.out/"manifest.json",{"version":1,"created_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"attribution":CREDITS,"source":"Geofabrik OpenStreetMap extracts","pilot":True,"packs":packs,"failures":failures})
    (a.out/"LICENSE.txt").write_text(CREDITS+"\nDatabase: Open Database License 1.0 https://opendatacommons.org/licenses/odbl/1-0/\nSource: https://download.geofabrik.de/europe/poland.html\n",encoding="utf-8")
    print("Generated",len(packs),"city packs and",sum(len(p["tiles"]) for p in packs),"road windows.")
    if not packs:raise RuntimeError("No usable map packs")
if __name__=="__main__":main()
