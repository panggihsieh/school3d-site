import {objectOffset} from '../map-object-state.js';
import {mountLayerView} from './layer-view.js?v=field-aerial-1';
import {treePoint} from '../aerial-coordinates.js';
import {voiceSearch,searchInventory} from './atlas-search.js?v=2';
const el=id=>document.getElementById(id);
const pane=el('pane'),map=el('map'),query=el('query'),info=el('info'),choices=el('options'),matches=el('matches');
const pins=new Map();
let trees=[],zoom=1,pan=null;
// Fit the published crop below the controls, even when they wrap on a phone.
new ResizeObserver(([entry])=>{
 pane.style.setProperty('--controls-height',Math.ceil(entry.contentRect.height)+'px');
}).observe(el('controls'));
function resize(value){
 const cx=map.clientWidth<=pane.clientWidth ? .5 : (pane.scrollLeft+pane.clientWidth/2)/map.clientWidth;
 const cy=map.clientHeight<=pane.clientHeight ? .5 : (pane.scrollTop+pane.clientHeight/2)/map.clientHeight;
 zoom=Math.min(5,Math.max(1,value));
 pane.classList.toggle('zoomed',zoom>1);
 map.style.setProperty('--zoom',zoom);el('level').textContent=Math.round(zoom*100)+'%';
 pane.scrollLeft=cx*map.clientWidth-pane.clientWidth/2;
 pane.scrollTop=cy*map.clientHeight-pane.clientHeight/2;
}
el('plus').onclick=()=>resize(zoom+.5);
el('minus').onclick=()=>resize(zoom-.5);
el('fit').onclick=()=>resize(1);
el('wide').onclick=()=>resize(zoom*pane.clientWidth/map.getBoundingClientRect().width);
pane.onpointerdown=e=>{
 if(zoom===1||e.pointerType==='touch'||e.target.closest('button')||e.button!==0||e.target===pane)return;
 pan={id:e.pointerId,x:e.clientX+pane.scrollLeft,y:e.clientY+pane.scrollTop};
 pane.setPointerCapture(e.pointerId);
};
pane.onpointermove=e=>{if(pan?.id===e.pointerId){pane.scrollLeft=pan.x-e.clientX;pane.scrollTop=pan.y-e.clientY;}};
pane.onlostpointercapture=()=>pan=null;
function show(text,found){
 const ids=new Set(found.map(t=>t.id));
 for(const [id,pin] of pins){
  pin.classList.toggle('hit',ids.has(id));pin.style.opacity=ids.size&&!ids.has(id)?'.25':'1';
 }
 matches.replaceChildren();
 info.textContent=found.length?[...new Set(found.map(t=>t.species))].join('、')+' · '+found.length+' 株':text?'找不到符合的校樹':'共 '+trees.length+' 株，可搜尋樹名、科別或樹號。';
 for(const t of found){
  const b=document.createElement('button');b.textContent=t.label+' '+t.species;
  b.onclick=()=>lookup([t.label]);matches.append(b);
 }
 if(found.length===1){
  const t=found[0];info.textContent=t.label+' '+t.species+' · '+t.family+' · '+(t.sourceStockCO2e==null?'碳儲量待補':t.sourceStockCO2e+' kg CO₂e');
 }
}
function lookup(phrases){
 if(!trees.length)return;
 searchInventory(trees,phrases,query,choices,show);
 if(choices.childElementCount)info.textContent='請選擇清冊中的樹名';
}
el('find').onclick=()=>lookup([query.value]);
query.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)el('find').click();};
el('clear').onclick=()=>{lookup(['']);resize(1);};
mountLayerView(map,el('stations'),{controls:el('fit'),onLayout(frame){
 if(!frame){info.textContent='空拍圖尚未載入，請稍後再試。';return;}
 map.style.setProperty('--ratio',frame.view.width/frame.view.height);
 trees=frame.trees;
 el('dots').replaceChildren();pins.clear();
 for(const t of [...trees].sort((a,b)=>b.radius-a.radius)){
  const p=treePoint(t,frame.view,frame.publication.settings.objectState),b=document.createElement('button');
  b.className='pin';b.dataset.name=t.label+' '+t.species.split('/')[0];b.title=b.dataset.name;b.setAttribute('aria-label',b.title);
  b.classList.toggle('near-left',p.x<20);b.classList.toggle('near-right',p.x>80);b.classList.toggle('near-top',p.y<20);
  Object.assign(b.style,{left:p.x+'%',top:p.y+'%',background:t.displayColor,width:'clamp(9px,'+200*t.radius/frame.view.width+'cqw,48px)'});
  const label=objectOffset(frame.publication.settings.objectState,'label:'+t.id);b.style.setProperty('--label-x',label.dx/frame.view.width*100+'cqw');b.style.setProperty('--label-y',label.dy/frame.view.width*100+'cqw');
  b.onclick=()=>lookup([t.label]);el('dots').append(b);pins.set(t.id,b);
 }
 lookup([query.value]);
 voiceSearch(el('voice'),info,(_,phrases)=>lookup(phrases));
}});
