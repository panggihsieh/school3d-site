import {googleBase} from './atlas-basemap.js';

// Only invoked after a deliberate choice of a Google source. No remote
// scripts, requests for tiles or map loads on the default local path.
let loading;
export function loadGoogleMaps(key){
 if(!key?.trim())return Promise.reject(Error('Google 圖資未啟用'));
 if(loading)return loading;
 loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  const url=new URL('https://maps.googleapis.com/maps/api/js');
  const callback='initSchoolAtlasMap';
  url.search=new URLSearchParams({key,loading:'async',callback,language:'zh-TW',region:'TW',v:'quarterly'});
  function fail(){
   clearTimeout(timer);
   script.remove();
   window[callback]=()=>{};
   reject(Error('Google 地圖載入失敗'));
  }
  const timer=setTimeout(fail,15000);
  window[callback]=()=>{
   if(!window.google?.maps?.OverlayView){fail();return;}
   clearTimeout(timer);
   delete window[callback];
   resolve(window.google.maps);
  };
  script.async=true;
  script.onerror=fail;
  script.referrerPolicy='strict-origin-when-cross-origin';
  script.src=url.href;
  document.head.appendChild(script);
 }).catch(error=>{loading=null;throw error;});
 return loading;
}

// The campus is the overlay. Google renders the basemap, its controls and
// attribution at normal orientation outside the SVG, including on mobile.
export function createGoogleLayer(maps,host,svg,show,fail){
 const map=new maps.Map(host,{
  center:{lat:23.5583,lng:120.5545},zoom:18,tilt:0,heading:0,
  mapTypeId:'satellite',mapTypeControl:false,streetViewControl:false,
  fullscreenControl:false,rotateControl:false,clickableIcons:false,
  keyboardShortcuts:true,gestureHandling:'cooperative',zoomControl:true,
  headingInteractionEnabled:false,tiltInteractionEnabled:false
 });
 let registration,active=false;
 const parent=svg.parentNode;
 class CampusOverlay extends maps.OverlayView{
  onAdd(){
   if(!active)return;
   // Keep Google gesture listeners off the reusable local SVG.
   const wrapper=host.ownerDocument.createElement('div');
   wrapper.style.cssText='position:absolute;top:0;left:0;pointer-events:none';
   maps.OverlayView.preventMapHitsAndGesturesFrom(wrapper);
   this.getPanes().overlayMouseTarget.appendChild(wrapper);
   wrapper.appendChild(svg);
   this.wrapper=wrapper;
  }
  draw(){
   if(!active||!this.wrapper||!registration||!this.getProjection())return;
   try{
    const base=googleBase(registration,this.getProjection(),maps.Point);
    const {width,height,x=0,y=0}=svg.viewBox?.baseVal??base;
    svg.style.width=width+'px';
    svg.style.height=height+'px';
    svg.style.transform='matrix('+base.matrix.join(',')+') translate('+x+'px,'+y+'px)';
    svg.style.setProperty('--upright','matrix('+base.upright.join(',')+')');
    show(base);
   }catch{fail();}
  }
  onRemove(){
   if(svg.parentNode===this.wrapper)parent.appendChild(svg);
   this.wrapper?.remove();
   this.wrapper=null;
  }
 }
 const overlay=new CampusOverlay();
 function fit(){
  if(!active)return;
  const bounds=new maps.LatLngBounds();
  const box=svg.viewBox?.baseVal;
  const corners=box?[0,box.width].flatMap(x=>[0,box.height].map(y=>registration.at(x+box.x,y+box.y))):registration.corners;
  for(const [lng,lat] of corners)bounds.extend({lat,lng});
  map.fitBounds(bounds,24);
 }
 return {
  fit,
  update(base,type,reset){
   registration=base;
   const attach=!active;
   active=true;
   if(map.getMapTypeId()!==type)map.setMapTypeId(type);
   // A synchronous authentication failure can hide the layer during setMapTypeId.
   if(!active)return;
   if(attach){
    overlay.setMap(map);
    fit();
   }else{
    if(reset)fit();
    overlay.draw();
   }
  },
  hide(){
   if(!active)return;
   active=false;
   overlay.setMap(null);
   if(svg.parentNode!==parent)parent.appendChild(svg);
   svg.removeAttribute('style');
  }
 };
}
