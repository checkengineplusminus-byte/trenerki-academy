export type Point={x:number;y:number};
export type CadShape={
 id:number;kind:'line'|'poly'|'rect'|'circle'|'arc'|'dimension';points:Point[];layer:number;closed?:boolean;aligned?:boolean;fill?:'hatch'|'solid'
};
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export const CAD_WIDTH=1000,CAD_HEIGHT=600;

export type Size={width:number;height:number};
export type Camera={center:Point;unitsPerPixel:number};
export const subtract=(a:Point,b:Point):Point=>({x:a.x-b.x,y:a.y-b.y});
export const add=(a:Point,b:Point):Point=>({x:a.x+b.x,y:a.y+b.y});
export const multiply=(p:Point,k:number):Point=>({x:p.x*k,y:p.y*k});
export const dot=(a:Point,b:Point)=>a.x*b.x+a.y*b.y;
export const cadNumber=(n:number)=>String(Number(n.toFixed(3)));
export const cadCoordinates=(p:Point)=>cadNumber(p.x)+', '+cadNumber(p.y);
export const worldPoint=(p:Point,camera:Camera,size:Size):Point=>({
 x:camera.center.x+(p.x-size.width/2)*camera.unitsPerPixel,
 y:camera.center.y+(size.height/2-p.y)*camera.unitsPerPixel,
});
export const screenPoint=(p:Point,camera:Camera,size:Size):Point=>({
 x:size.width/2+(p.x-camera.center.x)/camera.unitsPerPixel,
 y:size.height/2-(p.y-camera.center.y)/camera.unitsPerPixel,
});

/** Direct distance entry: exact length in the chosen direction, independently of OSNAP. */
export function cadDirection(from:Point,to:Point,ortho=false,polarStep=0):number|undefined{
 const dx=to.x-from.x,dy=to.y-from.y;
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<1e-8)return;
 const degrees=Math.atan2(dy,dx)*180/Math.PI;
 if(ortho)return Math.round(degrees/90)*90;
 if(polarStep>0&&polarStep<=180){const snapped=Math.round(degrees/polarStep)*polarStep;if(Math.abs(degrees-snapped)<=5)return snapped;}
 return degrees;
}
export function directCadDistance(from:Point,length:number,degrees:number):Point|undefined{
 if(!Number.isFinite(length)||length<=0||!Number.isFinite(degrees))return;
 const angle=degrees*Math.PI/180;
 const clean=(n:number)=>Math.abs(n)<1e-12?0:n;
 const point={x:from.x+length*clean(Math.cos(angle)),y:from.y+length*clean(Math.sin(angle))};
 return [point.x,point.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e9)?point:undefined;
}
/** Scale from a measured reference segment, preserving the chosen base point. */
export function cadReferenceFactor(measured:number,known:number):number|undefined{
 if(!Number.isFinite(measured)||!Number.isFinite(known)||measured<=1e-8||known<=0)return;
 const ratio=known/measured;
 if(Number.isFinite(ratio)&&ratio>=1e-8&&ratio<=1e8)return ratio;
}
export function cadRectangleCorner(base:Point,width:number,height:number,toward:Point):Point|undefined{
 if(![width,height].every(n=>Number.isFinite(n)&&n>0))return;
 const p={x:base.x+(toward.x<base.x?-width:width),y:base.y+(toward.y<base.y?-height:height)};
 return [p.x,p.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e9)?p:undefined;
}
export function zoomCamera(camera:Camera,size:Size,factor:number,anchor:Point){
 const unitsPerPixel=Math.max(0.00001,Math.min(1e7,camera.unitsPerPixel*factor));
 const fixed=worldPoint(anchor,camera,size);
 const offset=worldPoint(anchor,{center:{x:0,y:0},unitsPerPixel},size);
 return {center:subtract(fixed,offset),unitsPerPixel};
}

