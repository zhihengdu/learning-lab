import {api,native} from '../adapters/source.js'
import {$,toast} from '../reader/ui.js'
export function connection(restore){
 const bar=$('connection');let retry,attempt=0
 async function probe(){
  try{await api('health')}catch{return schedule()}
  retry=null;attempt=0;bar.hidden=true;toast('已重新连接');restore()
 }
 function schedule(){
  const delay=Math.min(15,2**attempt++)
  bar.hidden=false;bar.textContent=`等待重连 · ${delay} 秒后重试，地址变化请重新扫码`
  retry=setTimeout(probe,delay*1000)
 }
 function offline(e){if(native||e?.status)return toast(e?.message||'暂时无法读取');if(!retry)schedule()}
 window.addEventListener('offline',()=>offline());window.addEventListener('online',()=>{if(retry){clearTimeout(retry);probe()}})
 return offline
}
