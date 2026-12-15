import {DEFAULT_SHARED_SETTINGS} from './layer-published-default.js?v=4';
import {objectOffset} from '../map-object-state.js';
import {readPublication,pollLayers,isPreview} from './layer-feed.js?v=4';
import {createRenderer,loadImages,W,H} from './layer-renderer.js?v=fast-map-1';
import {stationBoxes,setupLabelSelect} from './station-editor.js?v=4';

// Changing a crown radius or a warning threshold must not move the map.
export function viewBounds(settings){
 if(!settings.visibility.showMask)return {x:0,y:0,width:W,height:H};
 let left=W,top=H,right=0,bottom=0;
 function include(x,y,rx=0,ry=rx){
  left=Math.min(left,x-rx);right=Math.max(right,x+rx);
  top=Math.min(top,y-ry);bottom=Math.max(bottom,y+ry);
 }
 for(const segment of settings.boundarySegments)for(const [x,y] of segment)include(x,y);
 if(settings.visibility.showStations)for(const p of settings.stationState.points)include(p.x,p.y,80,48);
 const x=Math.max(0,Math.floor(left)-32),y=Math.max(0,Math.floor(top)-32);
 const width=Math.min(W,Math.ceil(right)+32)-x,height=Math.min(H,Math.ceil(bottom)+32)-y;
 return width>0&&height>0?{x,y,width,height}:{x:0,y:0,width:W,height:H};
}
export function viewStations(state,view,pixelWidth,count=0){
 const scale=pixelWidth/view.width;
 const points=state.points.map(p=>({...p,x:p.x-view.x,y:p.y-view.y}));
 // Keep the 36 px source size proportional to the image, with readable text on phones.
 const minFont=Math.min(62,11/scale);
 return stationBoxes({...state,points},view.width,view.height,{minFont,count});
}
// Omit pins for the teacher's bare four-topic map. Use the same crop,
// publication and renderer as the homepage without a station label selector.
export function mountLayerView(map,pins=null,{route=null,onLayout=()=>{},toggle=null,controls=toggle,count=()=>0}={}){
 let data,images,renderer,publication,view,loading=false,enabled=true,visible=false,offline=false;
 const canvas=document.createElement('canvas');
 canvas.className='published-campus';
 canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label','校園空拍與校樹圖層，位置待現場核對，北指向左下方前門');
 const badge=document.createElement('span');
 badge.className='published-version';
 if(!pins)badge.textContent='正在載入空拍底圖…';
 map.prepend(canvas);map.append(badge);
 const originalPins=new WeakMap();
 const originalRoute=route?.getAttribute('points');
 let labels,select;
 if(pins){
  labels=document.createElement('label');select=document.createElement('select');
  labels.className='station-label-control';
  labels.hidden=true;
  labels.append('站點標籤',select);
  controls.after(labels);
  // A reader can preview any mode without changing the administrator's setting.
  setupLabelSelect(select,layoutPins);
 }

 function layoutPins(){
  if(!pins)return;
  const active=map.classList.contains('using-layers');
  const width=map.getBoundingClientRect().width;
  if(active&&!width)return;
  const state=publication?.settings;
  const boxes=active&&viewStations({...state.stationState,labelMode:select.value},view,width,count());
  const anchors=[];
  for(const pin of pins.children){
   if(!originalPins.has(pin))originalPins.set(pin,{style:pin.style.cssText,text:pin.textContent});
   if(!active){
    const original=originalPins.get(pin);
    pin.style.cssText=original.style;pin.textContent=original.text;continue;
   }
   const box=boxes.get(pin.dataset.station);
   if(!box)continue;
   const x=box.x/view.width*100,y=box.y/view.height*100;
   const scale=width/view.width,shift=objectOffset(state.objectState,'station:'+pin.dataset.station);
   pin.style.translate=shift.dx*scale+'px '+shift.dy*scale+'px';
   const text=box.lines.join('\n');
   if(pin.textContent!==text)pin.textContent=text;
   Object.assign(pin.style,{
    left:x+'%',top:y+'%',width:box.width/view.width*100+'%',height:box.height/view.height*100+'%',
    fontSize:box.style.fontSize*scale+'px',borderWidth:box.style.strokeWidth*scale+'px',
    borderRadius:Math.max(3,8*scale)+'px',whiteSpace:'pre',textAlign:'center',lineHeight:'1.15'
   });
   anchors.push(x+','+y);
  }
  if(route){
   route.setAttribute('points',active?anchors.join(' '):originalRoute);
   route.style.display=active&&!state.visibility.showStations?'none':'';
  }
 }
 function layout(){
  const active=!!publication&&enabled;
  map.classList.toggle('using-layers',active);
  const hideStations=active&&!publication.settings.visibility.showStations;
  if(pins){
   pins.classList.toggle('published-hidden',hideStations);
   labels.hidden=!active||pins.hidden||hideStations;
  }
  badge.hidden=!enabled;
  if(toggle){
   toggle.hidden=!publication;
   toggle.textContent=active?'查看原區域圖':'查看校樹站點圖';
  }
  onLayout(active?{view,trees:data.trees,publication}:null);layoutPins();
 }
 function render(next){
  const settings=next.settings;
  view=viewBounds(settings);
  renderer??=createRenderer(data.trees);
  renderer.render(images,settings);
  canvas.width=view.width;canvas.height=view.height;
  canvas.getContext('2d').drawImage(renderer.merged,-view.x,-view.y);
  if(select)select.value=settings.stationState.labelMode??'id';
  publication=next;
  map.classList.remove('layer-unavailable');
  canvas.dataset.revision=String(next.revision);
  layout();
 }
 async function refresh(){
  if(!enabled||!visible||loading||document.hidden)return;
  loading=true;
  try{
   // Fetch settings and start image decoding together. A slow service must not
   // keep the first map blank, and provisional settings must never be published.
   const remote=readPublication().then(data=>({data}),error=>({error}));
   if(!images){
    await import('./layer-data.js?v=fast-map-1');
    data=window.CAMPUS_TREE_LAYER_DATA;
    images=await loadImages(data);
   }
   if(!publication&&enabled){
    render({revision:0,settings:DEFAULT_SHARED_SETTINGS,provisional:true});
    badge.textContent='內建空拍圖 · 正在同步全站…';
   }
   const result=await remote;
   if(result.error)throw result.error;
   offline=false;
   const next=result.data;
   if(enabled&&(!publication||publication.provisional||next.revision>publication.revision))render(next);
  }catch{
   // Never attach new coordinates to the old campus illustration on failure.
   offline=true;
  }finally{
   loading=false;
   if(publication){
    const label=isPreview()?'本機預覽':publication.revision?'全站第 '+publication.revision+' 版':'內建空拍圖';
    const text=label+(offline?' · 暫離線':'');
    if(badge.textContent!==text)badge.textContent=text;
   }else if(offline){
    map.classList.add('layer-unavailable');
    badge.textContent=pins?'空拍圖載入失敗，暫用原區域圖':'空拍底圖暫時無法載入，將自動重試。';
    layout();
   }
  }
 }
 function setEnabled(value){
  enabled=value;layout();
  if(enabled)refresh();
 }
 if(toggle){toggle.hidden=true;toggle.onclick=()=>setEnabled(!enabled);}
 if(pins)new ResizeObserver(layoutPins).observe(map);
 new IntersectionObserver(entries=>{
  visible=entries.at(-1).isIntersecting;
  if(visible)refresh();
 },{rootMargin:'240px'}).observe(map);
 pollLayers(refresh);
 return {setEnabled,layoutPins,setLabelMode(mode){if(select&&['id','name','both'].includes(mode)){select.value=mode;layoutPins();}},preview(settings){if(publication)render({...publication,settings});}};
}
