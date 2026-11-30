"""Synthetic fixtures only; test server indexing without downloading Poland."""
import importlib.util, json, sqlite3, unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location("mapserver",Path(__file__).with_name("server.py"))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class Maps(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        m.schema(self.db)
        self.db.executemany("INSERT INTO nodes VALUES(?,?,?,?)",[(1,52,19,'{}'),(2,52.001,19,'{}'),(3,52.002,19,'{"traffic_sign":"PL:B-20"}'),(4,53,20,'{}'),(5,53.01,20,'{}')])
        self.db.executemany("INSERT INTO segments VALUES(?,?,?,?,?)",[(1,100,1,2,'{"name":"Testowa","highway":"residential","maxspeed":"50"}'),(2,100,2,3,'{"name":"Testowa","highway":"residential","maxspeed":"50"}'),(3,200,4,5,'{"highway":"primary"}')])
        self.db.executemany("INSERT INTO segment_bounds VALUES(?,?,?,?,?)",[(1,19,19,52,52.001),(2,19,19,52.001,52.002),(3,20,20,53,53.01)])
        self.db.execute("INSERT INTO places VALUES(?,?,?,?,?,?)",(12,"Łódź","lodz",52,19,"city"))
        self.db.execute("INSERT INTO streets VALUES(?,?,?,?,?)",(100,"testowa","Testowa",52.001,19))
        members=[dict(type="w",ref=100,role="from"),dict(type="n",ref=2,role="via"),dict(type="w",ref=200,role="to")]
        self.db.execute("INSERT INTO restrictions VALUES(?,?,?)",(500,'{"type":"restriction","restriction":"no_left_turn"}',json.dumps(members)))
        self.db.execute("INSERT INTO restriction_ways VALUES(?,?)",(100,500))
    def tearDown(self):self.db.close()
    def test_lookup(self):
        self.assertEqual(m.normalize("ŁÓDŹ"),"lodz")
        self.assertEqual(m.lookup(self.db,"Łódź, ul. Testowa")[0]["lat"],52.001)
        self.assertEqual(m.lookup(self.db,"Łódź, Nieistniejąca"),[])
    def test_graph(self):
        data=m.graph(self.db,52,19,500)
        ways=[e for e in data["elements"] if e["type"]=="way"]
        self.assertEqual({e["id"] for e in ways},{1,2})
        self.assertEqual({e["osm_way_id"] for e in ways},{100})
        self.assertTrue(any(e["type"]=="relation" for e in data["elements"]))
        self.assertTrue(any(e.get("tags",{}).get("traffic_sign")=="PL:B-20" for e in data["elements"]))
    def test_fuel_stations(self):
        m.save_station(self.db,"n80",52.001,19,{"amenity":"fuel","name":"Test station","fuel:diesel":"yes"})
        m.save_station(self.db,"w81",53,20,{"amenity":"fuel","name":"Far station"})
        m.save_station(self.db,"n80",52.001,19,{"amenity":"fuel","name":"Test station"})
        data=m.graph(self.db,52,19,500)
        self.assertEqual(len(data["stations"]),1)
        self.assertEqual(data["stations"][0]["id"],"n80")
        self.assertEqual(data["stations"][0]["tags"]["fuel:diesel"],"yes")
    def test_bounds(self):
        self.assertTrue(m.in_poland(52,19))
        self.assertFalse(m.in_poland(float("nan"),19))
        self.assertFalse(m.in_poland(60,19))
if __name__=="__main__":unittest.main()
