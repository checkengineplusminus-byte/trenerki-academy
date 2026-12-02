"""Rebuild the regional atlas from the same world model used to drive and route."""
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

root = Path(__file__).resolve().parents[1]
size = 1600
sample = """
const world = require('./public/academy/driving-world-engine.js')({population:false});
const n = Number(process.argv[1]), codes=['meadow','forest','water','beach','town','village','airport'];
const cells=Buffer.alloc(n*n);
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const x=(i+.5)*world.SIZE/n,y=(j+.5)*world.SIZE/n,land=world.landAt(x,y);
 cells[j*n+i]=land==='field'?7+world.crops.findIndex(c=>c.id===world.cropAt(x,y).id):codes.indexOf(land);
}
process.stdout.write(cells);
"""
land = np.frombuffer(subprocess.check_output(["node","-e",sample,str(size)], cwd=root), dtype=np.uint8).reshape(size,size)
rng = np.random.default_rng(218)
def texture(width):
    grid = rng.integers(0, 256, (width,width), dtype=np.uint8)
    return (np.asarray(Image.fromarray(grid).resize((size,size),Image.Resampling.BICUBIC),dtype=np.float32)-128)/80

palette = np.array([
    [181,194,146], [93,137,99], [113,176,188], [222,207,164],
    [208,197,173], [192,185,151], [192,191,167],
    [206,189,133], [186,184,131], [209,197,153], [152,174,111],
    [210,195,119], [178,170,127], [153,173,117], [183,153,118],
],dtype=np.float32)
palette[7:] = palette[7:]*.68 + np.array([188,190,151])*.32
base = palette[land]
# Directional light separates wooded ridges and field boundaries at regional scale.
hill = texture(13)*1.4+texture(31)*.56+texture(74)*.22
dy,dx = np.gradient(hill)
light = np.clip((-dx-dy)*125,-17,17) + texture(27)*3
canopy = (land==1)
grain = rng.normal(0, 1, (size,size)).astype(np.float32)
crowns = texture(470)
vegetation = 6*texture(95) + 8*crowns + 3*grain
edge = gaussian_filter(canopy.astype(np.float32),1.3)
light += 10*(np.roll(edge,2,axis=0)-np.roll(edge,-2,axis=0))
light += np.where(canopy,vegetation,np.where(land>=7,2.2*grain,grain))
j,i=np.indices((size,size),dtype=np.float32)
light += (land>=7)*1.8*np.sin(i*1.23+j*.41)
# Preserve the source shorelines and give water a narrow, lighter edge.
water = land==2
light = np.where(water,4*(1-gaussian_filter(water.astype(np.float32),6))+texture(40)*1.2,light)
rgb = np.clip(base+light[:,:,None],0,255).astype(np.uint8)
Image.fromarray(rgb).save(root/'public/academy/assets/driving-regional-terrain-v4.webp',quality=85,method=6)
