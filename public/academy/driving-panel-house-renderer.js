/* Original CC BY 4.0 panel-house asset, Yury Misiyuk (Tim0).
 * One shared GPU mesh/texture set; every building is an instance at metric scale.
 * Attribution: https://sketchfab.com/3d-models/russian-panel-house-asset-d537595db4bf4a60b955b31cde198432
 */
(function(root){"use strict";
 const url="./assets/panel-house/russian_panel_house_asset.glb",status={ready:false,error:null,triangles:0,draws:0};
 const L=98.81645617676,W=18.65218896484,H=15.83554345704,center=[-1017.137451172,-.0078125,-1563.1416015625];
 const ident=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 function mul(a,b){return Array.from({length:16},(_,i)=>{let c=i>>2,r=i%4;return a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];});}
 const point=(m,p,w)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+w*m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+w*m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+w*m[14]];
 const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
 const local=p=>[(p[2]-center[2])*.001,(p[0]-center[0])*.001,(p[1]-center[1])*.001];
 const direction=p=>unit([p[2],p[0],p[1]]);
 function decode(buffer){
  const dv=new DataView(buffer);if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==buffer.byteLength)throw Error("Invalid original GLB");
  let json=null,bin=null;
  for(let at=12;at<buffer.byteLength;){const size=dv.getUint32(at,true),type=dv.getUint32(at+4,true);at+=8;if(at+size>buffer.byteLength)throw Error("Truncated GLB");if(type===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,at,size)));else if(type===0x004e4942)bin=buffer.slice(at,at+size);at+=size;}
  if(!json||!bin)throw Error("GLB missing data");
  const data=new DataView(bin),out=new Map();
  const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  function read(i){
   const a=json.accessors[i],b=json.bufferViews[a.bufferView],count=sizes[a.type],bytes=a.componentType===5125||a.componentType===5126?4:a.componentType===5123?2:1;
   if(!count||a.sparse||![5121,5123,5125,5126].includes(a.componentType))throw Error("Unsupported accessor");
   const base=(b.byteOffset||0)+(a.byteOffset||0),stride=b.byteStride||count*bytes;
   return {count:a.count,get(k){const p=base+k*stride;return Array.from({length:count},(_,j)=>a.componentType===5126?data.getFloat32(p+j*bytes,true):a.componentType===5125?data.getUint32(p+j*bytes,true):a.componentType===5123?data.getUint16(p+j*bytes,true):data.getUint8(p+j*bytes));}};
  }
  function visit(id,parent){
   const n=json.nodes[id];if(!n)return;
   if(n.translation||n.rotation||n.scale)throw Error("Asset node transform differs from verified matrix source");
   const m=mul(parent,n.matrix||ident);
   if(n.mesh!=null)for(const p of json.meshes[n.mesh].primitives){
    if(p.mode!=null&&p.mode!==4)throw Error("Nontriangle primitive");
    const pos=read(p.attributes.POSITION),norm=read(p.attributes.NORMAL),uv=read(p.attributes.TEXCOORD_0),tan=read(p.attributes.TANGENT),idx=read(p.indices);
    if(!out.has(p.material))out.set(p.material,[]);
    const target=out.get(p.material);
    for(let i=0;i<idx.count;i++){
     const k=idx.get(i)[0],q=local(point(m,pos.get(k),1)),normal=direction(point(m,norm.get(k),0)),t=tan.get(k),tangent=direction(point(m,t,0));
     target.push(...q,...normal,...uv.get(k),...tangent,t[3]);
    }
   }
   for(const ch of n.children||[])visit(ch,m);
  }
  for(const n of json.scenes[json.scene||0].nodes)visit(n,ident);
  const parts=[...out].map(([material,v])=>({material,vertices:new Float32Array(v)}));
  return {json,bin,parts,triangles:parts.reduce((n,p)=>n+p.vertices.length/36,0)};
 }
 let gl,canvas,program,parts=[],uniforms={},pending=null;
 const vs=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec2 texCoord;
 layout(location=3) in vec4 tangent;
 uniform mat4 clip;
 out vec3 n;out vec4 t;out vec2 uv;
 void main(){n=normal;t=tangent;uv=texCoord;gl_Position=clip*vec4(position,1.0);}`;
 const fs=`#version 300 es
 precision highp float;
 in vec3 n;in vec4 t;in vec2 uv;
 uniform sampler2D baseMap;uniform sampler2D normalMap;uniform sampler2D occlusionMap;
 uniform vec4 baseFactor;uniform float ambient;uniform float hasNormal;uniform float hasAO;uniform float normalScale;uniform float cutoff;uniform vec3 lightDir;
 out vec4 color;
 void main(){
 vec4 tex=texture(baseMap,uv)*baseFactor;if(tex.a<cutoff)discard;
 vec3 N=normalize(n),T=normalize(t.xyz),B=normalize(cross(N,T))*t.w;
 if(hasNormal>.5){vec3 mapped=texture(normalMap,uv).xyz*2.-1.;mapped.xy*=normalScale;N=normalize(mat3(T,B,N)*mapped);}
 float light=.52+.27*max(N.z,0.)+.27*max(dot(N,normalize(lightDir)),0.);
 float ao=mix(1.,texture(occlusionMap,uv).r,.42*hasAO);
 color=vec4(clamp(tex.rgb*light*ao*(.30+.70*ambient),0.,1.)*tex.a,tex.a);
 }`;
 function setup(){
  canvas=document.createElement("canvas");canvas.width=1024;canvas.height=1024;
  gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true,depth:true,preserveDrawingBuffer:true});if(!gl)throw Error("WebGL2 unavailable");
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  for(const key of ["clip","baseMap","normalMap","occlusionMap","baseFactor","ambient","hasNormal","hasAO","normalScale","cutoff","lightDir"])uniforms[key]=gl.getUniformLocation(program,key);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.enable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();status.ready=false;status.error="Panel house GPU context lost";});
 }
 async function upload(decoded){
  const {json,bin}=decoded,textures=new Map();
  function solid(rgba){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(rgba));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t;}
  const white=solid([255,255,255,255]),normal=solid([128,128,255,255]);
  async function texture(index,fallback){
   if(index==null)return fallback;if(textures.has(index))return textures.get(index);
   const def=json.textures[index],im=json.images[def.source],v=json.bufferViews[im.bufferView];
   const blob=new Blob([bin.slice(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)],{type:im.mimeType});
   const image=await createImageBitmap(blob,{premultiplyAlpha:"none",colorSpaceConversion:"none"}),t=gl.createTexture();
   gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);image.close();
   const s=json.samplers?.[def.sampler]||{};gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,s.wrapS||gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,s.wrapT||gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,s.minFilter||gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,s.magFilter||gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
   textures.set(index,t);return t;
  }
  for(const p of decoded.parts){
   const m=json.materials[p.material],pbr=m.pbrMetallicRoughness||{};
   const base=await texture(pbr.baseColorTexture?.index,white),nm=await texture(m.normalTexture?.index,normal),ao=await texture(m.occlusionTexture?.index,white);
   const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,p.vertices,gl.STATIC_DRAW);
   for(const [i,count,offset] of [[0,3,0],[1,3,12],[2,2,24],[3,4,32]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,count,gl.FLOAT,false,48,offset);}
   parts.push({vao,buf,count:p.vertices.length/12,base,nm,ao,baseFactor:pbr.baseColorFactor||[1,1,1,1],hasNormal:!!m.normalTexture,hasAO:!!m.occlusionTexture,normalScale:m.normalTexture?.scale??1,blend:m.alphaMode==="BLEND",cutoff:m.alphaMode==="MASK"?m.alphaCutoff??.5:.01});
  }
  parts.sort((a,b)=>Number(a.blend)-Number(b.blend));gl.bindVertexArray(null);
 }
 async function load(){
  if(pending)return pending;
  pending=(async()=>{try{
   if(typeof fetch!=="function"||typeof createImageBitmap!=="function")return false;
   const signal=typeof AbortSignal!=="undefined"&&typeof AbortSignal.timeout==="function"?AbortSignal.timeout(20000):undefined;
   const response=await fetch(url,{signal});if(!response.ok)throw Error("Original panel-house asset is not installed");
   const decoded=decode(await response.arrayBuffer());if(decoded.triangles!==34490)throw Error("Unexpected source geometry");
   setup();await upload(decoded);status.triangles=decoded.triangles;status.ready=true;return true;
  }catch(e){status.error=String(e);return false;}})();return pending;
 }
 function draw(ctx,b,view,ambient){
  if(!status.ready||!root.DrivingAuthoredRenderer)return false;
  const q=root.DrivingAuthoredRenderer.projection({ctx,camera:view,P:(...p)=>view.project(...p),yaw:view.heading||0},b.x+b.w/2,b.y+b.h/2,b.rotation||0,L,W,H);
  if(!q)return true;
  const max=Math.max(q.w,q.h),cap=Math.min(1024,Math.max(32,Math.ceil(max*1.12))),w=Math.max(1,Math.round(q.w/max*cap)),h=Math.max(1,Math.round(q.h/max*cap)),bottom=canvas.height-h;
  gl.viewport(0,bottom,w,h);gl.scissor(0,bottom,w,h);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
  gl.uniformMatrix4fv(uniforms.clip,false,q.matrix);gl.uniform1f(uniforms.ambient,ambient);gl.uniform1i(uniforms.baseMap,0);gl.uniform1i(uniforms.normalMap,1);gl.uniform1i(uniforms.occlusionMap,2);
  const a=b.rotation||0;gl.uniform3fv(uniforms.lightDir,[.6*Math.cos(a)-.4*Math.sin(a),-.6*Math.sin(a)-.4*Math.cos(a),.9]);
  for(const p of parts){if(p.blend){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}for(const [i,t] of [[0,p.base],[1,p.nm],[2,p.ao]]){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);}
   gl.uniform4fv(uniforms.baseFactor,p.baseFactor);gl.uniform1f(uniforms.hasNormal,Number(p.hasNormal));gl.uniform1f(uniforms.hasAO,Number(p.hasAO));gl.uniform1f(uniforms.normalScale,p.normalScale);gl.uniform1f(uniforms.cutoff,p.cutoff);gl.bindVertexArray(p.vao);gl.drawArrays(gl.TRIANGLES,0,p.count);}
  gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);ctx.drawImage(canvas,0,0,w,h,q.x,q.y,q.w,q.h);status.draws++;return true;
 }
 root.DrivingPanelHouse={status,load,draw,decode};
})(globalThis);
