import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readCadPoint,joinCadLines,traceCadLines,snapPoint,cadDirection,directCadDistance,cadReferenceFactor,cadRectangleCorner,fitDrawing,worldPoint,screenPoint} from '../src/CadGeometry.ts';
const line=(id,a,b,layer=0)=>({id,kind:'line',points:[a,b],layer});
const p=(x,y)=>({x,y});
test('LINE accepts actual millimetre coordinates and negative/relative points',()=>{
 assert.deepEqual(readCadPoint('0,0'),p(0,0));
 assert.deepEqual(readCadPoint('4000,3000'),p(4000,3000));
 assert.deepEqual(readCadPoint('@2000,0',p(500,800)),p(2500,800));
 assert.deepEqual(readCadPoint('-1000,-700'),p(-1000,-700));
 assert.deepEqual(readCadPoint('@4200,0',p(-1000,-700)),p(3200,-700));
});
test('JOIN turns exactly three touching LINEs into one closed polyline',()=>{
 const sides=[
  line(1,p(0,0),p(1000,0)),
  line(2,p(1000,0),p(500,800)),
  line(3,p(500,800),p(0,0))
 ];
 const joined=joinCadLines(sides,3);
 assert(joined);
 assert.deepEqual([...joined.sourceIds].sort(),[1,2,3]);
 assert.equal(joined.joined.kind,'poly');
 assert.equal(joined.joined.closed,true);
 assert.equal(joined.joined.points.length,3);
});
test('JOIN never merges unrelated or different-layer geometry',()=>{
 assert.equal(joinCadLines([line(1,p(0,0),p(100,0)),line(2,p(300,0),p(500,0))]),undefined);
 assert.equal(joinCadLines([line(1,p(0,0),p(100,0)),line(2,p(100,0),p(200,0),1)]),undefined);
});
test('camera fits 4000 x 3000 mm and converts mouse clicks back to CAD coordinates',()=>{
 const objects=[line(1,p(0,0),p(4000,0)),line(2,p(4000,0),p(4000,3000))];
 const size={width:860,height:516};
 const camera=fitDrawing(objects,size);
 for(const point of [p(0,0),p(4000,0),p(4000,3000)]){
  const screen=screenPoint(point,camera,size);
  const roundtrip=worldPoint(screen,camera,size);
  assert(Math.abs(point.x-roundtrip.x)<.0001);
  assert(Math.abs(point.y-roundtrip.y)<.0001);
 }
});
test('UI reconnects CAD workshop only to relevant lessons, independently of checkout or pricing',()=>{
 const app=awaitRead('app/nauka.tsx'),cad=awaitRead('src/CadWorkspace.tsx');
 assert(app.includes("<CadWorkspace key={'autocad-workshop-'+module} storageKey={userId}"));
 const condition=app.match(/\{([^{}\n]+)&&<CourseIntroPhoto\b/);
 assert(condition,'Course photo rendering condition must be present');
 const showPhoto=new Function('busy','courseInfo','slug','index','return Boolean('+condition[1]+');');
 for(const slug of ['autocad-skroty','excel-skroty'])assert.equal(showPhoto(false,{slug},slug,0),false);
 assert.equal(showPhoto(false,{slug:'bednarz'},'bednarz',0),true);
 assert.equal(showPhoto(false,{slug:'bednarz'},'bednarz',1),false);
 for(const fragment of ['testID="cad-command"','testID="cad-canvas"','joinCadLines(shapes,selected)','ZOOM E']) assert(cad.includes(fragment));
 const web=awaitRead('src/CadWorkspace.web.tsx');
 assert(web.includes("joinCadLines(visible,selected)"),'Expo Web implementation must recognize JOIN');
 assert(web.includes("['JOIN','J','PEDIT']"),'Web command entrypoint must support JOIN/PEDIT');
 assert(web.includes('Połącz linie · JOIN'),'JOIN must be available through ribbon');
});
function awaitRead(path){
 return readFileSync(new URL('../'+path,import.meta.url),'utf8');
}

test('new auto-join topology: reversed segments, same-layer closed triangle',()=>{
 const triangle=[line(1,p(0,0),p(1000,0)),line(2,p(500,800),p(1000,0)),line(3,p(500,800),p(0,0))];
 const traced=traceCadLines(triangle,3);
 assert(traced.valid&&traced.closed&&traced.simple);
 const joined=joinCadLines(triangle,3);
 assert.equal(joined.joined.points.length,3);
 assert.equal(joined.joined.id,3);
});
test('never silently weld gaps, branch, unrelated selected geometry or bow-tie polygon',()=>{
 const triangle=[line(1,p(0,0),p(100,0)),line(2,p(100,0),p(40,60)),line(3,p(40,60),p(0,0))];
 assert.equal(joinCadLines([...triangle,line(4,p(100,0),p(140,20))],3),undefined);
 assert.equal(joinCadLines([...triangle,line(4,p(200,0),p(300,0))],3,[1,2,3,4]),undefined);
 assert.equal(joinCadLines(triangle,999),undefined);
 assert.equal(joinCadLines([triangle[0],line(2,p(100.1,0),p(40,60)),triangle[2]],3).joined.closed,false);
 const crossing=[line(1,p(0,0),p(100,100)),line(2,p(100,100),p(0,100)),line(3,p(0,100),p(100,0)),line(4,p(100,0),p(0,0))];
 assert.equal(joinCadLines(crossing,4),undefined);
});
test('endpoint snap returns exact coordinates and wins over nearest edge',()=>{
 const result=snapPoint(p(98,1),[line(1,p(0,0),p(100,0))],5,['endpoint','nearest']);
 assert.deepEqual(result,{point:p(100,0),label:'Koniec'});
});

test('direct distance entry preserves exact 1500 mm in any direction and ORTHO/POLAR',()=>{
 const base=p(100,200);
 assert.equal(cadDirection(base,p(110,202),true),0);
 assert.equal(cadDirection(base,p(102,210),true),90);
 assert.equal(cadDirection(base,p(90,198),true),-180);
 assert.equal(cadDirection(p(0,0),p(10,9.5),false,45),45);
 assert.deepEqual(directCadDistance(base,1500,0),p(1600,200));
 assert.deepEqual(directCadDistance(base,1500,90),p(100,1700));
 assert.deepEqual(directCadDistance(base,1500,180),p(-1400,200));
 assert.deepEqual(directCadDistance(base,1500,-90),p(100,-1300));
 const diagonal=directCadDistance(base,1500,37);
 assert(Math.abs(Math.hypot(diagonal.x-base.x,diagonal.y-base.y)-1500)<1e-8);
 assert.equal(directCadDistance(base,0,0),undefined);
 assert.equal(directCadDistance(base,-100,0),undefined);
 assert.equal(directCadDistance(base,Infinity,0),undefined);
 assert.equal(cadDirection(base,base),undefined);
});
test('rectangle exact dimensions in four quadrants and reference scale calibration',()=>{
 assert.deepEqual(cadRectangleCorner(p(0,0),4000,3000,p(10,10)),p(4000,3000));
 assert.deepEqual(cadRectangleCorner(p(0,0),4000,3000,p(-10,10)),p(-4000,3000));
 assert.deepEqual(cadRectangleCorner(p(0,0),4000,3000,p(-10,-10)),p(-4000,-3000));
 assert.deepEqual(cadRectangleCorner(p(0,0),4000,3000,p(10,-10)),p(4000,-3000));
 assert.equal(cadRectangleCorner(p(0,0),0,3000,p(10,10)),undefined);
 assert.equal(cadReferenceFactor(80,4000),50);
 assert.equal(cadReferenceFactor(4000,80),.02);
 assert.equal(cadReferenceFactor(0,4000),undefined);
 assert.equal(cadReferenceFactor(80,-1),undefined);
 const base=p(80,10),other=p(160,10),factor=cadReferenceFactor(80,4000);
 assert.equal(Math.hypot((other.x-base.x)*factor,(other.y-base.y)*factor),4000);
});
test('web simulator integrates numeric entry, Reference, PDF underlay, local-only rendering',()=>{
 const web=awaitRead('src/CadWorkspace.web.tsx'),canvas=awaitRead('src/CadCanvas.web.tsx'),loader=awaitRead('src/CadPdfLoader.web.tsx'),renderer=awaitRead('public/academy/cad-pdf-render.mjs');
 for(const token of ['directCadDistance(latest,number','cad-direct-distance','scaleByReference','cadReferenceFactor','Wymiary · D','cad-pdf-training','cad-pdf-known-length','PDFATTACH','layers:drawing.layers,currentLayer:drawing.currentLayer'])assert(web.includes(token),token);
 assert(canvas.includes('cad-pdf-underlay')&&canvas.includes('cad-pdf-calibration-points'));
 assert(loader.includes('type="file"')&&loader.includes('practicePdf()'));
 assert(renderer.includes('file.arrayBuffer()')&&renderer.includes('enableScripting:false')&&renderer.includes('isEvalSupported:false'));
 assert(!renderer.includes('fetch('));
 const pkg=JSON.parse(awaitRead('package.json'));
 assert.equal(pkg.dependencies['pdfjs-dist'],'6.5.438');
 assert(pkg.scripts.postinstall.includes('prepare-cad-pdf-assets'));
});
