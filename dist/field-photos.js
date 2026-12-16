import {photoKinds} from './field-domain.js?v=entry-restore-20261106';
import {uploadServiceURL} from './field-config.js';

// The field page and the map use the same owner-scoped local photo queue.
let db;
function openDrafts(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('danan-field-photos',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}
export async function store(method,value){
 const database=await (db??=openDrafts().catch(error=>{db=null;throw error;}));
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('photos',method==='getAll'?'readonly':'readwrite');
  const request=tx.objectStore('photos')[method](...(value===undefined?[]:[value]));
  tx.oncomplete=()=>resolve(request.result);
  tx.onerror=()=>reject(tx.error);
  tx.onabort=()=>reject(tx.error||Error('保存失敗'));
 });
}

export async function encodePhoto(source,width,height,panorama=false){
 if(!width||!height)throw Error('影像尚未載入');
 if(panorama&&Math.abs(width/height-2)>.02)throw Error('完整環景必須是 2:1 圖片；比例符合仍需確認已涵蓋完整球面');
 let size=panorama?4096:1600;
 for(let attempt=0;attempt<4;attempt++){
  const scale=Math.min(1,size/Math.max(width,height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(width*scale);
  canvas.height=Math.round(height*scale);
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.78));
  if(blob&&blob.size<=(panorama?2600000:650000))return blob;
  size=Math.round(size*.75);
 }
 throw Error('照片壓縮後仍太大');
}
export async function compress(file,panorama=false){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  image.src=url;
  await image.decode();
  return await encodePhoto(image,image.naturalWidth,image.naturalHeight,panorama);
 }finally{URL.revokeObjectURL(url);}
}
export function treeDraft(owner,tree,kind,blob,description=''){
 const category=photoKinds.find(([id])=>id===kind);
 if(!owner||!/^MOE\d+$/.test(tree?.id)||!category)throw Error('請確認登入、樹號及照片類別');
 return {id:crypto.randomUUID(),owner,target:tree.id,label:tree.label,title:tree.name+' '+category[1],
  description:description.trim(),kind,blob,createdAt:Date.now(),state:'draft'};
}
export function blobBase64(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result.split(',')[1]);
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(blob);
 });
}
export async function uploadDraft(d,user,signal=AbortSignal.timeout(90000)){
 if(!user?.uid||d.owner!==user.uid||d.state!=='draft')throw Error('請核對登入帳號及照片狀態');
 if(!uploadServiceURL)throw Error('上傳服務尚待設定');
 const token=await user.getIdToken();
 const response=await fetch(uploadServiceURL.replace(/\/$/,'')+'/upload',{
  method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({id:d.id,target:d.target,kind:d.kind,title:d.title,description:d.description,location:d.location,image:await blobBase64(d.blob)}),
  signal
 });
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'上傳失敗 '+response.status);
 const published={...d,state:'published',commit:result.commit};
 await store('put',published);
 return published;
}