export function readCadPoint(input:string,previous?:Point):Point|undefined{
 const match=/^([@#]?)([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([,<])\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))$/.exec(input.trim());
 if(!match||(match[1]==='@'&&!previous))return;
 const a=Number(match[2]),b=Number(match[4]),theta=b*Math.PI/180;
 const delta=match[3]==='<'?{x:a*Math.cos(theta),y:a*Math.sin(theta)}:{x:a,y:b};
 const p=match[1]==='@'?add(previous!,delta):delta;
 if([p.x,p.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e9))return p;
}

export function arcData([start,via,end]:Point[]){
 const u=subtract(via,start),v=subtract(end,start),det=2*(u.x*v.y-u.y*v.x);
 if(Math.abs(det)<1e-9)return;
 const center=add(start,{x:(dot(u,u)*v.y-dot(v,v)*u.y)/det,y:(u.x*dot(v,v)-v.x*dot(u,u))/det});
 const radius=distance(start,center);
 if(!Number.isFinite(radius)||radius>1e10)return;
 const angle=(p:Point)=>Math.atan2(p.y-center.y,p.x-center.x);
 const origin=angle(start),full=2*Math.PI,positive=(n:number)=>(n%full+full)%full;
 const extent=positive(angle(end)-origin);
 const sweep=positive(angle(via)-origin)<extent?extent:extent-full;
 return {center,radius,origin,sweep};
}

export function dimensionGeometry(shape:CadShape){
 const [a,b,placement]=shape.points,span=subtract(b,a);
 let p:Point,q:Point,value:number;
 if(shape.aligned){
  const length=distance(a,b),normal={x:-span.y/length,y:span.x/length};
  const shift=multiply(normal,dot(subtract(placement,a),normal));
  p=add(a,shift);q=add(b,shift);value=length;
 }else if(Math.abs(span.y)<1e-8||(Math.abs(span.x)>1e-8&&Math.abs(placement.y-(a.y+b.y)/2)>=Math.abs(placement.x-(a.x+b.x)/2))){
  p={x:a.x,y:placement.y};q={x:b.x,y:placement.y};value=Math.abs(span.x);
 }else{
  p={x:placement.x,y:a.y};q={x:placement.x,y:b.y};value=Math.abs(span.y);
 }
 const segments:[Point,Point][]=[[a,p],[b,q],[p,q]];
 return {segments,label:cadNumber(value),labelAt:multiply(add(p,q),.5)};
}

export function outline(shape:CadShape):Point[]{
 const [a,b]=shape.points;
 if(shape.kind==='rect')return [a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];
 if(shape.kind!=='arc')return shape.points;
 const arc=arcData(shape.points);
 if(!arc)return shape.points;
 const {center,radius,origin,sweep}=arc;
 return Array.from({length:49},(_,i)=>{
  const angle=origin+i*sweep/48;
  return {x:center.x+radius*Math.cos(angle),y:center.y+radius*Math.sin(angle)};
 });
}

export function isClosed(shape:CadShape){
 return shape.kind==='rect'||shape.kind==='circle'||!!shape.closed;
}

export function contains(shape:CadShape,point:Point){
 if(shape.kind==='circle')return distance(point,shape.points[0])<=distance(shape.points[0],shape.points[1]);
 if(!isClosed(shape))return false;
 const vertices=outline(shape);
 let inside=false;
 for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
  const a=vertices[i],b=vertices[j];
  if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return inside;
}

export function edges(shape:CadShape):[Point,Point][]{
 if(shape.kind==='dimension')return dimensionGeometry(shape).segments;
 const vertices=outline(shape);
 return vertices.slice(1).map((point,i):[Point,Point]=>[vertices[i],point]).concat(isClosed(shape)?[[vertices[vertices.length-1],vertices[0]]]:[]);
}

export function nearEdge(shape:CadShape,point:Point,tolerance:number){
 if(shape.kind==='circle')return Math.abs(distance(point,shape.points[0])-distance(shape.points[0],shape.points[1]))<=tolerance;
 return edges(shape).some(([a,b])=>{
  const dx=b.x-a.x,dy=b.y-a.y,span=dx*dx+dy*dy;
  const t=span?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/span)):0;
  return distance(point,{x:a.x+t*dx,y:a.y+t*dy})<=tolerance;
 });
}

