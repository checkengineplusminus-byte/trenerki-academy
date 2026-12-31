// The account toolbar lives outside the game's iframe. Native key events do
// not bubble across that boundary, so relay only driving keys from the host.
export function installDrivingKeyboardBridge({host,document,getFrame,origin}){
 const codes=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','KeyB','Space','KeyH','ShiftLeft','ShiftRight','KeyZ','KeyX','KeyE','KeyM','KeyP','KeyK','Escape']),pressed=new Set();
 const send=(action,code='',repeat=false)=>getFrame()?.contentWindow?.postMessage({type:'trenerki-driving-key',mode:'journey',action,code,repeat},origin);
 const editable=target=>target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target?.tagName)||!!target?.closest?.('[contenteditable="true"]');
 const down=e=>{
  if(editable(e.target)||editable(document.activeElement)){clear();return;}
  if(!codes.has(e.code)||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  // Space still activates a focused account-toolbar button/link normally.
  if(e.code==='Space'&&['BUTTON','A'].includes(e.target?.tagName))return;
  if(!e.code.startsWith("Shift"))e.preventDefault();pressed.add(e.code);send('down',e.code,!!e.repeat);
 };
 const up=e=>{if(!pressed.delete(e.code))return;e.preventDefault();send('up',e.code);};
 const clear=()=>{if(!pressed.size)return;pressed.clear();send('clear');};
 const visibility=()=>{if(document.hidden)clear();};
 const focus=e=>{if(editable(e.target)||editable(document.activeElement))clear();};
 host.addEventListener('keydown',down);host.addEventListener('keyup',up);host.addEventListener('blur',clear);document.addEventListener('visibilitychange',visibility);document.addEventListener('focusin',focus);
 return ()=>{clear();host.removeEventListener('keydown',down);host.removeEventListener('keyup',up);host.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',visibility);document.removeEventListener('focusin',focus);};
}
