import React,{useEffect,useRef,useState} from 'react';
import {Pressable,ScrollView,Text,TextInput,View,useWindowDimensions} from 'react-native';
import CadRibbonIcon from './CadRibbonIcon.web';
import {copyCadSelection,mergeCadSelection,selectCadWindow,transformCadSelection,mirrorCadSelection,rotateCadSelection,nearestCadObjects} from './CadSelection';
import {polarTracking,objectSnapTracking} from './CadTracking';
import statusReference from '../content/autocad-status-controls-2026.json';
import assignments from '../content/autocad-practice-assignments-v3.json';
import {layoutViewportCamera,paperLengthMm,paperWindow} from './CadScale';
import {evaluateCadExercise,cadArea,cadPerimeter,countCadDuplicates,type ExerciseCheck} from './CadExercise';
import CadCanvas,{type SceneObject,type CadPdfUnderlay} from './CadCanvas.web';
import CadPdfLoader,{type CadPdfPage} from './CadPdfLoader.web';
import useLabKeys from './useLabKeys';
import {LabButton,LabGroup,labStyles} from './LabControls';
import {add,arcData,cadCoordinates,cadNumber,contains,distance,dot,fitDrawing,isClosed,multiply,nearEdge,offsetShape,readCadPoint,
 screenPoint,snapPoint,subtract,transformShape,trimLine,worldPoint,zoomCamera,joinCadLines,traceCadLines,dimensionGeometry,cadDirection,directCadDistance,cadReferenceFactor,cadRectangleCorner,type CadShape,type Camera,type Point,type Size,type CadSnapMode} from './CadGeometry';

type Tool='select'|'line'|'poly'|'rect'|'circle'|'arc'|'hatch'|'move'|'copy'|'rotate'|'scale'|'mirror'|'offset'|'trim'|'dist'|'id'|'dimlinear'|'dimaligned';
type Session={tool:Tool;points:Point[];target?:number;selecting?:boolean;amount?:number;diameter?:boolean;boundaries?:number[];mirrorAxis?:[Point,Point];reference?:{start?:Point;length?:number;newStart?:Point;pickNew?:boolean};rectSize?:{width?:number;height?:number}};
type Layer={id:number;name:string;color:string;visible:boolean};
type Drawing={shapes:CadShape[];layers:Layer[];currentLayer:number};
const palette=['#d9e8e9','#83d9ee','#edbe83','#bfda94','#e69fa7','#c4a9ee'];
const initial:Drawing={shapes:[],currentLayer:0,layers:[
 {id:0,name:'0',color:palette[0],visible:true},{id:1,name:'Obrys',color:palette[1],visible:true},{id:2,name:'Osie',color:palette[2],visible:true},
]};
const tools:Record<Exclude<Tool,'select'>,{name:string;label:string;aliases:string[]}>={
 line:{name:'LINE',label:'Linia',aliases:['L']},poly:{name:'PLINE',label:'Polilinia',aliases:['PL']},
 rect:{name:'RECTANG',label:'Prostokąt',aliases:['REC']},circle:{name:'CIRCLE',label:'Okrąg',aliases:['C']},
 arc:{name:'ARC',label:'Łuk 3-punktowy',aliases:['A']},hatch:{name:'HATCH',label:'Kreskowanie',aliases:['H']},
 move:{name:'MOVE',label:'Przesuń',aliases:['M']},copy:{name:'COPY',label:'Kopiuj',aliases:['CO','CP']},
 rotate:{name:'ROTATE',label:'Obróć',aliases:['RO']},scale:{name:'SCALE',label:'Skaluj',aliases:['SC']},
 mirror:{name:'MIRROR',label:'Lustro',aliases:['MI']},offset:{name:'OFFSET',label:'Odsuń',aliases:['O']},
 trim:{name:'TRIM',label:'Przytnij',aliases:['TR']},dist:{name:'DIST',label:'Zmierz odległość',aliases:['DI']},id:{name:'ID',label:'Współrzędne punktu',aliases:[]},
 dimlinear:{name:'DIMLINEAR',label:'Wymiar liniowy',aliases:['DLI']},dimaligned:{name:'DIMALIGNED',label:'Wymiar równoległy',aliases:['DAL']},
};
const aliasMap=Object.fromEntries(Object.entries(tools).flatMap(([tool,t])=>[t.name,...t.aliases].map(name=>[name,tool as Tool])));
const modify=new Set<Tool>(['move','copy','rotate','scale','mirror']);
const promptFor=(s:Session)=>{
 const n=s.points.length;
 if(s.reference){if(s.reference.length===undefined)return s.reference.start?'R: wskaż drugi punkt starej długości.':'R: wpisz starą długość albo wskaż pierwszy punkt.';return s.reference.pickNew?(s.reference.newStart?'R: wskaż drugi punkt nowej długości.':'R: wskaż pierwszy punkt nowej długości.'):'R: wpisz rzeczywistą nową długość w mm lub P (dwa punkty).';}
 if(s.rectSize)return s.rectSize.width===undefined?'D: wpisz długość prostokąta (mm).':s.rectSize.height===undefined?'D: wpisz szerokość prostokąta (mm).':'Wskaż stronę, w której ma powstać prostokąt.';
 if(s.mirrorAxis)return 'Usunąć oryginalne obiekty? [Tak/Nie] <Nie>. Naciśnij Enter, aby je zachować.';
 if(s.tool==='select')return 'Wybierz narzędzie lub wskaż krawędź obiektu.';
 if(s.tool==='line'||s.tool==='poly')return n?'Przesuń kursor w kierunku linii i wpisz długość, np. 1500, lub wskaż następny punkt. [Zamknij/Cofnij]':'Wskaż pierwszy punkt.';
 if(s.tool==='rect')return n?'Wskaż przeciwległy narożnik, wpisz @4000,3000 albo D (wymiary).':'Wskaż pierwszy narożnik.';
 if(s.tool==='circle')return n?s.diameter?'Podaj średnicę.':'Podaj promień lub wybierz [Średnica].':'Wskaż środek okręgu.';
 if(s.tool==='arc')return ['Wskaż początek łuku.','Wskaż punkt na łuku.','Wskaż koniec łuku.'][n]??'Wskaż punkt.';
 if(s.tool==='hatch')return 'Wskaż wnętrze zamkniętego obrysu i zatwierdź Enterem.';
 if(s.tool==='offset')return s.amount===undefined?'Podaj odległość odsunięcia.':s.target===undefined?'Wskaż linię lub okrąg.':'Wskaż stronę odsunięcia.';
 if(s.tool==='trim')return 'Wskaż fragment odcinka do usunięcia. Przecinające krawędzie wyznaczą cięcie.';
 if(s.tool==='id')return 'Wskaż punkt, aby odczytać współrzędne X,Y.';
 if(s.tool==='dist')return n?'Wskaż drugi punkt pomiaru.':'Wskaż pierwszy punkt pomiaru.';
 if(s.tool==='dimlinear'||s.tool==='dimaligned')return ['Wskaż początek pierwszej linii pomocniczej.','Wskaż drugi punkt wymiaru.','Wskaż położenie linii wymiarowej.'][n]??'Wskaż punkt.';
 if(s.selecting)return 'Wskaż obiekt i zatwierdź wybór Enterem.';
 if(s.tool==='mirror')return n?'Wskaż drugi punkt osi odbicia.':'Wskaż pierwszy punkt osi odbicia.';
 if(!n)return 'Wskaż punkt bazowy.';
 if(s.tool==='rotate')return 'Podaj kąt obrotu w stopniach.';
 if(s.tool==='scale')return 'Podaj współczynnik skali (np. 2) lub R — Reference (znana długość).';
 return 'Wskaż punkt docelowy lub podaj przesunięcie względem bazy.';
};
const idle:Session={tool:'select',points:[]};
const scalar=(text:string)=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)?Number(text):NaN;
const inRange=(p:Point)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=1e9&&Math.abs(p.y)<=1e9;
const countObjects=(n:number)=>n===1?'obiekt':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'obiekty':'obiektów';

