// Use rendered pin centres, including the teacher's offsets. The edit hit
// layer also contains invisible copies and trees excluded by the filter.
export function treesInBox(points,start,end){
 const left=Math.min(start.x,end.x),right=Math.max(start.x,end.x);
 const top=Math.min(start.y,end.y),bottom=Math.max(start.y,end.y);
 const hits=points.filter(p=>p.x>=left&&p.x<=right&&p.y>=top&&p.y<=bottom);
 return {left,top,width:right-left,height:bottom-top,hits};
}

export function mountTreeBox(stage,onSelect){
 const box=document.createElement('div');
 box.className='tree-selection-box';box.hidden=true;box.setAttribute('aria-hidden','true');
 stage.append(box);
 let drag=null;
 function cancel(){
  if(!drag)return;
  const {pointer,target,points}=drag;
  drag=null;box.hidden=true;
  for(const {node} of points)node.classList.remove('tree-in-box');
  if(target.hasPointerCapture(pointer))target.releasePointerCapture(pointer);
 }
 function start(e){
  const area=stage.getBoundingClientRect(),points=[];
  for(const node of stage.querySelectorAll('.photo-plants .tree-point[data-tree-id]')){
   const r=node.getBoundingClientRect();
   if(!r.width||!r.height)continue;
   points.push({node,x:r.left+r.width/2-area.left,y:r.top+r.height/2-area.top});
  }
  if(!points.length)return;
  e.preventDefault();
  drag={area,points,x:e.clientX-area.left,y:e.clientY-area.top,pointer:e.pointerId,target:e.target};
  // Preserve the original click target for taps below the drag threshold.
  e.target.setPointerCapture(e.pointerId);
 }
 function draw(e){
  const {area,points}=drag;
  const x=Math.max(0,Math.min(area.width,e.clientX-area.left));
  const y=Math.max(0,Math.min(area.height,e.clientY-area.top));
  if(box.hidden&&Math.hypot(x-drag.x,y-drag.y)<4)return;
  const {left,top,width,height,hits}=treesInBox(points,drag,{x,y});
  const selected=new Set(hits);
  for(const p of points)p.node.classList.toggle('tree-in-box',selected.has(p));
  Object.assign(box.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  box.dataset.count=String(hits.length);box.hidden=false;
  return hits.map(p=>p.node);
 }
 stage.addEventListener('pointermove',e=>{
  if(drag?.pointer===e.pointerId)draw(e);
 },true);
 stage.addEventListener('pointerup',e=>{
  if(drag?.pointer!==e.pointerId)return;
  const nodes=draw(e),start={x:drag.area.left+drag.x,y:drag.area.top+drag.y};
  drag=null;box.hidden=true;
  if(nodes)onSelect(e,nodes,start);
 },true);
 for(const event of ['pointercancel','lostpointercapture']){
  stage.addEventListener(event,e=>{if(drag?.pointer===e.pointerId)cancel();},true);
 }
 return {start,cancel};
}
