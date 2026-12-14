export const cloneSegments = segments => structuredClone(segments);
export function pathData(segments) {
 const point=p=>p.map(v=>Number(v.toFixed(3))).join(' ');
 return `M ${point(segments[0][0])} ${segments.map(s=>`C ${s.slice(1).map(point).join(' ')}`).join(' ')} Z`;
}
export function movePoint(segments,index,part,x,y,smooth=false) {
 const n=segments.length,s=segments[index],old=[...s[part]],dx=x-old[0],dy=y-old[1];
 s[part]=[x,y];
 if(part===0){const previous=segments[(index+n-1)%n];previous[3]=[x,y];s[1]=[s[1][0]+dx,s[1][1]+dy];previous[2]=[previous[2][0]+dx,previous[2][1]+dy];}
 else if(part===3)movePoint(segments,(index+1)%n,0,x,y,smooth);
 else if(smooth){
  const node=part===1?s[0]:s[3],otherSegment=segments[(index+(part===1?n-1:1))%n],otherPart=part===1?2:1;
  const other=otherSegment[otherPart],length=Math.hypot(other[0]-node[0],other[1]-node[1]),distance=Math.hypot(x-node[0],y-node[1]);
  if(distance>1e-8)otherSegment[otherPart]=[node[0]-(x-node[0])*length/distance,node[1]-(y-node[1])*length/distance];
 }
}
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export function splitSegment(segments,index,t=.5){
 if(!Number.isFinite(t)||t<=0||t>=1)throw Error('新增位置須在曲線段內');
 const [a,b,c,d]=segments[index],ab=lerp(a,b,t),bc=lerp(b,c,t),cd=lerp(c,d,t),abc=lerp(ab,bc,t),bcd=lerp(bc,cd,t),node=lerp(abc,bcd,t);
 segments.splice(index,1,[a,ab,abc,node],[node,bcd,cd,d]);return index+1;
}
export function removeNode(segments,index){
 if(segments.length<=3)return false;
 const n=segments.length,previous=segments[(index+n-1)%n],next=segments[index],merged=[previous[0],previous[1],next[2],next[3]];
 if(index===0){segments.splice(0,1);segments[segments.length-1]=merged;}
 else{segments[index-1]=merged;segments.splice(index,1);}return true;
}
export function smoothNode(segments,index){
 const n=segments.length,node=segments[index][0],incoming=segments[(index+n-1)%n][2],outgoing=segments[index][1],vx=outgoing[0]-incoming[0],vy=outgoing[1]-incoming[1],d=Math.hypot(vx,vy);
 if(d<1e-8)return;
 const a=Math.hypot(incoming[0]-node[0],incoming[1]-node[1]),b=Math.hypot(outgoing[0]-node[0],outgoing[1]-node[1]);
 segments[(index+n-1)%n][2]=[node[0]-vx*a/d,node[1]-vy*a/d];segments[index][1]=[node[0]+vx*b/d,node[1]+vy*b/d];
}
const ns='http://www.w3.org/2000/svg';
export function createBoundaryEditor(svg,initial,onChange){
 let segments=cloneSegments(initial),history=[],drag=null,active=-1,enabled=false,smooth=true,adding=false,locked=false;
 const remember=()=>{history.push({segments:cloneSegments(segments),active});if(history.length>100)history.shift();};
 const make=(tag,attributes)=>{const e=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attributes))e.setAttribute(k,v);svg.append(e);return e;};
 function draw(){
  svg.replaceChildren();svg.style.pointerEvents=enabled?'auto':'none';
  make('path',{d:pathData(segments),fill:'none',stroke:'#007d92','stroke-width':3,'vector-effect':'non-scaling-stroke','pointer-events':'none'});
  if(!enabled||locked)return;
  make('path',{d:pathData(segments),fill:'none',stroke:'transparent','stroke-width':28,'vector-effect':'non-scaling-stroke','pointer-events':'stroke','data-curve':'true',style:adding?'cursor:crosshair':'cursor:pointer'});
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
 svg.addEventListener('pointerdown',e=>{
  if(!enabled||locked)return;
  if(adding&&e.target.closest('[data-curve]')){
   e.preventDefault();const p=point(e);let best={distance:Infinity,index:0,t:.5};
   segments.forEach((s,index)=>{for(let k=1;k<200;k++){const t=k/200,u=1-t,x=u*u*u*s[0][0]+3*u*u*t*s[1][0]+3*u*t*t*s[2][0]+t*t*t*s[3][0],y=u*u*u*s[0][1]+3*u*u*t*s[1][1]+3*u*t*t*s[2][1]+t*t*t*s[3][1],distance=Math.hypot(x-p.x,y-p.y);if(distance<best.distance)best={distance,index,t};}});
   remember();active=splitSegment(segments,best.index,best.t);adding=false;draw();onChange();return;
  }
  const el=e.target.closest('[data-index]');if(!el)return;e.preventDefault();remember();drag={index:+el.dataset.index,part:+el.dataset.part,pointer:e.pointerId};active=drag.part===2?(drag.index+1)%segments.length:drag.index;svg.setPointerCapture(e.pointerId);draw();onChange();
 });
 svg.addEventListener('pointermove',e=>{if(!drag||drag.pointer!==e.pointerId)return;const p=point(e),box=svg.viewBox.baseVal;movePoint(segments,drag.index,drag.part,Math.max(0,Math.min(box.width,p.x)),Math.max(0,Math.min(box.height,p.y)),smooth);draw();onChange();});
 const end=()=>{drag=null;onChange();};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
 svg.addEventListener('keydown',e=>{const el=e.target.closest('[data-index]'),directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(!enabled||!el||!directions[e.key])return;e.preventDefault();const i=+el.dataset.index,k=+el.dataset.part,p=segments[i][k],d=directions[e.key],step=e.shiftKey?10:1;remember();active=k===2?(i+1)%segments.length:i;movePoint(segments,i,k,p[0]+d[0]*step,p[1]+d[1]*step,smooth);draw();onChange();svg.querySelector(`[data-index="${i}"][data-part="${k}"]`)?.focus();});
 draw();return {
  getSegments:()=>cloneSegments(segments),getPath:()=>pathData(segments),getSelection:()=>({active,count:segments.length,adding}),
  setEnabled(value){enabled=value&&!locked;if(!value)adding=false;draw();},
  setLocked(value){locked=value;if(value){enabled=false;adding=false;drag=null;}draw();},
  restore(next,mode=true){segments=cloneSegments(next);smooth=mode;history=[];active=-1;adding=false;drag=null;draw();onChange();},
  setSmooth(value){if(locked)return;smooth=value;if(value&&active>=0){remember();smoothNode(segments,active);}draw();onChange();},
  startAdd(){if(locked)return;enabled=true;adding=!adding;draw();onChange();},
  addAfter(){if(locked||active<0)return false;remember();active=splitSegment(segments,active);draw();onChange();return true;},
  deleteSelected(){if(locked||active<0||segments.length<=3)return false;remember();removeNode(segments,active);active=-1;draw();onChange();return true;},
  smoothSelected(){if(locked||active<0)return false;remember();smoothNode(segments,active);draw();onChange();return true;},
  undo(){if(locked)return;if(history.length){const previous=history.pop();segments=previous.segments;active=previous.active;}adding=false;draw();onChange();},
  reset(){if(locked)return;remember();segments=cloneSegments(initial);active=-1;adding=false;draw();onChange();}
 };
}
