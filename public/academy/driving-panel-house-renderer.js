/* TRENERKI original Polish PRL panel housing. Shared GPU buffers. */
(function(root){"use strict";
 const status={ready:false,error:null,triangles:0,draws:0};
 const L=98.81645617676,W=18.65218896484,H=15.83554345704,center=[-1017.137451172,-.0078125,-1563.1416015625];
 // Original procedural Polish prefabricated housing, no external asset.
 function build(){
  const materials=[[.66,.65,.60,1],[.48,.49,.47,1],[.23,.32,.36,1],[.80,.79,.72,1],[.42,.48,.43,1],[.35,.36,.35,1],[.59,.47,.36,1]];
  const buffers=materials.map(()=>[]);
  function box(x,y,z,l,w,h,m){
   const a=x-l/2,b=x+l/2,c=y-w/2,d=y+w/2,e=z,f=z+h;
   const p=[[a,c,e],[b,c,e],[b,d,e],[a,d,e],[a,c,f],[b,c,f],[b,d,f],[a,d,f]];
   for(const [ids,n,t] of [[[0,3,2,1],[0,0,-1],[1,0,0]],[[4,5,6,7],[0,0,1],[1,0,0]],[[0,1,5,4],[0,-1,0],[1,0,0]],[[1,2,6,5],[1,0,0],[0,1,0]],[[2,3,7,6],[0,1,0],[-1,0,0]],[[3,0,4,7],[-1,0,0],[0,-1,0]]]){
    for(const k of [0,1,2,0,2,3])buffers[m].push(...p[ids[k]],...n,k===1||k===2?1:0,k>=2?1:0,...t,1);
   }
  }
  const half=W/2,body=W-2;
  box(0,0,0,L,body,H-.38,0);
  box(0,0,0,L,body+.12,.72,5);
  box(0,0,H-.38,L,body+.22,.38,1);
  for(const side of [-1,1]){
   const wall=side*body/2;
   for(let floor=0;floor<5;floor++){
    const z=.85+floor*2.88;
    box(0,wall,z-.10,L,.10,.08,1);
    for(let i=0;i<36;i++){
     const x=-L/2+1.8+i*(L-3.6)/35,stair=i%6===2;
     box(x,wall+side*.045,z+.68,stair?1:1.72,.09,1.35,3);
     box(x,wall+side*.10,z+.77,stair?.78:1.48,.055,1.15,2);
     if(!stair&&i%3===0&&floor>0){
      box(x,wall+side*.49,z+.43,2.13,.98,.16,1);
      box(x,side*(half-.10),z+.59,2.13,.13,.78,4);
      for(const dx of [-1,1])box(x+dx,wall+side*.48,z+.59,.11,.92,.78,4);
     }
    }
   }
   for(let i=0;i<6;i++){
    const x=-L/2+1.8+(i*6+2)*(L-3.6)/35;
    box(x,wall+side*.11,.02,1.42,.17,2.14,6);
    box(x,wall+side*.46,2.34,2.65,.88,.19,1);
   }
  }
  for(const x of [-L/2+.05,L/2-.05])for(let floor=1;floor<5;floor++)box(x,0,.8+floor*2.88,.10,body,.07,1);
  const parts=buffers.map((v,material)=>({material,vertices:new Float32Array(v)}));
  return {json:{materials:materials.map(baseColorFactor=>({pbrMetallicRoughness:{baseColorFactor}}))},bin:new ArrayBuffer(0),parts,triangles:parts.reduce((n,p)=>n+p.vertices.length/36,0)};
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
   const decoded=build();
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
 root.DrivingPanelHouse={status,load,draw,build};
})(globalThis);
