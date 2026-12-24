import {createPinnedTreeLabels} from './tree-labels.js';
import {mountObjectEditor} from './map-object-editor.js?v=tree-box-1';
import {mountLayerView} from './tree/layer-view.js?v=field-aerial-1';
import {campusMapImage,addCampusBrand,loadRegions,applyCampusBase} from './campus-map.js?v=fast-map-1';
import {mapPoint,regionPoint,treePoint} from './aerial-coordinates.js';
import {stations} from './space-domain.js?v=base-upload-20261111';
// Photo positions are percentages of the supplied image, not survey coordinates.
const places=[
 {name:'操場',x:40,y:44,description:'校園中央的草地與環形跑道。'},
 {name:'綜合球場',x:33.5,y:24.5,description:'位於示意圖中操場上方的球場。'},
 {name:'遊戲區',x:45,y:28,description:'位於示意圖中綜合球場右側的遊具區。'},
 {name:'視聽大樓／幼兒園',x:63,y:36,description:'依校方標註，位於圖右側校舍上段，2F 為視聽大樓，1F 為幼兒園。'},
 {name:'圖書室（2F）',x:66,y:52,description:'依校方標註，位於圖右側校舍中段的二樓。'},
 {name:'鼓隊練習室（1F）',x:66,y:52,description:'依校方標註，位於圖右側校舍中段一樓，二樓為圖書室。'},
 {name:'前門',x:21.5,y:87,description:'位於圖片左下方，面向台 3 線。'},
 {name:'後門',x:69,y:81,description:'位於圖片右下方，鄰近停車空間。'},
 {name:'東邊校舍',x:30,y:62,description:'依校方標註，位於圖中操場下方橫向校舍的左段；「東邊」為校方提供的校舍名稱。'},
 {name:'辦公室',x:45,y:62,description:'依校方標註，位於操場下方橫向校舍，圖中東邊校舍的右側。'},
 {name:'西邊校舍',x:51,y:79,description:'依校方標註，位於圖下方橫向校舍的右段、保健室右側；「西邊」為校方提供的校舍名稱。'},
 {name:'保健室',x:38,y:81,description:'依校方標註，位於圖下方橫向校舍的中段、西邊校舍左側。'},
 {name:'遊戲區（庭院）',x:28,y:77,description:'依校方標註，位於兩排橫向校舍之間庭院的左側。此處與綜合球場旁的遊戲區是不同位置。'},
 {name:'生態池',x:44,y:72,description:'依校方標註，位於兩排橫向校舍之間庭院的右側。位置依校方提供的圖示對照，池內物種仍需現地觀察確認。'},
 {name:'落葉堆肥區',x:42,y:17,description:'依校方標註，位於圖上方、綜合球場與遊戲區後方的樹帶附近。可觀察落葉分解與堆肥，不能僅憑位置推定有哪些生物。'}
];
const panel=document.querySelector('.map-panel');
const sidebar=document.querySelector('.sidebar');
const toolbar=document.querySelector('.map-toolbar');
const spaceCaptureLink=document.createElement('a');spaceCaptureLink.href='./field.html?mode=space';spaceCaptureLink.textContent='空間定位拍照';spaceCaptureLink.className='space-capture-link';toolbar.prepend(spaceCaptureLink);
const photo=document.createElement('div');photo.id='photo-map';photo.hidden=true;
const image=document.createElement('img');image.loading='lazy';image.alt='大南國小校方校對版校園俯視示意圖，北朝左下；非測繪圖。';
const stage=document.createElement('div');stage.className='photo-stage';stage.append(image);addCampusBrand(stage,{applyBase:false});
photo.append(stage);panel.append(photo);
const familyLegend=document.createElement('aside');familyLegend.className='tree-family-legend';familyLegend.setAttribute('aria-label','校樹科別顏色圖例');familyLegend.hidden=true;const legendColumn=document.createElement('div');
legendColumn.className='tree-legend-column';
legendColumn.hidden=true;
photo.prepend(legendColumn);
const lesson=document.getElementById('map-lesson');
const player=lesson.querySelector('video');
const playLesson=document.createElement('button');
playLesson.type='button';
playLesson.className='map-lesson-button';
playLesson.textContent='▶ 影片教學';
const expand=document.createElement('button');
expand.type='button';
expand.className='map-lesson-button map-expand';
legendColumn.append(familyLegend,playLesson,expand);
let landscapeLocked=false;
function setExpanded(active){
 photo.classList.toggle('map-expanded',active);
 expand.textContent=active?'退出全螢幕':'⛶ 全螢幕';
 if(!active && landscapeLocked){
  screen.orientation.unlock();
  landscapeLocked=false;
 }
}
setExpanded(false);
document.addEventListener('fullscreenchange',()=>{
 if(!document.fullscreenElement)setExpanded(false);
});
expand.onclick=async()=>{
 if(document.fullscreenElement===photo){
  await document.exitFullscreen();
  return;
 }
 if(photo.classList.contains('map-expanded')){
  setExpanded(false);
  return;
 }
 setExpanded(true);
 try{
  await photo.requestFullscreen({navigationUI:'hide'});
  if(document.fullscreenElement===photo && navigator.maxTouchPoints && screen.orientation?.lock){
   await screen.orientation.lock('landscape');
   landscapeLocked=true;
   if(document.fullscreenElement!==photo)setExpanded(false);
  }
 }catch{
  // Keep the viewport layout when native fullscreen or orientation lock is unavailable.
 }
};
document.addEventListener('keydown',event=>{
 if(event.key==='Escape' && photo.classList.contains('map-expanded') &&
    !document.fullscreenElement && !document.querySelector('dialog[open]'))setExpanded(false);
});
const shotMenu=lesson.querySelector('#lesson-shot');
const shots=Array.from(shotMenu.options,option=>Number(option.value));
function seekLesson(seconds){
 player.currentTime=seconds;
 player.play().catch(()=>player.focus());
}
lesson.querySelectorAll('[data-seek]').forEach(button=>{
 button.onclick=()=>seekLesson(Number(button.dataset.seek));
});
shotMenu.onchange=()=>seekLesson(Number(shotMenu.value));
function syncShot(){
 if(document.activeElement===shotMenu)return;
 const next=shots.findIndex(t=>t>player.currentTime);
 shotMenu.selectedIndex=(next<0?shots.length:next)-1;
}
player.addEventListener('timeupdate',syncShot);
shotMenu.addEventListener('blur',syncShot);
playLesson.setAttribute('aria-haspopup','dialog');
playLesson.setAttribute('aria-controls',lesson.id);
playLesson.onclick=()=>{
 lesson.showModal();
 if(!player.hasAttribute('src'))player.src=lesson.querySelector('a').href;
 player.play().catch(()=>{ /* Native controls remain available if playback needs another tap. */ });
};
lesson.querySelector('button').onclick=()=>lesson.close();
lesson.onclose=()=>{player.pause();playLesson.focus({preventScroll:true});};
function drawFamilyLegend(){
 familyLegend.replaceChildren();const heading=document.createElement('strong');heading.textContent='科別圖例';familyLegend.append(heading);
 const groups=new Map();for(const tree of trees.values()){const name=tree.displayCategory||'其他科',color=tree.displayColor||'#23543b';if(!groups.has(name))groups.set(name,{color,count:0});groups.get(name).count++;}
 for(const [name,{color,count}] of groups){const row=document.createElement('div'),dot=document.createElement('i'),label=document.createElement('span');dot.style.backgroundColor=color;dot.setAttribute('aria-hidden','true');label.textContent=name+'（'+count+'）';row.append(dot,label);familyLegend.append(row);}

}
const stationLayer=document.createElement('div');stationLayer.className='campus-station-layer';stage.append(stationLayer);
for(const s of stations){const pin=document.createElement('a');pin.className='campus-station-pin';pin.dataset.station=s.id;pin.dataset.mapObject='station:'+s.id;pin.dataset.objectName=s.id+' '+s.name;pin.textContent=s.id;pin.title=`${s.id} ${s.name}（新版圖片概略位置，待現場核對）`;pin.setAttribute('aria-label',pin.title);pin.style.left=`${s.x}%`;pin.style.top=`${s.y}%`;pin.href=`./capture.html?station=${s.id}`;stationLayer.append(pin);}
let showStations=true;
const stationToggle=document.createElement('button');stationToggle.id='campus-station-toggle';stationToggle.textContent='拍攝站點（15 站）';stationToggle.setAttribute('aria-pressed','true');spaceCaptureLink.after(stationToggle);
stationToggle.onclick=()=>{showStations=!showStations;stationToggle.setAttribute('aria-pressed',String(showStations));show();};
function fitPhoto(){
 const published=stage.querySelector('.published-campus');
 const ratio=stage.classList.contains('using-layers')?published.width/published.height:
  image.naturalWidth&&image.naturalHeight?image.naturalWidth/image.naturalHeight:1.5;
 stage.style.aspectRatio=String(ratio);
 stage.style.setProperty('--map-ratio',ratio);
}
image.addEventListener('load',fitPhoto);

