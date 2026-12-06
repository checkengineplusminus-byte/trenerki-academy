// Downloads a specific, unbranded CC0 source model for the isolated pilot.
// No credentials, no external runtime URLs, no mutation of production assets.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const source='https://www.innerscene.com/api/library/sedan-car-42109739/download';
const reference='https://www.innerscene.com/tools/library/3d-parts/sedan-car-42109739';
const target=new URL('../public/academy/assets/driving-models/',import.meta.url);
const res=await fetch(source,{signal:AbortSignal.timeout(60000)});
if(!res.ok)throw Error('Source download failed '+res.status);
const bytes=Buffer.from(await res.arrayBuffer());
if(bytes.length<1000||bytes.length>12*1024*1024||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw Error('Invalid GLB; refusing to use downloaded content');
const length=bytes.readUInt32LE(12);
if(bytes.toString('ascii',16,20)!=='JSON'||length>bytes.length-20)throw Error('Invalid GLB JSON chunk');
const gltf=JSON.parse(bytes.toString('utf8',20,20+length));
if(!(gltf.meshes?.length&&gltf.nodes?.length))throw Error('No usable model meshes');
if((gltf.buffers||[]).some(b=>b.uri)||(gltf.images||[]).some(b=>b.uri&&!b.uri.startsWith('data:')))throw Error('Model has external dependencies');
if((gltf.extensionsRequired||[]).some(x=>['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu'].includes(x)))throw Error('Compressed source needs separate verified decoder');
const triangles=(gltf.meshes||[]).flatMap(m=>m.primitives).reduce((n,p)=>n+Math.floor((gltf.accessors[p.indices??p.attributes.POSITION]?.count||0)/3),0);
if(triangles<100||triangles>250000)throw Error('Mesh complexity outside pilot limits: '+triangles);
const hash=createHash('sha256').update(bytes).digest('hex');
await mkdir(target,{recursive:true});
await writeFile(new URL('sedan.glb',target),bytes);
await writeFile(new URL('manifest.json',target),JSON.stringify({version:1,model:'generic-sedan',file:'sedan.glb',sha256:hash,source,reference,author:'Innerscene',license:'CC0-1.0',bytes:bytes.length,triangles,orientation:'unverified: positive longitudinal axis assumed'},null,2)+'\n');
console.log(JSON.stringify({triangles,bytes:bytes.length,sha256:hash,materials:(gltf.materials||[]).map(m=>m.name||''),nodes:(gltf.nodes||[]).map(n=>n.name||'').slice(0,100)}));
