import {mountEcologyPhotoEditor} from './ecology-photo-editor.js?v=all-photos-1';
import {showPublishedPhotos} from './public-media.js?v=ecology-capture-20261107';
import {validateEcologyPosition} from './ecology-position-core.js';
import {mapPoint,inView} from './aerial-coordinates.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
export async function createEcologySpots(){
 const [data,published]=await Promise.all([fetch('./campus-ecology.json').then(r=>{if(!r.ok)throw Error('生態內容載入失敗');return r.json()}),fetch('./ecology-positions.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('景點位置載入失敗');return r.json()})]);
 let selected=data.rows[0].id,active=false,query='';
 const photoEditor=mountEcologyPhotoEditor({onChange:()=>{if(active)renderDetail(selected);}});
 // The shared map has more module dependencies; wait for its stage before mounting.
 if(!document.querySelector('.photo-stage'))await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{observer.disconnect();reject(Error('空拍圖尚未就緒'));},15000),observer=new MutationObserver(()=>{if(document.querySelector('.photo-stage')){clearTimeout(timer);observer.disconnect();resolve();}});observer.observe(document.body,{childList:true,subtree:true});});
 const layer=el('div',undefined,'ecology-marker-layer');document.querySelector('.photo-stage').append(layer);
 const dialog=el('dialog',undefined,'ecology-spot-viewer'),close=el('button','關閉 ✕'),big=el('img'),credit=el('p');close.type='button';close.setAttribute('aria-label','關閉生態參考照片');dialog.setAttribute('aria-label','生態參考照片放大');dialog.append(close,big,credit);document.body.append(dialog);let opener;
 close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>opener?.focus());
 let view=null,objectState={items:{}},objectEditing=false;
 const position=id=>published.positions[id];
 const located=id=>!!position(id)||objectState.items?.['ecology:'+id]?.dx!==undefined;
 const displayPoint=id=>{
  const p=mapPoint(position(id),view)||((objectEditing||objectState.items?.['ecology:'+id]?.dx!==undefined)?(view?inView({x:1002,y:872.5},view):{x:50,y:50}):null);
  return p&&p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100?validateEcologyPosition(p):null;
 };
 function drawMap(){const count=document.querySelector('#ecology-location-count');if(count)count.textContent=`${data.rows.length} 個生態主題 · ${data.rows.filter(r=>located(r.id)).length} 個已標示；其餘待定位。`;layer.hidden=!active;layer.replaceChildren();if(!active)return;for(const row of data.rows){const p=displayPoint(row.id);if(!p)continue;const pin=el('button',row.id,'photo-pin ecology-spot-pin');pin.type='button';pin.dataset.mapObject='ecology:'+row.id;pin.dataset.objectName=row.title+'（景點）';pin.classList.toggle('ecology-unplaced',!position(row.id)&&objectState.items?.['ecology:'+row.id]?.dx===undefined);pin.style.left=p.x+'%';pin.style.top=p.y+'%';pin.setAttribute('aria-label',row.title+'，'+'手動圖片標示，非測繪點');pin.setAttribute('aria-pressed',String(row.id===selected));pin.onclick=()=>choose(row.id);
layer.append(pin)}}
 function choose(id){selected=id;renderList(query);renderDetail(id);drawMap()}
 function renderList(value=''){query=value;const needle=value.trim().toLowerCase(),rows=data.rows.filter(r=>[r.title,r.environment,r.animals,r.season,r.relation,r.idea,r.observe].join(' ').toLowerCase().includes(needle));const list=document.querySelector('#point-list');list.replaceChildren();for(const r of rows){const b=el('button',undefined,'point-row'+(r.id===selected?' active':''));b.dataset.id=r.id;b.setAttribute('aria-pressed',String(r.id===selected));b.append(el('span',r.id,'point-number'));const label=el('span',r.title,'point-label');label.append(el('small',r.environment+' · '+(located(r.id)?'圖片標示':'未定位')));b.append(label);b.onclick=()=>choose(r.id);list.append(b)}if(!rows.length)list.append(el('p','沒有符合的生態主題。','empty'))}
 function renderDetail(id){const r=data.rows.find(r=>r.id===id)||data.rows[0];selected=r.id;const detail=document.querySelector('#detail');detail.replaceChildren(el('h3',r.title),el('p',r.flag,'status-pill'),el('p',r.environment+'｜'+r.animals,'detail-description'));
 for(const [label,text]of [['季節與觀察時機',r.season],['生態關係',r.relation],['學習重點',r.idea],['探索小任務',r.observe]]){detail.append(el('h4',label),el('p',text,'detail-description'))}
 const photos=el('div',undefined,'ecology-spot-photos');for(const id of r.photos){const original=data.photos.find(p=>p.key===id),p=photoEditor.photo(original);const b=el('button'),img=el('img');b.type='button';b.setAttribute('aria-label','放大'+p.name+'參考照片');img.src=p.thumb;img.alt=p.name+'，'+(p.custom?'管理者提供照片，拍攝地點依說明':'非校內實拍的參考照片');img.loading='lazy';b.append(img,el('span',p.name));photoEditor.bind(b,original);b.onclick=()=>{opener=b;big.src=p.url;big.alt=img.alt;credit.replaceChildren(document.createTextNode(p.note+' · '+p.author+' · '));for(const [label,url]of [[p.license,p.license_url],['照片來源',p.source]]){if(!url){credit.append(document.createTextNode(label+' '));continue;}const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener';credit.append(a,document.createTextNode(' '))}dialog.showModal()};photos.append(b)}detail.append(photos,photoEditor.status,el('p','參考照片不代表校內實拍；管理者提供照片的地點與授權以照片說明為準。預覽填滿相框，點選可看完整照片。','coverage'));
 if(r.ref){const a=el('a','生態資料來源 ↗');a.href=r.ref;a.target='_blank';a.rel='noopener';detail.append(a)}
 const captureLink=el('a','拍攝／上傳這個景點的照片 ↗');captureLink.href='./field.html?eco='+r.id;const tourLink=el('a','四向實景照片導覽 ↗');tourLink.href='./tour.html?mode=simple&station='+r.id;detail.append(el('p'));detail.lastChild.append(captureLink,document.createTextNode(' · '),tourLink);showPublishedPhotos(r.id,detail);
 const p=displayPoint(r.id);detail.append(el('p',p?`圖片位置：左起 ${p.x}%、上起 ${p.y}%；非 GPS 或測繪座標。`:position(r.id)?'位置在目前圖幅之外，可重新標示。':'位置待確認，尚未在地圖放置標記。','coverage'));
 detail.append(el('p','位置與鎖定統一在俯視圖的「管理圖形與標示」調整。先 Unlock，再拖曳或點圖放置，最後儲存同步全站。未定位景點僅在管理模式暫放中央，仍須人工確認。','coverage'));}

 document.addEventListener('campus-photo-points',e=>{
  const changed=view!==e.detail;
  view=e.detail;
  if(!active)return;
  drawMap();
  if(changed)renderDetail(selected);
 });
 document.addEventListener('campus-object-state',e=>{objectState=e.detail.state;objectEditing=e.detail.editing;if(active){drawMap();renderList(query);renderDetail(selected);}});
 document.dispatchEvent(new Event('campus-object-request'));
 return {activate(value){active=value;drawMap()},select:choose,renderList,renderDetail,summary(){return `${data.rows.length} 個生態主題 · ${data.rows.filter(r=>located(r.id)).length} 個已標示；其餘待定位。`}};
}
