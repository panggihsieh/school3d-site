import {TREE_IDS} from './tree/layer-inventory.js';
import {STATIONS} from './tree/station-data.js';
export const REGION_IDS=Array.from({length:23},(_,i)=>'R'+String(i+1).padStart(2,'0')).filter(id=>id!=='R07');
export const OBJECT_IDS=new Set([
 ...TREE_IDS.flatMap(id=>['tree:'+id,'label:'+id]),
 ...STATIONS.map(p=>'station:'+p.id),
 ...REGION_IDS.flatMap(id=>['region:'+id,'building:'+id]),
 ...['B01','B02'].flatMap(id=>['bird:'+id,'bird-label:'+id]),
 ...Array.from({length:11},(_,i)=>'ecology:EC'+String(i+1).padStart(2,'0'))
]);
export function validateObjects(value){
 if(value===undefined)return {defaultLocked:true,items:{}};
 if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.defaultLocked!=='boolean'||!value.items||typeof value.items!=='object'||Array.isArray(value.items))throw Error('圖形鎖定設定錯誤');
 const items={};
 for(const [id,p] of Object.entries(value.items)){
  if(!OBJECT_IDS.has(id)||!p||typeof p!=='object'||Array.isArray(p))throw Error('未知的圖形標示');
  if(p.locked!==undefined&&typeof p.locked!=='boolean')throw Error('Lock 格式錯誤');
  const out={};if(p.locked!==undefined)out.locked=p.locked;
  if(p.dx!==undefined||p.dy!==undefined){
   if(typeof p.dx!=='number'||typeof p.dy!=='number'||!Number.isFinite(p.dx)||!Number.isFinite(p.dy)||Math.abs(p.dx)>2004||Math.abs(p.dy)>1745)throw Error('圖形位移超出範圍');
   out.dx=p.dx;out.dy=p.dy;
  }
  items[id]=out;
 }
 return {defaultLocked:value.defaultLocked,items};
}
export const objectLocked=(state,id)=>state?.items?.[id]?.locked??state?.defaultLocked??true;
export const objectOffset=(state,id)=>({dx:state?.items?.[id]?.dx??0,dy:state?.items?.[id]?.dy??0});
export function lockObjects(state,locked){
 const next=validateObjects(state);next.defaultLocked=locked;
 for(const item of Object.values(next.items))delete item.locked;
 return next;
}
export function setObjectLocks(state,ids,locked){
 const items={...state.items};
 for(const id of ids){
  if(!OBJECT_IDS.has(id))throw Error('未知的圖形標示');
  items[id]={...items[id],locked};
 }
 return validateObjects({...state,items});
}
export function moveObject(state,id,dx,dy){
 if(objectLocked(state,id))throw Error('請先 Unlock 再移動');
 return validateObjects({...state,items:{...state.items,[id]:{...state.items[id],dx,dy}}});
}
