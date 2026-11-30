import React,{useEffect,useRef,useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import {LabButton,labStyles} from './LabControls';
export type CadPdfPage={src:string;width:number;height:number;page:number;count:number;name:string};
type RenderResult=Omit<CadPdfPage,'name'>;
type PdfApi={render:(file:Blob,page:number)=>Promise<RenderResult>};
type PdfWindow=Window&{__trenerkiCadPdf?:PdfApi};
let loading:Promise<PdfApi>|undefined;
function getRenderer():Promise<PdfApi>{
 const host=window as PdfWindow;
 if(host.__trenerkiCadPdf)return Promise.resolve(host.__trenerkiCadPdf);
 if(!loading){
  loading=new Promise<PdfApi>((resolve,reject)=>{
   const script=document.createElement('script');script.type='module';script.src='/academy/cad-pdf-render.mjs?v=1';
   script.onload=()=>{if(host.__trenerkiCadPdf)resolve(host.__trenerkiCadPdf);else{script.remove();reject(new Error('Silnik PDF jest niedostępny. Odśwież stronę.'));}};
   script.onerror=()=>{script.remove();reject(new Error('Nie można załadować silnika PDF. Odśwież stronę.'));};
   document.head.appendChild(script);
  }).catch(e=>{loading=undefined;throw e;});
 }
 return loading;
}
// A tiny locally generated, synthetic A4 drawing. No user documents or external URLs.
function practicePdf(){
 const content='0.9 w 80 180 m 306.772 180 l 306.772 350.079 l 80 350.079 l h S\n80 160 m 306.772 160 l S\n80 154 m 80 166 l S\n306.772 154 m 306.772 166 l S\nBT /F1 13 Tf 160 140 Td (4000 mm) Tj ET\nBT /F1 15 Tf 80 390 Td (TRENERKI - reference scale exercise) Tj ET\n';
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 520] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>','<< /Length '+content.length+' >>\nstream\n'+content+'endstream','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 let pdf='%PDF-1.4\n';const offsets=[0];for(const [i,obj] of objs.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}
 const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return new File([pdf],'TRENERKI-projekt-cwiczeniowy.pdf',{type:'application/pdf'});
}
export default function CadPdfLoader({onPage,onRemove}:{onPage:(p:CadPdfPage)=>void;onRemove:()=>void}){
 const input=useRef<HTMLInputElement>(null),request=useRef(0),file=useRef<File|null>(null);
 const [name,setName]=useState(''),[page,setPage]=useState('1'),[count,setCount]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>()=>{request.current++;},[]);
 async function show(next:File,n:number){
  const token=++request.current;setBusy(true);setError('');
  try{
   const engine=await getRenderer();const result=await engine.render(next,n);
   if(token!==request.current)return;
   file.current=next;setName(next.name);setCount(result.count);setPage(String(result.page));onPage({...result,name:next.name});
  }catch(e){if(token===request.current)setError(e instanceof Error?e.message:'Nie udało się odczytać PDF.');}
  finally{if(token===request.current)setBusy(false);}
 }
 return <View testID="cad-pdf-loader" style={{gap:9,padding:12,borderRadius:9,backgroundColor:'#eff4f6'}}>
  <Text style={labStyles.heading}>PDFATTACH — wczytaj podkład PDF</Text>
  <Text style={labStyles.body}>Plik do 20 MB jest odczytywany lokalnie w tej przeglądarce. Nie wysyłamy go na serwer. Podkład rastrowy służy do nauki pomiarów i rysowania po PDF; nie zamienia linii PDF na edytowalne obiekty DWG.</Text>
  <input ref={input} type="file" accept="application/pdf,.pdf" aria-label="Wybierz PDF z komputera" style={{display:'none'}} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f)void show(f,1);}}/>
  <View style={labStyles.row}><LabButton label="Wybierz PDF" disabled={busy} onPress={()=>input.current?.click()}/><LabButton label="Otwórz przykładowy PDF" disabled={busy} onPress={()=>void show(practicePdf(),1)}/></View>
  {busy&&<Text accessibilityLiveRegion="polite" style={labStyles.body}>Odczytywanie strony PDF…</Text>}
  {!!error&&<Text accessibilityLiveRegion="polite" style={{color:'#9a302e',fontSize:13,lineHeight:20}}>{error}</Text>}
  {!!name&&<View style={{gap:7}}><Text style={{fontWeight:'700',color:'#203c4b'}}>{name} · {count} str.</Text>
   {count>1&&<View style={labStyles.row}><TextInput accessibilityLabel="Numer strony PDF" value={page} onChangeText={setPage} keyboardType="numeric" style={[labStyles.input,{width:80}]}/><LabButton label="Wczytaj stronę" disabled={busy} onPress={()=>{const n=Number(page);if(!Number.isInteger(n)||n<1||n>count){setError('Podaj numer od 1 do '+count+'.');return;}if(file.current)void show(file.current,n);}}/></View>}
   <LabButton label="Odłącz podkład PDF" onPress={()=>{request.current++;file.current=null;setName('');setCount(0);setPage('1');setError('');setBusy(false);onRemove();}}/>
  </View>}
 </View>;
}
