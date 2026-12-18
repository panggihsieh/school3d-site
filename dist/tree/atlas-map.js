import {googleMapsURL,localBase,validCoordinate} from './atlas-basemap.js';
import {createGoogleLayer,loadGoogleMaps} from './atlas-google.js?v=full-campus-1';
import {anchorPhoto,campusFrame} from './atlas-frame.js?v=full-campus-1';

const get=id=>document.getElementById(id);
// Only the continuous campus calibration belongs to layer 6. Per-tree image
// locks must never change the projection used for other trees.
export function campusBase(mode,anchors,fit){
 if(fit)return localBase(point=>{
  const [x,y]=fit.project(point);
  return anchorPhoto({x,y});
 },mode);
 // Keep the existing rough orientation until two usable controls are set.
 function estimate({longitude,latitude}){
  const east=(longitude-120.5545)*102000,north=(latitude-23.5583)*111320;
  return [862+5.95*(.8*east+.6*north),687+5.95*(.8*north-.6*east)];
 }
 if(!anchors.length)return localBase(estimate,mode);
 const [x,y]=anchorPhoto(anchors[0]),[u,v]=estimate(anchors[0]);
 return localBase(point=>{
  const [a,b]=estimate(point);
  return [a+x-u,b+y-v];
 },mode);
}

export function setupBasemap(map,drawGrid){
 const pane=get('map-pane'),host=get('google-basemap'),source=get('base-source');
 const status=get('base-status'),blend=get('base-blend'),opacity=get('base-opacity');
 const pick=get('base-pick'),marker=get('base-marker'),link=get('base-link'),coordinate=get('base-coordinate');
 const zoomBar=get('zoom-bar'),fitButton=get('base-fit');
 const key=document.querySelector('meta[name="google-maps-browser-key"]')?.content.trim();
 let registration,lastRegistration,base,mode,anchors=[],fit,chosen,point,googleLayer;
 let generation=0,pendingTimer,online=false,picking=false,requestFailed=false;
 const offlineStatus=()=>!key?'本機推估 · Google 圖資未啟用':!fit?'本機推估 · 請先校準至少兩棵樹':'本機推估 · 可切換 Google 地圖';

 function locate(){
  marker.setAttribute('display','none');
  const frame=campusFrame(mode);
  let pair,caption;
  if(point&&base){
   const p=base.pixel(...point);
   if(frame.inside(p)){
    marker.setAttribute('transform','translate('+p.x+' '+p.y+')');
    marker.removeAttribute('display');
    pair=point;
    caption='選點推估';
   }else point=null;
  }
  if(!pair&&chosen){
   pair=[chosen.longitude,chosen.latitude];
   caption=chosen.label+' 清冊';
  }
  if(!pair&&base){
   pair=base.at(frame.width/2,frame.top+frame.height/2);
   caption='圖心推估';
  }
  link.hidden=!validCoordinate(pair);
  if(link.hidden){
   coordinate.textContent='座標暫時無法換算';
   link.removeAttribute('href');
   return;
  }
  coordinate.textContent=caption+'　'+pair[1].toFixed(6)+'°N, '+pair[0].toFixed(6)+'°E';
  link.href=googleMapsURL(pair);
 }
 function refresh(projection){
  base=projection;
  pick.disabled=!base;
  drawGrid(base,anchors,fit);
  locate();
 }
 function setPicking(value){
  picking=value;
  pick.textContent=picking?'取消選點':'點選位置';
  pick.setAttribute('aria-pressed',String(value));
  pane.classList.toggle('picking',value);
 }
 pick.onclick=()=>setPicking(!picking);
 window.addEventListener('keydown',e=>{if(e.key==='Escape')setPicking(false);});
 map.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  if(!picking){
   if(e.target.closest('[data-drag]'))point=null;
   return;
  }
  e.preventDefault();
  e.stopImmediatePropagation();
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());
  if(!campusFrame(mode).inside(p))return;
  const pair=base?.at(p.x,p.y);
  if(validCoordinate(pair)){
   point=pair;
   setPicking(false);
   locate();
  }
 },true);
 coordinate.setAttribute('role','status');

 function applyBlend(){
  get('imagery').setAttribute('opacity',online?opacity.value/100:1);
  get('base-percent').value=opacity.value+'%';
 }
 opacity.oninput=applyBlend;
 fitButton.onclick=()=>googleLayer?.fit();
 function showOnline(on){
  online=on;
  pane.classList.toggle('online',on);
  host.hidden=blend.hidden=fitButton.hidden=!on;
  if(on)pane.scrollTo(0,0);
  for(const id of ['zoom-in','zoom-out','zoom-fit','zoom-wide','zoom','zoom-level']){
   const control=get(id);
   if(control)control.hidden=on;
  }
  zoomBar.querySelector('small').textContent=on?'用 Google 地圖控制項縮放，拖曳空白處平移':'單點查看，雙點保留或取消樹名，拖空白處平移';
  applyBlend();
 }
 function local(message){
  generation++;
  clearTimeout(pendingTimer);
  source.value='local';
  googleLayer?.hide();
  if(online){
   showOnline(false);
   pane.dispatchEvent(new Event('local-map'));
  }
  status.textContent=message||offlineStatus();
  refresh(registration);
 }
 function failed(){
  requestFailed=true;
  local('Google 圖資無法載入 · 已改用本機推估');
 }
 function projected(value){
  if(!online)return;
  clearTimeout(pendingTimer);
  status.textContent='Google 地圖投影 · 空拍依基準樹對位';
  // Pan and zoom change the Google div pixels, not the grid in SVG space.
  // Keep pointer readings current without rebuilding all grid lines on pan.
  if(base?.source==='google'&&lastRegistration===registration){
   base=value;
   drawGrid.updateProjection(value);
   return;
  }
  lastRegistration=registration;
  refresh(value);
 }
 source.onchange=async()=>{
  clearTimeout(pendingTimer);
  requestFailed=false;
  if(source.value==='local'||!key||!registration||!fit){local();return;}
  const version=++generation;
  status.textContent='正在連線至 Google 地圖…';
  window.gm_authFailure=()=>{if(source.value!=='local')failed();};
  try{
   const maps=await loadGoogleMaps(key);
   if(version!==generation)return;
   showOnline(true);
   pendingTimer=setTimeout(failed,12000);
   googleLayer??=createGoogleLayer(maps,host,map,projected,failed);
   if(version!==generation)return;
   googleLayer.update(registration,source.value,true);
  }catch{if(version===generation)failed();}
 };
 return {
  update(nextMode,controls,calibration,tree){
   const reset=mode!==nextMode;
   if(tree?.id!==chosen?.id)point=null;
   mode=nextMode;
   anchors=controls;
   fit=calibration;
   chosen=tree;
   registration=campusBase(mode,anchors,fit);
   const available=!!(key&&fit&&registration);
   for(const option of source.options)if(option.value!=='local')option.disabled=!available;
   if(!registration||!available&&source.value!=='local'){
    setPicking(false);
    local(!registration?'定位異常，請檢查基準樹':undefined);
   }else if(online){
    googleLayer.update(registration,source.value,reset);
   }else{
    if(source.value==='local'&&!requestFailed)status.textContent=offlineStatus();
    refresh(registration);
   }
  }
 };
}
