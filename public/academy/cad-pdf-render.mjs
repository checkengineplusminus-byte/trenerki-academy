// Raster-only, local-file PDF underlay. Never execute PDF scripting, actions or forms.
import * as pdfjs from './vendor/pdfjs/pdf.mjs';
const vendor=new URL('./vendor/pdfjs/',import.meta.url);
pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.mjs',vendor).href;
const dir=name=>new URL(name+'/',vendor).href;
async function render(file,pageNumber=1){
 if(!(file instanceof Blob)||file.size>20*1024*1024||file.size<5)throw new Error('Wybierz PDF do 20 MB.');
 const data=new Uint8Array(await file.arrayBuffer());
 if(!new TextDecoder('ascii').decode(data.slice(0,1024)).includes('%PDF-'))throw new Error('Plik nie jest prawidłowym PDF.');
 const task=pdfjs.getDocument({data,isEvalSupported:false,enableScripting:false,disableAutoFetch:true,
  cMapUrl:dir('cmaps'),cMapPacked:true,standardFontDataUrl:dir('standard_fonts'),wasmUrl:dir('wasm'),
  useSystemFonts:true,maxImageSize:25000000,stopAtErrors:true});
 try{
  const documentPdf=await task.promise;
  if(!Number.isInteger(pageNumber)||pageNumber<1||pageNumber>documentPdf.numPages)throw new Error('Nieprawidłowy numer strony.');
  const page=await documentPdf.getPage(pageNumber),original=page.getViewport({scale:1});
  if(!Number.isFinite(original.width)||!Number.isFinite(original.height)||original.width<=0||original.height<=0)throw new Error('Nieprawidłowy rozmiar strony PDF.');
  const scale=Math.min(4,2600/Math.max(original.width,original.height),Math.sqrt(5000000/(original.width*original.height)));
  const viewport=page.getViewport({scale}),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw new Error('Przeglądarka nie obsługuje renderowania PDF.');
  await page.render({canvasContext:ctx,viewport,annotationMode:pdfjs.AnnotationMode.DISABLE,background:'#ffffff'}).promise;
  return {src:canvas.toDataURL('image/png'),width:original.width*25.4/72,height:original.height*25.4/72,page:pageNumber,count:documentPdf.numPages};
 }finally{await task.destroy();}
}
window.__trenerkiCadPdf={render};
