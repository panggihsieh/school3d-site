const limits={fontSize:[10,60],boxScale:[.6,3],strokeWidth:[0,8]};
export const DEFAULT_STYLE={fontSize:36,boxScale:1,strokeWidth:2};
export function validateStationState(value,defaults,width,height){
 if(!value||!Array.isArray(value.points)||value.points.length!==defaults.length)throw Error('拍攝站點數量不正確');
 const style=s=>{if(!s||typeof s!=='object')throw Error('站點樣式格式錯誤');const out={};for(const [key,[min,max]]of Object.entries(limits)){const n=s[key];if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw Error('站點字體或框線超出範圍');out[key]=n;}return out;};
 const globalStyle=style(value.style),seen=new Set(),ids=new Set(defaults.map(p=>p.id));
 const points=value.points.map(p=>{if(!ids.has(p.id)||seen.has(p.id)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>width||p.y>height)throw Error('站點位置或編號無效');if(p.style!==undefined&&(!p.style||typeof p.style!=='object'||Array.isArray(p.style)))throw Error('單站樣式格式錯誤');seen.add(p.id);return {id:p.id,x:p.x,y:p.y,...(p.style?{style:style({...globalStyle,...p.style})}:{})};});
 return {style:globalStyle,points};
}
export function labelBox(point,style,width,height){
 const w=Math.max(style.fontSize*2.2+12,(style.fontSize*2.5+26)*style.boxScale),h=Math.max(style.fontSize+10,(style.fontSize+18)*style.boxScale),pad=style.strokeWidth+3;
 return {width:w,height:h,x:Math.max(w/2+pad,Math.min(width-w/2-pad,point.x)),y:Math.max(h/2+pad,Math.min(height-h/2-pad,point.y))};
}
// Move only the drawn label. Keep the published anchor and its GPS reference intact.
export function stationBoxes(state,width,height,{minFont=0,withCount=false}={}){
 const boxes=new Map();
 for(const p of state.points){
  const style={...state.style,...p.style};
  style.fontSize=Math.max(style.fontSize,minFont);
  const box=labelBox(p,style,width,height);
  if(withCount)box.width=Math.max(box.width,style.fontSize*4.6+14);
  const pad=style.strokeWidth+3,dx=box.width/2+pad,dy=box.height/2+pad;
  const fit=(v,r,max)=>Math.max(r,Math.min(max-r,v));
  const x=fit(box.x,dx,width),y=fit(box.y,dy,height);
  let best=Infinity;
  function tryPosition(left,top){
   const distance=(left-x)**2+(top-y)**2;
   if(distance>=best||left<dx||top<dy||left>width-dx||top>height-dy)return;
   for(const other of boxes.values()){
    const gap=4+(style.strokeWidth+other.style.strokeWidth)/2;
    if(Math.abs(other.x-left)<(other.width+box.width)/2+gap-.001&&
       Math.abs(other.y-top)<(other.height+box.height)/2+gap-.001)return;
   }
   best=distance;box.x=left;box.y=top;
  }
  tryPosition(x,y);
  if(best!==0){
   const xs=[x],ys=[y];
   for(const other of boxes.values()){
    const gap=4+(style.strokeWidth+other.style.strokeWidth)/2;
    const w=(other.width+box.width)/2+gap,h=(other.height+box.height)/2+gap;
    xs.push(other.x-w,other.x+w);ys.push(other.y-h,other.y+h);
   }
   for(const left of xs)for(const top of ys)tryPosition(left,top);
  }
  boxes.set(p.id,{...box,style});
 }
 return boxes;
}
export function createStationEditor(svg,defaults,width,height,onChange,onSelect){
 let state={style:{...DEFAULT_STYLE},points:defaults.map(({id,x,y})=>({id,x,y}))},enabled=false,selected='',drag=null;
 const ns='http://www.w3.org/2000/svg',effective=p=>({...state.style,...p.style});
 function update(){svg.replaceChildren();svg.style.pointerEvents='none';if(!enabled)return;const boxes=stationBoxes(state,width,height);for(const p of state.points){const b=boxes.get(p.id),e=document.createElementNS(ns,'rect');for(const [k,v]of Object.entries({x:b.x-b.width/2,y:b.y-b.height/2,width:b.width,height:b.height,rx:8,fill:'transparent',stroke:p.id===selected?'#e9a11a':'transparent','stroke-width':3,'pointer-events':'all','data-id':p.id,tabindex:0,role:'button','aria-label':`拖曳站點 ${p.id}`}))e.setAttribute(k,v);svg.append(e);}}
 function point(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());}
 svg.addEventListener('pointerdown',e=>{const el=e.target.closest('[data-id]');if(!enabled||!el)return;e.preventDefault();selected=el.dataset.id;const p=state.points.find(p=>p.id===selected),b=stationBoxes(state,width,height).get(p.id),q=point(e);drag={id:selected,pointer:e.pointerId,dx:b.x-q.x,dy:b.y-q.y};svg.setPointerCapture(e.pointerId);onSelect(selected);update();});
 svg.addEventListener('pointermove',e=>{if(!enabled||!drag||drag.pointer!==e.pointerId)return;const q=point(e),p=state.points.find(p=>p.id===drag.id),b=labelBox({x:q.x+drag.dx,y:q.y+drag.dy},effective(p),width,height);p.x=b.x;p.y=b.y;update();onChange();});
 const end=()=>{drag=null;};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
 svg.addEventListener('keydown',e=>{const el=e.target.closest('[data-id]'),directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(!enabled||!el||!directions[e.key])return;e.preventDefault();const p=state.points.find(p=>p.id===el.dataset.id),d=directions[e.key],step=e.shiftKey?10:1,b=labelBox({x:p.x+d[0]*step,y:p.y+d[1]*step},effective(p),width,height);p.x=b.x;p.y=b.y;selected=p.id;onSelect(selected);update();onChange();svg.querySelector(`[data-id="${selected}"]`)?.focus();});
 update();return {
  getState:()=>structuredClone(state),restore(next){state=structuredClone(next);selected='';drag=null;update();onChange();},
  setEnabled(value){if(enabled===value)return;enabled=value;drag=null;update();},select(id){selected=id;update();},
  getStyle(id){return id?effective(state.points.find(p=>p.id===id)):state.style;},
  changeStyle(id,key,value){if(id){const p=state.points.find(p=>p.id===id);p.style={...p.style,[key]:value};}else{state.style[key]=value;for(const p of state.points)if(p.style)delete p.style[key];}update();onChange();},
  reset(){state={style:{...DEFAULT_STYLE},points:defaults.map(({id,x,y})=>({id,x,y}))};selected='';update();onChange();},
  draw(ctx){const boxes=stationBoxes(state,width,height);for(const p of state.points){const b=boxes.get(p.id),s=b.style;ctx.beginPath();ctx.roundRect(b.x-b.width/2,b.y-b.height/2,b.width,b.height,Math.min(8,b.height/3));ctx.fillStyle='#124b60';ctx.fill();ctx.lineWidth=s.strokeWidth;ctx.strokeStyle='white';if(s.strokeWidth>0)ctx.stroke();ctx.fillStyle='white';ctx.font=`bold ${s.fontSize}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.id,b.x,b.y);}}
 };
}
