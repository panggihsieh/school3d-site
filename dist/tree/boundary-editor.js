export const cloneSegments = segments => structuredClone(segments);
export function pathData(segments) {
 const point=p=>p.map(v=>Number(v.toFixed(3))).join(' ');
 return `M ${point(segments[0][0])} ${segments.map(s=>`C ${s.slice(1).map(point).join(' ')}`).join(' ')} Z`;
}
export function movePoint(segments,index,part,x,y) {
 const n=segments.length,s=segments[index],old=[...s[part]],dx=x-old[0],dy=y-old[1];
 s[part]=[x,y];
 if(part===0){const previous=segments[(index+n-1)%n];previous[3]=[x,y];s[1]=[s[1][0]+dx,s[1][1]+dy];previous[2]=[previous[2][0]+dx,previous[2][1]+dy];}
 else if(part===3)movePoint(segments,(index+1)%n,0,x,y);
}
const ns='http://www.w3.org/2000/svg';
export function createBoundaryEditor(svg,initial,onChange){
 let segments=cloneSegments(initial),history=[],drag=null,active=-1,enabled=false;
 const make=(tag,attributes)=>{const e=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attributes))e.setAttribute(k,v);svg.append(e);return e;};
 function draw(){
  svg.replaceChildren();svg.style.pointerEvents=enabled?'auto':'none';
  make('path',{d:pathData(segments),fill:'none',stroke:'#007d92','stroke-width':3,'vector-effect':'non-scaling-stroke','pointer-events':'none'});
  if(!enabled)return;
  segments.forEach((s,i)=>{
   if(i===active||((i+1)%segments.length)===active){
    for(const [node,handle]of [[0,1],[3,2]]){
     make('line',{x1:s[node][0],y1:s[node][1],x2:s[handle][0],y2:s[handle][1],stroke:'#da8a19','stroke-width':1.5,'vector-effect':'non-scaling-stroke','pointer-events':'none'});
     make('circle',{cx:s[handle][0],cy:s[handle][1],r:13,fill:'#ffd783',stroke:'#935b0e','stroke-width':2,'data-index':i,'data-part':handle,role:'button',tabindex:0,'aria-label':`第 ${i+1} 段控制把手 ${handle}`});
    }
   }
   make('circle',{cx:s[0][0],cy:s[0][1],r:15,fill:i===active?'#ffd783':'white',stroke:'#007d92','stroke-width':3,'data-index':i,'data-part':0,role:'button',tabindex:0,'aria-label':`邊界節點 ${i+1}`});
  });
 }
 function point(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());}
 svg.addEventListener('pointerdown',e=>{const el=e.target.closest('[data-index]');if(!enabled||!el)return;e.preventDefault();history.push(cloneSegments(segments));drag={index:+el.dataset.index,part:+el.dataset.part,pointer:e.pointerId};active=drag.part===2?(drag.index+1)%segments.length:drag.index;svg.setPointerCapture(e.pointerId);draw();});
 svg.addEventListener('pointermove',e=>{if(!drag||drag.pointer!==e.pointerId)return;const p=point(e),box=svg.viewBox.baseVal;movePoint(segments,drag.index,drag.part,Math.max(0,Math.min(box.width,p.x)),Math.max(0,Math.min(box.height,p.y)));draw();onChange();});
 const end=()=>{drag=null;onChange();};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
 svg.addEventListener('keydown',e=>{const el=e.target.closest('[data-index]'),directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(!enabled||!el||!directions[e.key])return;e.preventDefault();const i=+el.dataset.index,k=+el.dataset.part,p=segments[i][k],d=directions[e.key],step=e.shiftKey?10:1;history.push(cloneSegments(segments));movePoint(segments,i,k,p[0]+d[0]*step,p[1]+d[1]*step);draw();onChange();svg.querySelector(`[data-index="${i}"][data-part="${k}"]`)?.focus();});
 draw();return {getSegments:()=>cloneSegments(segments),getPath:()=>pathData(segments),setEnabled(value){enabled=value;draw();},undo(){if(history.length)segments=history.pop();draw();onChange();},reset(){history.push(cloneSegments(segments));segments=cloneSegments(initial);draw();onChange();}};
}
