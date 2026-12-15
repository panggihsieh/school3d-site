import {objectOffset} from '../map-object-state.js';
import {STATIONS} from './station-data.js?v=1';

const limits={fontSize:[10,60],boxScale:[.6,3],strokeWidth:[0,8]};
export const DEFAULT_STYLE={fontSize:36,boxScale:1,strokeWidth:2};
const labelModes=new Map([['id','編號'],['name','地點'],['both','編號＋地點']]);
const stationName=id=>STATIONS.find(s=>s.id===id)?.name;
// Keep official names intact, breaking long names at phrase boundaries.
const breaks={P08:7,P10:3,P11:5,P12:5};
export function labelLines(id,mode='id',count=0){
 const name=stationName(id),split=breaks[id];
 const lines=!name||mode==='id'?[id]:split?[name.slice(0,split),name.slice(split)]:[name];
 if(mode==='both'&&name){
  if(lines[0].length>5)lines.unshift(id);
  else lines[0]=id+' '+lines[0];
 }
 if(count)lines[lines.length-1]+=' ×'+count;
 return lines;
}
export function setupLabelSelect(select,onChange){
 for(const [value,text] of labelModes)select.add(new Option(text,value));
 select.onchange=()=>onChange(select.value);
}
export function validateStationState(value,defaults,width,height){
 if(!value||!Array.isArray(value.points)||value.points.length!==defaults.length)throw Error('拍攝站點數量不正確');
 if(value.labelMode!==undefined&&!labelModes.has(value.labelMode))throw Error('站點標籤顯示方式無效');
 const style=s=>{if(!s||typeof s!=='object')throw Error('站點樣式格式錯誤');const out={};for(const [key,[min,max]]of Object.entries(limits)){const n=s[key];if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw Error('站點字體或框線超出範圍');out[key]=n;}return out;};
 const globalStyle=style(value.style),seen=new Set(),ids=new Set(defaults.map(p=>p.id));
 const points=value.points.map(p=>{if(!ids.has(p.id)||seen.has(p.id)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>width||p.y>height)throw Error('站點位置或編號無效');if(p.style!==undefined&&(!p.style||typeof p.style!=='object'||Array.isArray(p.style)))throw Error('單站樣式格式錯誤');seen.add(p.id);return {id:p.id,x:p.x,y:p.y,...(p.style?{style:style({...globalStyle,...p.style})}:{})};});
 return {style:globalStyle,points,...(value.labelMode===undefined?{}:{labelMode:value.labelMode})};
}
export function labelBox(point,style,width,height,lines=[point.id||'P01']){
 const units=Math.max(...lines.map(line=>Array.from(line).reduce((sum,c)=>sum+(c===' '?0.35:/[A-Z0-9]/.test(c)?0.72:c==='×'?0.9:1),0)));
 const textWidth=Math.max(2.2,units)*style.fontSize,textHeight=style.fontSize*(1+(lines.length-1)*1.15);
 const w=Math.max(textWidth+12,(Math.max(textWidth,style.fontSize*2.5)+26)*style.boxScale);
 const h=Math.max(textHeight+10,(textHeight+18)*style.boxScale),pad=style.strokeWidth+3;
 return {width:w,height:h,x:Math.max(w/2+pad,Math.min(width-w/2-pad,point.x)),y:Math.max(h/2+pad,Math.min(height-h/2-pad,point.y))};
}
// Move only the drawn label. Keep the published anchor and its GPS reference intact.
export function stationBoxes(state,width,height,{minFont=0,count=0}={}){
 const boxes=new Map();
 // Place the gate side from the bottom up, and the classroom side from the top down.
 const side=p=>p.x<width/2?0:1;
 const order=[...state.points].sort((a,b)=>side(a)-side(b)||(side(a)?a.y-b.y:b.y-a.y));
 for(const p of order){
  const style={...state.style,...p.style};
  style.fontSize=Math.max(style.fontSize,minFont);
  const lines=labelLines(p.id,state.labelMode,count);
  const box=labelBox(p,style,width,height,lines);
  const pad=style.strokeWidth+3,dx=box.width/2+pad,dy=box.height/2+pad;
  const fit=(v,r,max)=>Math.max(r,Math.min(max-r,v));
  const x=fit(box.x,dx,width),y=fit(box.y,dy,height);
  let best=Infinity;
  function tryPosition(left,top){
   let distance=(left-x)**2+(top-y)**2;
   if(distance>=best||left<dx||top<dy||left>width-dx||top>height-dy)return;
   for(const other of boxes.values()){
    const gap=4+(style.strokeWidth+other.style.strokeWidth)/2;
    if(Math.abs(other.x-left)>=(other.width+box.width)/2+gap-.001)continue;
    if(Math.abs(other.y-top)<(other.height+box.height)/2+gap-.001)return;
    // Prefer the original top-to-bottom order when two labels share a column.
    if((top-other.y)*(p.y-other.anchorY)<0)distance+=box.height**2*4;
   }
   if(distance>=best)return;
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
  boxes.set(p.id,{...box,style,lines,anchorY:p.y});
 }
 return boxes;
}
export function createStationEditor(svg,defaults,width,height,onChange,onSelect){
 const initial=()=>({labelMode:'name',style:{...DEFAULT_STYLE},points:defaults.map(({id,x,y})=>({id,x,y}))});
 let state=initial(),enabled=false,selected='',drag=null;
 const ns='http://www.w3.org/2000/svg',effective=p=>({...state.style,...p.style});
 function update(){svg.replaceChildren();svg.style.pointerEvents='none';if(!enabled)return;const boxes=stationBoxes(state,width,height);for(const p of state.points){const b=boxes.get(p.id),e=document.createElementNS(ns,'rect');for(const [k,v]of Object.entries({x:b.x-b.width/2,y:b.y-b.height/2,width:b.width,height:b.height,rx:8,fill:'transparent',stroke:p.id===selected?'#e9a11a':'transparent','stroke-width':3,'pointer-events':'all','data-id':p.id,tabindex:0,role:'button','aria-label':`拖曳站點 ${p.id} ${stationName(p.id)}`}))e.setAttribute(k,v);svg.append(e);}}
 function point(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());}
 svg.addEventListener('pointerdown',e=>{const el=e.target.closest('[data-id]');if(!enabled||!el)return;e.preventDefault();selected=el.dataset.id;const p=state.points.find(p=>p.id===selected),b=stationBoxes(state,width,height).get(p.id),q=point(e);drag={id:selected,pointer:e.pointerId,dx:b.x-q.x,dy:b.y-q.y};svg.setPointerCapture(e.pointerId);onSelect(selected);update();});
 svg.addEventListener('pointermove',e=>{if(!enabled||!drag||drag.pointer!==e.pointerId)return;const q=point(e),p=state.points.find(p=>p.id===drag.id),b=labelBox({x:q.x+drag.dx,y:q.y+drag.dy},effective(p),width,height,labelLines(p.id,state.labelMode));p.x=b.x;p.y=b.y;update();onChange();});
 const end=()=>{drag=null;};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
 svg.addEventListener('keydown',e=>{const el=e.target.closest('[data-id]'),directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(!enabled||!el||!directions[e.key])return;e.preventDefault();const p=state.points.find(p=>p.id===el.dataset.id),d=directions[e.key],step=e.shiftKey?10:1,b=labelBox({x:p.x+d[0]*step,y:p.y+d[1]*step},effective(p),width,height,labelLines(p.id,state.labelMode));p.x=b.x;p.y=b.y;selected=p.id;onSelect(selected);update();onChange();svg.querySelector(`[data-id="${selected}"]`)?.focus();});
 update();return {
  getState:()=>structuredClone(state),restore(next){state=structuredClone(next);selected='';drag=null;update();onChange();},
  getLabelMode:()=>state.labelMode??'id',
  setLabelMode(mode){if(!labelModes.has(mode))return;state.labelMode=mode;update();onChange();},
  setEnabled(value){if(enabled===value)return;enabled=value;drag=null;update();},select(id){selected=id;update();},
  getStyle(id){return id?effective(state.points.find(p=>p.id===id)):state.style;},
  changeStyle(id,key,value){if(id){const p=state.points.find(p=>p.id===id);p.style={...p.style,[key]:value};}else{state.style[key]=value;for(const p of state.points)if(p.style)delete p.style[key];}update();onChange();},
  reset(){state=initial();selected='';update();onChange();},
  draw(ctx,objects){
   for(const [id,original] of stationBoxes(state,width,height)){
    const shift=objectOffset(objects,'station:'+id),b={...original,x:original.x+shift.dx,y:original.y+shift.dy};
    const s=b.style;
    ctx.beginPath();ctx.roundRect(b.x-b.width/2,b.y-b.height/2,b.width,b.height,Math.min(8,b.height/3));
    ctx.fillStyle='#124b60';ctx.fill();ctx.lineWidth=s.strokeWidth;ctx.strokeStyle='white';if(s.strokeWidth>0)ctx.stroke();
    ctx.fillStyle='white';ctx.font=`bold ${s.fontSize}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
    b.lines.forEach((text,i)=>ctx.fillText(text,b.x,b.y+(i-(b.lines.length-1)/2)*s.fontSize*1.15,b.width-8));
   }
  }
 };
}