export function fillSegments(shape:CadShape,spacing:number,slope:number):[Point,Point][]{
 const parts:[Point,Point][]=[];
 if(shape.kind==='circle'){
  const [center,end]=shape.points,r=distance(center,end);
  // Intersect parallel lines y = slope * x + k with the circle in centered coordinates.
  const norm=1+slope*slope;
  for(let k=-r*Math.sqrt(norm)+spacing/2;k<r*Math.sqrt(norm);k+=spacing){
   const half=Math.sqrt(Math.max(0,r*r*norm-k*k))/norm,middle=-slope*k/norm;
   parts.push([middle-half,middle+half].map(x=>({x:center.x+x,y:center.y+slope*x+k})) as [Point,Point]);
  }
  return parts;
 }
 const limits=outline(shape).map(p=>p.y-slope*p.x),segments=edges(shape);
 for(let k=Math.min(...limits)+spacing/2;k<Math.max(...limits);k+=spacing){
  const xs:number[]=[];
  for(const [a,b] of segments){
   const m=a.y-slope*a.x,n=b.y-slope*b.x;
   if((m>k)!==(n>k))xs.push(a.x+(b.x-a.x)*(k-m)/(n-m));
  }
  xs.sort((a,b)=>a-b);
  for(let i=1;i<xs.length;i+=2)parts.push([{x:xs[i-1],y:slope*xs[i-1]+k},{x:xs[i],y:slope*xs[i]+k}]);
 }
 return parts;
}


export function fitDrawing(shapes:CadShape[],size:Size):Camera{
 const points=shapes.flatMap(s=>{
  if(s.kind==='dimension')return dimensionGeometry(s).segments.flat();
  if(s.kind!=='circle')return outline(s);
  const [center,end]=s.points,r=distance(center,end);
  return [{x:center.x-r,y:center.y-r},{x:center.x+r,y:center.y+r}];
 });
 if(!points.length)return {center:{x:2000,y:1400},unitsPerPixel:5000/Math.max(1,size.width)};
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys);
 return {center:{x:(left+right)/2,y:(bottom+top)/2},unitsPerPixel:Math.max(0.00001,
  (right-left)/Math.max(1,size.width*.78),(top-bottom)/Math.max(1,size.height*.75))};
}

export type CadSnapMode='endpoint'|'midpoint'|'center'|'quadrant'|'intersection'|'nearest'|'geometric'|'node';
export function snapPoint(point:Point,shapes:CadShape[],tolerance:number,
 modes:CadSnapMode[]=['endpoint','midpoint','center','quadrant']):{point:Point;label:string}|undefined{
 const enabled=new Set(modes),hits:{point:Point;label:string;d:number}[]=[];
 const check=(candidate:Point,label:string)=>{
  const d=distance(point,candidate);
  if(d<=tolerance)hits.push({point:candidate,label,d});
 };
 const segments:([Point,Point])[]=[];
 const addProjection=(a:Point,b:Point)=>{
  const dx=b.x-a.x,dy=b.y-a.y,n=dx*dx+dy*dy;
  if(n<1e-14)return a;
  const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/n));
  return {x:a.x+t*dx,y:a.y+t*dy};
 };
 for(const shape of shapes){
  const vertices=outline(shape);
  if(shape.kind==='circle'){
   const [center,rim]=shape.points,r=distance(center,rim);
   if(enabled.has('center'))check(center,'Środek');
   if(enabled.has('quadrant'))for(const d of [{x:r,y:0},{x:-r,y:0},{x:0,y:r},{x:0,y:-r}])
    check(add(center,d),'Kwadrant');
   if(enabled.has('nearest')&&r>0){
    const len=distance(center,point);
    if(len>0)check(add(center,multiply(subtract(point,center),r/len)),'Najbliższy');
   }
   continue;
  }
  if(enabled.has('endpoint')&&shape.kind!=='dimension')for(const p of shape.kind==='arc'?[shape.points[0],shape.points[2]]:vertices)check(p,'Koniec');
  if(enabled.has('node')&&shape.kind==='dimension')for(const p of shape.points)check(p,'Węzeł');
  if(enabled.has('geometric')&&isClosed(shape)&&vertices.length>=3){
   const centroid=vertices.reduce((sum,p)=>add(sum,p),{x:0,y:0});
   check(multiply(centroid,1/vertices.length),'Środek geometryczny');
  }
  if(shape.kind==='arc'){const arc=arcData(shape.points);if(arc){if(enabled.has('center'))check(arc.center,'Środek');if(enabled.has('midpoint')){const angle=arc.origin+arc.sweep/2;check({x:arc.center.x+arc.radius*Math.cos(angle),y:arc.center.y+arc.radius*Math.sin(angle)},'Środek łuku');}}}
  for(const [a,b] of edges(shape)){
   segments.push([a,b]);
   if(enabled.has('midpoint')&&shape.kind!=='arc')check(multiply(add(a,b),.5),'Środek odcinka');
   if(enabled.has('nearest'))check(addProjection(a,b),'Najbliższy');
  }
 }
 if(enabled.has('intersection')){
  const cross=(a:Point,b:Point)=>a.x*b.y-a.y*b.x;
  // Stop after 1200 comparisons to keep the browser responsive for dense drawings.
  let count=0;
  for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
   if(++count>1200)break;
   const [a,b]=segments[i],[c,d]=segments[j],v=subtract(b,a),w=subtract(d,c),den=cross(v,w);
   if(Math.abs(den)<1e-9)continue;
   const t=cross(subtract(c,a),w)/den,u=cross(subtract(c,a),v)/den;
   if(t>=0&&t<=1&&u>=0&&u<=1)check(add(a,multiply(v,t)),'Przecięcie');
  }
 }
 // Prefer a true geometric snap over NEAREST within the same aperture.
 hits.sort((a,b)=>(a.label==='Najbliższy'?1:0)-(b.label==='Najbliższy'?1:0)||a.d-b.d);
 return hits.length?{point:hits[0].point,label:hits[0].label}:undefined;
}

