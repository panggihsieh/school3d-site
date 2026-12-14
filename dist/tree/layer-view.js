import {readPublication,pollLayers,isPreview} from './layer-feed.js?v=1';
import {createRenderer,loadImages,treeRadius,offset,W,H} from './layer-renderer.js?v=1';
import {stationBoxes} from './station-editor.js?v=2';

// Trim only unused margins. The editor, tree protection and pins all use
// the same source pixels, even when the boundary extends beyond the photo.
export function viewBounds(settings,trees){
 if(!settings.visibility.showMask)return {x:0,y:0,width:W,height:H};
 let left=W,top=H,right=0,bottom=0;
 function include(x,y,rx=0,ry=rx){
  left=Math.min(left,x-rx);right=Math.max(right,x+rx);
  top=Math.min(top,y-ry);bottom=Math.max(bottom,y+ry);
 }
 for(const segment of settings.boundarySegments)for(const [x,y] of segment)include(x,y);
 if(settings.protectTrees)for(const tree of trees){
  include(tree.px+offset,tree.py+offset,treeRadius(tree,settings)+48);
 }
 if(settings.visibility.showStations)for(const p of settings.stationState.points)include(p.x,p.y,80,48);
 const x=Math.max(0,Math.floor(left)-32),y=Math.max(0,Math.floor(top)-32);
 const width=Math.min(W,Math.ceil(right)+32)-x,height=Math.min(H,Math.ceil(bottom)+32)-y;
 return width>0&&height>0?{x,y,width,height}:{x:0,y:0,width:W,height:H};
}
export function viewStations(state,view,pixelWidth,withCount=false){
 const scale=pixelWidth/view.width;
 const points=state.points.map(p=>({...p,x:p.x-view.x,y:p.y-view.y}));
 // Keep the 36 px source size proportional to the image, with readable text on phones.
 const minFont=Math.min(62,11/scale);
 return stationBoxes({...state,points},view.width,view.height,{minFont,withCount});
}
export function mountLayerView(map,pins,{route=null,onLayout=()=>{},toggle=null}={}){
 let data,images,publication,view,loading=false,enabled=true,visible=false,offline=false;
 const canvas=document.createElement('canvas');
 canvas.className='published-campus';
 canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label','校園空拍與校樹圖層，位置待現場核對，北指向左下方前門');
 const badge=document.createElement('span');
 badge.className='published-version';
 map.prepend(canvas);map.append(badge);
 const pinStyles=new WeakMap();
 const originalRoute=route?.getAttribute('points');

 function layoutPins(){
  const active=map.classList.contains('using-layers');
  const width=map.getBoundingClientRect().width;
  if(active&&!width)return;
  const state=publication?.settings;
  const boxes=active&&viewStations(state.stationState,view,width,!!route);
  const anchors=[];
  pins.classList.toggle('published-hidden',active&&!state.visibility.showStations);
  for(const pin of pins.children){
   if(!pinStyles.has(pin))pinStyles.set(pin,pin.style.cssText);
   if(!active){pin.style.cssText=pinStyles.get(pin);continue;}
   const box=boxes.get(pin.dataset.station);
   if(!box)continue;
   const x=box.x/view.width*100,y=box.y/view.height*100;
   const scale=width/view.width;
   Object.assign(pin.style,{
    left:x+'%',top:y+'%',width:box.width/view.width*100+'%',height:box.height/view.height*100+'%',
    fontSize:box.style.fontSize*scale+'px',borderWidth:box.style.strokeWidth*scale+'px',
    borderRadius:Math.max(3,8*scale)+'px'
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
  badge.hidden=!enabled;
  if(toggle){
   toggle.hidden=!publication;
   toggle.textContent=active?'查看原區域圖':'查看校樹站點圖';
  }
  onLayout();layoutPins();
 }
 function render(next){
  const settings=next.settings;
  view=viewBounds(settings,data.trees);
  const renderer=createRenderer(data.trees);
  renderer.render(images,settings);
  canvas.width=view.width;canvas.height=view.height;
  canvas.getContext('2d').drawImage(renderer.merged,-view.x,-view.y);
  publication=next;
  canvas.dataset.revision=String(next.revision);
  layout();
 }
 async function refresh(){
  if(!enabled||!visible||loading||document.hidden)return;
  loading=true;
  try{
   const next=await readPublication();
   if(!publication||next.revision>publication.revision){
    if(!images){
     await import('./layer-data.js?v=2');
     data=window.CAMPUS_TREE_LAYER_DATA;
     images=await loadImages(data);
    }
    if(enabled)render(next);
   }
   offline=false;
  }catch{
   // Never attach new coordinates to the old campus illustration on failure.
   offline=true;
  }finally{
   loading=false;
   if(publication){
    const label=isPreview()?'本機預覽':'全站第 '+publication.revision+' 版';
    const text=label+(offline?' · 暫離線':'');
    if(badge.textContent!==text)badge.textContent=text;
   }else if(offline)badge.textContent='同步暫時中斷，顯示原區域圖';
  }
 }
 function setEnabled(value){
  enabled=value;layout();
  if(enabled)refresh();
 }
 if(toggle){toggle.hidden=true;toggle.onclick=()=>setEnabled(!enabled);}
 new ResizeObserver(layoutPins).observe(map);
 new IntersectionObserver(entries=>{
  visible=entries.at(-1).isIntersecting;
  if(visible)refresh();
 },{rootMargin:'240px'}).observe(map);
 pollLayers(refresh);
 return {setEnabled,layoutPins};
}
