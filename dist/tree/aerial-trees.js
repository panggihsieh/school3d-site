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
 const fit=fitTrees(controls);
 function photo(t){
  const manual=controls.find(a=>a.id===t.id);
  if(manual||fit){
   const [x,y]=manual?[manual.x,manual.y]:fit.project(t);
   return [x*1460/600,(y-12)*1179/485];
  }
  // Approximate campus orientation from the front gate and roadside row.
  const east=(t.longitude-120.5545)*102000,north=(t.latitude-23.5583)*111320;
  return [862+5.95*(.8*east+.6*north),687+5.95*(.8*north-.6*east)];
 }
 const rows=plants.filter(t=>Number.isFinite(t.latitude)&&Number.isFinite(t.longitude)).map(t=>({...t,xy:photo(t)}));
 for(const t of rows)picker.add(new Option(t.label+' '+t.species,t.id));
 function render(){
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
  const pick=t=>{picker.value=t.id;render();};
  const ordered=visible.sort((a,b)=>(b.sourceStockCO2e||0)-(a.sourceStockCO2e||0));
  for(const t of ordered){
   const v=t.sourceStockCO2e,missing=!Number.isFinite(v);
   const r=missing?8:6+18*Math.sqrt(v/12565);
   const g=svg('g',{transform:'translate('+t.x+' '+t.y+')',opacity:active&&active.id!==t.id ? .42 : 1,style:'cursor:pointer'},layer);
   svg('title',{},g,t.label+' '+t.species+' · '+amount(t));
   svg('circle',{r:r+1,cy:2,fill:'#12372e',opacity:.7},g);
   svg('circle',{r,fill:missing?'#879399':v>=2000?'#006449':v>=500?'#25824a':'#69a432',stroke:'#fffddd','stroke-width':1.8},g);
   svg('circle',{cx:-r*.24,cy:-r*.28,r:r*.52,fill:missing?'#cdd5d9':'#bcec57',opacity:.65},g);
   svg('circle',{r:1.8,fill:'#143b27'},g);
   g.onclick=()=>pick(t);
  }
  if(active)svg('circle',{cx:active.x,cy:active.y,r:29,fill:'none',stroke:'#ffba26','stroke-width':6,'pointer-events':'none'},layer);
  for(const t of active?[active]:ordered){
   if(!active&&(!get('treeNames').checked||occupied.length>=12))break;
   const name=t.label+' '+short(t),width=65+short(t).length*20;
   const x=Math.min(w-width/2-2,Math.max(width/2+2,t.x)),y=t.y<55?t.y+44:t.y-40;
   if(!active&&occupied.some(o=>Math.abs(o.x-x)<(o.width+width)/2+6&&Math.abs(o.y-y)<46))continue;
   occupied.push({x,y,width});
   const g=svg('g',{style:'cursor:pointer'},layer);
   svg('path',{d:'M'+t.x+' '+t.y+'L'+x+' '+y,stroke:'#fff6bc','stroke-width':2},g);
   svg('rect',{x:x-width/2,y:y-16,width,height:32,rx:9,fill:'#103e32',stroke:'#d1e8a8'},g);
   svg('text',{x,y:y+7,style:'font-size:19px;fill:white;stroke:none'},g,name);
   g.onclick=()=>pick(t);
  }
 }
 for(const id of ['frame','showTrees','treeNames','pick'])get(id).addEventListener('change',()=>{if(id==='pick'||(id==='treeNames'&&get(id).checked))get('showTrees').checked=true;render();});
 render();
}
init().catch(()=>{summary.textContent='校樹資料載入失敗，請重新整理。';});

