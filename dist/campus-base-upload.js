import {mountLayerView} from './tree/layer-view.js?v=theme-draft-1';
import {loadCampusBase} from './campus-map.js?v=fast-map-1';
import {uploadServiceURL} from './field-config.js';

export function mountCampusBaseUpload(context){
 function mount(){
  const article=document.querySelector('[data-document="campus-ecology-map"]');
  if(!article||article.querySelector('#campus-base-upload'))return;
  const section=document.createElement('section');
  section.id='campus-base-upload';
  section.setAttribute('aria-labelledby','theme-draft-title');
  section.innerHTML=`
   <h3 id="theme-draft-title">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>
    四主題圖形底稿
   </h3>
   <p>校園空間、植物碳資訊、鳥類觀察與生態景點共用這張空拍底圖。底稿保留校樹與校界，隱藏站號和地名。</p>
   <div class="theme-draft-map"></div>
   <div class="theme-draft-actions">
    <a class="button" href="./?editMap=1">
     <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/></svg>管理圖形與標示
    </a>
    <button type="button" data-download disabled>
     <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>下載 PNG
    </button>
   </div>
   <p data-download-status role="status"></p>
   <a href="./tree/layer-adjust.html">調整校樹與邊界遮罩 ↗</a>
   <details class="reference-upload"><summary>舊版參考圖上傳</summary></details>`;
  article.append(section);
  const map=section.querySelector('.theme-draft-map');
  const download=section.querySelector('[data-download]');
  const status=section.querySelector('[data-download-status]');
  mountLayerView(map,null,{onLayout:frame=>{download.disabled=!frame;}});
  download.onclick=async()=>{
   download.disabled=true;
   status.textContent='';
   try{
    // Export the rendered pixels at source resolution, excluding the HTML version badge.
    const canvas=map.querySelector('canvas');
    const version=Number(canvas.dataset.revision);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw Error('PNG');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download='四主題圖形底稿-'+(version?'第'+version+'版':'內建版')+'.png';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
   }catch{
    status.textContent='暫時無法下載底稿，請重新整理後再試。';
   }finally{download.disabled=false;}
  };
  const legacy=section.querySelector('.reference-upload');
  legacy.addEventListener('toggle',()=>{
   if(legacy.open&&!legacy.querySelector('input'))void setupReferenceUpload(legacy,context);
  });
 }
 document.addEventListener('environment-reference-ready',mount);
 mount();
}

// Only the legacy reference uses campus-base.json and the image upload endpoint.
async function setupReferenceUpload(section,{getUser,isAdmin}){
 section.insertAdjacentHTML('beforeend',`
  <p>此處只更新舊版區域圖與定位參考圖，四主題底稿不受影響。</p>
  <img data-preview alt="舊版參考圖預覽">
  <label>選擇替換參考圖<input type="file" accept="image/png,image/jpeg,image/webp"></label>
  <p>請使用與 v3 相同的範圍、方向及 1448 × 1088 比例，圖片請勿加上區域文字。系統會轉為 JPEG，請自行備份原圖。</p>
  <label><input type="checkbox"> 我已核對參考圖範圍與方向，確認可以公開</label>
  <button data-publish type="button" disabled>發布舊版參考圖</button>
  <button data-cancel type="button">取消預覽</button>
  <p role="status"></p>`);
 const preview=section.querySelector('[data-preview]'),file=section.querySelector('input[type=file]');
 const confirm=section.querySelector('input[type=checkbox]'),publish=section.querySelector('[data-publish]');
 const cancel=section.querySelector('[data-cancel]'),status=section.querySelector('[role=status]');
 let original,pending=null,busy=false,selection=0;
 function update(){
  file.disabled=confirm.disabled=cancel.disabled=!original||busy||!isAdmin();
  publish.disabled=file.disabled||!pending||!confirm.checked;
 }
 update();
 try{original=await loadCampusBase();preview.src=original.url;}
 catch(e){status.textContent=e.message;return;}
 confirm.onchange=update;
 function reset(){
  selection++;pending=null;file.value='';confirm.checked=false;
  preview.src=original.url;status.textContent='';update();
 }
 document.addEventListener('teacher-context-change',()=>{
  if(!isAdmin())reset();
  else{confirm.checked=false;update();}
 });
 file.onchange=async()=>{
  const picked=file.files?.[0],id=++selection;
  pending=null;confirm.checked=false;update();
  if(!picked||!isAdmin())return reset();
  status.textContent='正在讀取與檢查圖片…';
  try{
   if(picked.size>20000000)throw Error('請選擇 20 MB 以下圖片');
   const url=URL.createObjectURL(picked);
   const image=new Image();
   try{image.src=url;await image.decode();}
   catch{throw Error('無法讀取圖片，請使用 PNG、JPEG 或 WebP');}
   finally{URL.revokeObjectURL(url);}
   if(id!==selection)return;
   if(Math.abs(image.naturalWidth/image.naturalHeight-1448/1088)>.005)throw Error('圖片比例與 v3 不同，請先裁切為 1448 × 1088，避免區域標籤錯位');
   const canvas=document.createElement('canvas');
   canvas.width=1448;canvas.height=1088;
   const context=canvas.getContext('2d');
   context.fillStyle='#fff';context.fillRect(0,0,1448,1088);
   context.drawImage(image,0,0,1448,1088);
   const encoded=canvas.toDataURL('image/jpeg',.92);
   if(encoded.length>2100000)throw Error('轉換後圖片過大，請簡化圖片後重試');
   pending=encoded.split(',')[1];preview.src=encoded;
   status.textContent='預覽尚未發布。請核對參考圖範圍與方向，勾選確認後發布。';
  }catch(e){
   if(id===selection){preview.src=original.url;status.textContent=e.message;}
  }finally{update();}
 };
 cancel.onclick=()=>{reset();status.textContent='已恢復目前發布的參考圖。';};
 publish.onclick=async()=>{
  if(busy||!pending||!confirm.checked||!isAdmin())return;
  busy=true;update();status.textContent='正在提交參考圖…';
  try{
   const user=getUser(),token=await user.getIdToken();
   if(user!==getUser()||!isAdmin()||!confirm.checked||!pending)return;
   const r=await fetch(uploadServiceURL+'/campus/base',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({id:crypto.randomUUID(),image:pending,previous:original})
   });
   const result=await r.json();
   if(!r.ok)throw Error(result.error||'發布失敗');
   pending=null;confirm.checked=false;
   status.textContent='已提交 '+result.commit.slice(0,7)+'，部署完成後請重新整理頁面。';
  }catch(e){status.textContent=e.message+'。圖片預覽仍保留，可重試。';}
  finally{busy=false;update();}
 };
 update();
}