export default function CadWorkspace({shortcut,runId,storageKey,lessonNo}:{shortcut?:string;runId:number;storageKey?:string;lessonNo?:number}){
 const {width:screenWidth}=useWindowDimensions();
 const [pdfPanelOpen,setPdfPanelOpen]=useState(false),[underlay,setUnderlay]=useState<CadPdfUnderlay>(),[pdfCalibration,setPdfCalibration]=useState<'idle'|'first'|'second'|'length'>('idle'),[pdfPoints,setPdfPoints]=useState<Point[]>([]),[pdfKnown,setPdfKnown]=useState(''),[pdfResult,setPdfResult]=useState('');
 const [size,setSize]=useState<Size>({width:1,height:1}),[camera,setCamera]=useState<Camera|null>(null);
 const [drawing,setDrawing]=useState(initial),[history,setHistory]=useState<Drawing[]>([]),[future,setFuture]=useState<Drawing[]>([]);
 const [session,setSession]=useState<Session>(idle),[selected,setSelected]=useState<number>(),[selectedIds,setSelectedIds]=useState<number[]>([]),[last,setLast]=useState<Point>();
 const directionRef=useRef<number>(0);
 const directionCursor=useRef<Point|null>(null);
 const [typedDirection,setTypedDirection]=useState<number>(0);
 const [pointer,setPointer]=useState<Point>(),[input,setInput]=useState(''),[lastCommand,setLastCommand]=useState<Tool>();
 const [message,setMessage]=useState('Gotowy. Wpisz polecenie lub użyj wstążki.'),[log,setLog]=useState<string[]>([]);
 const [grid,setGrid]=useState(true),[ortho,setOrtho]=useState(false),[osnap,setOsnap]=useState(true),[snapGrid,setSnapGrid]=useState(false),[dynamic,setDynamic]=useState(true);
 const [selectionHold,setSelectionHold]=useState(false);
 const [autoClose,setAutoClose]=useState(true),[connectionGuide,setConnectionGuide]=useState(false),[annotationMenuOpen,setAnnotationMenuOpen]=useState(false);
 const [polar,setPolar]=useState(false),[polarStep,setPolarStep]=useState(45),[otrack,setOtrack]=useState(false);
 const [lineweight,setLineweight]=useState(false),[transparency,setTransparency]=useState(false),[selectionCycling,setSelectionCycling]=useState(false);
 const [statusCustom,setStatusCustom]=useState(false),[statusInfo,setStatusInfo]=useState(''),[cleanScreen,setCleanScreen]=useState(false);
 const [showMoreStatus,setShowMoreStatus]=useState(true);
 const polarAnchor=useRef<Point|null>(null),lastCycle=useRef({ids:'' as string,index:0});
 const [snapModes,setSnapModes]=useState<CadSnapMode[]>(['endpoint','midpoint']);
 const [showSnapSettings,setShowSnapSettings]=useState(false);
 const [layoutScale,setLayoutScale]=useState(50);
 const [annotationScale,setAnnotationScale]=useState(50);
 const [scaleMenuOpen,setScaleMenuOpen]=useState(false);
 const [scaleLocked,setScaleLocked]=useState(false);
 const [customScaleInput,setCustomScaleInput]=useState('');
 const [runAssignment,setRunAssignment]=useState(false);
 const [exerciseEvents,setExerciseEvents]=useState<string[]>([]),[checked,setChecked]=useState(false),[propertiesOpen,setPropertiesOpen]=useState(false),[layersOpen,setLayersOpen]=useState(false);
 const [angleLock,setAngleLock]=useState<number|null>(null),[angleInput,setAngleInput]=useState('');
 const dynamicRef=useRef<HTMLInputElement>(null),angleRef=useRef<HTMLInputElement>(null),pointerAnchor=useRef<Point|undefined>(undefined);
 const [assignmentBaseline,setAssignmentBaseline]=useState('');
 const [workshopLoaded,setWorkshopLoaded]=useState(false);
 const [assignmentFeedback,setAssignmentFeedback]=useState('');
 const currentAssignment=assignments.assignments[lessonNo??0]??assignments.assignments[0];
 const localDrawingKey='trenerki-cad-v3-'+(storageKey||'guest')+'-'+String(lessonNo??0);
 const standardScales=[1,2,5,10,20,25,50,75,100,125,200,250,500,1000];
 const [fontSample,setFontSample]=useState('Przykładowy opis rysunku');
 const [sampleFont,setSampleFont]=useState('Arial');
 const [sampleHeight,setSampleHeight]=useState(2.5);
 const [tab,setTab]=useState<'home'|'insert'|'annotate'|'parametric'|'view'|'manage'|'output'>('home'),[panel,setPanel]=useState<'draw'|'modify'|'layers'>('draw');
 const [pan,setPan]=useState(false),[layout,setLayout]=useState(false),[expandLog,setExpandLog]=useState(false),[pattern,setPattern]=useState<'hatch'|'solid'>('hatch');
 const [layerName,setLayerName]=useState(''),[newLayer,setNewLayer]=useState(false);
 const nextId=useRef(1),nextLayer=useRef(3),commandRef=useRef<React.ComponentRef<typeof TextInput>>(null);
 const view=camera??fitDrawing([],size);
 const visible=drawing.shapes.filter(shape=>drawing.layers.find(l=>l.id===shape.layer)?.visible);
 // Paper A3 landscape: 420 × 297 mm. The preview is measured in paper mm,
 // and layoutScale converts model mm to screen pixels without modifying shapes.
 const pdfOutline=(u:CadPdfUnderlay):CadShape=>({id:-3,kind:'rect',layer:0,points:[u.origin,{x:u.origin.x+u.width,y:u.origin.y+u.height}]});
 const fittedObjects=underlay?[...visible,pdfOutline(underlay)]:visible;
 const layoutCamera=layoutViewportCamera(size,fitDrawing(fittedObjects,size).center,layoutScale);
 const selectedVisible=selectedIds.filter(id=>visible.some(s=>s.id===id));
 const chosen=visible.find(shape=>shape.id===selected),target=visible.find(shape=>shape.id===session.target);
 const {tool,points}=session,first=points[0],latest=points.at(-1);
 const prompt=promptFor(session);
 const baseTolerance=view.unitsPerPixel*(screenWidth<650?14:8);
 const currentLayer=drawing.layers.find(l=>l.id===drawing.currentLayer)!;
 useEffect(()=>{
  setRunAssignment(false);setAssignmentBaseline('');setAssignmentFeedback('');setExerciseEvents([]);setChecked(false);
  if(typeof localStorage!=='undefined'){
   try{
    const data=JSON.parse(localStorage.getItem(localDrawingKey)||'null');
    if(data&&Array.isArray(data.shapes)&&data.shapes.length<=400&&data.shapes.every((x:CadShape)=>
      Number.isInteger(x.id)&&x.id>=1&&['line','poly','rect','circle','arc','dimension'].includes(x.kind)&&
      Array.isArray(x.points)&&x.points.length>=2&&x.points.length<=100&&x.points.every(inRange))){
     const persisted=Array.isArray(data.layers)?data.layers.filter((l:Layer)=>l&&Number.isInteger(l.id)&&l.id>=0&&typeof l.name==='string'&&typeof l.color==='string'&&/^#[0-9a-f]{6}$/i.test(l.color)&&typeof l.visible==='boolean').slice(0,200):initial.layers;
     const layers:Layer[]=[...new Map<number,Layer>([...initial.layers,...persisted].map((l:Layer)=>[l.id,l])).values()];
     for(const shape of data.shapes as CadShape[])if(Number.isInteger(shape.layer)&&shape.layer>=0&&!layers.some(l=>l.id===shape.layer))layers.push({id:shape.layer,name:'Warstwa '+shape.layer,color:palette[shape.layer%palette.length],visible:true});
     setDrawing({shapes:data.shapes,layers,currentLayer:layers.some(l=>l.id===data.currentLayer)?data.currentLayer:0});
     nextId.current=Math.max(1,...data.shapes.map((x:CadShape)=>x.id+1));nextLayer.current=Math.max(3,...layers.map(l=>l.id+1));
    }
   }catch{}
  }
  setWorkshopLoaded(true);
 },[localDrawingKey]);
 useEffect(()=>{
  if(!workshopLoaded||typeof localStorage==='undefined')return;
  try{localStorage.setItem(localDrawingKey,JSON.stringify({shapes:drawing.shapes.slice(-400),layers:drawing.layers,currentLayer:drawing.currentLayer}));}catch{}
 },[workshopLoaded,localDrawingKey,drawing.shapes,drawing.layers,drawing.currentLayer]);

 function tell(text:string){setMessage(text);setLog(old=>[...old.slice(-13),text]);}
 function mark(event:string){if(runAssignment)setExerciseEvents(old=>old.includes(event)?old:[...old,event]);}
 const exerciseChecks=currentAssignment.checks as ExerciseCheck[];
 let originalShapes:CadShape[]=[];try{originalShapes=JSON.parse(assignmentBaseline)||[];}catch{}
 const exerciseResults=runAssignment?evaluateCadExercise(exerciseChecks,originalShapes,drawing.shapes,drawing.layers,exerciseEvents):[];
 function checkAssignment(){
  if(!runAssignment){setAssignmentFeedback('Najpierw rozpocznij zadanie tej lekcji. Wcześniejsze obiekty nie są usuwane.');return;}
  setChecked(true);const missing=exerciseResults.filter(r=>!r.passed);
  setAssignmentFeedback(missing.length?'Jeszcze nie: '+(exerciseResults.length-missing.length)+'/'+exerciseResults.length+' kryteriów. Brakuje: '+missing.map(r=>r.label).join('; ')+'.':'Zaliczone ćwiczenie geometrii i czynności w warsztacie: '+exerciseResults.length+'/'+exerciseResults.length+'. '+(currentAssignment.desktopOnly.length?'Pozostałe polecenia wykonaj w Autodesk — patrz niżej.':'Sprawdź rezultat przed przejściem dalej.'));
 }
 function setLayerVisible(id:number,show:boolean){
  const item=drawing.layers.find(l=>l.id===id);if(!item||item.visible===show)return;
  record({...drawing,layers:drawing.layers.map(l=>l.id===id?{...l,visible:show}:l)});
  if(!show){setSelectedIds(ids=>ids.filter(x=>!drawing.shapes.some(s=>s.id===x&&s.layer===id)));if(chosen?.layer===id)setSelected(undefined);}
  mark('layer-'+(show?'on':'off')+':'+item.name.toLocaleLowerCase('pl'));tell('Warstwa '+item.name+': '+(show?'widoczna.':'ukryta.'));
 }
 function showProperties(){setPropertiesOpen(true);if(chosen)mark('properties');else tell('Properties: zaznacz obiekt, aby odczytać parametry.');}
 function measureArea(){
  if(!chosen){tell('AREA: zaznacz jeden zamknięty obrys.');return;}
  const area=cadArea(chosen);if(area===undefined){tell('AREA: obrys musi być zamknięty.');return;}
  mark('area:'+cadNumber(area));tell('AREA: '+cadNumber(area)+' mm² · '+cadNumber(area/1e6)+' m² · obwód '+cadNumber(cadPerimeter(chosen)??0)+' mm.');
 }
 function countGeometry(){const r=countCadDuplicates(visible);mark('count');if(r.duplicates)mark('duplicate');tell('COUNT: '+r.total+' obiektów · '+r.unique+' różnych położeń i kształtów · duplikaty: '+r.duplicates+'.');}
 function changeLayoutScale(n:number){if(scaleLocked){tell('Odblokuj rzutnię przed zmianą skali.');return;}setLayoutScale(n);setScaleMenuOpen(false);mark('layout:'+n);tell('Podgląd A3 · skala rzutni 1:'+n+'.');}
 function printSheet(){
  if(!layout){setTab('output');tell('PLOT: najpierw wybierz Layout, ustaw skalę rzutni, następnie Drukuj arkusz.');return;}
  const svg=document.querySelector('[data-testid="cad-workspace"] svg[data-testid="cad-canvas"]') as SVGSVGElement|null;
  if(!svg){tell('Nie odnaleziono podglądu arkusza.');return;}
  const win=window.open('','_blank');if(!win){tell('Przeglądarka zablokowała nowe okno. Zezwól na wyskakujące okno wydruku.');return;}
  const paper=paperWindow(size),copy=svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('viewBox',[paper.x,paper.y,paper.width,paper.height].join(' '));copy.setAttribute('width','420mm');copy.setAttribute('height','297mm');copy.setAttribute('style','display:block;width:420mm;height:297mm;');
  win.document.title='TRENERKI · arkusz CAD A3';const css=win.document.createElement('style');css.textContent='@page{size:A3 landscape;margin:0}html,body{margin:0;background:#e0e6ea}svg{display:block;background:white}@media print{button{display:none}html,body{background:white}}';win.document.head.appendChild(css);
  const b=win.document.createElement('button');b.textContent='Drukuj / Zapisz jako PDF (A3, rzeczywisty rozmiar 100%)';b.style.cssText='margin:12px;padding:12px';b.onclick=()=>win.print();win.document.body.append(b,win.document.importNode(copy,true));
  mark('plot');tell('PLOT: otwarto arkusz A3. Wybierz Zapisz jako PDF, rzeczywisty rozmiar 100%. Zweryfikuj PDF poza warsztatem.');
 }
 function record(next:Drawing){setHistory(old=>[...old.slice(-79),drawing]);setFuture([]);setDrawing(next);}
 function updateShapes(shapes:CadShape[]){record({...drawing,shapes});}
 function storeShape(shape:Omit<CadShape,'id'|'layer'>,layer=drawing.currentLayer){
  if(!drawing.layers.find(l=>l.id===layer)?.visible){tell('Włącz widoczność warstwy, aby zobaczyć nowy obiekt.');return;}
  if(!shape.points.every(inRange)){tell('Obiekt przekracza zakres współrzędnych warsztatu.');return;}
  if(drawing.shapes.length>=400){tell('Osiągnięto limit 400 obiektów w pracowni.');return;}
  const id=nextId.current++;
  updateShapes([...drawing.shapes,{...shape,id,layer}]);setSelected(id);setSelectedIds([id]);
  return id;
 }
 // Only a newly drawn LINE completing a simple same-layer loop is automatically merged.
 function storeLine(a:Point,b:Point){
  const layer=drawing.currentLayer,id=nextId.current;
  if(autoClose&&currentLayer.visible&&inRange(a)&&inRange(b)&&distance(a,b)>1e-8){
   const added:CadShape={id,kind:'line',points:[a,b],layer};
   const joined=joinCadLines([...visible,added],id);
   if(joined?.joined.closed){
    nextId.current++;updateShapes([...drawing.shapes.filter(x=>!joined.sourceIds.includes(x.id)),joined.joined]);
    setSelected(id);setSelectedIds([id]);return {id,joined:joined.sourceIds.length};
   }
  }
  const stored=storeShape({kind:'line',points:[a,b]});
  return stored===undefined?undefined:{id:stored,joined:0};
 }
 function resetSession(){setSession(idle);setInput('');setAngleLock(null);setAngleInput('');directionCursor.current=null;}
 function loadPdf(page:CadPdfPage){
  const next:CadPdfUnderlay={...page,origin:{x:0,y:0},opacity:.78,factor:1};setUnderlay(next);mark('pdf-load');setPdfCalibration('idle');setPdfPoints([]);setPdfKnown('');setPdfResult('Podkład wczytany w nominalnym rozmiarze strony. Skalę modelu trzeba skalibrować.');setLayout(false);setPan(false);resetSession();setCamera(fitDrawing([pdfOutline(next)],size));tell('PDFATTACH: '+page.name+' · strona '+page.page+'/'+page.count+'. Wybierz kalibrację.');
 }
 function startPdfCalibration(){
  if(!underlay)return;if(layout||tool!=='select'){tell('Wróć do Model i zakończ bieżące polecenie przed kalibracją PDF.');return;}
  setPan(false);setPdfCalibration('first');setPdfPoints([]);setPdfKnown('');setPdfResult('Kliknij pierwszy koniec znanego wymiaru na podkładzie PDF.');
 }
 function pickPdfPoint(p:Point){
  if(!underlay||layout||pdfCalibration==='idle'||pdfCalibration==='length')return;
  if(p.x<underlay.origin.x||p.x>underlay.origin.x+underlay.width||p.y<underlay.origin.y||p.y>underlay.origin.y+underlay.height){setPdfResult('Wskaż punkt na obszarze PDF.');return;}
  if(pdfCalibration==='first'){setPdfPoints([p]);setPdfCalibration('second');setPdfResult('Kliknij drugi koniec tego samego wymiaru.');return;}
  if(!pdfPoints[0]||distance(pdfPoints[0],p)<=1e-8){setPdfResult('Wskaż drugi, różny punkt.');return;}
  setPdfPoints([pdfPoints[0],p]);setPdfCalibration('length');setPdfResult('Zmierzono '+cadNumber(distance(pdfPoints[0],p))+' jednostek modelu. Wpisz prawdziwą długość w mm.');
 }
 function applyPdfCalibration(){
  if(!underlay||pdfPoints.length!==2)return;
  const known=Number(pdfKnown.trim().replace(',','.')),measured=distance(pdfPoints[0],pdfPoints[1]),factor=cadReferenceFactor(measured,known);
  if(factor===undefined){setPdfResult('Wpisz dodatni rzeczywisty wymiar w mm, np. 4000.');return;}
  const origin=add(pdfPoints[0],multiply(subtract(underlay.origin,pdfPoints[0]),factor));
  const next={...underlay,origin,width:underlay.width*factor,height:underlay.height*factor,factor:underlay.factor*factor};
  if(!inRange(origin)||!inRange({x:origin.x+next.width,y:origin.y+next.height})){setPdfResult('Skala przekracza zakres warsztatu. Sprawdź jednostki.');return;}
  setUnderlay(next);mark('pdf-cal:'+cadNumber(known));setPdfPoints([pdfPoints[0],add(pdfPoints[0],multiply(subtract(pdfPoints[1],pdfPoints[0]),factor))]);setPdfCalibration('idle');setCamera(fitDrawing([pdfOutline(next)],size));setPdfResult('Skala zastosowana: '+cadNumber(known)+' / '+cadNumber(measured)+' = '+cadNumber(factor)+'. Podkład zmieniony, geometria CAD bez zmian. Zweryfikuj drugi niezależny wymiar przez DIST.');tell('PDF: kalibracja na '+cadNumber(known)+' mm.');
 }
 function start(next:Tool){
  if(pdfCalibration!=='idle'){setPdfCalibration('idle');setPdfPoints([]);}
  if(layout){tell('Otwórz Model, aby edytować rysunek.');return;}
  setPan(false);setInput('');setAngleLock(null);setAngleInput('');directionCursor.current=null;directionRef.current=0;setTypedDirection(0);
  if(screenWidth>=650)requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('[data-testid="cad-command"]')?.focus({preventScroll:true}));
  const firstSelected=visible.find(shape=>selectedVisible.includes(shape.id))??chosen;
  const selecting=modify.has(next)&&!firstSelected;
  setSession({tool:next,points:[],target:modify.has(next)?firstSelected?.id:undefined,selecting});
  if(next!=='select')setLastCommand(next);
  if(next==='hatch'){setTab('home');setPanel('draw');}
  tell(next==='select'?'Wskaż krawędź obiektu.':tools[next].name+' · '+promptFor({tool:next,points:[],selecting}));
 }
 function undo(){
  const previous=history.at(-1);
  if(!previous){tell('Historia rysunku jest pusta.');return;}
  setFuture(old=>[drawing,...old]);setHistory(history.slice(0,-1));setDrawing(previous);setSelected(undefined);setSelectedIds([]);resetSession();
  mark('undo');tell('Cofnięto ostatnią zmianę rysunku.');
 }
 function redo(){
  if(!future.length)return;
  setHistory(old=>[...old,drawing]);setDrawing(future[0]);setFuture(future.slice(1));setSelected(undefined);setSelectedIds([]);resetSession();mark('redo');tell('Ponowiono zmianę rysunku.');
 }
 function endPolyline(close:boolean){
  if(points.length<2){resetSession();return;}
  const repeated=points.length>3&&distance(points[0],points.at(-1)!)<=1e-5;
  const vertices=repeated?points.slice(0,-1):points;
  const id=storeShape({kind:'poly',points:vertices,closed:(close||repeated)&&vertices.length>=3});
  if(id){resetSession();tell(close?'Zamknięto polilinię.':'Zakończono polilinię.');}
 }
 function performMirror(eraseSource:boolean){
  if(!session.mirrorAxis)return;
  const ids=selectedVisible.length?selectedVisible:session.target!==undefined?[session.target]:[];
  const result=mirrorCadSelection(drawing.shapes,ids,session.mirrorAxis[0],session.mirrorAxis[1],
   eraseSource,nextId.current);
  if(!result){tell('MIRROR nie powiódł się: zaznacz obiekty, wybierz dwa różne punkty osi i sprawdź limit obiektów.');return;}
  nextId.current=result.nextId;
  updateShapes(result.shapes);
  setSelectedIds(result.ids);setSelected(result.ids.at(-1));resetSession();
  mark('mirror');tell('MIRROR: odbito '+ids.length+' '+countObjects(ids.length)+'. '+(eraseSource?'Oryginały usunięte.':'Oryginały zachowane.'));
 }
 function performScale(factor:number){
  if(!first||!target||!Number.isFinite(factor)||factor<=0){tell('SCALE: wybierz obiekt, bazę i dodatni współczynnik.');return;}
  const ids=selectedVisible.length?selectedVisible:[target.id];
  const updated=transformCadSelection(drawing.shapes,ids,p=>add(first,multiply(subtract(p,first),factor)));
  if(!updated.filter(shape=>ids.includes(shape.id)).every(shape=>shape.points.every(inRange))){tell('Obiekt wychodzi poza bezpieczny zakres współrzędnych.');return;}
  updateShapes(updated);setSelectedIds(ids);setSelected(ids.at(-1));resetSession();
  mark('scale');tell('SCALE: przeskalowano '+ids.length+' '+countObjects(ids.length)+' ×'+cadNumber(factor)+'.');return true;
 }
 function scaleByReference(known:number){
  const measured=session.reference?.length;
  const factor=measured===undefined?undefined:cadReferenceFactor(measured,known);
  if(factor===undefined){tell('Reference: obie długości muszą być dodatnie. Sprawdź jednostki.');return;}
  if(performScale(factor))mark('reference');
 }
 function performRotate(degrees:number){
  if(!first||!Number.isFinite(degrees))return;
  const ids=selectedVisible.length?selectedVisible:session.target!==undefined?[session.target]:[];
  if(!ids.length){tell('ROTATE: najpierw zaznacz obiekt.');return;}
  const updated=rotateCadSelection(drawing.shapes,ids,first,degrees);
  if(!updated.filter(shape=>ids.includes(shape.id)).every(shape=>shape.points.every(inRange))){
   tell('ROTATE: część obiektów wyszłaby poza bezpieczny zakres współrzędnych.');return;
  }
  updateShapes(updated);setSelectedIds(ids);setSelected(ids.at(-1));resetSession();
  mark('rotate');tell('ROTATE: obrócono '+ids.length+' '+countObjects(ids.length)+' o '+cadNumber(degrees)+'° względem '+cadCoordinates(first)+'.');
 }
 function finish(close=false){
  if(session.mirrorAxis){performMirror(false);return;}
  if(tool==='hatch'){
   if(!session.boundaries?.length){resetSession();return;}
   updateShapes(drawing.shapes.map(s=>session.boundaries?.includes(s.id)?{...s,fill:pattern}:s));resetSession();mark('hatch');tell('Zastosowano wypełnienie.');return;
  }
  if(session.selecting){
   const candidate=selectedVisible[0]??target?.id;
   if(candidate!==undefined){setSession({...session,target:candidate,selecting:false});tell('Zatwierdzono wybór '+selectedVisible.length+' obiektów. Wskaż punkt bazowy.');}
   else tell('Zaznacz obiekty, przeciągnij okno lub wpisz ALL.');
   return;
  }
  if(close&&points.length<3){tell('Do zamknięcia wskaż co najmniej trzy różne punkty.');return;}
  if(tool==='poly'){endPolyline(close);return;}
  if(tool==='line'){
   if(close&&distance(latest!,first)>1e-5){
    const result=storeLine(latest!,first);if(!result)return;
    resetSession();tell(result.joined?'AUTO JOIN: '+result.joined+' linii → 1 zamknięta polilinia. Kliknij jedną krawędź lub użyj MOVE.':'Dodano odcinek zamykający. LINE pozostają osobne; użyj JOIN.');return;
   }
   resetSession();tell('Zakończono polecenie LINE.');return;
  }
  if(tool==='select'&&lastCommand){start(lastCommand);return;}
  resetSession();
 }
 function cancel(){
  if(tool!=='select')mark('cancel:'+tool);
  if(tool==='poly'&&points.length>=2){endPolyline(false);return;}
  if(tool==='select'){setSelected(undefined);setSelectedIds([]);}
  resetSession();setPan(false);tell('Anulowano polecenie lub wyczyszczono zaznaczenie.');
 }
 function clearSelection(){
  setSelected(undefined);setSelectedIds([]);
  if(session.selecting)setSession({...session,target:undefined});
  tell('Wyczyszczono zaznaczenie.');
 }
 function selectOneById(id:number,remove=false,location?:Point){
  if(layout||pan||!visible.some(shape=>shape.id===id))return;
  if(tool!=='select'&&!session.selecting)return;
  if(location){
   const point=worldPoint(location,view,size);
   // Touch targets on close parallel lines may overlap. Select by actual CAD
   // distance, not by whichever invisible SVG hit area is on top.
   const hits=nearestCadObjects(visible,point,baseTolerance);
   if(hits.length){
    if(selectionCycling&&hits.length>1){
     const key=hits.map(hit=>hit.id).join(',');
     const index=key===lastCycle.current.ids?(lastCycle.current.index+1)%hits.length:0;
     lastCycle.current={ids:key,index};id=hits[index].id;
     tell('CYCLING: nakładający się obiekt '+(index+1)+'/'+hits.length+'.');
    }else{
     const first=hits[0],underPointer=hits.find(hit=>hit.id===id);
     id=underPointer&&Math.abs(underPointer.distance-first.distance)<1e-6?underPointer.id:first.id;
    }
   }
  }
  const ids=remove?mergeCadSelection(selectedVisible,[id],true):
   selectionHold||session.selecting?mergeCadSelection(selectedVisible,[id]):[id];
  setSelectedIds(ids);setSelected(ids.at(-1));
  if(session.selecting)setSession({...session,target:ids[0],selecting:true});
  tell('Lewy klik: '+(remove?'odjęto':'wybrano')+' obiekt '+id+'. Zaznaczone: '+ids.length+'.');
 }
 function selectAll(){
  if(layout){tell('Zaznaczaj obiekty w Model Space.');return;}
  const ids=visible.map(shape=>shape.id);
  setSelectedIds(ids);setSelected(ids.at(-1));
  if(session.selecting&&ids.length)setSession({...session,target:ids[0],selecting:false});
  tell('Zaznaczono wszystkie widoczne obiekty: '+ids.length+'. Wpisz MOVE, COPY lub SCALE.');
 }
 function selectWindow(startPx:Point,endPx:Point,remove:boolean){
  const from=worldPoint(startPx,view,size),to=worldPoint(endPx,view,size);
  const result=selectCadWindow(visible,from,to);
  const ids=remove?mergeCadSelection(selectedVisible,result.ids,true):
   selectionHold||session.selecting?mergeCadSelection(selectedVisible,result.ids):result.ids;
  setSelectedIds(ids);setSelected(ids.at(-1));
  if(session.selecting&&ids.length)setSession({...session,target:ids[0],selecting:false});
  tell((result.direction==='window'?'Okno: całkowicie objęte':'Przecięcie: objęte lub dotknięte')+' · '+result.ids.length+' obiektów. Łącznie zaznaczono '+ids.length+'.');
 }
 function selectConnected(){
  if(layout||selected===undefined){tell('Kliknij krawędź łańcucha w Modelu.');return;}
  const trace=traceCadLines(visible,selected);
  if(!trace?.valid){tell('Nie znaleziono prostego łańcucha LINE. Rozgałęzienia wybieraj osobno.');return;}
  setSelectedIds(trace.sourceIds);setSelected(selected);tell('Zaznaczono cały łańcuch: '+trace.sourceIds.length+' odcinków. JOIN łączy je w jeden obiekt.');
 }
 function join(){
  if(layout){tell('Połącz obiekty w przestrzeni Model.');return;}
  if(selected===undefined){tell('JOIN: kliknij jedną krawędź połączonego łańcucha albo zaznacz kilka linii, potem JOIN.');return;}
  if(chosen?.kind==='poly'&&chosen.closed&&selectedVisible.length===1){tell('Ten zamknięty obrys jest już jedną polilinią. Użyj MOVE lub HATCH.');return;}
  const connected=selectedVisible.length>1?joinCadLines(visible,selected,selectedVisible):joinCadLines(visible,selected);
  if(!connected){tell('JOIN: wybierz jeden ciąg odcinków LINE na tej samej warstwie. Szczeliny, rozgałęzienia i rozłączne zaznaczenie nie są łączone. Włącz F3 → Koniec.');return;}
  updateShapes([...drawing.shapes.filter(s=>!connected.sourceIds.includes(s.id)),connected.joined]);
  setSelected(connected.joined.id);setSelectedIds([connected.joined.id]);resetSession();
  mark('join');tell('JOIN: połączono '+connected.sourceIds.length+' odcinki w '+(connected.joined.closed?'zamkniętą':'otwartą')+' polilinię. Możesz przesunąć ją przez MOVE.');
 }
 function erase(){
  if(layout)return;
  const ids=selectedVisible.length?selectedVisible:chosen?[chosen.id]:[];
  if(!ids.length){tell('Zaznacz obiekty, które chcesz usunąć.');return;}
  updateShapes(drawing.shapes.filter(s=>!ids.includes(s.id)));setSelected(undefined);setSelectedIds([]);resetSession();
  tell('Usunięto '+ids.length+' obiektów.');
 }
 function atPointer(pixel:Point){
  const raw=worldPoint(pixel,view,size);
  const snapShapes:CadShape[]=tool==='poly'&&points.length>=2?[...visible,{id:-1,kind:'poly',points,layer:drawing.currentLayer}]:visible;
  const snapped=osnap&&tool!=='select'&&!session.selecting?snapPoint(raw,snapShapes,baseTolerance,snapModes):undefined;
  if(snapped){if(otrack)polarAnchor.current=snapped.point;return snapped;}
  if(otrack&&osnap&&polarAnchor.current){
   const projected=objectSnapTracking(raw,polarAnchor.current,baseTolerance);
   if(projected)return projected;
  }
  const gridSize=50;
  let point=snapGrid?{x:Math.round(raw.x/gridSize)*gridSize,y:Math.round(raw.y/gridSize)*gridSize}:raw;
  if(ortho&&latest&&['line','poly','move','copy','mirror','dist'].includes(tool)){
   point=Math.abs(point.x-latest.x)>=Math.abs(point.y-latest.y)?{x:point.x,y:latest.y}:{x:latest.x,y:point.y};
   return {point,label:'ORTHO 90°'};
  }
  if(polar&&latest&&['line','poly','move','copy','dist'].includes(tool)){
   const guide=polarTracking(point,latest,polarStep);
   if(guide)return guide;
  }
  return {point,label:''};
 }
 function applyChange(shape:CadShape,copy:boolean,text:string){
  if(!shape.points.every(inRange)){tell('Obiekt przekracza zakres współrzędnych warsztatu.');return;}
  if(copy){
   const {id:_id,layer,...data}=shape;
   if(!storeShape(data,layer))return;
  }else updateShapes(drawing.shapes.map(s=>s.id===shape.id?shape:s));
  resetSession();tell(text);
 }
 function accept(point:Point){
  directionCursor.current=null;setAngleLock(null);setAngleInput('');
  setLast(point);
  setSession({...session,points:[...points,point]});
 }
 function pick(point:Point,remove=false){
  if(layout||pan)return;
  if(!inRange(point)){tell('Współrzędne przekraczają zakres warsztatu.');return;}
  const ordered=[...visible].reverse();
  if(tool==='select'||session.selecting||(tool==='offset'&&session.target===undefined)||tool==='trim'){
   if(tool==='offset'&&session.amount===undefined){tell(prompt);return;}
   const closest=nearestCadObjects(visible,point,baseTolerance)[0];
   const hit=(closest?visible.find(s=>s.id===closest.id):undefined)??ordered.find(s=>s.fill&&contains(s,point));
   if(!hit){
    if(tool==='select'&&!selectionHold){setSelected(undefined);setSelectedIds([]);}
    tell('Wskaż krawędź obiektu lub zaznacz obiekty oknem.');return;
   }
   if(tool==='select'||session.selecting){
    const ids=remove?mergeCadSelection(selectedVisible,[hit.id],true):
     selectionHold||session.selecting?mergeCadSelection(selectedVisible,[hit.id]):[hit.id];
    setSelectedIds(ids);setSelected(ids.at(-1));
    if(session.selecting)setSession({...session,target:ids[0],selecting:true});
    tell((remove?'Odjęto obiekt. ':'Dodano obiekt. ')+'Zaznaczono: '+ids.length+'.');
    return;
   }
   setSelected(hit.id);setSelectedIds([hit.id]);
   if(tool==='trim'){
    const remaining=trimLine(hit,visible,point);
    if(remaining){
     if(drawing.shapes.length>=400&&remaining.length>1){tell('Usuń jeden obiekt przed rozdzieleniem odcinka.');return;}
     const parts=remaining.map((s,i)=>i?{...s,id:nextId.current++}:s);
     updateShapes(drawing.shapes.flatMap(s=>s.id===hit.id?parts:[s]));
     tell('Przycięto wybrany fragment. Możesz przyciąć kolejny odcinek.');
    }else tell('Wybierz odcinek, który przecina inna widoczna krawędź.');
   }else if(session.selecting||tool==='offset')setSession({...session,target:hit.id});
   else tell('Zaznaczono obiekt '+hit.id+'.');
   return;
  }
  if(tool==='hatch'){
   const boundary=ordered.find(s=>isClosed(s)&&contains(s,point));
   if(!boundary){tell('Wskaż punkt wewnątrz zamkniętego obrysu.');return;}
   const ids=session.boundaries??[];
   setSession({...session,boundaries:ids.includes(boundary.id)?ids.filter(id=>id!==boundary.id):[...ids,boundary.id]});
   tell('Sprawdź podgląd kreskowania i zatwierdź Enterem.');return;
  }
  if(tool==='offset'&&target){
   const shifted=offsetShape(target,session.amount!,point);
   if(shifted)applyChange(shifted,true,'Utworzono obiekt odsunięty o '+cadNumber(session.amount!)+'.');
   else tell('Odsunięcie w tej pracowni działa na liniach i okręgach. Sprawdź też promień.');
   return;
  }
  if(session.mirrorAxis){tell('MIRROR: wybierz Tak lub Nie, aby zakończyć odbicie.');return;}
  if(session.reference){
   const r=session.reference;
   if(r.length===undefined){
    if(!r.start){setSession({...session,reference:{...r,start:point}});return;}
    const length=distance(r.start,point);
    if(length<=1e-8){tell('Reference: wskaż dwa różne punkty.');return;}
    setSession({...session,reference:{length}});tell('Stara długość: '+cadNumber(length)+' mm. Wpisz nową długość.');return;
   }
   if(r.pickNew){if(!r.newStart){setSession({...session,reference:{...r,newStart:point}});return;}scaleByReference(distance(r.newStart,point));return;}
   tell('Wpisz nową długość lub P, aby wskazać dwa punkty.');return;
  }
  if(tool==='rect'&&session.rectSize){
   const {width,height}=session.rectSize;
   if(first&&width!==undefined&&height!==undefined){
    const corner=cadRectangleCorner(first,width,height,point);
    if(corner&&storeShape({kind:'rect',points:[first,corner]})){setLast(corner);resetSession();tell('Prostokąt · '+cadNumber(width)+' × '+cadNumber(height)+' mm');}
   }else tell('Najpierw wpisz oba wymiary prostokąta.');
   return;
  }
  if(tool==='id'){mark('id:'+cadNumber(point.x)+','+cadNumber(point.y));setLast(point);resetSession();tell('ID: X = '+cadNumber(point.x)+' · Y = '+cadNumber(point.y)+' · Z = 0');return;}
  if(!first){accept(point);return;}
  if(tool!=='copy'&&distance(point,latest!)<1e-8){tell('Wybierz punkt różny od poprzedniego.');return;}
  if(tool==='line'){
   const result=storeLine(latest!,point);
   if(result?.joined){setLast(point);resetSession();tell('AUTO JOIN: '+result.joined+' linii → 1 zamknięta polilinia. Kliknij jedną krawędź, MOVE przesunie wszystko, HATCH wypełni środek.');}
   else if(result){accept(point);tell('Odcinek · długość '+cadNumber(distance(latest!,point))+' mm');}
  }else if(tool==='poly'&&autoClose&&points.length>=3&&distance(point,first)<=1e-5){
   endPolyline(true);
  }else if(tool==='poly'||(tool==='arc'&&points.length===1)||((tool==='dimlinear'||tool==='dimaligned')&&points.length===1)){
   accept(point);
  }else if(tool==='rect'){
   if(Math.abs(point.x-first.x)<1e-8||Math.abs(point.y-first.y)<1e-8){tell('Prostokąt potrzebuje dwóch różnych wymiarów.');return;}
   if(storeShape({kind:'rect',points:[first,point]})){setLast(point);resetSession();tell('Prostokąt · '+cadNumber(Math.abs(point.x-first.x))+' × '+cadNumber(Math.abs(point.y-first.y)));}
  }else if(tool==='circle'){
   const radius=distance(first,point)/(session.diameter?2:1);
   const rim=add(first,multiply(subtract(point,first),session.diameter?.5:1));
   if(storeShape({kind:'circle',points:[first,rim]})){resetSession();tell('Okrąg · R '+cadNumber(radius)+' · Ø '+cadNumber(radius*2));}
  }else if(tool==='arc'){
   if(!arcData([first,latest!,point])){tell('Wybierz trzeci punkt poza prostą dwóch poprzednich punktów.');return;}
   if(storeShape({kind:'arc',points:[first,latest!,point]})){setLast(point);resetSession();tell('Utworzono łuk przez trzy punkty.');}
  }else if(tool==='dist'){
   setLast(point);resetSession();mark('dist:'+cadNumber(distance(first,point)));tell('Odległość '+cadNumber(distance(first,point))+' · ΔX '+cadNumber(point.x-first.x)+' · ΔY '+cadNumber(point.y-first.y));
  }else if(tool==='dimlinear'||tool==='dimaligned'){
   if(storeShape({kind:'dimension',points:[...points,point],aligned:tool==='dimaligned'})){resetSession();tell('Dodano wymiar do rysunku.');}
  }else if(target&&(tool==='move'||tool==='copy')){
   const delta=subtract(point,first),ids=selectedVisible.length?selectedVisible:[target.id];
   const shifted=transformCadSelection(drawing.shapes,ids,p=>add(p,delta));
   const moved=shifted.filter(shape=>ids.includes(shape.id));
   if(!moved.every(shape=>shape.points.every(inRange))){tell('Obiekty wyszłyby poza dozwolony zakres współrzędnych.');return;}
   if(tool==='copy'){
    const result=copyCadSelection(drawing.shapes,ids,nextId.current);
    if(!result){tell('Nie można skopiować tej liczby obiektów.');return;}
    nextId.current=result.nextId;
    updateShapes(transformCadSelection(result.shapes,result.newIds,p=>add(p,delta)));
    setSelectedIds(result.newIds);setSelected(result.newIds.at(-1));
   }else{
    updateShapes(shifted);
    setSelectedIds(ids);setSelected(ids.at(-1));
   }
   setLast(point);resetSession();
   mark(tool);tell((tool==='copy'?'Skopiowano ':'Przesunięto ')+ids.length+' '+countObjects(ids.length)+' o '+cadCoordinates(delta)+'.');
  }else if(target&&tool==='rotate'){
   const angle=Math.atan2(point.y-first.y,point.x-first.x)*180/Math.PI;
   performRotate(angle);
  }else if(target&&tool==='mirror'){
   if(distance(point,first)<1e-6){tell('MIRROR: punkty osi muszą być różne.');return;}
   setSession({...session,points:[first,point],mirrorAxis:[first,point]});
   tell('MIRROR: usunąć obiekty źródłowe? [Tak/Nie] <Nie>. Enter zachowuje oryginały.');
  }
 }
 function zoom(factor:number,at:Point={x:size.width/2,y:size.height/2}){mark('zoom');setCamera(old=>zoomCamera(old??view,size,factor,at));}
 function shift(delta:Point){if(delta.x||delta.y)mark('pan');setCamera(old=>{const c=old??view;return {...c,center:add(c.center,{x:-delta.x*c.unitsPerPixel,y:delta.y*c.unitsPerPixel})};});}
 function fit(){mark('zoom');setCamera(fitDrawing(fittedObjects,size));tell('Dopasowano widok do zasięgu widocznych obiektów.');}
 function flags(command:string){
  switch(command){
   case 'F3':setOsnap(v=>!v);return true;
   case 'F7':mark('F7');setGrid(v=>!v);return true;
   case 'F8':mark('F8');setOrtho(v=>!v);setPolar(false);return true;
   case 'F9':setSnapGrid(v=>!v);return true;
   case 'F10':mark('F10');setPolar(v=>!v);setOrtho(false);return true;
   case 'F11':setOtrack(v=>!v);return true;
   case 'F12':setDynamic(v=>!v);return true;
   case 'F2':setExpandLog(v=>!v);return true;
   default:return false;
  }
 }
 function runCommand(raw:string){
  const command=raw.trim().toUpperCase().replace(/^[_.]+(?=[A-Z])/,'');
  const number=scalar(command);
  setInput('');
  if(flags(command))return;
  if(['PDFATTACH','PDF','PDFIMPORT'].includes(command)){setTab('insert');setPdfPanelOpen(true);tell(command==='PDFIMPORT'?'PDFIMPORT w Autodesk importuje wektory. Warsztat obsługuje bezpieczny podkład PDFATTACH, nie konwersję do DWG.':'Wybierz plik PDF lub przykład, a następnie skalibruj podkład.');return;}
  if(['ESC','ESCAPE'].includes(command)){if(pdfCalibration!=='idle'){setPdfCalibration('idle');setPdfPoints([]);setPdfResult('Kalibracja anulowana.');}else cancel();return;}
  if(session.mirrorAxis){
   if(['N','NO','NIE',''].includes(command)){performMirror(false);return;}
   if(['Y','YES','T','TAK'].includes(command)){performMirror(true);return;}
   tell('MIRROR: wpisz N, aby zachować oryginały, lub Y, aby je usunąć.');return;
  }
  if(['CTRL+Z','UNDO','U'].includes(command)){
   if(command==='U'&&(tool==='line'||tool==='poly')&&points.length>1){
    if(tool==='line'&&history.length){
     setDrawing(history.at(-1)!);setHistory(history.slice(0,-1));setFuture([]);setSelected(undefined);
    }
    setSession({...session,points:points.slice(0,-1)});setLast(points.at(-2));tell('Cofnięto ostatni odcinek polecenia.');return;
   }
   undo();return;
  }
  if(['CTRL+Y','REDO'].includes(command)){redo();return;}
  if(['CTRL+W','SELECTIONCYCLING'].includes(command)){setSelectionCycling(v=>!v);tell('Przełączono wybór nakładających się obiektów.');return;}
  if(['ALL','CTRL+A','SELECTALL'].includes(command)){selectAll();return;}
  if(command==='SELECTCHAIN'){selectConnected();return;}
  if(['DESELECT','CLEARSELECTION'].includes(command)){clearSelection();return;}
  if(command==='SELECT'){setSession({tool:'select',points:[]});tell('Wybieraj obiekty pojedynczo lub oknem.');return;}
  if(['E','ERASE','DELETE'].includes(command)){erase();return;}
  if(['JOIN','J','PEDIT'].includes(command)){join();return;}
  if(['LA','LAYER'].includes(command)){setTab('home');setPanel('layers');setLayersOpen(true);return;}
  if(['PROPERTIES','PR','CTRL+1'].includes(command)){showProperties();return;}
  if(['AREA','AA'].includes(command)){measureArea();return;}
  if(command==='COUNT'){countGeometry();return;}
  if(['PLOT','PRINT','CTRL+P'].includes(command)){printSheet();return;}
  if(['REGEN','REGENALL'].includes(command)){tell('Odświeżono widok geometrii.');return;}
  if(command==='MODEL'){setLayout(false);setPan(false);mark('model');return;}
  if(command==='LAYOUT'){cancel();setLayout(true);setPan(false);mark('layout');return;}
  if(['ZOOM','Z','ZOOM E','ZOOM EXTENTS','ZE'].includes(command)){fit();return;}
  if(['PAN','P'].includes(command)&&!(command==='P'&&session.reference)){setPan(v=>!v);tell('Przesuń widok przez przeciągnięcie.');return;}
  if(!command){finish();return;}
  if((command==='C'||command==='CLOSE')&&(tool==='poly'||tool==='line')&&points.length>=2){finish(true);return;}
  if((command==='D'||command==='DIAMETER')&&tool==='circle'&&first){setSession({...session,diameter:true});return;}
  if(tool==='rect'&&first&&['D','DIMENSIONS','WYMIARY'].includes(command)){setSession({...session,rectSize:{}});return;}
  if(tool==='scale'&&first&&target&&['R','REFERENCE','ODNIESIENIE'].includes(command)){setSession({...session,reference:{}});return;}
  if(session.reference){const r=session.reference;if(command==='@'&&r.length===undefined&&!r.start&&first){pick(first);return;}if(['P','POINTS'].includes(command)&&r.length!==undefined){setSession({...session,reference:{...r,pickNew:true}});return;}if(Number.isFinite(number)&&!r.pickNew){if(number<=0){tell('Podaj dodatnią długość.');return;}if(r.length===undefined){setSession({...session,reference:{length:number}});tell('Stara długość: '+cadNumber(number)+' mm. Wpisz nową.');}else scaleByReference(number);return;}}
  if(tool==='rect'&&first&&session.rectSize&&Number.isFinite(number)){const r=session.rectSize;if(number<=0){tell('Wymiar musi być dodatni.');return;}if(r.width===undefined){setSession({...session,rectSize:{width:number}});return;}if(r.height===undefined){setSession({...session,rectSize:{...r,height:number}});tell('Kliknij stronę od punktu bazowego.');return;}tell('Kliknij kierunek narożnika, aby zakończyć.');return;}
  if(tool==='offset'&&session.amount===undefined&&Number.isFinite(number)){
   if(number>0)setSession({...session,amount:number});
   else tell('Odległość musi być większa od zera.');
   return;
  }
  if(tool==='circle'&&first&&Number.isFinite(number)){
   if(number>0)pick({x:first.x+number,y:first.y});else tell('Wymiar okręgu musi być dodatni.');
   return;
  }
  if((tool==='rotate'||tool==='scale')&&first&&target&&Number.isFinite(number)){
   if(tool==='rotate'){performRotate(number);return;}
   performScale(number);return;
  }
  if(latest&&!session.selecting&&!session.reference&&!session.rectSize&&Number.isFinite(number)&&['line','poly','move','copy','dist','mirror','dimlinear','dimaligned'].includes(tool)){
   if(number<=0){tell('Podaj dodatnią długość w mm.');return;}
   const current=directionCursor.current;
   const angle=angleLock??(current?cadDirection(latest,current,ortho,polar?polarStep:0):undefined);
   const point=directCadDistance(latest,number,angle??directionRef.current);
   if(point){pick(point);return;}
   tell('Długość wykracza poza zakres ćwiczenia.');return;
  }
  if(tool==='rect'&&first&&!session.rectSize){
   const pair=/^([0-9]+(?:\.[0-9]+)?)\s*[X×]\s*([0-9]+(?:\.[0-9]+)?)$/.exec(command);
   if(pair){const corner=cadRectangleCorner(first,Number(pair[1]),Number(pair[2]),directionCursor.current??{x:first.x+1,y:first.y+1});if(corner)pick(corner);else tell('Podaj poprawne dodatnie wymiary.');return;}
  }
  const point=readCadPoint(command,session.reference?.pickNew?session.reference.newStart??latest??last:session.reference?.start??latest??last);
  if(point){pick(point);return;}
  if(Object.hasOwn(aliasMap,command)){start(aliasMap[command]);return;}
  tell('Nie rozpoznano wpisu „'+raw.slice(0,50)+'”. Użyj polecenia z wstążki lub wpisz punkt, np. 1200,800 albo @600<30.');
 }
 useEffect(()=>{if(shortcut&&runId)runCommand(shortcut);},[runId]);
 useLabKeys('cad-workspace',event=>{
  if(flags(event.key))return true;
  if(event.key==='Escape'){if(pdfCalibration!=='idle'){setPdfCalibration('idle');setPdfPoints([]);setPdfResult('Kalibracja anulowana.');}else cancel();return true;}
  const tag=(event.target as Element).tagName.toUpperCase();
  if((event.ctrlKey||event.metaKey)&&event.key==='1'){showProperties();return true;}
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='p'){printSheet();return true;}
  if((event.ctrlKey||event.metaKey)&&event.key==='0'){setCleanScreen(v=>!v);return true;}
  if(tag==='INPUT'&&(event.target as Element).closest('[data-testid="cad-command"], [data-testid="cad-dynamic-input"]')){
   if(event.key==='Tab'&&!event.shiftKey&&dynamic&&latest&&angleRef.current&&event.target!==angleRef.current){angleRef.current.focus();angleRef.current.select();return true;}
   if(!input&&(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){undo();return true;}
   if(!input&&(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='y'){redo();return true;}
  }
  if(tag==='INPUT'||tag==='TEXTAREA'||(event.target as HTMLElement).isContentEditable)return false;
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='a'){selectAll();return true;}
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='w'){setSelectionCycling(v=>!v);return true;}
  if(event.ctrlKey&&event.key.toLowerCase()==='z'){undo();return true;}
  if(event.ctrlKey&&event.key.toLowerCase()==='y'){redo();return true;}
  if(event.key==='Delete'){erase();return true;}
  const canvasFocused=!!(event.target as Element).closest('svg[data-testid="cad-canvas"]');
  if(canvasFocused||tool!=='select'){
   if((canvasFocused||!(event.target as Element).closest('[role="button"],button'))&&(event.key==='Enter'||event.key===' ')){finish();return true;}
   if(!event.ctrlKey&&!event.altKey&&!event.metaKey&&event.key.length===1&&event.key!==' '){
    setInput(event.key);if(dynamic&&latest&&dynamicRef.current){dynamicRef.current.focus();}else commandRef.current?.focus();return true;
   }
  }
  return false;
 });

 function addLayer(){
  const name=layerName.trim().slice(0,24);
  if(!name||drawing.layers.some(l=>l.name.toLowerCase()===name.toLowerCase())){tell('Podaj nową, unikalną nazwę warstwy.');return;}
  const id=nextLayer.current++;
  record({...drawing,currentLayer:id,layers:[...drawing.layers,{id,name,color:palette[id%palette.length],visible:true}]});
  setNewLayer(false);setLayerName('');tell('Utworzono i aktywowano warstwę '+name+'.');
 }
 const candidate=pointer&&!layout&&!pan?atPointer(pointer):undefined;
 const numericPreview=latest&&!session.reference&&!session.rectSize&&['line','poly','move','copy','dist','mirror'].includes(tool)&&scalar(input.trim())>0?directCadDistance(latest,scalar(input.trim()),angleLock??directionRef.current):undefined;
 const lockedPoint=angleLock!==null&&latest&&candidate?directCadDistance(latest,distance(latest,candidate.point),angleLock):undefined;
 const cursorPoint=numericPreview??lockedPoint??candidate?.point;
 const pointerWorld=pointer&&!layout&&!pan?worldPoint(pointer,view,size):undefined;
 const hitId=pointerWorld&&(tool==='select'||session.selecting)?nearestCadObjects(visible,pointerWorld,baseTolerance)[0]?.id:undefined;
 const snapLine=cursorPoint&&candidate?.label==='Koniec'?visible.find(x=>x.kind==='line'&&x.layer===drawing.currentLayer&&x.points.some(p=>distance(p,cursorPoint)<=1e-5)):undefined;
 const hoverId=hitId??snapLine?.id;
 const hoverTrace=hoverId===undefined?undefined:traceCadLines(visible,hoverId);
 const wouldJoin=autoClose&&tool==='line'&&latest&&cursorPoint&&candidate?.label==='Koniec'&&distance(latest,cursorPoint)>1e-5?
  joinCadLines([...visible,{id:-1,kind:'line',points:[latest,cursorPoint],layer:drawing.currentLayer}],-1):undefined;
 const joinReady=!!wouldJoin?.joined.closed;
 const hoverIds=new Set(joinReady?wouldJoin!.sourceIds:hoverTrace?.valid?hoverTrace.sourceIds:hoverId===undefined?[]:[hoverId]);
 const drawingPreview:SceneObject[]=[];
 const draft=(kind:CadShape['kind'],vertices:Point[],aligned?:boolean)=>{
  if(vertices.length>1&&distance(vertices[0],vertices[1])>1e-8)drawingPreview.push({shape:{id:0,kind,points:vertices,layer:currentLayer.id,aligned},color:currentLayer.color,preview:true});
 };
 if(first&&!layout){
  if(tool==='poly'&&points.length>1)draft('poly',cursorPoint?[...points,cursorPoint]:points);
  else if(cursorPoint&&['line','poly','move','copy','dist','mirror'].includes(tool))draft('line',[latest!,cursorPoint]);
  else if(cursorPoint&&tool==='rect'){const corner=session.rectSize?.width!==undefined&&session.rectSize?.height!==undefined?cadRectangleCorner(first,session.rectSize.width,session.rectSize.height,cursorPoint):cursorPoint;if(corner)draft('rect',[first,corner]);}
  else if(cursorPoint&&tool==='circle')draft('circle',[first,session.diameter?multiply(add(first,cursorPoint),.5):cursorPoint]);
  else if(cursorPoint&&tool==='arc')draft(points.length===2?'arc':'line',[...points,cursorPoint]);
  else if(cursorPoint&&(tool==='dimlinear'||tool==='dimaligned'))draft(points.length===2?'dimension':'line',[...points,cursorPoint],tool==='dimaligned');
 }
 const objects:SceneObject[]=visible.map(shape=>({
  shape:session.boundaries?.includes(shape.id)?{...shape,fill:pattern}:shape,
  color:drawing.layers.find(l=>l.id===shape.layer)!.color,selected:!layout&&selectedVisible.includes(shape.id),hovered:!layout&&hoverIds.has(shape.id),
 }));
 const ribbonButton=(t:Exclude<Tool,'select'>)=><Pressable key={t} accessibilityRole="button"
   accessibilityLabel={tools[t].label+' · '+tools[t].name} accessibilityState={{selected:tool===t}} onPress={()=>start(t)}
   style={{minWidth:65,maxWidth:76,alignItems:'center',justifyContent:'center',paddingHorizontal:5,paddingVertical:8,
    borderRadius:3,backgroundColor:tool===t?'#506d80':'transparent',gap:4,minHeight:64}}>
   <CadRibbonIcon tool={t==='id'?'dist':t} size={28}/>
   <Text style={{color:'#e9f0f5',fontSize:10,fontWeight:'700',textAlign:'center'}}>{tools[t].name}</Text>
  </Pressable>;
 const extraRibbonButton=(name:string,toolIcon:'join'|'erase'|'text'|'layer'|'select'|'zoom'|'pan',
    action:()=>void,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={name} disabled={disabled} onPress={action}
    style={{minWidth:66,justifyContent:'center',alignItems:'center',gap:4,padding:6,opacity:disabled?0.38:1}}>
    <CadRibbonIcon tool={toolIcon} size={26}/>
    <Text style={{fontSize:10,color:'#e9f0f5',fontWeight:'700',textAlign:'center'}}>{name.split(' · ')[0]}</Text>
   </Pressable>;
 const ribbonCaption={color:'#a6b7c5',fontSize:11,fontWeight:'700' as const,textAlign:'center' as const,marginTop:'auto' as const,paddingTop:8};
 const ribbonPanel={minHeight:113,borderRightWidth:1,borderRightColor:'#526071',paddingRight:8,marginRight:8,justifyContent:'space-between' as const,gap:4};
 const reportedPoint=candidate?.point??last;
 const statusButtons:{id:string;icon:string;name:string;active:boolean;onPress:()=>void;extra?:boolean}[]=[
  {id:'grid',icon:'▦',name:'Siatka · F7',active:grid,onPress:()=>flags('F7')},
  {id:'snap',icon:'⌗',name:'Skok siatki 50 · F9',active:snapGrid,onPress:()=>flags('F9')},
  {id:'ortho',icon:'⊥',name:'ORTHO · F8',active:ortho,onPress:()=>flags('F8')},
  {id:'polar',icon:'◠',name:'POLAR · F10',active:polar,onPress:()=>flags('F10')},
  {id:'osnap',icon:'⊙',name:'OSNAP · F3',active:osnap,onPress:()=>flags('F3')},
  {id:'otrack',icon:'↗',name:'OTRACK · F11',active:otrack,onPress:()=>flags('F11')},
  {id:'dyn',icon:'▣',name:'Dynamic Input · F12',active:dynamic,onPress:()=>flags('F12')},
  {id:'hold',icon:'▧',name:'PICKADD · Przytrzymaj',active:selectionHold,onPress:()=>setSelectionHold(v=>!v)},
  {id:'coord',icon:'XY',name:'X,Y · Współrzędne',active:true,onPress:()=>setStatusInfo('coord')},
  {id:'cycle',icon:'⧉',name:'Selection Cycling · Ctrl+W',active:selectionCycling,onPress:()=>setSelectionCycling(v=>!v),extra:true},
  {id:'lwt',icon:'≡',name:'LWT · Grubość linii',active:lineweight,onPress:()=>setLineweight(v=>!v),extra:true},
  {id:'trans',icon:'◫',name:'Transparency · Przezroczystość',active:transparency,onPress:()=>setTransparency(v=>!v),extra:true},
  {id:'annotation',icon:'1:'+annotationScale,name:'Skala anotacji · 1:'+annotationScale,active:annotationMenuOpen,
   onPress:()=>setAnnotationMenuOpen(v=>!v),extra:true},
  {id:'clean',icon:'⛶',name:'Czysty ekran · Ctrl+0',active:cleanScreen,onPress:()=>setCleanScreen(v=>!v),extra:true},
 ];
 const activeStatus=statusReference.items.find(item=>item.id===statusInfo);
 return <View style={labStyles.panel} testID="cad-workspace">
  <Text style={labStyles.heading}>AutoCAD · pracownia rysunku 2D</Text>
  <View testID="cad-assigned-exercise" style={{backgroundColor:'#f1f6ec',borderRadius:11,padding:14,gap:9}}>
   <Text style={{color:'#2e6340',fontWeight:'900',fontSize:15}}>Zadanie lekcji {Number(lessonNo??0)+1}/30: {currentAssignment.title.replace('Zadanie w pracowni: ','')}</Text>
   <Text style={{color:'#365849',fontSize:14,lineHeight:22}}>{currentAssignment.task}</Text>
   <Text style={{color:'#2e6340',fontWeight:'900'}}>Wykonaj kolejno — każdy wpis zakończ Enterem</Text>
   {currentAssignment.steps.map((step,n)=><Text key={n} style={{color:'#365849',fontSize:14,lineHeight:22}}>{n+1}. {step}</Text>)}
   <Text style={{color:'#536b55',fontSize:12,lineHeight:20}}>{currentAssignment.verification}</Text>
   {exerciseChecks.map((c,n)=><Text key={n} style={{color:exerciseResults[n]?.passed?'#23664d':checked?'#a34a27':'#536b55',fontSize:13,lineHeight:20}}>{exerciseResults[n]?.passed?'✓':checked?'✗':'○'} {c.label}</Text>)}
   {currentAssignment.desktopOnly.length>0&&<Text style={{color:'#805923',fontSize:12,lineHeight:20}}>Dodatkowa praktyka w Autodesk (niezaliczana automatycznie): {currentAssignment.desktopOnly.join(', ')}.</Text>}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    <LabButton label="Rozpocznij zadanie tej lekcji" onPress={()=>{
     setRunAssignment(true);setAssignmentBaseline(JSON.stringify(drawing.shapes));setExerciseEvents([]);setChecked(false);setAssignmentFeedback('Gotowe: wykonaj wszystkie kroki. Poprzednich obiektów nie usuwamy.');
    }}/>
    <LabButton label="Sprawdź moje ćwiczenie" onPress={checkAssignment}/>
   </View>
   {!!assignmentFeedback&&<Text testID="cad-exercise-feedback" style={{fontSize:13,lineHeight:21,color:'#3b6543',fontWeight:'700'}}>{assignmentFeedback}</Text>}
   <Text style={{color:'#647568',fontSize:12,lineHeight:19}}>Rozdział z funkcją niedostępną w naszej pracowni: wykonaj ją również w oryginalnym Autodesk AutoCAD. Sprawdzenie warsztatu dotyczy geometrii ćwiczebnej, a nie zastępuje zaliczenia w programie producenta.</Text>
  </View>

  {!cleanScreen&&<View testID="cad-ribbon" style={{backgroundColor:'#25303f',borderWidth:1,borderColor:'#56687c',borderRadius:5,overflow:'hidden',marginVertical:5}}>
   <View style={{flexDirection:'row',alignItems:'center',backgroundColor:'#1d2734',minHeight:38}}>
    <View style={{backgroundColor:'#be294f',paddingHorizontal:10,minHeight:38,justifyContent:'center'}}>
     <Text style={{color:'white',fontWeight:'900',fontSize:17}}>A</Text>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{flexDirection:'row',alignItems:'stretch',gap:2,paddingHorizontal:6}}>
     {([
      ['home','Home / Narzędzia główne','Home'],['insert','Insert / Wstawianie','Insert'],
      ['annotate','Annotate / Opisz','Annotate'],['parametric','Parametric / Parametryczne','Parametric'],
      ['view','View / Widok','View'],['manage','Manage / Zarządzaj','Manage'],['output','Output / Wydruk','Output'],
     ] as const).map(([id,label,caption])=><Pressable key={id} accessibilityRole="button" accessibilityLabel={label} onPress={()=>setTab(id)}
      style={{paddingHorizontal:11,paddingVertical:10,backgroundColor:tab===id?'#3b485c':'transparent',
       borderBottomWidth:tab===id?2:0,borderBottomColor:'#98bed9'}}>
      <Text style={{color:tab===id?'white':'#c8d1dc',fontWeight:tab===id?'900':'600',fontSize:12}}>{caption}</Text>
     </Pressable>)}
    </ScrollView>
   </View>
   {tab==='home'&&<ScrollView horizontal showsHorizontalScrollIndicator testID="cad-home-ribbon"
    contentContainerStyle={{flexDirection:'row',alignItems:'stretch',paddingVertical:9,paddingHorizontal:8}}>
    <View style={ribbonPanel}>
     <View style={{flexDirection:'row',alignItems:'center'}}>
      {(['line','poly','circle','arc','rect','hatch'] as const).map(ribbonButton)}
     </View>
     <Text style={ribbonCaption}>Draw / Rysuj</Text>
    </View>
    <View style={ribbonPanel}>
     <View style={{flexDirection:'row',alignItems:'center'}}>
      {(['move','copy','rotate','mirror','trim','scale','offset'] as const).map(ribbonButton)}
      {extraRibbonButton('Połącz linie · JOIN','join',join)}
      {extraRibbonButton('Usuń · ERASE','erase',erase,!selectedVisible.length)}
     </View>
     <Text style={ribbonCaption}>Modify / Zmień</Text>
    </View>
    <View style={{...ribbonPanel,minWidth:195}}>
     <View style={{flexDirection:'row',alignItems:'center',gap:7}}>
      <CadRibbonIcon tool="layer" size={30}/>
      <View style={{gap:3,flex:1}}>
       <Text style={{color:'#e9f0f5',fontSize:11}}>Bieżąca warstwa</Text>
       <Text style={{color:'#c9ebd1',fontSize:13,fontWeight:'800'}}>{currentLayer.name}</Text>
      </View>
     </View>
     <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
      {drawing.layers.map(layer=><Pressable key={layer.id} accessibilityRole="button" accessibilityLabel={'Warstwa: '+layer.name}
       onPress={()=>setDrawing({...drawing,currentLayer:layer.id})}
       style={{paddingHorizontal:7,paddingVertical:7,backgroundColor:drawing.currentLayer===layer.id?'#587084':'#344557',borderRadius:4}}>
       <Text style={{color:'white',fontSize:10}}>{layer.name}</Text>
      </Pressable>)}
     </View>
     <LabButton label="Layer Properties · LA" onPress={()=>setLayersOpen(v=>!v)}/>
     <Text style={ribbonCaption}>Layers / Warstwy</Text>
    </View>
    <View style={{...ribbonPanel,borderRightWidth:0}}>
     <View style={{flexDirection:'row',alignItems:'center',gap:3}}>
      {extraRibbonButton('Tekst · MTEXT','text',()=>setTab('annotate'))}
      {ribbonButton('dimlinear')}
      {extraRibbonButton('Wybierz wszystkie · Ctrl+A','select',selectAll,!visible.length)}
     </View>
     <Text style={ribbonCaption}>Annotation / Właściwości</Text>
    </View>
   </ScrollView>}
   {tab!=='home'&&<View style={{padding:12,backgroundColor:'#e9f0f3',gap:9}}>
    {tab==='annotate'&&<Text style={{fontSize:12,color:'#395569',fontWeight:'800'}}>Annotate → Dimensions · Text · Style (wymiary i tekst)</Text>}
    {tab==='view'&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
     <LabButton label="ZOOM · Dopasuj" onPress={fit}/>
     <LabButton label="PAN · Przesuń" selected={pan} onPress={()=>{setPan(v=>!v);setPointer(undefined);}}/>
     <LabButton label="Przybliż +" disabled={layout} onPress={()=>zoom(.8)}/>
     <LabButton label="Oddal −" disabled={layout} onPress={()=>zoom(1.25)}/>
    </View>}
    {tab==='insert'&&<View style={{gap:8}}><Text style={{fontSize:13,color:'#395569',lineHeight:21}}>Insert / Wstaw: PDFATTACH — podkład PDF działa w warsztacie. PDFIMPORT w Autodesk przekształca wybraną geometrię wektorową w obiekty CAD; skanu nie zamieni automatycznie na linie. BLOCK, INSERT i XREF ćwicz także w oryginalnym AutoCAD.</Text><LabButton label="PDFATTACH · Wczytaj PDF" onPress={()=>{setPdfPanelOpen(true);setTab('insert');}}/></View>}
    {tab==='parametric'&&<Text style={{fontSize:13,color:'#395569',lineHeight:21}}>Parametric / Parametryczne: wiązania geometryczne, równoległość, styczność oraz ograniczenia wymiarowe. Ćwiczenia są w Bibliotece AutoCAD.</Text>}
    {tab==='manage'&&<Text style={{fontSize:13,color:'#395569',lineHeight:21}}>Manage / Zarządzaj: CUI, aliasy z acad.pgp, standardy CAD i personalizacja. Korzystaj z Biblioteki AutoCAD oraz programu desktopowego.</Text>}
    {tab==='output'&&<View style={{gap:7}}><Text style={{fontSize:13,color:'#395569',lineHeight:21}}>Output / Wydruk: ustaw Layout, skalę, następnie PLOT. Warsztat otwiera arkusz A3 do drukowania w przeglądarce; pełne CTB i PUBLISH ćwicz w Autodesk.</Text><LabButton label="Otwórz Layout" onPress={()=>{cancel();setLayout(true);setPan(false);mark('layout');}}/><LabButton label="PLOT · Drukuj arkusz" onPress={printSheet}/></View>}
   </View>}
  </View>}
  {layersOpen&&!cleanScreen&&<View testID="cad-layer-manager" style={{padding:12,backgroundColor:'#eef3f6',borderRadius:9,gap:9}}>
   <Text style={labStyles.heading}>Layer Properties Manager — warstwy</Text><Text style={labStyles.body}>Kliknij nazwę, aby ustawić bieżącą warstwę. Ukrycie nie usuwa geometrii.</Text>
   {drawing.layers.map(l=><View key={l.id} style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}><View style={{width:15,height:15,backgroundColor:l.color,borderWidth:1,borderColor:'#627482'}}/><LabButton label={l.name+(drawing.currentLayer===l.id?' · bieżąca':'')} selected={drawing.currentLayer===l.id} onPress={()=>setDrawing({...drawing,currentLayer:l.id})}/><LabButton label={(l.visible?'Ukryj ':'Pokaż ')+l.name} onPress={()=>setLayerVisible(l.id,!l.visible)}/></View>)}
   <View style={labStyles.row}><TextInput accessibilityLabel="Nazwa nowej warstwy" value={layerName} onChangeText={setLayerName} placeholder="np. Detale" style={[labStyles.input,{flex:1,minWidth:120}]}/><LabButton label="Utwórz warstwę" onPress={addLayer}/><LabButton label="Zamknij warstwy" onPress={()=>setLayersOpen(false)}/></View>
  </View>}
  {tab==='annotate'&&!cleanScreen&&<View style={{backgroundColor:'#f1f6f8',padding:12,borderRadius:9,gap:10}}>
   <LabGroup label="Dimensions / Wymiary i pomiary">{(['dimlinear','dimaligned','dist'] as const).map(t=><LabButton key={t} label={tools[t].label+' · '+tools[t].name} selected={tool===t} onPress={()=>start(t)}/>)}</LabGroup>
    <View style={{padding:13,backgroundColor:'#f0f6f8',borderRadius:10,gap:9}} testID="cad-font-style">
     <Text style={labStyles.heading}>Tekst i czcionka — STYLE / MTEXT</Text>
     <Text style={labStyles.body}>Podgląd stylu edukacyjnego (nie edytuje pliku DWG). W oryginalnym AutoCAD: wpisz STYLE, utwórz styl i wybierz font TrueType/SHX; użyj MTEXT, aby dodać opis lub zmienić wysokość tekstu.</Text>
     <TextInput accessibilityLabel="Treść napisu do podglądu" value={fontSample} onChangeText={setFontSample} style={labStyles.input}/>
     <LabGroup label="Wygląd czcionki (przykłady)">
      {['Arial','Times New Roman','monospace'].map(font=><LabButton key={font} label={font} selected={sampleFont===font} onPress={()=>setSampleFont(font)}/>)}
     </LabGroup>
     <LabGroup label="Wysokość tekstu na papierze">
      {[2.5,3.5,5].map(h=><LabButton key={h} label={String(h).replace('.',',')+' mm'} selected={sampleHeight===h} onPress={()=>setSampleHeight(h)}/>)}
     </LabGroup>
     <Text testID="cad-font-preview" style={{fontFamily:sampleFont,fontSize:Math.round(10+sampleHeight*2.5),color:'#264955',padding:13,backgroundColor:'white',borderRadius:8}}>{fontSample||'Przykładowy napis'}</Text>
     <Text style={{fontSize:12,color:'#516c73'}}>Wymiar w modelu i wysokość tekstu na papierze to dwie różne rzeczy. Dla skali 1:50 tekst nieanotacyjny 2,5 mm na papierze odpowiada 125 mm w modelu. Styl anotacyjny potrafi przeliczać to automatycznie.</Text>
    </View>
  </View>}
  {tool==='hatch'&&<LabGroup label="Hatch Creation / Kreskowanie">
   <LabButton label="Linie ukośne" selected={pattern==='hatch'} onPress={()=>setPattern('hatch')}/>
   <LabButton label="Pełne · SOLID" selected={pattern==='solid'} onPress={()=>setPattern('solid')}/>
  </LabGroup>}
  <View testID="cad-connection-training" style={{backgroundColor:'#e6eff1',padding:11,borderRadius:10,gap:8,marginBottom:8}}>
   <Text style={{fontSize:15,fontWeight:'900',color:'#203c4b'}}>Łączenie linii — zobacz efekt na rysunku</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>
    <LabButton testID="cad-auto-close" label={'Auto JOIN obrysów · '+(autoClose?'WŁ.':'WYŁ.')} selected={autoClose} onPress={()=>{setAutoClose(v=>!v);tell(autoClose?'Auto JOIN wyłączony. LINE pozostają osobne — wybierz JOIN.':'Auto JOIN włączony. Prosty zamknięty obrys stanie się polilinią.');}}/>
    <LabButton label="Przyciąganie OSNAP" selected={osnap} onPress={()=>flags('F3')}/>
    <LabButton label={connectionGuide?'Zwiń instrukcję':'Jak połączyć 3 linie?'} selected={connectionGuide} onPress={()=>setConnectionGuide(v=>!v)}/>
   </View>
   <Text style={{fontSize:12,lineHeight:19,color:'#385b64'}}>Zielony kwadrat = dokładny koniec (OSNAP). Jasne podświetlenie = połączone odcinki. Auto JOIN tworzy 1 polilinię po domknięciu prostego obrysu — to pomoc naszego warsztatu, nie domyślne zachowanie LINE w Autodesk.</Text>
   {connectionGuide&&<View style={{backgroundColor:'white',padding:12,borderRadius:8,gap:7}}>
    <Text style={{fontWeight:'900',color:'#203c4b'}}>Praktyka: trójkąt, trzy boki, jeden obiekt</Text>
    <Text style={{color:'#385b64',lineHeight:22}}>1. Włącz OSNAP i Auto JOIN. Wybierz LINE lub wpisz L i Enter. Kliknij pierwszy punkt, drugi, trzeci. Najedź na pierwszy punkt. Poczekaj na zielony kwadrat i informację o domknięciu, następnie kliknij.</Text>
    <Text style={{color:'#385b64',lineHeight:22}}>2. Klawiaturą: LINE → 0,0 → 1000,0 → 500,800 → 0,0. Po każdym wpisie naciśnij Enter. Sprawdź licznik: jeden obiekt. ZOOM E dopasuje widok.</Text>
    <Text style={{color:'#385b64',lineHeight:22}}>3. Kliknij jeden bok. Wszystkie boki są zaznaczone. MOVE: wskaż punkt bazowy i docelowy. HATCH: kliknij wnętrze, następnie Enter. Całość reaguje jako jeden obrys.</Text>
    <Text style={{color:'#385b64',lineHeight:22}}>4. Tryb jak w AutoCAD: wyłącz Auto JOIN i powtórz. Powstaną trzy osobne obiekty LINE. Kliknij bok, wybierz Zaznacz połączone, następnie JOIN. Linie muszą mieć wspólne końce i być na jednej warstwie. Szczeliny, skrzyżowania i rozgałęzienia nie są automatycznie sklejane.</Text>
    <Text style={{color:'#385b64',lineHeight:22}}>PLINE od początku tworzy jeden obiekt. CLOSE zamyka obrys. Ctrl+Z cofa ostatnią zmianę. Nie używaj SCALE do łączenia końców.</Text>
   </View>}
  </View>
  <View style={{backgroundColor:'#e6eff1',padding:11,borderRadius:10,gap:7,marginBottom:8}}>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:7,alignItems:'center'}}>
    <LabButton testID="cad-hold-selection" label={selectionHold?'Przytrzymaj zaznaczenie · WŁ.':'Przytrzymaj zaznaczenie · WYŁ.'}
      selected={selectionHold} disabled={layout} onPress={()=>{setSelectionHold(v=>!v);tell('Tryb podtrzymania wyboru: '+(!selectionHold?'włączony.':'wyłączony.'));}}/>
    <LabButton label="Zaznacz wszystko · Ctrl+A" disabled={layout||!visible.length} onPress={selectAll}/>
    <LabButton label="Zaznacz połączone" disabled={layout||chosen?.kind!=='line'} onPress={selectConnected}/>
    <LabButton label="Połącz obrys · JOIN" disabled={layout||!selectedVisible.length} onPress={join}/>
    <LabButton label="Wyczyść zaznaczenie · Esc" disabled={!selectedVisible.length} onPress={clearSelection}/>
    <LabButton label="Properties · Ctrl+1" onPress={showProperties}/><LabButton label="AREA · Pole" onPress={measureArea}/><LabButton label="COUNT · Licznik" onPress={countGeometry}/><LabButton label="ID · Punkt" onPress={()=>start('id')}/>
    <LabButton label="Przesuń zaznaczone · MOVE" disabled={layout||!selectedVisible.length} onPress={()=>start('move')}/>
    <LabButton label="Kopiuj zaznaczone · COPY" disabled={layout||!selectedVisible.length} onPress={()=>start('copy')}/>
   </View>
   <Text style={{color:'#385b64',fontSize:12,lineHeight:19}}>
    Zaznaczone: {selectedVisible.length}. Pojedynczy lewy klik od razu wybiera obiekt. Włącz „Przytrzymaj zaznaczenie”, aby kolejne kliknięcia dodawały elementy do grupy (również na telefonie); Shift + kliknięcie odejmuje. Przeciągnięcie od lewej do prawej wybiera obiekty wewnątrz, od prawej do lewej także przecinane. Potem wybierz MOVE.
   </Text>
  </View>
  <View testID="cad-pdf-training" style={{gap:8,padding:10,backgroundColor:'#e6eff1',borderRadius:9}}>
   <View style={labStyles.row}><LabButton label={pdfPanelOpen?'Zwiń import PDF':'PDFATTACH · Import i skala PDF'} selected={pdfPanelOpen} onPress={()=>setPdfPanelOpen(v=>!v)}/>
    {!!underlay&&<LabButton label="Skaluj PDF według wymiaru" onPress={startPdfCalibration}/>}
    {!!underlay&&<LabButton label="Dopasuj PDF" onPress={()=>setCamera(fitDrawing([pdfOutline(underlay)],size))}/>}
   </View>
   <View style={{display:pdfPanelOpen?'flex':'none'}}>
    <CadPdfLoader onPage={loadPdf} onRemove={()=>{setUnderlay(undefined);setPdfCalibration('idle');setPdfPoints([]);setPdfResult('');}}/>
    <Text style={{fontWeight:'900',color:'#203c4b',marginTop:9}}>Smaczek z budowy: popraw skalę na podstawie wymiaru</Text>
    <Text style={{color:'#385b64',lineHeight:22}}>W prawdziwym AutoCAD: Insert → Attach → wybierz PDF i stronę → punkt wstawienia (np. 0,0), skala 1, obrót 0. Zmierz znany odcinek przez DIST. Zaznacz sam podkład → SCALE → punkt bazowy → R (Reference) → wskaż oba końce wymiaru → wpisz prawdziwą długość, np. 4000. Sprawdź drugi wymiar przed rysowaniem. W PDF wektorowym można użyć PDFIMPORT i PDFOSNAP; skan wymaga ostrożnego wskazywania punktów. W warsztacie kalibrujesz obraz, nie wektory.</Text>
   </View>
   {underlay&&<View style={{gap:7}}>
    <Text style={{fontWeight:'700',color:'#203c4b'}}>PDF · strona {underlay.page}/{underlay.count} · mnożnik {cadNumber(underlay.factor)}</Text>
    <View style={labStyles.row}>{[.35,.6,.78,1].map(n=><LabButton key={n} label={'Widoczność '+Math.round(n*100)+'%'} selected={underlay.opacity===n} onPress={()=>setUnderlay(u=>u?{...u,opacity:n}:u)}/>)}</View>
    {!!pdfResult&&<Text testID="cad-pdf-feedback" accessibilityLiveRegion="polite" style={{color:'#385b64',lineHeight:21}}>{pdfResult}</Text>}
    {pdfCalibration==='length'&&<View style={{gap:7}}><Text style={{fontWeight:'800',color:'#203c4b'}}>Rzeczywista długość (mm)</Text><View style={labStyles.row}><TextInput testID="cad-pdf-known-length" accessibilityLabel="Rzeczywista długość PDF w mm" value={pdfKnown} onChangeText={setPdfKnown} onSubmitEditing={applyPdfCalibration} keyboardType="decimal-pad" placeholder="4000" style={[labStyles.input,{flex:1,minWidth:100}]}/><LabButton label="Zastosuj skalę PDF" onPress={applyPdfCalibration}/></View></View>}
    {pdfCalibration!=='idle'&&<LabButton label="Anuluj kalibrację" onPress={()=>{setPdfCalibration('idle');setPdfPoints([]);setPdfResult('Kalibracja anulowana.');}}/>}
   </View>}
  </View>
  <View style={{height:screenWidth<640?320:450,borderRadius:8,overflow:'hidden',backgroundColor:'#172530',position:'relative'}}
   onLayout={event=>{const {width,height}=event.nativeEvent.layout;setSize({width,height});}}>
   <CadCanvas size={size} camera={layout?layoutCamera:view} objects={[...objects,...drawingPreview]} grid={grid} pan={pan} layout={layout} selecting={pdfCalibration==='idle'&&(tool==='select'||!!session.selecting)} lineweight={lineweight} transparency={transparency}
    cursor={pointer} snap={!numericPreview&&candidate?.label&&candidate.point?screenPoint(candidate.point,view,size):undefined} snapLabel={candidate?.label} joinReady={joinReady} annotationScale={annotationScale} underlay={underlay} calibration={pdfPoints}
    prompt={dynamic&&tool!=='select'&&cursorPoint?(joinReady?'Domknij obrys · ':candidate?.label?candidate.label+' · ':'')+(latest&&['line','poly','move','copy','dist','mirror'].includes(tool)?cadNumber(distance(latest,cursorPoint))+' mm · '+cadNumber(cadDirection(latest,cursorPoint)??0)+'°':cadCoordinates(cursorPoint)):undefined}
    onMove={p=>{if(p)pointerAnchor.current=p;if(p&&latest&&angleLock===null){const world=worldPoint(p,view,size),a=cadDirection(latest,world,ortho,polar?polarStep:0);if(a!==undefined){directionCursor.current=world;directionRef.current=a;setTypedDirection(a);}}setPointer(p);}} onPick={(p,remove)=>{if(pdfCalibration!=='idle'){pickPdfPoint(worldPoint(p,view,size));return;}if(tool==='select'||session.selecting||tool==='hatch'||tool==='trim'){pick(worldPoint(p,view,size),remove);return;}const hit=atPointer(p);if(['Koniec','Środek odcinka','Środek','Środek łuku','Przecięcie','Kwadrant','Najbliższy','Węzeł','Środek geometryczny'].includes(hit.label))mark('snap');pick(angleLock!==null&&latest?directCadDistance(latest,distance(latest,hit.point),angleLock)??hit.point:hit.point,remove);}}
    onObjectTap={selectOneById} onWindowSelect={selectWindow}
    onPan={shift} onZoom={zoom} onFinish={()=>finish()}/>
   {screenWidth>=650&&dynamic&&!layout&&!pan&&latest&&!session.reference&&!session.rectSize&&!session.selecting&&['line','poly','move','copy','dist'].includes(tool)&&<div data-testid="cad-dynamic-input" style={{position:'absolute',left:Math.max(5,Math.min(size.width-208,(pointerAnchor.current?.x??size.width/2)>size.width-225?(pointerAnchor.current?.x??size.width/2)-210:(pointerAnchor.current?.x??size.width/2)+16)),top:Math.max(5,Math.min(size.height-44,(pointerAnchor.current?.y??size.height/2)>size.height-55?(pointerAnchor.current?.y??size.height/2)-45:(pointerAnchor.current?.y??size.height/2)+14)),display:'flex',gap:4,background:'#203648',padding:4,borderRadius:4,color:'#e8f3f8',fontSize:11,alignItems:'center'}}>
    <input ref={dynamicRef} aria-label="Długość przy kursorze (mm)" inputMode="decimal" value={input} placeholder={cursorPoint?cadNumber(distance(latest,cursorPoint)):'mm'} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();runCommand(input);}else if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();angleRef.current?.focus();angleRef.current?.select();}}} style={{width:92,background:'#fff',color:'#122936',border:'1px solid #6da6cc',padding:'5px 3px',fontSize:12}}/> mm
    <input ref={angleRef} aria-label="Kąt przy kursorze (stopnie)" inputMode="decimal" value={angleInput} placeholder={cadNumber(angleLock??typedDirection)} onChange={e=>{setAngleInput(e.target.value);const a=scalar(e.target.value);if(Number.isFinite(a)){setAngleLock(a);directionRef.current=a;directionCursor.current=null;setTypedDirection(a);}else setAngleLock(null);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(input.trim())runCommand(input);else dynamicRef.current?.focus();}}} style={{width:60,background:angleLock!==null?'#dcf5b6':'#fff',color:'#122936',border:'1px solid #6da6cc',padding:'5px 3px',fontSize:12}}/> °
   </div>}
  </View>
  {latest&&!session.selecting&&!session.reference&&['line','poly','move','copy','dist','mirror'].includes(tool)&&<View testID="cad-direct-distance" style={{backgroundColor:'#e6eff1',padding:10,borderRadius:8,gap:7}}>
   <Text style={{fontSize:14,fontWeight:'900',color:'#203c4b'}}>Długość w mm · kierunek {cadNumber(typedDirection)}°</Text>
   <Text style={{fontSize:12,color:'#385b64',lineHeight:19}}>Najedź kursorem w wybranym kierunku i wpisz samą liczbę, np. 1500, Enter. Na telefonie wybierz strzałkę, a następnie wpisz długość w wierszu poleceń.</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{([['→',0],['↑',90],['←',180],['↓',-90]] as const).map(([label,a])=><LabButton key={a} label={label+' '+a+'°'} selected={Math.abs(typedDirection-a)<.01} onPress={()=>{directionCursor.current=null;directionRef.current=a;setTypedDirection(a);commandRef.current?.focus();}}/>)}<LabButton label="Wpisz długość" onPress={()=>commandRef.current?.focus()}/></View>
  </View>}
  {propertiesOpen&&<View testID="cad-properties" style={{padding:12,backgroundColor:'#edf3f7',borderRadius:9,gap:7}}><Text style={labStyles.heading}>Properties — {chosen?chosen.kind==='poly'?'Polyline':chosen.kind==='rect'?'Closed rectangle':chosen.kind==='dimension'?'Dimension':chosen.kind.toUpperCase():'brak wyboru'}</Text>{chosen?<><Text style={labStyles.body}>Warstwa: {drawing.layers.find(l=>l.id===chosen.layer)?.name} · ID: {chosen.id} · punkt 1: {cadCoordinates(chosen.points[0])} · punkt 2: {cadCoordinates(chosen.points[1])}</Text><Text style={labStyles.body}>{chosen.kind==='dimension'?'Wartość wymiaru: '+dimensionGeometry(chosen).label+' mm':chosen.kind==='circle'?'Promień '+cadNumber(distance(chosen.points[0],chosen.points[1]))+' mm; średnica '+cadNumber(2*distance(chosen.points[0],chosen.points[1]))+' mm':chosen.kind==='rect'?'Szerokość '+cadNumber(Math.abs(chosen.points[1].x-chosen.points[0].x))+' mm; wysokość '+cadNumber(Math.abs(chosen.points[1].y-chosen.points[0].y))+' mm':'Długość/obwód: '+cadNumber(cadPerimeter(chosen)??distance(chosen.points[0],chosen.points[1]))+' mm'}</Text>{cadArea(chosen)!==undefined&&<Text style={labStyles.body}>Pole: {cadNumber(cadArea(chosen)!)} mm² · obrys zamknięty</Text>}<LabButton label="Potwierdź odczyt właściwości" onPress={()=>{mark('properties');tell('Odczytano właściwości obiektu '+chosen.id+'.');}}/></>:<Text style={labStyles.body}>Kliknij krawędź obiektu.</Text>}<LabButton label="Zamknij Properties" onPress={()=>setPropertiesOpen(false)}/></View>}
  {joinReady&&<Text testID="cad-join-ready" style={{color:'#23664d',fontWeight:'900',fontSize:13}}>Znaleziono zamknięty obrys — kliknij, aby połączyć linie w jedną polilinię.</Text>}
  <View style={labStyles.row}>
   <LabButton label="Dopasuj widok" onPress={fit}/>
   <LabButton label="Cofnij · Ctrl+Z" disabled={!history.length} onPress={undo}/>
   <LabButton label="Ponów · Ctrl+Y" disabled={!future.length} onPress={redo}/>
  </View>
  {layout&&<View testID="cad-layout-scale" style={{backgroundColor:'#edf5ec',padding:12,borderRadius:10,gap:10}}>
   <Text style={labStyles.heading}>Skala rzutni i wydruku — układ jak w AutoCAD</Text>
   <Text style={labStyles.body}>Model pozostaje 1:1. Zaznacz rzutnię w Layout, wybierz Standard Scale we właściwościach lub z dolnego paska. W tym warsztacie masz podgląd A3: skala wpływa na wielkość geometrii na papierze, ale nie zmienia współrzędnych modelu.</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:9}}>
    <LabButton label={'Skala rzutni · 1:'+layoutScale+' ▾'} onPress={()=>setScaleMenuOpen(v=>!v)}/>
    <LabButton label={'Blokada rzutni · '+(scaleLocked?'Zablokowana':'Odblokowana')} selected={scaleLocked} onPress={()=>{if(!scaleLocked)mark('layout-lock');setScaleLocked(v=>!v);}}/>
    <LabButton label={'Skala anotacji · 1:'+annotationScale+' ▾'} onPress={()=>{setAnnotationMenuOpen(v=>!v);setStatusInfo('annotation');}}/>
   </View>
   {scaleMenuOpen&&<View testID="cad-viewport-scale-menu" style={{padding:13,borderRadius:9,backgroundColor:'#e8eef2',borderWidth:1,borderColor:'#aebfcb',gap:10}}>
    <Text style={{fontSize:15,fontWeight:'900',color:'#294554'}}>Viewport Scale — lista standardowych skal</Text>
    <Text style={{fontSize:12,lineHeight:19,color:'#3f5867'}}>W oryginalnym AutoCAD dostępne są też niestandardowe skale poprzez SCALELISTEDIT i pole Custom Scale. Warianty zależą od jednostek szablonu DWG.</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>
     {standardScales.map(scale=><LabButton key={scale} label={'1:'+scale} selected={layoutScale===scale} onPress={()=>{
      changeLayoutScale(scale);}}/>)}
    </View>
    <Text style={{fontWeight:'900',color:'#294554'}}>Custom Scale — własny mianownik 1:N</Text>
    <View style={{flexDirection:'row',gap:9,alignItems:'center'}}>
     <TextInput accessibilityLabel="Własna skala rzutni" value={customScaleInput} onChangeText={setCustomScaleInput}
      placeholder="np. 75" keyboardType="numeric" style={[labStyles.input,{width:110}]}/>
     <LabButton label="Zastosuj skalę niestandardową" onPress={()=>{
      const ratio=Number(customScaleInput.replace(',','.'));
      if(!Number.isFinite(ratio)||ratio<1||ratio>5000){tell('Podaj mianownik skali 1:N w zakresie 1 do 5000.');return;}
      changeLayoutScale(ratio);
     }}/>
    </View>
   </View>}
   <LabGroup label="Szybkie przykłady skali">{[20,25,50,100,200].map(scale=><LabButton key={scale} label={'1:'+scale} selected={layoutScale===scale} onPress={()=>{changeLayoutScale(scale);}}/>)}</LabGroup>
   <LabButton label="PLOT · Drukuj arkusz" onPress={printSheet}/>
   <Text style={{fontWeight:'800',color:'#315b43'}}>Przy 1:{layoutScale} odcinek 5000 mm w modelu ma {paperLengthMm(5000,layoutScale).toLocaleString('pl-PL')} mm na papierze.</Text>
   <Text style={{fontSize:12,lineHeight:19,color:'#607a69'}}>SCALE zmienia rozmiar obiektów; Viewport Scale zmienia prezentację w rzutni; Annotation Scale steruje wielkością opisów. W modelu 5000 mm nadal pozostaje 5000 mm. Blokada rzutni jest tu ćwiczeniem ustawienia — nie blokuje pliku DWG producenta.</Text>
  </View>}
  <Text style={labStyles.eyebrow} testID="cad-summary">{layout?'Arkusz':'Model'} · Obiekty: {visible.length} · Zaznaczone: {selectedVisible.length} · Wypełnienia: {visible.filter(s=>s.fill).length}
   {reportedPoint?' · X,Y '+cadCoordinates(reportedPoint):''}</Text>
  <View style={{backgroundColor:'#edf2f4',borderColor:'#c1d1d6',borderWidth:1,borderRadius:8,padding:9,gap:6}}>
   <Text style={labStyles.eyebrow}>{tool==='select'?'Polecenie':tools[tool].name} · {layout?'Podgląd arkusza. Edycję wykonujesz w Modelu.':prompt}</Text>
   <View style={labStyles.row}>
    <TextInput ref={commandRef} testID="cad-command" accessibilityLabel="Wiersz poleceń AutoCAD" style={[labStyles.input,{flex:1,minWidth:135}]}
     value={input} onChangeText={setInput} onSubmitEditing={()=>runCommand(input)} autoCorrect={false} autoCapitalize="none"
     placeholder={tool==='select'?'Wpisz polecenie, np. L lub REC':latest&&['line','poly','move','copy','dist','mirror'].includes(tool)?'np. 1500, @1000,0 lub @1500<45':'Wpisz punkt, wymiar albo opcję'}/>
    <LabButton label="Enter ↵" onPress={()=>runCommand(input)}/>
   </View>
   <View style={labStyles.row}>
    {(tool==='poly'||tool==='line')&&points.length>1&&<>
     <LabButton label="Zakończ rysowanie" onPress={()=>finish()}/>
     <LabButton label="Cofnij punkt · U" onPress={()=>runCommand('U')}/>
     <LabButton label="Zamknij obrys" disabled={points.length<3} onPress={()=>finish(true)}/>
    </>}
    {tool==='rect'&&first&&!session.rectSize&&<LabButton label="Wymiary · D" onPress={()=>runCommand('D')}/>}
    {tool==='scale'&&first&&target&&!session.reference&&<LabButton label="Reference · R" onPress={()=>runCommand('R')}/>}
    {tool==='circle'&&first&&<LabButton label="Średnica · D" selected={session.diameter} onPress={()=>setSession({...session,diameter:!session.diameter})}/>}
    {tool==='mirror'&&session.mirrorAxis&&<>
     <LabButton label="Zachowaj oryginały · Nie" onPress={()=>performMirror(false)}/>
     <LabButton label="Usuń oryginały · Tak" onPress={()=>performMirror(true)}/>
    </>}
    {tool!=='select'&&<LabButton label="Anuluj · Esc" onPress={cancel}/>}
    <LabButton label="Historia poleceń · F2" selected={expandLog} onPress={()=>setExpandLog(v=>!v)}/>
   </View>
   <Text testID="cad-command-feedback" accessibilityLiveRegion="polite" style={labStyles.body}>{message}</Text>
   {expandLog&&<View style={{gap:3}}>{log.map((entry,i)=><Text key={i} style={labStyles.eyebrow}>{entry}</Text>)}</View>}
  </View>
  <View testID="cad-status-bar" style={{backgroundColor:'#222c3a',borderRadius:6,
    borderWidth:1,borderColor:'#566a7c',gap:0,marginTop:7,overflow:'hidden'}}>
   <View style={{flexDirection:'row',alignItems:'stretch',minHeight:45}}>
    <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:4,backgroundColor:'#1b2431',gap:2}}>
     {([['Model',false],['Layout 1 / Arkusz',true]] as const).map(([label,isPaper])=><Pressable key={label}
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:layout===isPaper}}
      onPress={()=>{if(isPaper){cancel();setLayout(true);setPan(false);setPointer(undefined);mark('layout');}else{setLayout(false);setPan(false);mark('model');}setStatusInfo('model');}}
      style={{backgroundColor:layout===isPaper?'#317cb0':'transparent',paddingHorizontal:8,paddingVertical:10,borderRadius:3}}>
      <Text style={{color:'white',fontSize:11,fontWeight:'800'}}>{isPaper?'LAYOUT':'MODEL'}</Text>
     </Pressable>)}
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator style={{flex:1,minWidth:0}} contentContainerStyle={{flexDirection:'row',alignItems:'stretch',paddingHorizontal:4,gap:2}}>
     {statusButtons.filter(item=>showMoreStatus||!item.extra).map(item=><Pressable key={item.id}
      testID={'cad-status-'+item.id} accessibilityRole="button" accessibilityLabel={item.name}
      accessibilityState={{selected:item.active}} onPress={()=>{item.onPress();setStatusInfo(item.id);}}
      style={{backgroundColor:item.active?'#24689e':'transparent',borderRadius:3,minWidth:50,
       alignItems:'center',justifyContent:'center',paddingVertical:5,paddingHorizontal:7,gap:1}}>
      <Text style={{color:item.active?'#fff':'#c6d4e3',fontSize:14,fontWeight:'900'}}>{item.icon}</Text>
      <Text style={{color:item.active?'white':'#c3d1df',fontSize:9,fontWeight:'800'}}>{item.id.toUpperCase()}</Text>
     </Pressable>)}
     <Pressable accessibilityRole="button" accessibilityLabel="Tryby OSNAP · ustaw"
      accessibilityState={{selected:showSnapSettings}} onPress={()=>{setShowSnapSettings(v=>!v);setStatusInfo('osnap');}}
      style={{paddingHorizontal:11,backgroundColor:showSnapSettings?'#24689e':'#243345',justifyContent:'center'}}>
      <Text style={{color:'white',fontWeight:'900',fontSize:17}}>⌄</Text>
     </Pressable>
    </ScrollView>
    <Pressable testID="cad-status-customize" accessibilityRole="button" accessibilityLabel="Dostosuj pasek statusu"
      onPress={()=>{setStatusCustom(v=>!v);setStatusInfo('custom');}}
      style={{backgroundColor:statusCustom?'#24689e':'#1b2431',paddingHorizontal:11,justifyContent:'center'}}>
      <Text style={{color:'white',fontSize:17,fontWeight:'900'}}>☰</Text>
    </Pressable>
   </View>
   <View style={{paddingHorizontal:9,paddingVertical:5,backgroundColor:'#1a2532'}}>
    <Text style={{color:'#c9d7e3',fontSize:10}}>Wskazówka: pojedynczy lewy klik wybiera obiekt • Przeciągnij, aby zaznaczyć oknem • F7/F9/F3/F8/F10/F11/F12 zmieniają tryb pracy • ⇄ przewiń przyciski</Text>
   </View>
  </View>
  {annotationMenuOpen&&<View testID="cad-annotation-scale-control" style={{padding:12,borderRadius:9,backgroundColor:'#e8eef2',gap:9}}>
   <Text style={{fontSize:15,fontWeight:'900',color:'#294554'}}>Skala adnotacji 1:{annotationScale} — niezależna od geometrii i rzutni</Text>
   <Text style={{fontSize:13,lineHeight:21,color:'#3f5867'}}>Zmień 1:50 na 1:25, jeśli napis jest za duży w modelu. Warsztat symuluje tekst wymiarowy 2,5 mm na papierze; w AutoCAD dotyczy to obiektów Annotative z przypisaną skalą.</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{standardScales.map(n=><LabButton key={n} label={'Adnotacje 1:'+n} selected={annotationScale===n} onPress={()=>{setAnnotationScale(n);mark('annotation:'+n);tell('Skala adnotacji 1:'+n+'. Wysokość reprezentacji: '+cadNumber(2.5*n)+' mm. Geometria bez zmian.');}}/>)}</View>
   <Text style={{color:'#315b43',fontWeight:'800'}}>Wysokość reprezentacji w modelu: {cadNumber(2.5*annotationScale)} mm</Text>
   <LabButton label="Zamknij ustawienia adnotacji" onPress={()=>setAnnotationMenuOpen(false)}/>
  </View>}
  {statusCustom&&<View testID="cad-status-customize-panel" style={{backgroundColor:'#ebf2f7',padding:13,borderRadius:9,gap:9}}>
   <Text style={{color:'#234456',fontSize:15,fontWeight:'900'}}>Dostosowanie paska stanu</Text>
   <Text style={{color:'#435e6f',fontSize:13,lineHeight:21}}>W oryginalnym AutoCAD możesz włączyć lub ukryć poszczególne ikony. Tutaj pokazujemy wszystkie ważne ustawienia 2D i uczciwie oznaczamy narzędzia wymagające Autodesk.</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    <LabButton label="Pokaż wszystkie funkcje" selected={showMoreStatus} onPress={()=>setShowMoreStatus(true)}/>
    <LabButton label="Tylko podstawowe" selected={!showMoreStatus} onPress={()=>setShowMoreStatus(false)}/>
    {(['f4','f5','f6','workspace'] as const).map(id=><LabButton key={id}
     label={statusReference.items.find(x=>x.id===id)?.title||id} onPress={()=>setStatusInfo(id)}/>)}
   </View>
  </View>}
  {activeStatus&&<View testID="cad-status-help" style={{padding:13,borderWidth:1,borderColor:'#c3d4db',borderRadius:9,backgroundColor:'#eef6f8',gap:7}}>
   <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10}}>
    <Text style={{color:'#24475a',fontWeight:'900',fontSize:15,flex:1}}>{activeStatus.title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Zamknij opis paska statusu" onPress={()=>setStatusInfo('')}
     style={{padding:6}}><Text style={{color:'#2b526a',fontWeight:'900'}}>✕</Text></Pressable>
   </View>
   <Text style={{color:'#425f6d',lineHeight:22,fontSize:13}}>{activeStatus.meaning}</Text>
   <Text style={{fontWeight:'900',color:'#315d47'}}>Ćwiczenie — wykonaj teraz</Text>
   <Text style={{color:'#425e4d',lineHeight:21,fontSize:13}}>{activeStatus.practice}</Text>
   <Text style={{fontWeight:'800',color:'#335a44'}}>Sprawdź wynik: {activeStatus.result}</Text>
   <Text style={{color:activeStatus.level==='autodesk'?'#7f6030':'#436d51',fontSize:11,fontWeight:'800'}}>
    {activeStatus.level==='autodesk'?'Wymaga oryginalnego AutoCAD — nieudawana funkcja 3D':
     activeStatus.level==='podgląd'?'Podgląd edukacyjny; nie zapisuje zmiany w DWG':'Funkcja obsługiwana w naszym warsztacie 2D'}
   </Text>
  </View>}
  {showSnapSettings&&<View testID="cad-osnap-settings" style={{backgroundColor:'#e7f4ee',padding:12,borderRadius:10,gap:9}}>
   <Text style={labStyles.heading}>Przyciąganie do punktów OSNAP</Text>
   <Text style={labStyles.body}>Włącz F3, potem wybierz konkretne typy punktów. Możesz zaznaczyć kilka jednocześnie. Zobacz marker i podpis przy kursorze.</Text>
   <View style={[labStyles.row,{flexWrap:'wrap'}]}>
    {([
     ['endpoint','Koniec odcinka'],['midpoint','Środek odcinka'],['center','Środek okręgu'],['quadrant','Kwadrant'],
     ['intersection','Przecięcie'],['nearest','Najbliższy na obiekcie'],['geometric','Środek geometryczny'],['node','Węzeł wymiaru'],
    ] as [CadSnapMode,string][]).map(([id,label])=><LabButton key={id} label={label} selected={snapModes.includes(id)} onPress={()=>{
     setSnapModes(prev=>prev.includes(id)?prev.filter(v=>v!==id):[...prev,id]);setOsnap(true);
    }}/>)}
   </View>
   <Text style={{fontSize:12,color:'#536d61'}}>Nasz warsztat ćwiczy wskazane tryby 2D. Pełny AutoCAD ma dodatkowo m.in. prostopadłość, styczność, śledzenie i osnap 3D — wyjaśniono je w przewodniku.</Text>
  </View>}
  <Text style={labStyles.body}>Przewiń kółko nad rysunkiem, aby powiększyć widok. Przeciągnij środkowym przyciskiem myszy albo wybierz PAN. Wiersz poleceń przyjmuje X,Y, @ΔX,ΔY oraz @odległość&lt;kąt. ORTHO i OSNAP pomagają przy wskazywaniu kursorem.</Text>
 </View>;
}
