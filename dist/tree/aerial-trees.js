import {validateView} from './atlas-view.js';
import {loadPlants} from './tree-source.js';
import {fitTrees} from './calibration.js';
const get=id=>document.getElementById(id);
const svg=(name,attrs,parent,text)=>{
 const e=document.createElementNS('http://www.w3.org/2000/svg',name);
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
 if(text)e.textContent=text;
 parent.append(e);return e;
};
const picker=get('pick'),layer=get('trees'),summary=get('summary');
const short=p=>p.species.split('/')[0];
const amount=p=>Number.isFinite(p.sourceStockCO2e)?p.sourceStockCO2e.toLocaleString('zh-TW')+' kg CO₂e':'碳儲量待補';
async function init(){
 const {plants}=await loadPlants();
 let controls=[];
 try{controls=JSON.parse(localStorage.getItem('danan-aerial-20261214-anchors-v1')||'[]').flatMap(a=>{
  const p=plants.find(t=>t.id===a.id);
  return p&&Number.isFinite(a.x)&&Number.isFinite(a.y)?[{...p,x:a.x,y:a.y}]:[];
 });}catch{}
 const map=layer.ownerSVGElement,scene=get('scene'),undo=[],key='danan-aerial-20261214-anchors-v1';
 const focus=['T058','T001','T002','T030','T056'];
 let drag=null,fit,rows,notice='';
 const buttons=[];
 for(const label of focus){
  const t=plants.find(p=>p.label===label);if(!t)continue;
  const b=document.createElement('button');
  b.textContent=label+' '+({T058:'最大桃花心木',T001:'校門芒果樹',T002:'校門榕樹候選'}[label]||short(t));b.dataset.id=t.id;
  b.onclick=()=>{picker.value=t.id;get('showTrees').checked=true;notice='';render();};
  get('quick').append(b);buttons.push(b);
 }
 function store(){
  try{localStorage.setItem(key,JSON.stringify(controls.map(({id,x,y})=>({id,x,y}))));}
  catch{notice='暫時無法保存，僅本頁有效';}
 }
 function commit(next){
  undo.push(controls);controls=next;notice='';store();render();
 }
 get('undo').onclick=()=>{if(undo.length){controls=undo.pop();notice='';store();render();}};
 get('release').onclick=()=>commit(controls.filter(p=>p.id!==picker.value));
 function point(e){
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(scene.getScreenCTM().inverse());
  return {x:p.x*600/1460,y:12+p.y*485/1179};
 }
 map.addEventListener('pointerdown',e=>{
  const id=e.target.closest('[data-drag]')?.dataset.drag;
  if(!id||drag||e.button!==0)return;
  const t=plants.find(p=>p.id===id),others=controls.filter(p=>p.id!==id);
  if(others.some(p=>p.latitude===t.latitude&&p.longitude===t.longitude)){
   get('status').textContent='已有相同 GPS 的基準樹，請先解除固定。';return;
  }
  const p=point(e),[a,b]=photo(t);
  drag={pointer:e.pointerId,t,others,old:controls,dx:a*600/1460-p.x,dy:12+b*485/1179-p.y,x:e.clientX,y:e.clientY};
  notice='';map.setPointerCapture(e.pointerId);picker.value=id;
 });
 map.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3)return;
  const p=point(e),x=p.x+drag.dx,y=p.y+drag.dy;
  drag.moved=true;
  drag.invalid=x<0||x>600||y<12||y>497||drag.others.some(a=>Math.hypot(x-a.x,y-a.y)<3);
  if(drag.invalid){get('status').textContent='請移回圖內並避開其他基準樹';return;}
  controls=[...drag.others,{...drag.t,x,y}];render();
 });
 function end(cancel){
  if(!drag)return;
  const d=drag,next=controls;drag=null;controls=d.old;
  if(map.hasPointerCapture(d.pointer))map.releasePointerCapture(d.pointer);
  if(!cancel&&d.moved&&!d.invalid)commit(next);else render();
 }
 map.onpointerup=e=>{if(drag?.pointer===e.pointerId)end(false);};
 map.onpointercancel=map.onlostpointercapture=()=>end(true);
 window.addEventListener('keydown',e=>{if(e.key==='Escape')end(true);});
 function estimate(t){
  const east=(t.longitude-120.5545)*102000,north=(t.latitude-23.5583)*111320;
  return [862+5.95*(.8*east+.6*north),687+5.95*(.8*north-.6*east)];
 }

 function photo(t){
  const manual=controls.find(a=>a.id===t.id);
  if(manual||fit){
   const [x,y]=manual?[manual.x,manual.y]:fit.project(t);
   return [x*1460/600,(y-12)*1179/485];
  }
  const base=estimate(t);
  if(!controls.length)return base;
  const origin=estimate(controls[0]);
  return [base[0]+controls[0].x*1460/600-origin[0],base[1]+(controls[0].y-12)*1179/485-origin[1]];
 }
 const valid=plants.filter(t=>Number.isFinite(t.latitude)&&Number.isFinite(t.longitude));
 for(const t of valid)picker.add(new Option(t.label+' '+t.species,t.id));
 function render(){
  fit=fitTrees(controls);
  rows=valid.map(t=>({...t,xy:photo(t)}));
  for(const b of buttons)b.setAttribute('aria-pressed',picker.value===b.dataset.id);
  get('undo').disabled=!undo.length;
  get('release').disabled=!controls.some(p=>p.id===picker.value);
  get('status').textContent=notice||(controls.length===0?'拖曳樹冠，放開即固定':controls.length===1?'已平移，請再拖另一棵較遠的樹':fit?'已依 '+controls.length+' 棵基準樹對位':'基準樹過近，請改選較遠的樹');
  layer.replaceChildren();
  const mode=get('frame').selectedIndex,k=mode===0?740/1305:1;
  const [w,h]=mode===2?[1460,1179]:[1020,1305*k];
  const visible=rows.map(t=>{
   const [a,b]=t.xy;
   return {...t,x:mode===2?a:w-b,y:mode===2?b:(a-155)*k};
  }).filter(t=>t.x>=0&&t.x<=w&&t.y>=0&&t.y<=h);
  const chosen=rows.find(t=>t.id===picker.value);
  const active=visible.find(t=>t.id===picker.value);
  summary.textContent=chosen?chosen.label+' '+chosen.species+' · '+amount(chosen)+' · '+chosen.latitude+', '+chosen.longitude+(!active?'（圖外，請切換原始方向）':''):
   (fit?'依 '+controls.length+' 棵基準樹校準':'GPS 粗估 · 尚未校準')+' ｜ 圖內 '+visible.length+' / '+rows.length+' 棵';
  if(!get('showTrees').checked){summary.textContent='校樹圖層已隱藏';return;}
  const occupied=[];

  const ordered=visible.sort((a,b)=>(b.sourceStockCO2e||0)-(a.sourceStockCO2e||0));
  const priority=t=>t===active?3:controls.some(p=>p.id===t.id)?2:focus.includes(t.label)?1:0;
  for(const t of [...ordered].sort((a,b)=>priority(a)-priority(b))){
   const v=t.sourceStockCO2e,missing=!Number.isFinite(v);
   const r=missing?8:6+18*Math.sqrt(v/12565);
   const g=svg('g',{transform:'translate('+t.x+' '+t.y+')',opacity:active&&active.id!==t.id ? .42 : 1,'data-drag':t.id,style:'cursor:grab;touch-action:none'},layer);
   svg('title',{},g,t.label+' '+t.species+' · '+amount(t));
   svg('circle',{r:r+1,cy:2,fill:'#12372e',opacity:.7},g);
   svg('circle',{r,fill:missing?'#879399':v>=2000?'#006449':v>=500?'#25824a':'#69a432',stroke:'#fffddd','stroke-width':1.8},g);
   svg('circle',{cx:-r*.24,cy:-r*.28,r:r*.52,fill:missing?'#cdd5d9':'#bcec57',opacity:.65},g);
   svg('circle',{r:1.8,fill:'#143b27'},g);
   if(priority(t))svg('circle',{r:r+3,fill:'transparent',stroke:controls.some(p=>p.id===t.id)?'#ff8034':'#ffdf49','stroke-width':4},g);
  }
  if(active)svg('circle',{cx:active.x,cy:active.y,r:29,fill:'none',stroke:'#ffba26','stroke-width':6,'pointer-events':'none'},layer);
  for(const t of active?[active]:get('treeNames').checked?ordered:ordered.filter(t=>focus.includes(t.label)).sort((a,b)=>focus.indexOf(a.label)-focus.indexOf(b.label))){
   if(!active&&occupied.length>=12)break;
   const name=t.label+' '+short(t),width=65+short(t).length*20;
   const x=Math.min(w-width/2-2,Math.max(width/2+2,t.x)),y=t.label==='T002'?t.y-70:t.y<55?t.y+44:t.y-40;
   if(!active&&occupied.some(o=>Math.abs(o.x-x)<(o.width+width)/2+6&&Math.abs(o.y-y)<46))continue;
   occupied.push({x,y,width});
   const g=svg('g',{style:'cursor:pointer'},layer);
   svg('path',{d:'M'+t.x+' '+t.y+'L'+x+' '+y,stroke:'#fff6bc','stroke-width':2},g);
   svg('rect',{x:x-width/2,y:y-16,width,height:32,rx:9,fill:'#103e32',stroke:'#d1e8a8'},g);
   svg('text',{x,y:y+7,style:'font-size:19px;fill:white;stroke:none'},g,name);
   g.setAttribute('data-drag',t.id);g.style.touchAction='none';g.style.cursor='grab';
  }
 }
 for(const id of ['frame','showTrees','treeNames','pick'])get(id).addEventListener('change',()=>{if(id==='pick'||(id==='treeNames'&&get(id).checked))get('showTrees').checked=true;render();});
 render();
 return {
  hasDraft:()=>controls.length>0,
  read:()=>({image:'campus-aerial-20261214',anchors:controls.map(({id,x,y})=>({id,x,y})),frame:get('frame').selectedIndex,alpha:+get('alpha').value,names:get('names').checked,showTrees:get('showTrees').checked,treeNames:get('treeNames').checked}),
  restore(v){
   const next=validateView(v,valid);
   picker.value='';get('frame').selectedIndex=v.frame;get('alpha').value=v.alpha;
   for(const id of ['names','showTrees','treeNames'])get(id).checked=v[id];
   get('frame').dispatchEvent(new Event('change'));
   get('alpha').dispatchEvent(new Event('input'));
   commit(next);
  }
 };
}
export const editorReady=init();
