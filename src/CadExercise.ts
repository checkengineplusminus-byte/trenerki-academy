import {distance,dimensionGeometry,isClosed,outline,type CadShape,type Point} from './CadGeometry.ts';
export type ExerciseCheck={label:string;event?:string;kind?:CadShape['kind'];length?:number;width?:number;height?:number;count?:number;vertices?:number;closed?:boolean;layer?:string;fill?:boolean;a?:Point;b?:Point;center?:Point;corners?:Point[]};
export type ExerciseLayer={id:number;name:string;visible:boolean};
const close=(a:number,b:number)=>Math.abs(a-b)<=.05;
const canon=(s:CadShape)=>JSON.stringify(s);
const samePoint=(a:Point,b:Point)=>distance(a,b)<=.05;
export function changedCadShapes(before:CadShape[],after:CadShape[]){return after.filter(s=>!before.some(old=>old.id===s.id&&canon(old)===canon(s)));}
export function evaluateCadExercise(checks:ExerciseCheck[],before:CadShape[],after:CadShape[],layers:ExerciseLayer[],events:Iterable<string>){
 const evidence=new Set(events),changed=changedCadShapes(before,after);
 return checks.map(check=>{
  if(check.event)return {...check,passed:evidence.has(check.event),actual:evidence.has(check.event)?1:0};
  const found=changed.filter(s=>{
   if(s.kind!==check.kind)return false;
   if(check.layer&&layers.find(l=>l.id===s.layer)?.name.toLocaleLowerCase('pl')!==check.layer.toLocaleLowerCase('pl'))return false;
   if(check.vertices!==undefined&&s.points.length!==check.vertices)return false;
   if(check.closed!==undefined&&isClosed(s)!==check.closed)return false;
   if(check.fill&&!s.fill)return false;
   if(check.center&&!samePoint(check.center,s.points[0]))return false;
   if(check.a&&check.b&&!((samePoint(check.a,s.points[0])&&samePoint(check.b,s.points[1]))||(samePoint(check.b,s.points[0])&&samePoint(check.a,s.points[1]))))return false;
   if(check.corners&&!(s.points.length===check.corners.length&&check.corners.every(p=>s.points.some(q=>samePoint(p,q)))))return false;
   if(check.length!==undefined){const measured=s.kind==='dimension'?Number(dimensionGeometry(s).label):distance(s.points[0],s.points[1]);if(!close(measured,check.length))return false;}
   if(check.width!==undefined&&!close(Math.abs(s.points[1].x-s.points[0].x),check.width))return false;
   if(check.height!==undefined&&!close(Math.abs(s.points[1].y-s.points[0].y),check.height))return false;
   return true;
  });
  const required=check.count??1;
  return {...check,passed:found.length>=required,actual:found.length};
 });
}
export function cadArea(s:CadShape):number|undefined{
 if(s.kind==='circle')return Math.PI*distance(s.points[0],s.points[1])**2;
 if(!isClosed(s)||s.kind==='dimension')return;
 const pts=outline(s),base=pts[0];let sum=0;
 for(let i=1;i<pts.length-1;i++)sum+=(pts[i].x-base.x)*(pts[i+1].y-base.y)-(pts[i].y-base.y)*(pts[i+1].x-base.x);
 return Math.abs(sum)/2;
}
export function cadPerimeter(s:CadShape):number|undefined{
 if(s.kind==='circle')return 2*Math.PI*distance(s.points[0],s.points[1]);
 if(s.kind==='dimension'||s.kind==='arc')return;
 const p=outline(s);
 return p.slice(1).reduce((sum,v,i)=>sum+distance(p[i],v),0)+(isClosed(s)?distance(p[0],p[p.length-1]):0);
}
export function countCadDuplicates(shapes:CadShape[]){
 const keys=new Set<string>();let duplicateCount=0;
 for(const s of shapes){
  // Compare the ordered-independent line/rect vertices; circle compares center and radius.
  const pts=s.kind==='circle'?[s.points[0].x,s.points[0].y,distance(s.points[0],s.points[1])].map(n=>n.toFixed(5)).join(','):outline(s).map(p=>p.x.toFixed(5)+','+p.y.toFixed(5)).sort().join(';');
  const key=s.kind+'|'+s.layer+'|'+pts;
  if(keys.has(key))duplicateCount++;else keys.add(key);
 }
 return {total:shapes.length,unique:keys.size,duplicates:duplicateCount};
}
