import {photoKinds} from './field-domain.js?v=entry-restore-20261106';
import {compress,encodePhoto,store,treeDraft,uploadDraft} from './field-photos.js';

// Keep the chosen tree fixed even if the map refreshes while the camera is open.
export function openTreeCamera(tree,user){
 const dialog=document.createElement('dialog');
 dialog.className='tree-point-camera';
 dialog.setAttribute('aria-labelledby','tree-camera-title');
 dialog.innerHTML=`
  <div class="camera-row"><h2 id="tree-camera-title">校樹拍照</h2><button data-close>關閉</button></div>
  <strong></strong>
  <p>請核對樹號，只拍植物，避開人物。拍照不會改動定位。</p>
  <video muted playsinline hidden></video><img alt="本次拍攝預覽" hidden>
  <div class="camera-row">
   <button data-camera>開啟相機</button><button data-snap hidden>拍下照片</button>
   <button data-album>從相簿選取</button>
   <input type="file" accept="image/*" capture="environment" hidden>
   <input type="file" accept="image/*" hidden>
  </div>
  <section hidden>
   <label>照片類別 <select></select></label>
   <label class="camera-confirm"><input type="checkbox">已核對樹號，照片無人物，且有權公開至校園網站和 GitHub。</label>
   <div class="camera-row"><button data-save>只存本機</button><button data-upload disabled>確認公開上傳</button></div>
  </section>
  <p role="status"></p>`;
 const find=selector=>dialog.querySelector(selector);
 const video=find('video'),preview=find('img'),review=find('section'),kind=find('select'),consent=find('[type=checkbox]');
 const camera=find('[data-camera]'),snap=find('[data-snap]'),album=find('[data-album]'),save=find('[data-save]'),upload=find('[data-upload]');
 const native=find('[capture]'),picker=find('[type=file]:not([capture])');
 const status=text=>find('[role=status]').textContent=text;
 find('strong').textContent=tree.label+' · '+tree.species+'（'+tree.id+'）';
 for(const [id,label] of photoKinds)kind.add(new Option(label,id));
 let blob,draft,busy=false,request=0;
 const session=new AbortController();
 function stopCamera(){
  request++;
  video.srcObject?.getTracks().forEach(track=>track.stop());
  video.srcObject=null;
  video.hidden=snap.hidden=true;
  camera.hidden=false;
  preview.hidden=review.hidden=!blob;
 }
 function clearPreview(){
  if(preview.src)URL.revokeObjectURL(preview.src);
  preview.removeAttribute('src');
  blob=draft=null;
  consent.checked=false;
 }
 function close(){
  session.abort();
  clearPreview();
  stopCamera();
  dialog.close();
  dialog.remove();
 }
 function setBusy(value){
  busy=value;
  camera.disabled=snap.disabled=album.disabled=busy;
  kind.disabled=save.disabled=busy||!!draft;
  consent.disabled=busy||draft?.state==='published';
  upload.disabled=consent.disabled||!consent.checked;
 }
 consent.onchange=()=>setBusy(busy);
 find('[data-close]').onclick=close;
 dialog.oncancel=e=>{e.preventDefault();close();};
 window.addEventListener('pagehide',close,{signal:session.signal});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&camera.hidden){stopCamera();status('已停止相機，可重新開啟。');}
 },{signal:session.signal});

 camera.onclick=async()=>{
  if(matchMedia('(pointer:coarse)').matches||!navigator.mediaDevices?.getUserMedia){
   native.click();
   return;
  }
  const current=++request;
  camera.hidden=true;
  status('請允許使用相機，或從相簿選取照片。');
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1600}},audio:false});
   if(current!==request){stream.getTracks().forEach(track=>track.stop());return;}
   video.srcObject=stream;
   video.hidden=false;
   preview.hidden=review.hidden=true;
   await video.play();
   if(current===request){snap.hidden=false;status('對準這株樹，按「拍下照片」。');}
  }catch{
   if(current!==request)return;
   stopCamera();
   status('無法開啟相機，請檢查相機權限，或從相簿選取。');
  }
 };
 async function prepare(file){
  if(!dialog.open||busy)return;
  setBusy(true);
  status('正在處理照片…');
  try{
   const image=file?await compress(file):await encodePhoto(video,video.videoWidth,video.videoHeight);
   if(!dialog.open)return;
   clearPreview();
   blob=image;
   preview.src=URL.createObjectURL(blob);
   camera.textContent='重新拍照';
   status('請確認預覽和類別。這張照片尚未儲存。');
  }catch{status('無法處理照片，請重新拍攝或選取其他圖片。');}
  finally{stopCamera();setBusy(false);}
 }
 snap.onclick=()=>{video.pause();void prepare();};
 album.onclick=()=>{stopCamera();picker.click();};
 for(const input of [native,picker])input.onchange=()=>{
  const file=input.files[0];input.value='';
  if(file)void prepare(file);
 };
 async function savePhoto(publish){
  if(!dialog.open||busy||!blob||(publish&&!consent.checked))return;
  setBusy(true);
  try{
   if(!draft){
    const photo=treeDraft(user.uid,tree,kind.value,blob);
    await store('put',photo);
    draft=photo;
   }
   if(!dialog.open)return;
   if(!publish){status('已存本機，尚未公開。可在這裡或「樹木現場採集」的照片佇列上傳。');return;}
   status('正在上傳，請保持視窗開啟…');
   draft=await uploadDraft(draft,user,AbortSignal.any([session.signal,AbortSignal.timeout(90000)]));
   status('GitHub 已接收，網站部署完成後便能看到這株樹的照片。');
  }catch(error){
   status(draft?error.message+'。本機已保留，可重試上傳。':'本機儲存失敗，請檢查儲存空間並保留原圖。');
  }finally{setBusy(false);}
 }
 save.onclick=()=>savePhoto(false);
 upload.onclick=()=>savePhoto(true);
 document.body.append(dialog);
 dialog.showModal();
 return close;
}
