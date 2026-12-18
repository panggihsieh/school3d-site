import {mountTreeLockMenu} from './tree-lock-menu.js?v=1';
import {matchTrees,setupGrid} from './aerial-grid.js?v=full-campus-1';
import {campusBase,setupBasemap} from './atlas-map.js?v=full-campus-1';
import {findTrees,voiceSearch,searchInventory} from './atlas-search.js?v=2';
import {campusFrame,photoAnchor,anchorPhoto,projectAtlasPoint,originalAtlasPoint} from './atlas-frame.js?v=full-campus-1';
import {color,group,family,palette,slots} from './atlas-labels.js?v=full-campus-1';
import {validAnchor,validateView,validateTreeLocks,createTreeLocks} from './atlas-view.js?v=full-campus-1';
import {loadPlants} from './tree-source.js?v=fast-atlas-1';
import {carbonReferences,carbonFit} from './carbon-registration.js';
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
 if(location.hash.startsWith('#find=')){
  const {showLesson}=await import('./atlas-lesson.js?v=full-campus-1');
  return showLesson(await loadPlants(),drawLabels,svg);
 }
 // Only the authenticated editor needs the current published offsets.
 const [{plants,live},,pub]=await Promise.all([
  loadPlants(),
  import('./layer-data.js?v=fast-map-1'),
  import('./layer-feed.js?v=4').then(({readPublication})=>readPublication())
 ]);
 if(!live)throw Error('無法核對最新清冊');
 let controls=[];
 try{controls=JSON.parse(localStorage.getItem('danan-aerial-20261214-anchors-v1')||'[]').flatMap(a=>{
  const p=plants.find(t=>t.id===a.id);
  return p&&Number.isFinite(a.x)&&Number.isFinite(a.y)?[{...p,x:a.x,y:a.y}]:[];
 });}catch{}
 const lockKey='danan-aerial-20261214-tree-locks-v1';
 let treeLocks=new Map(),lockDraft=false;
 try{const raw=localStorage.getItem(lockKey);lockDraft=raw!==null;treeLocks=new Map(validateTreeLocks(JSON.parse(raw||'[]'),plants).map(p=>[p.id,p]));}catch{}
 const map=layer.ownerSVGElement,scene=get('scene'),undo=[],key='danan-aerial-20261214-anchors-v1';
 const focus=['T058','T001','T002','T030','T056'];
 let drag=null,fit,rows=[],notice='';
 const buttons=[];
 for(const label of focus){
  const t=plants.find(p=>p.label===label);if(!t)continue;
  const b=document.createElement('button');
  b.textContent=label+' '+({T058:'最大桃花心木',T001:'校門芒果樹',T002:'校門榕樹候選'}[label]||short(t));b.dataset.id=t.id;
  b.onclick=()=>{picker.value=t.id;get('showTrees').checked=true;notice='';render();};
  get('quick').append(b);buttons.push(b);
 }
 function store(){
  try{localStorage.setItem(key,JSON.stringify(controls.map(({id,x,y})=>({id,x,y}))));localStorage.setItem(lockKey,JSON.stringify([...treeLocks.values()]));lockDraft=true;}
  catch{notice='暫時無法保存，僅本頁有效';}
 }
 function commit(next){
  undo.push(controls);controls=next;notice='';store();render();
 }
 get('undo').onclick=()=>{if(undo.length){controls=undo.pop();notice='';store();render();}};
 get('release').onclick=()=>{if(!locked&&!treeLocks.has(picker.value))commit(controls.filter(p=>p.id!==picker.value));};
 function point(e){
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(scene.getScreenCTM().inverse());
  return photoAnchor([p.x,p.y]);
 }
 function position(tree){
  const row=rows.find(t=>t.id===tree.id);
  return row?.anchor??(row?photoAnchor(row.xy):null);
 }
 let lastTap=null;
 function toggleName(id){
  lastTap=null;
  if(selected.has(id))selected.delete(id);else selected.add(id);
 }
 map.addEventListener('pointerdown',e=>{
  if(e.defaultPrevented)return;
  const id=e.target.closest('[data-drag]')?.dataset.drag;
  if(!id||drag||e.button!==0)return;
  const t=plants.find(p=>p.id===id),others=controls.filter(p=>p.id!==id);
  const duplicate=others.some(p=>p.latitude===t.latitude&&p.longitude===t.longitude);
  const p=point(e),start=position(t);
  if(!start)return;
  drag={duplicate,pointer:e.pointerId,t,others,old:controls,dx:start.x-p.x,dy:start.y-p.y,x:e.clientX,y:e.clientY};
  notice='';map.setPointerCapture(e.pointerId);picker.value=id;
 });
 map.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
  const p=point(e),x=p.x+drag.dx,y=p.y+drag.dy;
  drag.moved=true;
  if(locked||treeLocks.has(drag.t.id)||drag.duplicate){drag.invalid=true;return;}
  drag.invalid=!validAnchor({x,y},get('frame').selectedIndex)||drag.others.some(a=>Math.hypot(x-a.x,y-a.y)<3);
  if(drag.invalid){get('status').textContent='請移回圖內並避開其他基準樹';return;}
  controls=[...drag.others,{...drag.t,x,y}];render();
 });
 function end(cancel){
  if(!drag)return;
  const d=drag,next=controls;drag=null;controls=d.old;
  if(map.hasPointerCapture(d.pointer))map.releasePointerCapture(d.pointer);
  if(cancel||d.moved)lastTap=null;
  else {
   const id=d.t.id,now=performance.now();
   if(lastTap?.id===id&&now-lastTap.time<=400){
    toggleName(id);
    if(!selected.has(id))picker.value='';
   }else lastTap={id,time:now};
  }
  if(d.moved&&d.duplicate)notice='已有相同 GPS 的基準樹，請先解除固定。';
  if(!cancel&&d.moved&&!d.invalid)commit(next);else render();
 }
 map.onpointerup=e=>{if(drag?.pointer===e.pointerId)end(false);};
 map.onpointercancel=map.onlostpointercapture=()=>end(true);
 window.addEventListener('keydown',e=>{if(e.key==='Escape')end(true);});
 const valid=plants.filter(t=>Number.isFinite(t.latitude)&&Number.isFinite(t.longitude));
 const expertButton=document.createElement('button');expertButton.textContent='請專家協助辨識';expertButton.type='button';picker.after(expertButton);expertButton.onclick=()=>{if(!picker.value){get('status').textContent='請先選取一株校樹';return;}location.assign('../expert.html?tree='+encodeURIComponent(picker.value));};
 for(const t of valid)picker.add(new Option(t.label+' '+t.species,t.id));
 const hits=new Set(),queryBox=get('map-query'),result=get('map-result');
 function locate(text,matched=findTrees(valid,text)){
  queryBox.value=text.trim();hits.clear();
  for(const t of matched)hits.add(t.id);
  if(hits.size){get('showTrees').checked=true;picker.value='';}
  render();
  if(!hits.size)result.textContent=queryBox.value?'找不到「'+queryBox.value+'」，請試試樹名或樹號。':'請說出樹名、科別或樹號。';
  else get(get('zoom-fit').hidden?'base-fit':'zoom-fit').click();
 }
 get('map-find').onclick=()=>locate(queryBox.value);
 get('map-clear').onclick=()=>locate('');
 queryBox.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)locate(queryBox.value);};
 queryBox.oninput=()=>{if(!queryBox.value)locate('');};
 const choices=get('voice-choices');
 voiceSearch(get('voice-tree'),result,(text,alternatives)=>{
  searchInventory(valid,alternatives,queryBox,choices,locate);
  if(choices.childElementCount)result.textContent='請選擇清冊中的樹名';
 });
 queryBox.addEventListener('input',()=>choices.replaceChildren());
 get('map-clear').addEventListener('click',()=>choices.replaceChildren());
 const selected=new Set();
 let locked=false;
 const lockButtons=new Map();
 function toggleTreeLock(id){
  if(locked)return;end(true);
  if(treeLocks.has(id))treeLocks.delete(id);
  else {const t=valid.find(t=>t.id===id);if(!t)return;
   const p=position(t);
   if(!validAnchor(p)){notice='此樹位置在圖外或無法換算，請先核對基準樹。';render();return;}
   treeLocks.set(id,{id,x:p.x,y:p.y});}
  notice='已更新逐株鎖定草稿；請按「儲存互動圖」保存至存檔。';store();render();
 }
 get('lock-tree').onclick=()=>toggleTreeLock(picker.value);
 get('lock-all-trees').onclick=()=>{
  end(true);
  const {locks,unplaced}=createTreeLocks(valid,position);
  treeLocks=new Map(locks.map(p=>[p.id,p]));locked=false;
  notice='全局：已鎖定 '+locks.length+' 株'+(unplaced.length?'；'+unplaced.length+' 株位置在圖外或無效，尚未鎖定':'')+'。請按「儲存互動圖」保存共用設定。';store();render();
 };
 get('unlock-all-trees').onclick=()=>{end(true);treeLocks.clear();locked=false;notice='全局：全部校樹已解鎖。請按「儲存互動圖」保存共用設定。';store();render();};
 const items=new Map(),list=get('tree-list'),search=get('find-tree'),familyFilter=get('find-family'),sections=new Map();
 const sorted=[...valid].sort((a,b)=>a.label.localeCompare(b.label,'en',{numeric:true}));
 const families=[...new Set(sorted.map(family))].sort((a,b)=>a.localeCompare(b,'zh-TW'));
 for(const name of families){
  const trees=sorted.filter(t=>family(t)===name),section=document.createElement('section'),heading=document.createElement('h3'),grid=document.createElement('div');
  section.className='tree-family';grid.className='tree-family-items';heading.textContent=name+' · '+trees.length+' 株';section.append(heading,grid);list.append(section);sections.set(name,{section,heading,grid,total:trees.length});familyFilter.add(new Option(name+'（'+trees.length+' 株）',name));
 }
 for(const t of sorted){
  const button=document.createElement('button');
  button.textContent=t.label+' '+t.species+' · '+family(t);
  button.style.setProperty('--species',color(t));
  button.onclick=()=>{
   toggleName(t.id);
   get('showTrees').checked=true;picker.value='';render();
  };
  const entry=document.createElement('div');entry.className='tree-entry';entry.dataset.treeId=t.id;const lock=document.createElement('button');lock.type='button';lock.onclick=()=>toggleTreeLock(t.id);lockButtons.set(t.id,lock);entry.append(button,lock);
  button.dataset.species=t.species;button.dataset.family=family(t);sections.get(family(t)).grid.append(entry);items.set(t.id,button);
 }
 const lockMenu=mountTreeLockMenu({map,list,fallbackFocus:picker,getState:id=>{const t=valid.find(t=>t.id===id);return t?{name:t.label+' '+t.species,locked:treeLocks.has(id),disabled:locked}:null},onChange:id=>toggleTreeLock(id)});
 for(const [name,hex] of Object.entries(palette)){
  if(!valid.some(t=>group(t)===name))continue;
  const item=document.createElement('span');item.style.setProperty('--species',hex);
  item.textContent=name;get('legend').append(item);
 }
 const speciesFilter=get('find-species');
 function refreshSpecies(){
  const counts=new Map();
  for(const t of valid)if(!familyFilter.value||family(t)===familyFilter.value)counts.set(t.species,(counts.get(t.species)||0)+1);
  speciesFilter.replaceChildren(new Option('全部樹種',''));
  for(const [name,n] of [...counts].sort(([a],[b])=>a.localeCompare(b,'zh-TW')))speciesFilter.add(new Option(name+'（'+n+' 株）',name));
 }
 function filterList(){
  const query=search.value.trim().toLowerCase();let count=0;
  for(const b of items.values()){b.hidden=!!(speciesFilter.value&&b.dataset.species!==speciesFilter.value)||!!(familyFilter.value&&b.dataset.family!==familyFilter.value)||!b.textContent.toLowerCase().includes(query);b.parentElement.hidden=b.hidden;if(!b.hidden)count++;}
  for(const [name,{section,heading,grid,total}] of sections){const n=[...grid.children].filter(b=>!b.hidden).length;section.hidden=!n;heading.textContent=name+' · '+(n===total?total:n+' / '+total)+' 株';}
  const chosen=[...items].filter(([id,b])=>!b.hidden&&selected.has(id)).length;
  get('tree-results').textContent=count?'符合 '+count+' 株，已選 '+chosen+' 株':'沒有符合的校樹，請調整篩選。';
  const scope=search.value.trim()?'搜尋結果':speciesFilter.value||familyFilter.value||'全部校樹';
  get('select-trees').textContent='全選 · '+scope;
  get('clear-trees').textContent='取消選取 · '+scope;
  get('select-trees').disabled=!count||chosen===count;
  get('clear-trees').disabled=!chosen;
 }
 search.oninput=speciesFilter.onchange=filterList;
 familyFilter.onchange=()=>{refreshSpecies();filterList();};
 get('reset-filter').onclick=()=>{familyFilter.value='';search.value='';refreshSpecies();filterList();};
 refreshSpecies();filterList();
 for(const [id,on] of [['select-trees',true],['clear-trees',false]])get(id).onclick=()=>{
  for(const [key,b] of items)if(!b.hidden)on?selected.add(key):selected.delete(key);
  picker.value='';get('showTrees').checked=true;render();
 };
 get('lock-map').onclick=()=>{end(true);locked=!locked;render();};
 function updateLabels(){
  if(drag)return;
  get('lock-map').textContent=locked?'🔒 已鎖定 · 解鎖':'🔓 可拖曳 · 鎖定';
  get('lock-map').setAttribute('aria-pressed',locked);
  get('release').disabled||=locked||treeLocks.has(picker.value);
  const lockTree=get('lock-tree');lockTree.disabled=locked||!picker.value;lockTree.textContent=treeLocks.has(picker.value)?'🔒 解鎖此樹':'🔓 鎖定此樹';lockTree.setAttribute('aria-pressed',String(treeLocks.has(picker.value)));
  get('unlock-all-trees').disabled=!treeLocks.size&&!locked;
  get('tree-lock-count').textContent='逐株已鎖定 '+treeLocks.size+' / '+valid.length+' 株';
  for(const t of valid){const on=treeLocks.has(t.id),b=lockButtons.get(t.id);b.textContent=on?'🔒 解鎖':'🔓 鎖定';b.disabled=locked;b.setAttribute('aria-label',t.label+(on?'解鎖位置':'鎖定位置'));b.setAttribute('aria-pressed',String(on));b.title=on?'保留此樹圖片位置；點選解鎖':'鎖定目前圖片位置';}
  get('undo').disabled||=locked;
  if(locked)get('status').textContent='位置已鎖定，可選樹、縮放與列印';
  for(const [id,b] of items)b.setAttribute('aria-pressed',selected.has(id));
  filterList();
  get('selected-count').textContent='已保留 '+selected.size+' / '+valid.length+' 棵';
  get('treeNames').checked=selected.size===valid.length;
  get('treeNames').indeterminate=selected.size>0&&selected.size<valid.length;
  layer.classList.toggle('locked',locked);
 }
 function drawLabels(host,trees,frame,numbers,interactive){
  const positions=slots(trees,frame.width,frame.height,numbers,frame.top);
  for(const {t,x,y} of positions){
   svg('path',{d:'M'+t.x+' '+t.y+'L'+x+' '+y,stroke:'#fff','stroke-width':3,'pointer-events':'none'},host);
   svg('path',{d:'M'+t.x+' '+t.y+'L'+x+' '+y,stroke:'#123c32','stroke-width':1.3,'pointer-events':'none'},host);
  }
  for(const {t,x,y,font} of positions){
   const title=numbers?t.label:t.label+' '+short(t);
   const width=(numbers?2.7:3+short(t).length)*font+5;
   const g=svg('g',interactive?{'data-drag':t.id,style:'cursor:grab;touch-action:none'}:{},host);
   svg('rect',{x:x-width/2,y:y-font*.64,width,height:font*1.28,rx:5,fill:'#fffef6',stroke:color(t),'stroke-width':2},g);
   svg('text',{x,y:y+font*.35,style:'font-size:'+font+'px;fill:#12352e;stroke:none'},g,title);
  }
 }
 function preview(){
  const numbers=get('print-type').value==='index';
  const copy=map.cloneNode(true),host=copy.querySelector('#trees');
  const frame=campusFrame(get('frame').selectedIndex);
  copy.removeAttribute('style');
  copy.removeAttribute('id');
  copy.querySelector('#base-marker').remove();
  copy.querySelector('#imagery').removeAttribute('opacity');
  copy.querySelectorAll('[clip-path]').forEach(n=>n.setAttribute('clip-path','url(#paper-photo-clip)'));
  copy.querySelectorAll('[id]').forEach(n=>n.id='paper-'+n.id);
  copy.querySelectorAll('[fill^="url"]').forEach(n=>n.setAttribute('fill',n.getAttribute('fill').replace('url(#','url(#paper-')));
  host.replaceChildren();
  const index=get('paper-index');index.replaceChildren();
  const targets=sorted.filter(t=>selected.has(t.id));
  const shown=targets.map(t=>rows.find(r=>r.id===t.id)).filter(t=>t&&frame.inside(t));
  for(const t of shown){
   svg('circle',{cx:t.x,cy:t.y,r:6+18*Math.sqrt((t.sourceStockCO2e||0)/12565),fill:color(t),stroke:'white','stroke-width':2},host);
   if(numbers){
    const entry=document.createElement('div');entry.textContent=t.label+' '+t.species;
    entry.style.setProperty('--species',color(t));index.append(entry);
   }
  }
  drawLabels(host,shown,frame,numbers,false);
  get('paper-map').replaceChildren(copy);get('paper-legend').replaceChildren(...Array.from(get('legend').children,n=>n.cloneNode(true)));
  get('paper-info').textContent=(fit?'基準樹校準':'GPS 粗估，尚未校準')+' · '+shown.length+' 棵'+(targets.length!==shown.length?' · 圖外或無法定位 '+(targets.length-shown.length)+' 棵未列印':'');
  get('print-now').disabled=!shown.length;
  get('paper').hidden=false;
  get('workspace').hidden=true;
  window.scrollTo(0,0);
 }
 get('preview').onclick=()=>{
  if(!selected.size){get('selected-count').textContent='請先點選要列印的樹木';list.scrollIntoView({block:'center'});return;}
  preview();
 };
 get('print-now').onclick=()=>window.print();
 get('back-map').onclick=()=>{get('paper').hidden=true;get('workspace').hidden=false;get('map-pane').scrollIntoView({block:'end'});};
 get('treeNames').onchange=()=>{picker.value='';lastTap=null;selected.clear();if(get('treeNames').checked)valid.forEach(t=>selected.add(t.id));};

 const drawGrid=setupGrid(map,svg,drawTrees);
 const basemap=setupBasemap(map,drawGrid);
 const checkGPS=get('gps-check'),before=get('before-fit');
 const refs=carbonReferences(valid,window.CAMPUS_TREE_LAYER_DATA.trees,pub.settings.objectState);
 const revision=pub.revision?'全站第 '+pub.revision+' 版':'本機基準';
 before.onchange=()=>{if(before.checked)checkGPS.checked=true;render();};
 get('gps-toggle').onchange=get('gps-step').onchange=checkGPS.onchange=render;
 function render(){
  lockMenu.close();
  fit=carbonFit(refs,controls)??fitTrees(controls);
  for(const b of buttons)b.setAttribute('aria-pressed',picker.value===b.dataset.id);
  get('undo').disabled=!undo.length;
  get('release').disabled=!controls.some(p=>p.id===picker.value);
  get('status').textContent=notice||(fit?.sampleCount?'植物碳資訊 · '+revision+' · '+fit.sampleCount+' 組 GPS 校準，手動固定 '+controls.length+' 株':controls.length===0?'拖曳樹冠，放開即固定':controls.length===1?'已平移，請再拖另一棵較遠的樹':fit?'已依 '+controls.length+' 棵基準樹對位':'基準樹過近，請改選較遠的樹');
  updateLabels();
  basemap.update(get('frame').selectedIndex,controls,fit,valid.find(t=>t.id===picker.value));
 }
 function drawTrees(grid){
  layer.replaceChildren();
  const mode=get('frame').selectedIndex;
  rows=matchTrees(grid,mode,valid,controls,treeLocks,refs);
  const frame=campusFrame(mode),{inside}=frame;
  const visible=rows.filter(inside);
  const matches=visible.filter(t=>hits.has(t.id));
  if(hits.size)result.textContent=[...new Set(valid.filter(t=>hits.has(t.id)).map(t=>t.species))].slice(0,3).join('、')+' · 找到 '+hits.size+' 株，圖內 '+matches.length+' 株'+(matches.length<hits.size?'，部分在圖外，請切換原始方向。':'');
  const chosen=valid.find(t=>t.id===picker.value);
  const row=rows.find(t=>t.id===picker.value);
  const active=visible.find(t=>t.id===picker.value);
  const matched=rows.filter(t=>t.gps);
  const inGrid=matched.filter(t=>inside(t.gps));
  const fixed=rows.filter(t=>t.placement!=='gps');
  const show=get('showTrees').checked;
  checkGPS.disabled=!show||!matched.length;
  const checking=checkGPS.checked&&!checkGPS.disabled;
  get('gps-key').hidden=!checking;before.disabled=!checking;
  const status=get('tree-match');
  if(!show){get("outside-trees").hidden=true;summary.textContent=status.textContent='⑤ 校樹位置已隱藏';return;}
  const source={carbon:'植物碳資訊基準',gps:'依③格線定位',anchor:'手動固定的基準樹',locked:'🔒 已鎖定圖片位置'};
  const shared=chosen?valid.filter(t=>t.id!==chosen.id&&t.longitude===chosen.longitude&&t.latitude===chosen.latitude):[];
  const overlap=shared.length?' · 與 '+shared.map(t=>t.label).join('、')+' 共用 GPS':'';
  summary.textContent=chosen?chosen.label+' '+chosen.species+' · '+amount(chosen)+' · '+chosen.latitude+', '+chosen.longitude+(!row?'（無法定位）':!active?'（圖外，請切換原始方向）':''):
   (fit?.sampleCount?'植物碳資訊校準':fit?'依 '+controls.length+' 棵基準樹校準':'GPS 粗估 · 尚未校準')+' ｜ 圖內 '+visible.length+' / '+valid.length+' 棵';
  const report=['⑤ 碳圖 '+refs.size+' 株 · ③ GPS 換算 '+matched.length+' / '+valid.length+' 株','圖內 '+visible.length+' 株'];
  if(matched.length>inGrid.length)report.push((matched.length-inGrid.length)+' 株 GPS 在圖外');
  const preserved=fixed.filter(t=>t.placement!=='carbon').length;
  if(preserved)report.push('保留 '+preserved+' 株鎖定或手動固定位置');
  if(visible.length<rows.length)report.push('樹位圖外 '+(rows.length-visible.length)+' 株');
  get('outside-trees').hidden=visible.length===rows.length;
  get('outside-list').textContent=rows.filter(t=>!inside(t)).map(t=>t.label).join('、');
  if(checking){
   const old=campusBase(mode,controls,fitTrees(controls));
   const errors=[],initial=[];
   for(const t of matched){
    const ref=refs.get(t.id);
    if(!ref)continue;
    const [x,y]=anchorPhoto(ref);
    t.reference=projectAtlasPoint(x,y,mode);
    t.previous=old?.pixel(t.longitude,t.latitude);
    const delta=p=>{const [u,v]=originalAtlasPoint(p,mode);return Math.hypot(x-u,y-v);};
    if(!chosen||chosen.id===t.id){
     errors.push(delta(t.gps));
     if(t.previous)initial.push(delta(t.previous));
    }
   }
   const mean=a=>(a.reduce((sum,v)=>sum+v,0)/a.length).toFixed(2);
   if(errors.length)report.push((chosen?'所選樹':'平均')+'碳圖與 GPS 偏差 '+(initial.length?mean(initial)+' → ':'')+mean(errors)+' px');
  }
  if(!grid)report.push('座標無法換算，請核對基準樹');
  if(chosen)report.push(chosen.label+' '+(row?source[row.placement]:'無法定位')+overlap+(row?.gps&&!inside(row.gps)?'（GPS 在圖外）':''));
  status.textContent=report.join(' · ');
  if(checking){
   const guides=svg('g',{'pointer-events':'none'},layer);
   for(const t of fixed){
    if(!t.gps||!inside(t.gps)||!inside(t)||Math.hypot(t.x-t.gps.x,t.y-t.gps.y)<1)continue;
    const d='M'+t.x+' '+t.y+'L'+t.gps.x+' '+t.gps.y;
    svg('path',{d,stroke:'#173c32','stroke-width':4},guides);
    svg('path',{d,stroke:'#fff','stroke-width':2.5,'stroke-dasharray':'6 4'},guides);
   }
  }
  const ordered=visible.sort((a,b)=>(b.sourceStockCO2e||0)-(a.sourceStockCO2e||0));
  const priority=t=>t===active?3:controls.some(p=>p.id===t.id)?2:focus.includes(t.label)?1:0;
  for(const t of [...ordered].sort((a,b)=>priority(a)-priority(b))){
   const v=t.sourceStockCO2e,missing=!Number.isFinite(v);
   const r=missing?8:6+18*Math.sqrt(v/12565);
   const g=svg('g',{transform:'translate('+t.x+' '+t.y+')',opacity:hits.size?(hits.has(t.id)?1:.22):active&&active.id!==t.id ? .42 : 1,'data-drag':t.id,style:'cursor:'+(treeLocks.has(t.id)?'default':'grab')+';touch-action:none'},layer);
   g.setAttribute('aria-label',t.label+' '+t.species+' · '+family(t)+' · '+amount(t)+' · '+source[t.placement]);
   svg('circle',{r:r+1,cy:2,fill:'#12372e',opacity:.7},g);
   svg('circle',{r,fill:color(t),stroke:'#fffddd','stroke-width':1.8},g);
   svg('circle',{cx:-r*.24,cy:-r*.28,r:r*.52,fill:'white',opacity:.22},g);
   svg('circle',{r:1.8,fill:'#143b27'},g);
   if(treeLocks.has(t.id))svg('text',{x:r+6,y:-r,style:'font-size:16px;stroke:none','pointer-events':'none'},g,'🔒');
   if(priority(t))svg('circle',{r:r+3,fill:'transparent',stroke:controls.some(p=>p.id===t.id)?'#ff8034':'#ffdf49','stroke-width':4},g);
  }
  if(active)svg('circle',{cx:active.x,cy:active.y,r:29,fill:'none',stroke:'#ffba26','stroke-width':6,'pointer-events':'none'},layer);
  for(const t of matches){
   const r=12+18*Math.sqrt((t.sourceStockCO2e||0)/12565);
   for(const [stroke,width] of [['#fff',8],['#d00050',4]])svg('circle',{cx:t.x,cy:t.y,r,fill:'none',stroke,'stroke-width':width,'pointer-events':'none'},layer);
  }
  if(checking){
   const crosses=svg('g',{'pointer-events':'none','stroke-linecap':'round'},layer);
   for(const t of matched){
    if(t.reference&&inside(t.reference)&&t.placement!=='carbon'){
     svg('circle',{cx:t.reference.x,cy:t.reference.y,r:8,stroke:'#9925dc','stroke-width':3,fill:'none'},crosses);
    }
    if(before.checked&&t.previous&&inside(t.previous)){
     const {x,y}=t.previous;
     if(inside(t.gps))svg('line',{x1:x,y1:y,x2:t.gps.x,y2:t.gps.y,stroke:'#ff8314','stroke-dasharray':'3 4'},crosses);
     svg('path',{transform:'translate('+x+' '+y+')',d:'M0 -6L6 0 0 6 -6 0Z',fill:'#ff8314',stroke:'#462500'},crosses);
    }
   }
   for(const t of inGrid){
    const {x,y}=t.gps;
    const g=svg('g',{'data-gps':t.id,transform:'translate('+x+' '+y+')',opacity:chosen&&t.id!==chosen.id ? .45 : 1},crosses);
    const d='M-6 0H6M0 -6V6';
    svg('path',{d,stroke:'#082d39','stroke-width':5},g);
    svg('path',{d,stroke:'#92ffff','stroke-width':2.5},g);
   }
  }
  drawLabels(layer,hits.size?matches:ordered.filter(t=>t===active||selected.has(t.id)),frame,false,true);
 }
 for(const id of ['frame','showTrees','treeNames','pick'])get(id).addEventListener('change',()=>{if(id==='pick'||(id==='treeNames'&&get(id).checked))get('showTrees').checked=true;render();});
 render();
 return {
  lesson(){
   const points=rows.filter(t=>selected.has(t.id)).map(t=>[t.id,...t.xy.map(Math.round)]);
   return {points,frame:get('frame').selectedIndex,alpha:+get('alpha').value,names:get('names').checked};
  },
  inventory:()=>plants,
  hasDraft:()=>controls.length>0||lockDraft,
  read:()=>({image:'campus-aerial-20261214',anchors:controls.map(({id,x,y})=>({id,x,y})),frame:get('frame').selectedIndex,alpha:+get('alpha').value,names:get('names').checked,showTrees:get('showTrees').checked,treeNames:get('treeNames').checked,selected:[...selected],locked,treeLocks:[...treeLocks.values()]}),
  restore(v){
   const next=validateView(v,valid);
   const nextLocks=validateTreeLocks(v.treeLocks,valid);
   locked=v.locked===true;treeLocks=new Map(nextLocks.map(p=>[p.id,p]));
   selected.clear();
   for(const t of valid)if(v.selected?v.selected.includes(t.id):v.treeNames)selected.add(t.id);
   picker.value='';get('frame').selectedIndex=v.frame;get('alpha').value=v.alpha;
   for(const id of ['names','showTrees','treeNames'])get(id).checked=v[id];
   get('frame').dispatchEvent(new Event('change'));
   get('alpha').dispatchEvent(new Event('input'));
   commit(next);
  }
 };
}
export const editorReady=init();
