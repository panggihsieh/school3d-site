import {uploadServiceURL} from '../field-config.js';
import {validateSettings} from './layer-state.js?v=5';
import {STATIONS} from './station-data.js?v=1';
import {TREE_IDS} from './layer-inventory.js';
import {W,H} from './layer-renderer.js?v=fast-map-1';

const treeIds=new Set(TREE_IDS);
export const endpoint=uploadServiceURL+'/campus/layers';
export const isPreview=()=>['localhost','127.0.0.1'].includes(location.hostname);
export function validatePublication(data){
 if(!Number.isSafeInteger(data?.revision)||data.revision<0)throw Error('雲端版本格式錯誤');
 const settings=validateSettings(data.settings,treeIds,W,H,STATIONS);
 if(!settings.stationState)throw Error('缺少拍攝站點圖層');
 return {revision:data.revision,settings};
}
export async function readPublication(){
 if(isPreview()){
  const {DEFAULT_SHARED_SETTINGS}=await import('./layer-published-default.js?v=4');
  return validatePublication({revision:0,settings:DEFAULT_SHARED_SETTINGS});
 }
 const response=await fetch(endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('無法讀取全站設定（'+response.status+'）');
 return validatePublication(await response.json());
}
export function pollLayers(refresh){
 const check=()=>{if(document.visibilityState==='visible')refresh();};
 setInterval(check,5000);
 document.addEventListener('visibilitychange',check);
 check();
}