export function transformShape(shape:CadShape,transform:(point:Point)=>Point,preserveRect=true){
 if(shape.kind==='rect'&&!preserveRect)return {...shape,kind:'poly' as const,closed:true,points:outline(shape).map(transform)};
 return {...shape,points:shape.points.map(transform)};
}

export function offsetShape(shape:CadShape,amount:number,side:Point):CadShape|undefined{
 const [a,b]=shape.points;
 if(shape.kind==='line'){
  const length=distance(a,b),normal={x:(a.y-b.y)/length,y:(b.x-a.x)/length};
  const shift=multiply(normal,dot(subtract(side,a),normal)<0?-amount:amount);
  return transformShape(shape,p=>add(p,shift));
 }
 if(shape.kind==='circle'){
  const radius=distance(a,b),next=radius+(distance(a,side)<radius?-amount:amount);
  if(next>0)return {...shape,points:[a,{x:a.x+next,y:a.y}]};
 }
}

export function trimLine(target:CadShape,cutters:CadShape[],picked:Point):CadShape[]|undefined{
 if(target.kind!=='line')return;
 const [a,b]=target.points,v=subtract(b,a);
 const cross=(p:Point,q:Point)=>p.x*q.y-p.y*q.x;
 const cuts:number[]=[];
 for(const cutter of cutters){
  if(cutter.id===target.id||cutter.kind==='circle'||cutter.kind==='dimension')continue;
  for(const [c,d] of edges(cutter)){
   const w=subtract(d,c),divisor=cross(v,w);
   if(Math.abs(divisor)<1e-10)continue;
   const t=cross(subtract(c,a),w)/divisor,u=cross(subtract(c,a),v)/divisor;
   if(t>1e-8&&t<1-1e-8&&u>=0&&u<=1)cuts.push(t);
  }
 }
 if(!cuts.length)return;
 const t=dot(subtract(picked,a),v)/dot(v,v);
 const sorted=[...new Set(cuts)].sort((x,y)=>x-y);
 const lower=sorted.filter(cut=>cut<t).at(-1),upper=sorted.find(cut=>cut>=t);
 const parts:CadShape[]=[];
 if(lower!==undefined)parts.push({...target,points:[a,add(a,multiply(v,lower))]});
 if(upper!==undefined)parts.push({...target,points:[add(a,multiply(v,upper)),b]});
 return parts;
}

