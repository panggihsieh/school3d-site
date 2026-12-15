import {uploadServiceURL} from './field-config.js';
import {validatePhotoManifest,validatePhotoOverride,photoLocked} from './ecology-photo-state.js?v=all-photos-1';
export function mountEcologyPhotoEditor({onChange=()=>{}}={}){
 let manifest={version:0,items:{}},ready=false,user=null,busy=false,processing=false,chosen=null,opener=null;
 const pending=new Map(),previews=new Map();
 const status=document.createElement('p');status.className='ecology-photo-status coverage';status.setAttribute('role','status');
 const menu=document.createElement('div');menu.className='ecology-photo-menu';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label','照片管理');
 menu.innerHTML='<strong></strong><button type="button" role="menuitem" data-action="replace">更換圖片</button><button type="button" role="menuitem" data-action="lock">Lock · 鎖定照片</button><button type="button" role="menuitem" data-action="unlock">Unlock · 解鎖照片</button><small>變更會提交並同步網站。</small>';
 const dialog=document.createElement('dialog');dialog.className='ecology-photo-upload';dialog.setAttribute('aria-labelledby','ecology-photo-upload-title');
 dialog.innerHTML='<form><h3 id="ecology-photo-upload-title">編修照片</h3><label>圖片檔案<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><img class="ecology-photo-upload-preview" alt="待上傳照片預覽" hidden><label>照片名稱<input name="name" maxlength="120" required></label><label>作者／攝影者<input name="author" maxlength="120" required></label><label>授權<select name="license"><option>自行拍攝並同意公開展示</option><option>已取得作者授權</option><option>CC BY 4.0</option><option>CC BY-SA 4.0</option><option>CC0</option></select></label><label>來源網址（選填）<input name="source" type="url" placeholder="https://"></label><label>拍攝地點與照片說明<textarea name="note" maxlength="500" required></textarea></label><label><input name="rights" type="checkbox" required> 我確認可公開此照片，且已填寫正確作者與授權</label><p>預覽填滿相框；點圖可看完整照片。未選新檔時保留現有影像並更新資料。上傳時會縮圖並移除照片內嵌定位資訊。</p><p class="upload-error" role="status"></p><div><button type="button" data-cancel>取消</button><button type="submit">儲存並同步全站</button></div></form>';
 document.body.append(menu,dialog);const form=dialog.querySelector('form'),preview=dialog.querySelector('img'),error=dialog.querySelector('.upload-error');let previewURL=null;
 const current=key=>pending.get(key)?.item||manifest.items[key]||null;
 function closeMenu(focus=false){menu.hidden=true;if(focus)(opener?.isConnected?opener:document.querySelector(`[data-ecology-photo="${chosen?.key}"]`))?.focus({preventScroll:true});}
 function notice(text){status.textContent=text;onChange();}
 async function refresh(){
  if(busy||document.hidden)return;
  try{const response=await fetch('./ecology-photo-overrides.json',{cache:'no-store'});if(!response.ok)throw Error();const next=validatePhotoManifest(await response.json());if(next.version<manifest.version)return;let changed=JSON.stringify(next)!==JSON.stringify(manifest)||!ready;manifest=next;ready=true;
   for(const [key,p] of pending)if(next.version>=p.version){pending.delete(key);const url=previews.get(key);if(url)URL.revokeObjectURL(url);previews.delete(key);changed=true;}
   if(changed)onChange();
  }catch{if(!ready)status.textContent='照片設定暫時無法載入；管理員請稍後重試。';}
 }
 async function send(action,extra={}){
  if(!user||!ready||busy||!chosen)throw Error('請先登入管理員並等待設定載入');
  const key=chosen.key;if(action==='replace'&&photoLocked(current(key)))throw Error('照片已 Lock，請先 Unlock');
  busy=true;closeMenu();
  try{const token=await user.getIdToken();const response=await fetch(uploadServiceURL+'/ecology/photos',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({key,action,previous:current(key),...extra}),signal:AbortSignal.timeout(30000)});const body=await response.json();if(!response.ok)throw Error(body.error||'照片儲存失敗');const item=validatePhotoOverride(body.item);if(!Number.isSafeInteger(body.version))throw Error('照片版本無效');pending.set(key,{version:body.version,item});return body;
  }finally{busy=false;}
 }
 function resolved(original){const item=current(original.key);if(!item?.url)return {...original,locked:photoLocked(item)};const url=previews.get(original.key)||item.url;return {...original,...item,thumb:url,url,source:item.source||item.url,license_url:null,custom:true};}
 function showMenu(event,original,node){if(!user)return;(node.closest("dialog[open]")||document.body).append(menu);event.preventDefault();chosen=original;opener=node;const locked=photoLocked(current(original.key));menu.querySelector('strong').textContent=original.name+(locked?' · Lock':' · Unlock');for(const b of menu.querySelectorAll('button'))b.disabled=!ready||busy||(b.dataset.action==='replace'&&locked)||(b.dataset.action==='lock'&&locked)||(b.dataset.action==='unlock'&&!locked);
  menu.hidden=false;const r=node.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(event.clientX||r.left,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=Math.max(8,Math.min(event.clientY||r.top,innerHeight-menu.offsetHeight-8))+'px';menu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
 }
 menu.onclick=async event=>{const action=event.target.closest('[data-action]')?.dataset.action;if(!action||busy||processing)return;
  if(action==='replace'){
   if(photoLocked(current(chosen.key)))return;closeMenu();form.reset();error.textContent='';const photo=resolved(chosen);if(photo.license){const select=form.elements.license;if(![...select.options].some(option=>option.value===photo.license)){const option=document.createElement('option');option.value=photo.license;option.textContent=photo.license;select.append(option);}select.value=photo.license;}form.elements.name.value=photo.name;form.elements.author.value=photo.author||'';form.elements.note.value=photo.note||'';form.elements.source.value=photo.source?.startsWith('https:')?photo.source:'';preview.hidden=true;dialog.showModal();return;
  }
  try{const body=await send(action);notice((action==='lock'?'已 Lock':'已 Unlock')+'，已提交 '+body.commit.slice(0,7)+'；部署完成後其他裝置同步。');}catch(e){notice(e.message);}
 };
 menu.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();closeMenu(true);}else if(event.key==='Tab')closeMenu();else if(['ArrowUp','ArrowDown','Home','End'].includes(event.key)){event.preventDefault();const buttons=[...menu.querySelectorAll('button:not(:disabled)')],i=buttons.indexOf(document.activeElement),n=event.key==='Home'?0:event.key==='End'?buttons.length-1:(i+(event.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length;buttons[n]?.focus();}};
 document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))closeMenu();});document.addEventListener('scroll',()=>closeMenu(),true);window.addEventListener('resize',()=>closeMenu());window.addEventListener('blur',()=>closeMenu());
 form.elements.photo.onchange=()=>{if(previewURL)URL.revokeObjectURL(previewURL);const file=form.elements.photo.files[0];previewURL=file?URL.createObjectURL(file):null;preview.hidden=!file;if(file)preview.src=previewURL;};
 dialog.querySelector('[data-cancel]').onclick=()=>{if(!busy&&!processing)dialog.close();};dialog.addEventListener('cancel',e=>{if(busy||processing)e.preventDefault();});dialog.addEventListener('close',()=>{if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;closeMenu(true);});
 form.onsubmit=async event=>{
  event.preventDefault();if(busy||processing||!form.reportValidity())return;processing=true;const file=form.elements.photo.files[0];error.textContent='正在處理照片…';form.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{const selectedFile=file||new File([await (await fetch(resolved(chosen).url)).blob()],'photo.jpg',{type:'image/jpeg'});const blob=await compressPhoto(selectedFile),image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(blob);});const metadata=Object.fromEntries(['name','author','license','note','source'].map(key=>[key,form.elements[key].value.trim()]));const body=await send('replace',{image,metadata,rightsConfirmed:form.elements.rights.checked});const old=previews.get(chosen.key);if(old)URL.revokeObjectURL(old);previews.set(chosen.key,URL.createObjectURL(blob));dialog.close();notice('照片已提交 '+body.commit.slice(0,7)+'，目前顯示本機預覽；部署完成後全站同步。');}
  catch(e){error.textContent=e.message;}finally{processing=false;form.querySelectorAll('button').forEach(b=>b.disabled=false);}
 };
 function setUser(next){user=next;if(!user){closeMenu();if(dialog.open&&!busy&&!processing)dialog.close();}onChange();}
 document.addEventListener('campus-layout-admin-change',e=>setUser(e.detail.user));document.dispatchEvent(new Event('campus-layout-admin-request'));
 // Standalone seasonal guide pages share the same verified Firebase session.
 if(!['localhost','127.0.0.1'].includes(location.hostname))void(async()=>{try{const [{firebaseConfig},{isAtlasAdmin},app,auth]=await Promise.all([import('./firebase-config.js'),import('./admin-auth.js?v=atlas1'),import('https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js')]);const session=auth.getAuth(app.getApps().length?app.getApp():app.initializeApp(firebaseConfig));auth.onIdTokenChanged(session,async next=>{if(!next)return setUser(null);try{const {claims}=await next.getIdTokenResult();if(session.currentUser===next)setUser(isAtlasAdmin(claims)?next:null);}catch{if(session.currentUser===next)setUser(null);}});}catch{}})();
 void refresh();setInterval(refresh,5000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
 return {isAdmin:()=>!!user,open:(event,original,node)=>showMenu(event,original,node),photo:resolved,status,bind(node,original){node.dataset.ecologyPhoto=original.key;if(!original.key.startsWith('image-'))queueMicrotask(()=>{if(!node.isConnected||!user)return;const edit=document.createElement('button');edit.type='button';edit.className='photo-admin-edit';edit.textContent='編修照片';edit.setAttribute('aria-label','編修'+original.name+'照片');edit.onclick=e=>showMenu(e,original,edit);if(node.parentElement.classList.contains('ecology-spot-photos')){const card=document.createElement('div');card.className='ecology-photo-card';node.before(card);card.append(node,edit);}else node.after(edit);});node.dataset.photoLocked=String(photoLocked(current(original.key)));node.title=user?'管理員：右鍵更換圖片／Lock／Unlock；點選看完整照片':'點選看完整照片';node.addEventListener('contextmenu',e=>showMenu(e,original,node));node.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')showMenu(e,original,node);});}};
}
async function compressPhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20000000)throw Error('請選擇 20 MB 以下的 JPG、PNG 或 WebP 圖片');
 const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();let size=1600;
  for(let i=0;i<5;i++){const scale=Math.min(1,size/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.85));if(blob&&blob.size<=650000)return blob;size=Math.round(size*.75);}
  throw Error('照片壓縮後仍太大，請改選其他圖片');
 }finally{URL.revokeObjectURL(url);}
}
