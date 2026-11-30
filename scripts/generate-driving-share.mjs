import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
// A deliberately self-contained raster social preview of the authored game.
// 1200 x 630; RGB PNG, no external artwork or fonts.
const W=1200,H=630, pixels=Buffer.alloc(W*H*3);
const rgb=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
function rect(x,y,w,h,col){const c=rgb(col);for(let yy=Math.max(0,Math.floor(y));yy<Math.min(H,y+h);yy++)for(let xx=Math.max(0,Math.floor(x));xx<Math.min(W,x+w);xx++){const i=(yy*W+xx)*3;pixels[i]=c[0];pixels[i+1]=c[1];pixels[i+2]=c[2];}}
function circle(x,y,r,col){const c=rgb(col);for(let yy=Math.max(0,y-r);yy<Math.min(H,y+r);yy++)for(let xx=Math.max(0,x-r);xx<Math.min(W,x+r);xx++)if((xx-x)**2+(yy-y)**2<=r*r){const i=(yy*W+xx)*3;pixels[i]=c[0];pixels[i+1]=c[1];pixels[i+2]=c[2];}}
const font={
 A:["01110","10001","10001","11111","10001","10001","10001"],C:["01111","10000","10000","10000","10000","10000","01111"],D:["11110","10001","10001","10001","10001","10001","11110"],E:["11111","10000","10000","11110","10000","10000","11111"],F:["11111","10000","10000","11110","10000","10000","10000"],G:["01111","10000","10000","10111","10001","10001","01111"],I:["11111","00100","00100","00100","00100","00100","11111"],J:["00111","00010","00010","00010","10010","10010","01100"],K:["10001","10010","10100","11000","10100","10010","10001"],L:["10000","10000","10000","10000","10000","10000","11111"],M:["10001","11011","10101","10101","10001","10001","10001"],N:["10001","11001","10101","10011","10001","10001","10001"],O:["01110","10001","10001","10001","10001","10001","01110"],P:["11110","10001","10001","11110","10000","10000","10000"],R:["11110","10001","10001","11110","10100","10010","10001"],S:["01111","10000","10000","01110","00001","00001","11110"],T:["11111","00100","00100","00100","00100","00100","00100"],V:["10001","10001","10001","10001","10001","01010","00100"],Y:["10001","10001","01010","00100","00100","00100","00100"],Z:["11111","00001","00010","00100","01000","10000","11111"],"0":["01110","10001","10011","10101","11001","10001","01110"],"5":["11111","10000","10000","11110","00001","00001","11110"],".":["00000","00000","00000","00000","00000","00110","00110"]
};
function text(s,x,y,z,c){for(const l of s){const rows=font[l];if(rows)rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(v==="1")rect(x+i*z,y+j*z,z,z,c)}));x+=6*z;}}
rect(0,0,W,H,'#111f2c');rect(510,0,690,H,'#92ab7c');
for(let x=540;x<1200;x+=152)for(let y=24;y<630;y+=142){rect(x+5,y+6,88,69,'#738b68');rect(x,y,84,65,'#d3c4ae');rect(x+7,y+7,70,50,(x+y)%3?'#aab8ba':'#c2947e');rect(x+7,y+7,70,5,'#e5dfd0');circle(x+110,y+86,16,'#527c53');}
rect(790,0,148,H,'#c7cdc5');rect(808,0,112,H,'#424e57');rect(510,245,690,148,'#c7cdc5');rect(510,263,690,112,'#424e57');
for(let y=0;y<H;y+=42)if(y<245||y>393)rect(862,y,4,22,'#f2f0df');for(let x=518;x<W;x+=42)if(x<790||x>938)rect(x,317,22,4,'#f2f0df');
for(let x=810;x<920;x+=16){rect(x,397,9,28,'#f4f2e8');}
rect(866,437,54,5,'#f4f2e8');
function car(x,y,col,reverse=false){rect(x-4,y-3,43,89,'#24323b');rect(x,y,35,82,col);rect(x+5,y+18,25,15,'#314a5e');rect(x+5,y+56,25,10,'#425e70');rect(x+3,reverse?y+76:y+2,9,5,'#fff1bd');rect(x+23,reverse?y+76:y+2,9,5,'#fff1bd');rect(x+3,reverse?y+2:y+76,9,5,'#f05b51');rect(x+23,reverse?y+2:y+76,9,5,'#f05b51');}
car(879,474,'#f4f5f2');rect(887,505,19,20,'#176bc2');text('L',893,509,2,'#ffffff');car(823,104,'#7fb5d3',true);
rect(1037,278,90,39,'#26353d');rect(1040,281,83,33,'#d7ad53');rect(1097,286,15,23,'#345267');
circle(935,412,10,'#fff0cf');circle(935,412,7,'#e49a50');rect(931,422,8,19,'#314956');
rect(935,436,25,53,'#202d36');circle(948,447,7,'#f34842');circle(948,463,7,'#65717a');circle(948,478,7,'#65717a');
circle(774,443,22,'#d23842');circle(774,443,16,'#fff');text('50',763,436,2,'#20282e');
rect(0,0,520,H,'#122333');rect(46,43,56,56,'#d6b46c');text('T.',60,60,4,'#122333');text('TRENERKI',119,57,4,'#c5d9df');
rect(46,135,420,3,'#597987');text('DRIVING',46,176,9,'#f4f6f4');text('ACADEMY',46,248,9,'#f4f6f4');
text('GRAJ ZA DARMO',46,365,5,'#d6b46c');text('0 ZL',46,435,7,'#ffffff');
rect(46,533,395,48,'#28475b');text('TRENERKI.COM',60,545,4,'#d8e4e8');
const rows=Buffer.alloc((W*3+1)*H);for(let y=0;y<H;y++)pixels.copy(rows,y*(W*3+1)+1,y*W*3,(y+1)*W*3);
const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc(b){let c=0xffffffff;for(const x of b)c=table[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function chunk(name,data){const n=Buffer.from(name),size=Buffer.alloc(4),sum=Buffer.alloc(4);size.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([n,data])));return Buffer.concat([size,n,data,sum]);}
const hdr=Buffer.alloc(13);hdr.writeUInt32BE(W,0);hdr.writeUInt32BE(H,4);hdr[8]=8;hdr[9]=2;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',zlib.deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);
const out=path.resolve('public/academy/assets/driving-share.png');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,png);console.log('Driving social preview:',W,H,png.length,'bytes');
