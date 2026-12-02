"""Render original TRENERKI teaching illustrations and silent animated worked examples."""
import math
import os
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "public/academy/norge-media"
INK, DARK, TEAL, GREEN = "#213e49", "#334f5a", "#337d78", "#56a997"
CREAM, RED, GOLD, PAPER = "#fbf5dd", "#d76048", "#e6b457", "#f6f4eb"
COURSES = ["no-hms-for-ledere", "no-verneombud-40", "no-lift-teori", "no-fallsikring-teori",
           "no-stillas-stiger-bruker", "no-sja-risikovurdering", "no-grunnleggende-hms", "no-internkontroll"]
BG = ["#dce8e4","#e4e2d7","#dce6ed","#e7e4dd","#e2e7e1","#dfe9e2","#e8e3d5","#e1e6ec"]

def tint(color, factor):
    return tuple(min(255, int(int(color[i:i+2],16)*factor)) for i in (1,3,5))

class Drawing:
    def __init__(self, width, background):
        self.image = Image.new("RGB",(width,width*9//16),background)
        self.d = ImageDraw.Draw(self.image)
        self.scale = width/960
    def pts(self,p):
        return [(round(x*self.scale),round(y*self.scale)) for x,y in p]
    def poly(self,p,c):
        self.d.polygon(self.pts(p),fill=c)
    def line(self,p,c,w=2):
        self.d.line(self.pts(p),fill=c,width=max(1,round(self.scale*w)),joint="curve")
    def circle(self,x,y,rx,ry,c):
        self.d.ellipse(self.pts([(x-rx,y-ry),(x+rx,y+ry)]),fill=c)
    def proj(self,x,y,z=0):
        return (450+x*.89-y*.67,302+x*.32+y*.43-z*.84)
    def plane(self,p,z,c):
        self.poly([self.proj(x,y,z) for x,y in p],c)
    def edge(self,coords,c,w=2):
        self.line([self.proj(*p) for p in coords],c,w)
    def box(self,x,y,z,w,d,h,c):
        point=lambda a,b,k:self.proj(x+a,y+b,z+k)
        self.poly([point(0,d,0),point(w,d,0),point(w,d,h),point(0,d,h)],tint(c,.83))
        self.poly([point(w,0,0),point(w,d,0),point(w,d,h),point(w,0,h)],tint(c,.65))
        self.poly([point(0,0,h),point(w,0,h),point(w,d,h),point(0,d,h)],c)
    def tile(self,x,y,z,w,d,c):
        self.plane([(x,y),(x+w,y),(x+w,y+d),(x,y+d)],z,c)
    def rail(self,x,y,z,l,axis="x",color=GOLD):
        a,b=(l,0) if axis=="x" else (0,l)
        for i in range(4):
            xx,yy=x+a*i/3,y+b*i/3
            self.edge([(xx,yy,z),(xx,yy,z+43)],color,5)
        for h in (22,43): self.edge([(x,y,z+h),(x+a,y+b,z+h)],color,4)
    def worker(self,x,y,z=0,coat=GOLD):
        px,py=self.proj(x,y,z)
        self.circle(px+2,py+1,13,4,"#899c97")
        self.line([(px-4,py-23),(px-6,py)],INK,5)
        self.line([(px+4,py-23),(px+7,py-1)],INK,5)
        self.poly([(px-7,py-43),(px+6,py-42),(px+8,py-20),(px-7,py-20)],coat)
        self.line([(px-6,py-27),(px+6,py-27)],CREAM,3)
        self.line([(px-7,py-39),(px-12,py-25)],DARK,4)
        self.line([(px+6,py-39),(px+11,py-29)],DARK,4)
        self.circle(px,py-49,6,7,"#a97e66")
        self.circle(px,py-54,7,4,CREAM)
        self.line([(px-8,py-52),(px+9,py-52)],CREAM,2)
    def crate(self,x,y,z=0,w=60,d=48,h=38):
        self.box(x,y,z,w,d,h,"#bd966a")
        for k in (.2,.77):
            self.edge([(x+w*k,y,z+h+1),(x+w*k,y+d,z+h+1),(x+w*k,y+d,z)],"#745f49",3)
    def note(self,x,y,z,w,d,accent):
        self.box(x,y,z,w,d,2,PAPER)
        self.tile(x+5,y+5,z+2.4,w*.18,d-10,accent)
        for k in range(3): self.edge([(x+w*.31,y+d*(.26+k*.21),z+3),(x+w*.82,y+d*(.26+k*.21),z+3)],"#819392",2)
    def floor(self):
        self.box(-260,-175,-13,555,340,13,"#b8c9c1")
        for x in range(-220,295,45):self.edge([(x,-172,.1),(x,165,.1)],"#b1c1b8",1)
        for y in range(-140,165,45):self.edge([(-257,y,.1),(295,y,.1)],"#b1c1b8",1)
    def halo(self,x,y,z,col):
        px,py=self.proj(x,y,z)
        self.line([(px+17*math.cos(i*math.pi/20),py+7*math.sin(i*math.pi/20)) for i in range(41)],col,3)
    def truck(self,x,y):
        self.box(x,y,9,80,42,38,TEAL);self.box(x+65,y+2,9,34,38,29,GOLD)
        self.box(x+74,y+6,36,20,27,8,"#648892")
        for xx in (15,78):
            px,py=self.proj(x+xx,y+42,8);self.circle(px,py,7,8,INK);self.circle(px,py,3,3,"#9ca9a9")

def draw(n,t,width):
    a=Drawing(width,BG[n])
    p=max(0,min(1,t)); f=lambda v:max(0,min(1,v))
    a.floor()
    if n==0: # management: inspect a defect, allocate a repair, verify the protection
        a.box(-215,-105,0,270,130,42,"#71939a")
        a.rail(-215,-104,42,103)
        if p>.64: a.rail(-112,-104,42,75,color=GREEN)
        a.rail(-37,-104,42,92)
        a.worker(-120,-25,42);a.worker(-60,12,42,TEAL)
        a.box(90,-30,0,110,76,46,"#b49c76");a.note(97,-23,46,85,55,TEAL)
        a.halo(-75,-104,44,RED if p<.64 else GREEN)
        a.worker(170,67,0,TEAL)
    elif n==1: # workers on two shifts bring observations to their representative
        a.box(-175,-80,0,275,110,55,"#af8b66")
        for x,y,c in [(-200,50,GOLD),(-65,-116,TEAL),(152,60,GOLD),(-10,125,TEAL)]:a.worker(x,y,0,c)
        a.note(-130+45*f(p*2),-55,55,75,42,GOLD)
        a.note(28-45*f((p-.28)*2),-40,55,78,44,TEAL)
        if p>.62:a.note(-34,23,55,62,34,GREEN)
    elif n==2: # scissor platform geometric motion, no operator instructions
        a.box(-190,-95,0,318,42,123,"#93a7a4")
        for j in range(5):a.edge([(-167+j*63,-52,20),(-167+j*63,-52,108)],"#728987",2)
        a.box(-108,-4,12,191,70,32,TEAL)
        for x in (-79,53):
            px,py=a.proj(x,66,14);a.circle(px,py,13,15,INK);a.circle(px,py,6,7,"#9faca8")
        h=66+76*f((p-.10)/.72)
        for y in (6,54):
            for level in range(2):
                z0,z1=44+(h-44)*level/2,44+(h-44)*(level+1)/2
                a.edge([(-75,y,z0),(54,y,z1)],GOLD,7);a.edge([(54,y,z0),(-75,y,z1)],"#b47f46",7)
        a.box(-99,-3,h,179,66,8,GOLD)
        for y in (-3,63):a.rail(-99,y,h+8,179,color=INK)
        a.rail(-99,-3,h+8,66,"y",INK);a.rail(80,-3,h+8,66,"y",INK)
        a.rail(131,-2,0,125,"y",GOLD);a.worker(187,103,0)
    elif n==3: # eliminate a roof-edge task through ground-level assembly
        a.box(-203,-154,0,300,103,122,"#8fa2ad")
        a.tile(-203,-154,122,300,103,"#c7d3d2");a.rail(-203,-154,122,300,color=TEAL)
        for x in (-156,-79,-2,68):
            a.edge([(x,-51,10),(x,-51,92)],"#6f8490",4)
        a.box(-108,20,0,270,89,27,"#b99a70");a.tile(-92,30,27,229,62,"#91afb0")
        for j in range(3):
            x=-72+j*79
            if p>(.13+j*.24):a.box(x,50,28,19,12,16,TEAL)
            else:a.halo(x+8,55,28,"#b08b51")
        a.worker(30,132);a.worker(187,47,0,TEAL)
    elif n==4: # scaffold inspection, object below the edge and missing toe board
        for x in (-190,0,150):
            for y in (-77,18): a.edge([(x,y,0),(x,y,221)],DARK,5)
        for x,w in [(-190,190),(0,150)]:
            for z in (60,153):
                a.edge([(x,18,z-55),(x+w,18,z+2)],"#779393",3)
                a.edge([(x+w,18,z-55),(x,18,z+2)],"#779393",3)
                a.box(x,-77,z,w,95,7,"#b5a486");a.rail(x,18,z+7,w,color=TEAL)
        a.box(-190,11,160,190,7,13,GOLD)
        a.box(28,-13,160,34,22,12,DARK)
        if p>.68:a.box(0,11,160,150,7,13,GOLD)
        a.rail(-65,113,0,217,color=RED);a.worker(197,118,0,TEAL)
        a.halo(44,12,161,RED if p<.68 else GREEN)
    elif n==5: # a changed delivery route must be separated and verified
        a.tile(-248,-77,1,530,76,"#819491")
        for x in range(-235,263,46):a.tile(x,-41,2,23,3,CREAM)
        for y in range(-133,145,23):a.tile(37,y,2,43,11,"#d9e4c8")
        a.truck(-205+74*f(p*3),-67)
        if p>.32:
            a.rail(-79,18,0,143,color=GOLD); a.rail(65,18,0,74,color=GOLD)
        if p>.62:a.edge([(-160,92,2),(-80,92,2),(135,92,2),(213,92,2)],TEAL,7)
        a.worker(-165+220*f((p-.65)*3),98,0,TEAL);a.crate(180,-152)
    elif n==6: # clear a trip hazard before the next shift takes the pedestrian route
        a.tile(-245,-8,1,518,72,"#779b92")
        for x in range(-240,255,38):a.tile(x,0,2,21,3,CREAM);a.tile(x,57,2,21,3,CREAM)
        a.crate(-184,-115,w=89,d=64,h=53);a.crate(100,-94,w=101,d=57,h=48)
        k=f((p-.26)*2.8)
        a.edge([(-40,-54*k+6,4),(-14,-70*k+44,4),(21,-66*k+23,4),(14,-78*k+54,4)],RED,7)
        a.halo(-9,-67*k+30,4,RED if k<1 else TEAL)
        a.worker(-136+238*f((p-.62)*2.7),36,0)
    else: # controlled documents: replace a superseded copy at point of use
        a.box(-216,-103,0,303,120,102,"#82949c")
        a.box(-123,30,0,300,103,49,"#b29b78")
        a.note(-117,43,49,88,59,RED if p<.57 else GREEN)
        a.note(0,46,49,92,56,TEAL)
        a.box(155,-108,0,53,65,60,DARK);a.note(163,-99,60,35,46,RED)
        if p>.2:
            z=57+26*math.sin(math.pi*f((p-.2)*2))
            a.note(-104+256*f((p-.2)*2),35-126*f((p-.2)*2),z,48,35,RED)
        a.worker(33,155,0,TEAL)
    return a.image

def render(course,n):
    still=draw(n,.94,1920)
    still.save(OUT/(course+".webp"),"WEBP",quality=91,method=6)
    target=OUT/(course+".mp4")
    frames=120
    cmd=["ffmpeg","-hide_banner","-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s","960x540","-r","15","-i","-","-an","-c:v","libx264","-threads","1","-crf","23","-preset","fast","-pix_fmt","yuv420p","-movflags","+faststart",str(target)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for i in range(frames):
            img=draw(n,i/(frames-1),1440).resize((960,540),Image.Resampling.LANCZOS)
            proc.stdin.write(img.tobytes())
        proc.stdin.close()
        if proc.wait():raise RuntimeError(target)

if __name__=="__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda pair:render(pair[1],pair[0]),enumerate(COURSES)))
