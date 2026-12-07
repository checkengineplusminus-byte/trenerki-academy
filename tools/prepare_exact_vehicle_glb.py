#!/usr/bin/env python3
"""Create exact GLB color variants without changing geometry or textures."""
import argparse, copy, hashlib, json, struct
from pathlib import Path

PALETTE={"red":"#C51C29","yellow":"#EBC536","white":"#F2F0E9","black":"#25262A","blue":"#315CBA","silver":"#B3BAC0","green":"#347D52","orange":"#E97921","burgundy":"#702E42","navy":"#253A59"}
EXT="KHR_materials_variants"

def read(path):
    data=Path(path).read_bytes()
    magic,version,size=struct.unpack_from("<4sII",data)
    if magic!=b"glTF" or version!=2 or size!=len(data): raise ValueError("Expected complete GLB v2")
    chunks=[]; p=12
    while p<len(data):
        n,t=struct.unpack_from("<II",data,p); p+=8
        if p+n>len(data): raise ValueError("Truncated chunk")
        chunks.append((t,data[p:p+n])); p+=n
    if not chunks or chunks[0][0]!=0x4e4f534a: raise ValueError("No JSON")
    return json.loads(chunks[0][1]),chunks[1:]

def write(path,doc,chunks):
    raw=json.dumps(doc,separators=(",",":"),ensure_ascii=True).encode()
    raw+=b" "*(-len(raw)%4)
    body=b"".join(struct.pack("<II",len(b),t)+b for t,b in [(0x4e4f534a,raw),*chunks])
    Path(path).write_bytes(struct.pack("<4sII",b"glTF",2,len(body)+12)+body)

def color(hex):
    def linear(x): return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
    return [linear(int(hex[i:i+2],16)/255) for i in (1,3,5)]+[1]

def prepare(source,output,body,private=False,permission=None):
    original,chunks=read(source)
    doc=copy.deepcopy(original)
    meta=doc["asset"].get("extras",{})
    license=str(meta.get("license",""))
    if not private and not permission and not any(license.startswith(x) for x in ("CC-BY-4.0","CC0-1.0","CC-BY-SA-4.0")):
        raise ValueError("Commercial rights unverified: "+(license or "missing license"))
    if not 0<=body<len(doc.get("materials",[])): raise ValueError("Invalid paint material")
    base=doc["materials"][body]
    if "baseColorTexture" in base.get("pbrMetallicRoughness",{}):
        raise ValueError("Baked body color requires a separately verified paint mask; never tint whole vehicle")
    if EXT in doc.get("extensionsUsed",[]): raise ValueError("Existing variants require explicit merge")
    doc.setdefault("extensionsUsed",[]).append(EXT)
    doc.setdefault("extensions",{})[EXT]={"variants":[{"name":k} for k in PALETTE]}
    mapping=[]
    for i,(name,hex) in enumerate(PALETTE.items()):
        material=copy.deepcopy(base)
        material["name"]=base.get("name","Paint")+" - "+name
        material.setdefault("pbrMetallicRoughness",{})["baseColorFactor"]=color(hex)
        mapping.append({"material":len(doc["materials"]),"variants":[i]})
        doc["materials"].append(material)
    count=0
    for mesh in doc.get("meshes",[]):
        for primitive in mesh["primitives"]:
            if primitive.get("material")==body:
                primitive.setdefault("extensions",{})[EXT]={"mappings":copy.deepcopy(mapping)}
                count+=1
    if not count: raise ValueError("Unused paint material")
    doc["asset"].setdefault("extras",{})["trenerki_reference"]={"private_reference":private,"permission_reference":permission,"modification":"paint variants only"}
    write(output,doc,chunks)
    check,binary=read(output)
    assert binary==chunks
    for k in ("accessors","bufferViews","buffers","images","textures","nodes","scenes","animations","skins"):
        assert check.get(k)==original.get(k),k
    assert check["materials"][:len(original["materials"])]==original["materials"]
    for m0,m1 in zip(original["meshes"],check["meshes"]):
        for p0,p1 in zip(m0["primitives"],m1["primitives"]):
            p=copy.deepcopy(p1)
            if p0.get("material")==body:
                p["extensions"].pop(EXT)
                if not p["extensions"] and "extensions" not in p0: p.pop("extensions")
            assert p==p0
    return {"source":meta,"paint_primitives":count,"variants":list(PALETTE),"binary_sha256":hashlib.sha256(b"".join(b for t,b in binary)).hexdigest(),"geometry_and_textures_preserved":True,"private_reference":private}

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("source")
    p.add_argument("--output")
    p.add_argument("--body-material",type=int)
    p.add_argument("--private-reference",action="store_true")
    p.add_argument("--commercial-permission",help="Documented rights approval reference")
    a=p.parse_args()
    if not a.output:
        d,_=read(a.source); result={"asset":d["asset"],"meshes":len(d.get("meshes",[])),"materials":[{"index":i,"name":m.get("name"),"textured":"baseColorTexture" in m.get("pbrMetallicRoughness",{})} for i,m in enumerate(d.get("materials",[]))]}
    else:
        if a.body_material is None: p.error("--body-material required")
        result=prepare(a.source,a.output,a.body_material,a.private_reference,a.commercial_permission)
    print(json.dumps(result,indent=2))