export type CadTrace={sourceIds:number[];points:Point[];closed:boolean;valid:boolean;simple:boolean};
/** Trace a connected endpoint component, without joining branches or changing the drawing. */
export function traceCadLines(shapes:CadShape[], preferredId?:number, allowedIds?:number[]):CadTrace|undefined {
 const eps=1e-5, same=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)<=eps;
 const eligible=shapes.filter(s=>s.kind==='line'&&s.points.length===2&&!same(s.points[0],s.points[1])&&(!allowedIds||allowedIds.includes(s.id)));
 const seed=preferredId===undefined?eligible[0]:eligible.find(s=>s.id===preferredId);
 if(!seed)return undefined;
 const nodes:{point:Point;links:number[]}[]=[],links:{a:number;b:number;shape:CadShape}[]=[],buckets=new Map<string,number[]>();
 function node(p:Point){
  const x=Math.floor(p.x/eps),y=Math.floor(p.y/eps);
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   for(const i of buckets.get((x+dx)+','+(y+dy))??[])if(same(nodes[i].point,p))return i;
  }
  const i=nodes.length,key=x+','+y;
  nodes.push({point:p,links:[]});buckets.set(key,[...(buckets.get(key)??[]),i]);return i;
 }
 for(const s of eligible){
  if(s.layer!==seed.layer)continue;
  const a=node(s.points[0]),b=node(s.points[1]);
  if(a===b)continue;
  const index=links.length;links.push({a,b,shape:s});nodes[a].links.push(index);nodes[b].links.push(index);
 }
 const seedIndex=links.findIndex(l=>l.shape.id===seed.id);
 if(seedIndex<0)return undefined;
 const queue=[seedIndex],seen=new Set<number>(),componentNodes=new Set<number>();
 while(queue.length){
  const k=queue.pop();if(k===undefined||seen.has(k))continue;
  seen.add(k);const e=links[k];
  for(const i of [e.a,e.b]){componentNodes.add(i);for(const j of nodes[i].links)if(!seen.has(j))queue.push(j);}
 }
 const sourceIds=[...seen].map(i=>links[i].shape.id);
 const invalid=()=>({sourceIds,points:[],closed:false,valid:false,simple:false});
 if([...componentNodes].some(i=>nodes[i].links.length>2))return invalid();
 const ends=[...componentNodes].filter(i=>nodes[i].links.length===1);
 if(ends.length!==0&&ends.length!==2)return invalid();
 const start=ends[0]??links[seedIndex].a,visited=new Set<number>(),points=[nodes[start].point];
 let current=start;
 while(visited.size<seen.size){
  const next=nodes[current].links.find(i=>!visited.has(i));
  if(next===undefined)return invalid();
  visited.add(next);const e=links[next];current=e.a===current?e.b:e.a;points.push(nodes[current].point);
 }
 const closed=current===start;
 if(closed)points.pop();
 if(closed&&points.length<3)return invalid();
 // Only auto-join simple, nonzero-area closed polygons. Crossing, overlapping
 // or collinear edges are not silently converted into a closed shape.
 let simple=true;
 if(closed){
  const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const within=(a:Point,b:Point,c:Point)=>Math.min(a.x,b.x)-eps<=c.x&&c.x<=Math.max(a.x,b.x)+eps&&Math.min(a.y,b.y)-eps<=c.y&&c.y<=Math.max(a.y,b.y)+eps;
  const side=(a:Point,b:Point,c:Point)=>Math.sign(Math.abs(cross(a,b,c))<=eps*Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))?0:cross(a,b,c));
  const intersects=(a:Point,b:Point,c:Point,d:Point)=>{const p=side(a,b,c),q=side(a,b,d),r=side(c,d,a),s=side(c,d,b);return p*q<0&&r*s<0||p===0&&within(a,b,c)||q===0&&within(a,b,d)||r===0&&within(c,d,a)||s===0&&within(c,d,b);};
  const o=points[0];let area=0;
  for(let i=1;i<points.length-1;i++)area+=cross(o,points[i],points[i+1]);
  simple=Math.abs(area)>eps*eps;
  for(let i=0;simple&&i<points.length;i++)for(let j=i+2;j<points.length;j++){
   if(i===0&&j===points.length-1)continue;
   if(intersects(points[i],points[(i+1)%points.length],points[j],points[(j+1)%points.length])){simple=false;break;}
  }
 }
 return {sourceIds,points,closed,valid:true,simple};
}

/** LINE is normally separate in Autodesk. Explicit JOIN converts a valid chain to a polyline. */
export function joinCadLines(shapes:CadShape[],preferredId?:number,allowedIds?:number[]):
 {joined:CadShape;sourceIds:number[]}|undefined{
 const traced=traceCadLines(shapes,preferredId,allowedIds);
 if(!traced||!traced.valid||traced.sourceIds.length<2||traced.closed&&!traced.simple)return;
 if(allowedIds&&traced.sourceIds.length!==new Set(allowedIds).size)return;
 const seed=shapes.find(s=>s.id===(preferredId??traced.sourceIds[0]));
 if(!seed)return;
 return {joined:{...seed,kind:'poly',closed:traced.closed,points:traced.points},sourceIds:traced.sourceIds};
}