let view=null,trees=new Map(),regions=[],showRegions=true;
const regionLayer=document.createElement('div');regionLayer.className='aerial-regions';stage.append(regionLayer);
const regionToggle=document.createElement('button');
regionToggle.id='region-toggle';regionToggle.textContent='校舍與區域';regionToggle.setAttribute('aria-pressed','true');
toolbar.append(regionToggle);
regionToggle.onclick=()=>{
 showRegions=!showRegions;
 regionToggle.setAttribute('aria-pressed',String(showRegions));
 drawRegions();
};
const footprints={R05:[82,170],R06:[85,125],R08:[210,72],R09:[210,72],R15:[310,84],R14:[120,72],R19:[130,65],R20:[100,72],R21:[100,72],R22:[100,72]};
function drawRegions(){
 const campus=currentTopic==='campus';
 const stationsVisible=!stationLayer.hidden&&!stationLayer.classList.contains('published-hidden');
 regionLayer.hidden=!view||(!objectEditor.editing&&(campus?stationsVisible:!showRegions));
 regionLayer.classList.toggle('compact',!campus);
 regionLayer.replaceChildren();
 if(regionLayer.hidden)return;
 for(const region of regions){
  const p=regionPoint(region,view);
  if(p.x<0||p.x>100||p.y<0||p.y>100)continue;
  const label=document.createElement('span');
  if(footprints[region.id])label.classList.add('building-name');
  label.dataset.region=region.id;label.dataset.mapObject='region:'+region.id;label.dataset.objectName=region.name+'（名稱）';
  label.textContent=region.name.replace('／','\n');
  label.style.left=p.x+'%';label.style.top=p.y+'%';
  regionLayer.append(label);
 }
}
loadRegions().then(data=>{regions=data.regions;drawRegions();drawBuildings();}).catch(()=>{regionToggle.disabled=true;});
function layoutMap(frame){
 if(stage.classList.contains('layer-unavailable')&&!image.getAttribute('src')){image.src=campusMapImage;void applyCampusBase(image); }
 view=frame?.view??null;
 trees=new Map(frame?.trees.map(t=>[t.id,t]));
 drawFamilyLegend();
 regionToggle.hidden=!view||currentTopic==='campus';
 objectEditor.frame(frame);fitPhoto();drawRegions();drawBuildings();drawPlants();
}
const publishedMap=mountLayerView(stage,stationLayer,{onLayout:layoutMap,controls:stationToggle});
const buildingLayer=document.createElement('div');buildingLayer.className='map-building-layer';stage.append(buildingLayer);
const hitLayer=document.createElement('div');hitLayer.className='map-tree-hit-layer';stage.append(hitLayer);
const objectEditor=mountObjectEditor(stage,toolbar,{preview:settings=>publishedMap.preview(settings),getTree:id=>trees.get(id)});
function drawBuildings(){
 buildingLayer.replaceChildren();hitLayer.replaceChildren();if(!view)return;
 // School building footprints are schematic overlays, separate from the aerial photograph.

 for(const r of regions){const size=footprints[r.id];if(!size)continue;const p=regionPoint(r,view),shape=document.createElement('div');shape.className='map-building-shape';shape.dataset.footprint=r.id;shape.dataset.mapObject='building:'+r.id;shape.dataset.objectName=r.name+'（校舍輪廓）';shape.setAttribute('role','img');shape.setAttribute('aria-label',shape.dataset.objectName+'，示意範圍待核對');Object.assign(shape.style,{left:p.x+'%',top:p.y+'%',width:size[0]/view.width*100+'%',height:size[1]/view.height*100+'%'});buildingLayer.append(shape);}
 for(const t of trees.values()){const p=treePoint(t,view);if(p.x<0||p.x>100||p.y<0||p.y>100)continue;const hit=document.createElement('button');hit.type='button';hit.className='map-tree-hit';hit.dataset.editHit='';hit.dataset.mapObject='tree:'+t.id;hit.dataset.objectName=(t.label||t.id)+' '+t.species+'（樹冠）';hit.setAttribute('aria-label',hit.dataset.objectName);Object.assign(hit.style,{left:p.x+'%',top:p.y+'%',width:'2%',height:'2%'});hitLayer.append(hit);}
}
document.addEventListener('campus-object-state',()=>{drawRegions();});
const guide=document.createElement('section');guide.id='photo-guide';guide.hidden=true;
guide.innerHTML='<p class="intro">點選站點查看拍照說明。可用「站點標籤」切換編號與地點。關閉「拍攝站點（15 站）」可在空拍圖上查看校舍與區域。草地為 AI 示意，校樹與站點待現場核對。</p><p class="coverage">北 ↙ 指向前門方向，東 ↖、南 ↗、西 ↘。東邊與西邊校舍沿用校方名稱。圖上位置僅供參考。</p>';
const list=document.createElement('div');guide.append(list);
const tourLink=document.createElement('a');tourLink.href='./tour.html';tourLink.textContent='進入四向實景照片導覽 →';tourLink.style.cssText='display:block;padding:14px;background:#173f32;color:white;border-radius:10px';guide.prepend(tourLink);
const detail=document.createElement('div');detail.setAttribute('aria-live','polite');guide.append(detail);sidebar.append(guide);
let currentTopic=document.querySelector('.topic.active').dataset.topic;
const plantLayer=document.createElement('div');plantLayer.className='photo-plants';stage.append(plantLayer);
const plantNote=document.createElement('p');plantNote.className='photo-plant-note';photo.append(plantNote);
const suggestedPoints={B01:{x:68,y:35},B02:{x:68,y:81}};
let plantSignature=null;let labelStorage;try{labelStorage=localStorage;}catch{}const pinnedTreeLabels=createPinnedTreeLabels(labelStorage);
function drawPlants(){
 const carbon=currentTopic==='carbon',birds=currentTopic==='birds';
 const ready=!!view||stage.classList.contains('layer-unavailable');
 const selected=document.querySelector('#point-list .active')?.dataset.id;
 if(carbon)plantNote.textContent=view?'顏色代表科別，圓點越大表示估算碳儲量越高，虛線圈表示缺值。移到圓點顯示樹名／編號，雙擊固定或取消。位置待核對。'+(objectEditor.authorized?'老師可右鍵或長按樹點拍照、Lock／Unlock，位置儲存後同步全站。':''):'正在載入校樹空拍圖…';
 if(birds)plantNote.textContent='觀察點為建議位置，未經現場確認。管理者可右鍵 Lock／Unlock，儲存後同步全站。';
 if(currentTopic==='ecology')plantNote.textContent='只顯示已標示的景點。管理者可在「管理圖形與標示」解鎖後定位，儲存同步全站。';
 if(!view&&ready)plantNote.textContent='暫用原區域圖，空拍校樹位置暫不顯示。';
 const rows=[...document.querySelectorAll('#point-list [data-id]')],signature=JSON.stringify([currentTopic,view,rows.map(r=>[r.dataset.id,r.textContent])]);
 if(signature===plantSignature&&plantLayer.childElementCount){for(const pin of plantLayer.children)pin.setAttribute('aria-pressed',String(pin.dataset.treeId===selected||pin.dataset.mapObject==='bird-label:'+selected));document.dispatchEvent(new CustomEvent('campus-photo-points',{detail:view}));return;}
 plantSignature=signature;plantLayer.replaceChildren();
 if(ready&&(carbon||birds))rows.forEach(row=>{

  const id=row.dataset.id,tree=carbon&&trees.get(id);
  // Old illustration pins must never displace the registered school trees.
  const p=tree?treePoint(tree,view):mapPoint(birds?suggestedPoints[id]:null,view);

  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>100||p.y<0||p.y>100)return;
  const pin=document.createElement('button');pin.className='photo-pin plant-pin';
  pin.dataset.mapObject=(carbon?'tree:':'bird-label:')+id;pin.dataset.objectName=row.querySelector('.point-label').firstChild.textContent;
  pin.style.left=p.x+'%';pin.style.top=p.y+'%';
  pin.textContent=row.querySelector('.point-number').textContent;
  pin.title=row.querySelector('.point-label').firstChild.textContent+'（待現場核對）';
  if(carbon){
   pin.classList.add('tree-point');pin.dataset.treeId=id;pin.dataset.labelPinned=String(pinnedTreeLabels.has(id));
   pin.style.setProperty('--tree-color',tree?.displayColor||'#23543b');
   const stock=tree?.sourceStockCO2e;
   const known=Number.isFinite(stock)&&stock>=0;
   // Match the square-root scale of the atlas, with a readable minimum.
   const ratio=known?Math.min(1,Math.sqrt(stock/12565)):0;
   pin.style.setProperty('--size',known
    ? 'clamp('+(6+11*ratio)+'px,'+(1.2+3.6*ratio)+'cqw,'+(10+24*ratio)+'px)'
    : 'clamp(8px,1.6cqw,12px)');
   pin.dataset.stock=known?stock:-1;
   pin.classList.toggle('stock-missing',!known);
   pin.title+=known?' · 估算儲碳 '+stock.toLocaleString('zh-TW')+' kg CO₂e':' · 儲碳待補';
   pin.dataset.label=pin.textContent;
   const label=document.createElement('span');label.className='tree-object-label';label.textContent=(tree?.species?.split('/')[0]||pin.dataset.objectName)+' · '+pin.dataset.label;label.dataset.mapObject='label:'+id;label.dataset.objectName=pin.dataset.objectName+'（標示）';pin.append(label);
   pin.classList.toggle('near-left',p.x<14);
   pin.classList.toggle('near-right',p.x>86);
  }
  pin.setAttribute('aria-label',pin.title);pin.setAttribute('aria-pressed',String(id===selected));pin.onclick=()=>document.querySelector(`#point-list [data-id="${id}"]`)?.click();if(carbon)pin.ondblclick=e=>{e.preventDefault();e.stopPropagation();pin.dataset.labelPinned=String(pinnedTreeLabels.toggle(id));};plantLayer.append(pin);
 });
 // Stack smaller crowns above larger ones without changing the sidebar order.
 if(carbon){
  const pins=[...plantLayer.querySelectorAll('.tree-point')];
  pins.sort((a,b)=>b.dataset.stock-a.dataset.stock);
  plantLayer.append(...pins);
 }
 document.dispatchEvent(new CustomEvent('campus-photo-points',{detail:view}));
}
new MutationObserver(drawPlants).observe(document.querySelector('#point-list'),{childList:true,subtree:true});
function selectPlace(index){
 const p=places[index];
 detail.innerHTML=`<div class="detail-top"><h3>${p.name}</h3></div><span class="status-pill">${index<3?'新版圖片概略對照':'依舊校方標註概略對照'}・非測繪座標</span><p class="detail-description">${p.description}</p>`;
 const photoAdminLink=document.createElement('a');photoAdminLink.href='./photos.html';photoAdminLink.textContent='校園實拍相簿／管理照片 ↗';detail.append(photoAdminLink);
 stage.querySelectorAll(':scope > .photo-pin').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
 list.querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('active',i===index);b.setAttribute('aria-pressed',String(i===index));});
}
places.forEach((p,i)=>{
 const pin=document.createElement('button');pin.className='photo-pin';pin.textContent=p.name;pin.style.left=`${p.x}%`;pin.style.top=`${p.y}%`;pin.onclick=()=>selectPlace(i);stage.append(pin);
 const item=document.createElement('button');item.className='point-row';item.innerHTML=`<span class="point-number">${String(i+1).padStart(2,'0')}</span><span class="point-label">${p.name}</span><span class="point-arrow">↗</span>`;item.onclick=()=>selectPlace(i);list.append(item);
});
function show(){
 const visible=['campus','carbon','birds','ecology'].includes(currentTopic);spaceCaptureLink.hidden=currentTopic!=='campus';
 stage.dataset.topic=currentTopic;
 photo.classList.toggle('with-family-legend',currentTopic==='carbon');legendColumn.hidden=familyLegend.hidden=currentTopic!=='carbon';
 photo.hidden=!visible;guide.hidden=!(visible&&currentTopic==='campus');panel.classList.toggle('photo-mode',visible);sidebar.classList.toggle('photo-mode',visible&&currentTopic==='campus');sidebar.classList.toggle('photo-carbon',visible&&currentTopic==='carbon');
 const overlay=['birds','ecology'].includes(currentTopic);
 panel.classList.toggle('topic-photo-overlay',visible&&overlay);
 stationToggle.hidden=!(visible&&currentTopic==='campus');stationLayer.hidden=!(visible&&currentTopic==='campus'&&showStations);
 stage.querySelectorAll(':scope > .photo-pin').forEach(pin=>pin.hidden=true);
 plantNote.hidden=!visible||currentTopic==='campus';
 plantLayer.hidden=!['carbon','birds'].includes(currentTopic);
 publishedMap.setEnabled(visible);
}
document.addEventListener('campus-topic',e=>{currentTopic=e.detail;show();});
// Keep the complete campus image fitted in view.
selectPlace(0);show();
