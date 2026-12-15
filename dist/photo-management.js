import {mountEcologyPhotoEditor} from './ecology-photo-editor.js?v=all-photos-1';
let editor;const bindings=new Set();
function controller(){if(!editor){editor=mountEcologyPhotoEditor({onChange:()=>{for(const item of bindings){if(!item.image.isConnected){bindings.delete(item);continue;}item.update();}}});editor.status.classList.add('photo-management-notice');document.body.append(editor.status);}return editor;}
export function photoIdentity(url){let hash=14695981039346656037n;for(const ch of url.split('?')[0])hash=BigInt.asUintN(64,(hash^BigInt(ch.charCodeAt(0)))*1099511628211n);return 'image-'+hash.toString(16).padStart(16,'0');}
export function managePhoto(image,metadata={}){
 const manager=controller(),url=image.getAttribute('src'),original={key:photoIdentity(url),url,thumb:url,name:image.alt||'照片',author:'',license:'',note:'',...metadata};
 const button=document.createElement('button');button.type='button';button.className='photo-admin-edit';button.textContent='編修照片';button.setAttribute('aria-label','編修'+original.name+'照片');
 const credit=document.createElement('p');credit.className='coverage photo-override-credit';credit.hidden=true;
 const item={image,update(){const p=manager.photo(original);button.hidden=!manager.isAdmin();if(image.getAttribute('src')!==p.url)image.src=p.url;if(p.custom){image.alt=p.name;credit.hidden=false;credit.textContent=p.name+' · '+p.author+' · '+p.license+' · '+p.note;}else credit.hidden=true;}};
 button.onclick=e=>manager.open(e,original,button);manager.bind(image,original);bindings.add(item);
 queueMicrotask(()=>{if(!image.isConnected)return;const anchor=image.closest('button,a')||image;anchor.after(button,credit);item.update();});
 // Use the managed image and its current attribution in the enlarged preview.
 image.addEventListener('click',event=>{const p=manager.photo(original);if(!p.custom)return;event.preventDefault();event.stopImmediatePropagation();const dialog=document.createElement('dialog');dialog.className='ecology-spot-viewer';const close=document.createElement('button'),full=document.createElement('img'),text=document.createElement('p');close.textContent='關閉';full.src=p.url;full.alt=p.name;text.textContent=p.name+' · '+p.author+' · '+p.license+' · '+p.note;dialog.append(close,full,text);document.body.append(dialog);close.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();},true);
 return item;
}
