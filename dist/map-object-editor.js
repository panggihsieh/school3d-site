import {validateObjects,objectLocked,objectOffset,lockObjects,setObjectLocks,moveObject,OBJECT_IDS} from './map-object-state.js?v=box-1';
import {mountTreeBox} from './tree-box-selection.js';
import {endpoint,isPreview,validatePublication,readPublication} from './tree/layer-feed.js?v=4';
import {openTreeCamera} from './tree-point-camera.js';
const KEY='danan-shared-map-objects-v1';
export function mountObjectEditor(stage,toolbar,{preview,getTree}){
 let latest=null,state=validateObjects(),user=null,editing=false,dirty=false,busy=false,base=null,view=null,drag=null,suppressClick=false;
 let restored=null;try{restored=JSON.parse(localStorage.getItem(KEY)||'null');if(restored){state=validateObjects(restored.state);base=restored.base;dirty=true;}}catch{restored=null;}
 const toggle=document.createElement('button');toggle.className='map-object-toggle';toggle.textContent='管理圖形與標示';toggle.hidden=true;toolbar.append(toggle);
 const boxHint=document.createElement('small');boxHint.className='tree-box-hint';boxHint.hidden=true;
 boxHint.textContent='在空白處按住左鍵拖曳，框選多株後一起 Lock／Unlock。按住 Shift 可從任意位置開始框選。';
 toolbar.append(boxHint);
 const tools=document.createElement('section');tools.className='map-object-tools';tools.hidden=true;
 tools.innerHTML='<strong>四主題共用定位</strong><p>右鍵或 Shift+F10 選擇 Lock／Unlock；解鎖後拖曳，方向鍵微調。校舍輪廓為示意，照片不會移動。</p><div><button data-action="lock">全局 Lock</button><button data-action="unlock">全局 Unlock</button><button data-action="save">儲存並同步全站</button><button data-action="reload">載入全站設定</button><button data-action="export">匯出草稿</button></div><label>選取圖形／標示 <select aria-label="選取圖形或標示"><option value="">請選取</option></select></label><div><button data-action="one-lock">Lock 選取項目</button><button data-action="one-unlock">Unlock 選取項目</button><button data-action="place">點圖移動選取項目</button></div><p role="status"></p>';
 (document.querySelector('main')||stage.parentElement).before(tools);
 const status=tools.querySelector('[role=status]'),select=tools.querySelector('select');let selected='',placing=false;
 const say=text=>status.textContent=text;
 const treeFor=id=>id.startsWith('tree:')&&OBJECT_IDS.has(id)?getTree(id.slice(5)):null;
 const takePhoto=document.createElement('button');
 takePhoto.dataset.action='camera';takePhoto.textContent='拍攝選取的校樹';takePhoto.hidden=true;
 tools.querySelector('[data-action=place]').after(takePhoto);
 const menu=document.createElement('div');menu.className='map-object-menu';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label','定位點操作');
 menu.innerHTML='<p></p><button role="menuitem" data-lock="true">Lock · 鎖定位置</button><button role="menuitem" data-lock="false">Unlock · 解鎖位置</button><button role="menuitem" data-camera hidden>拍照／選取照片</button><button role="menuitem" data-cancel hidden>取消框選</button>';
 document.body.append(menu);
 let opener=null,anchor=null,closeCamera=null,batch=[];
 const canBox=()=>user&&latest&&view&&!busy&&stage.dataset.topic==='carbon';
 const treeBox=mountTreeBox(stage,(e,nodes,start)=>{
  suppressClick=true;
  if(!canBox()||!nodes.length||nodes.some(n=>!n.isConnected||!treeFor(n.dataset.mapObject))){
   for(const node of nodes)node.classList.remove('tree-in-box');
   return;
  }
  batch=nodes;selected=select.value='';
  openMenu(nodes[0],e.clientX,e.clientY,start);
 });
 function close(focus=false){
  if(menu.hidden)return;
  menu.hidden=true;
  for(const node of batch)node.classList.remove('tree-in-box');
  batch=[];
  if(focus){
   const target=opener?.isConnected?opener:[...stage.querySelectorAll('[data-map-object]')].find(n=>n.dataset.mapObject===selected);
   target?.focus({preventScroll:true});
  }
  opener=anchor=null;
 }
 function photograph(){
  const tree=treeFor(selected);
  if(user&&tree&&!busy)closeCamera=openTreeCamera(tree,user);
 }
 function persist(){dirty=true;try{localStorage.setItem(KEY,JSON.stringify({base,state}));}catch{say('草稿無法保存到本機，請先匯出草稿。');}}
 const originalTabs=new WeakMap();
 const effective=()=>user&&editing?state:validateObjects(latest?.settings.objectState);
 function apply(){
  const shown=effective();
  boxHint.hidden=!user||!latest||!view||stage.dataset.topic!=='carbon';
  if(!canBox())treeBox.cancel();
  stage.classList.toggle('object-editing',!!user&&editing);
  // A filtered-out tree must not intercept a drag through empty space.
  const visibleTrees=editing&&stage.dataset.topic==='carbon'
   ?new Set([...stage.querySelectorAll('.photo-plants .tree-point')].map(node=>node.dataset.mapObject)):null;
  for(const hit of stage.querySelectorAll('[data-edit-hit]')){
   hit.hidden=!user||!editing||(visibleTrees!==null&&!visibleTrees.has(hit.dataset.mapObject));
  }
  const rect=stage.getBoundingClientRect();
  for(const node of stage.querySelectorAll('[data-map-object]')){
   if(!originalTabs.has(node))originalTabs.set(node,node.getAttribute('tabindex'));
   const id=node.dataset.mapObject,{dx,dy}=objectOffset(shown,id),locked=objectLocked(shown,id);
   node.style.translate=view?`${dx/view.width*rect.width}px ${dy/view.height*rect.height}px`:'';
   node.dataset.objectLocked=String(locked);node.classList.toggle('object-selected',id===selected);
   if(editing&&user){node.setAttribute('tabindex','0');if(!node.getAttribute('aria-label'))node.setAttribute('aria-label',node.dataset.objectName||id);}
   else{const original=originalTabs.get(node);if(original===null)node.removeAttribute('tabindex');else node.setAttribute('tabindex',original);}
  }
  const known=new Map([...stage.querySelectorAll('[data-map-object]')].map(n=>[n.dataset.mapObject,n.dataset.objectName||n.getAttribute('aria-label')||n.textContent||n.dataset.mapObject]));
  const existing=new Set([...select.options].map(o=>o.value));
  for(const [id,name] of known)if(!existing.has(id)){const o=document.createElement('option');o.value=id;o.textContent=name+' · '+id;select.append(o);}
  tools.querySelectorAll('button').forEach(b=>b.disabled=busy||!latest);
  takePhoto.hidden=!user||!treeFor(selected);
  takePhoto.disabled=busy;
  const target=[...stage.querySelectorAll('[data-map-object]')].find(n=>n.dataset.mapObject===selected&&n.getClientRects().length);
  for(const action of ['one-lock','one-unlock','place'])tools.querySelector(`[data-action="${action}"]`).disabled=busy||!latest||!selected||(action==='place'&&(!target||objectLocked(state,selected)));
  tools.querySelector('[data-action=save]').disabled=busy||!dirty||!latest||base!==latest.revision||isPreview();
  if(menu.hidden)return;
  if(!user||busy||!opener?.isConnected||
   (batch.length?(!canBox()||batch.some(n=>!n.getClientRects().length)):opener.dataset.mapObject!==selected))close();
  else updateMenu(opener);
 }
 function redraw(){const focused=document.activeElement?.dataset.mapObject;if(latest)preview({...latest.settings,objectState:effective()});apply();document.dispatchEvent(new CustomEvent('campus-object-state',{detail:{state:effective(),editing:!!user&&editing}}));apply();if(focused)[...stage.querySelectorAll('[data-map-object]')].find(n=>n.dataset.mapObject===focused)?.focus({preventScroll:true});}
 function change(next,message){state=validateObjects(next);persist();say(message+'；尚未同步，請按「儲存並同步全站」。');redraw();}
 function setLock(ids,value){
  if(!user||!latest||busy||!ids.length||ids.some(id=>!OBJECT_IDS.has(id)))return;
  editing=true;tools.hidden=false;placing=false;
  const count=ids.length>1?' '+ids.length+' 株校樹':'';
  change(setObjectLocks(state,ids,value),value?'已 Lock'+count:'已 Unlock'+count+'，可拖曳');
 }
 toggle.onclick=()=>{editing=!editing;tools.hidden=!editing;placing=false;redraw();if(editing)say(dirty?'有尚未同步的本機草稿。':'右鍵圖形或標示即可設定鎖定；可切換四個主題。');};
 select.onchange=()=>{selected=select.value;placing=false;apply();};
 tools.addEventListener('click',async e=>{
  const action=e.target.closest('[data-action]')?.dataset.action;if(!user||busy||!action)return;
  if(action==='camera')photograph();
  if(action==='lock'||action==='unlock')change(lockObjects(state,action==='lock'),action==='lock'?'已鎖定所有主題的圖形與標示':'已解鎖所有主題的圖形與標示');
  if(action==='one-lock'||action==='one-unlock')setLock([selected],action==='one-lock');
  if(action==='place'){placing=true;say('請點選空拍圖的新位置；按 Escape 取消。');}
  if(action==='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({base,state},null,2)],{type:'application/json'}));a.download='campus-map-layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
  if(action==='reload'&&latest){if(dirty&&!confirm('載入會取代未同步草稿，是否繼續？'))return;state=validateObjects(latest.settings.objectState);base=latest.revision;dirty=false;localStorage.removeItem(KEY);say('已載入全站第 '+base+' 版。');redraw();}
  if(action==='save'&&latest&&dirty&&base===latest.revision&&!isPreview()){
   busy=true;apply();say('正在儲存並核對全站設定…');
   try{
    const sent=structuredClone(state),settings={...latest.settings,objectState:sent};
    const token=await user.getIdToken();
    const response=await fetch(endpoint,{method:'POST',credentials:'omit',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({expectedRevision:base,settings}),signal:AbortSignal.timeout(20000)});
    const body=await response.json();if(!response.ok)throw Error(body.error||'儲存失敗');
    const posted=validatePublication(body),saved=await readPublication();
    if(saved.revision!==posted.revision)throw Error('全站版本已更新，請載入最新設定核對');
    if(saved.revision!==base+1||JSON.stringify(saved.settings.objectState)!==JSON.stringify(sent))throw Error('儲存結果不一致，請重新載入檢查');
    latest=saved;base=saved.revision;dirty=false;localStorage.removeItem(KEY);say('已同步全站第 '+base+' 版，其他頁面約 5 秒內更新。');redraw();
   }catch(error){say(error.message+'；本機草稿保留。');}finally{busy=false;apply();}
  }
 });
 const actions=()=>[...menu.querySelectorAll('button:not(:disabled):not([hidden])')];
 function updateMenu(node){
  const id=node.dataset.mapObject,tree=treeFor(id);
  const targets=batch.length?batch:[node];
  const locked=targets.filter(n=>objectLocked(state,n.dataset.mapObject)).length;
  const name=tree?tree.label+' · '+tree.species:node.dataset.objectName||id;
  menu.querySelector('p').textContent=batch.length?
   '已框選 '+batch.length+' 株 · '+locked+' 株已鎖定':
   name+(!latest?' · 等待定位設定':locked?' · 已鎖定':' · 已解鎖');
  for(const b of menu.querySelectorAll('[data-lock]'))b.disabled=!latest||locked===(b.dataset.lock==='true'?targets.length:0);
  menu.querySelector('[data-camera]').hidden=!!batch.length||!tree;
  menu.querySelector('[data-cancel]').hidden=!batch.length;
 }
 function openMenu(node,x,y,start){
  opener=node;anchor=node.getBoundingClientRect();
  updateMenu(node);menu.hidden=false;
  if(start){
   // Put the menu beyond the release corner, including reverse drags.
   x+=x<start.x?-menu.offsetWidth-8:8;
   y+=y<start.y?-menu.offsetHeight-8:8;
  }else{
   x=x||anchor.left;y=y||anchor.bottom;
  }
  menu.style.left=Math.max(8,Math.min(x,innerWidth-menu.offsetWidth-8))+'px';
  menu.style.top=Math.max(8,Math.min(y,innerHeight-menu.offsetHeight-8))+'px';
  actions()[0].focus({preventScroll:true});
  if(editing)apply();
 }
 function showMenu(e,node){
  if(!user||busy||!view||!node.isConnected)return;
  const id=node.dataset.mapObject,tree=treeFor(id);
  if(!OBJECT_IDS.has(id)||(!editing&&!tree)||(!latest&&!tree))return;
  e.preventDefault();
  close();treeBox.cancel();
  placing=false;selected=id;select.value=id;
  openMenu(node,e.clientX,e.clientY);
 }
 // Safari does not consistently emit contextmenu on a long press of a button.
 let hold=null,heldNode=null;
 function cancelHold(){clearTimeout(hold?.timer);hold=null;}
 document.addEventListener('pointerdown',e=>{
  cancelHold();heldNode=null;
  if(!user||!e.isPrimary||e.pointerType!=='touch')return;
  const node=e.target.closest('[data-map-object^="tree:"]');
  if(!node||!stage.contains(node))return;
  hold={id:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
   hold=null;
   if(!drag?.moved){showMenu(e,node);if(!menu.hidden)heldNode=node;}
  },550)};
 },true);
 stage.addEventListener('pointermove',e=>{
  if(hold&&e.pointerId===hold.id&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>7)cancelHold();
 },true);
 for(const event of ['pointerup','pointercancel'])document.addEventListener(event,cancelHold,true);
 stage.addEventListener('contextmenu',e=>{const n=e.target.closest('[data-map-object]');if(n)showMenu(e,n);});
 stage.addEventListener('keydown',e=>{
  const n=e.target.closest('[data-map-object]');if(!n)return;
  if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))return showMenu(e,n);
  if(!user||!editing||busy||!view||objectLocked(state,n.dataset.mapObject)||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();const id=n.dataset.mapObject,p=objectOffset(state,id),step=e.shiftKey?10:1;
  change(moveObject(state,id,p.dx+(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0),p.dy+(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0)),'已微調位置');
 });
 menu.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled||b.hidden||menu.hidden||!user)return;
  const point=opener,ids=batch.length?batch.map(n=>n.dataset.mapObject):[selected];
  const grouped=!!batch.length;
  close(!grouped);
  if(b.hasAttribute('data-cancel'))return;
  if(b.hasAttribute('data-camera'))photograph();
  else{
   setLock(ids,b.dataset.lock==='true');
   if(!grouped)point?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
 });
 menu.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();close(true);}
  if(e.key==='Tab')close();
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
   e.preventDefault();
   const buttons=actions(),index=buttons.indexOf(document.activeElement);
   const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:index+(e.key==='ArrowDown'?1:-1);
   buttons[(next+buttons.length)%buttons.length]?.focus({preventScroll:true});
  }
 });
 document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))close();},true);
 window.addEventListener('blur',()=>{treeBox.cancel();cancelHold();close();});
 window.addEventListener('resize',()=>{treeBox.cancel();close();apply();});
 document.addEventListener('scroll',()=>{
  treeBox.cancel();cancelHold();
  // A queued scroll event from keyboard focus may arrive after Shift+F10.
  const now=opener?.getBoundingClientRect();
  if(now&&(now.left!==anchor.left||now.top!==anchor.top))close();
 },true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){treeBox.cancel();close(true);placing=false;}});
 stage.addEventListener('pointerdown',e=>{
  suppressClick=false;
  const n=e.target.closest('[data-map-object]');
  if(!drag&&!placing&&e.button===0&&e.pointerType==='mouse'&&canBox()&&
    (e.shiftKey||!editing||!n||objectLocked(state,n.dataset.mapObject))){
   treeBox.start(e);return;
  }
  if(!user||!editing||busy||!view||!n||e.button!==0||placing)return;
  const id=n.dataset.mapObject;if(objectLocked(state,id))return;
  e.preventDefault();e.stopImmediatePropagation();selected=id;select.value=id;const r=stage.getBoundingClientRect();drag={id,node:n,x:e.clientX,y:e.clientY,...objectOffset(state,id),width:r.width,height:r.height,pointer:e.pointerId,moved:false,priorDirty:dirty};n.setPointerCapture(e.pointerId);apply();
 },true);
 stage.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;e.stopImmediatePropagation();if(heldNode===drag.node)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3)return;drag.moved=true;
  const dx=drag.dx+(e.clientX-drag.x)*view.width/drag.width,dy=drag.dy+(e.clientY-drag.y)*view.height/drag.height;
  try{state=moveObject(state,drag.id,dx,dy);dirty=true;apply();}catch{}
 },true);
 function finish(e,cancel=false){if(!drag||drag.pointer!==e.pointerId)return;e.stopImmediatePropagation();const old=drag;drag=null;if(old.node.hasPointerCapture(e.pointerId))old.node.releasePointerCapture(e.pointerId);if(!old.moved)return;if(cancel){state=moveObject(state,old.id,old.dx,old.dy);dirty=old.priorDirty;}else{persist();say('位置已存本機草稿，請儲存並同步全站。');suppressClick=true;}redraw();}
 stage.addEventListener('pointerup',e=>finish(e),true);stage.addEventListener('pointercancel',e=>finish(e,true),true);
 stage.addEventListener('click',e=>{
  if(heldNode?.contains(e.target)){heldNode=null;e.preventDefault();e.stopImmediatePropagation();return;}
  if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();return;}
  if(!placing||!user||!editing||!view)return;e.preventDefault();e.stopImmediatePropagation();
  const node=[...stage.querySelectorAll('[data-map-object]')].find(n=>n.dataset.mapObject===selected&&n.getClientRects().length);if(!node)return;
  const r=stage.getBoundingClientRect(),n=node.getBoundingClientRect(),p=objectOffset(state,selected);
  try{change(moveObject(state,selected,p.dx+(e.clientX-(n.left+n.width/2))*view.width/r.width,p.dy+(e.clientY-(n.top+n.height/2))*view.height/r.height),'已移動選取項目');placing=false;}catch(error){say(error.message);}
 },true);
 let queued=false;new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;apply();});}}).observe(stage,{childList:true,subtree:true});
 new ResizeObserver(apply).observe(stage);
 document.addEventListener('campus-object-request',()=>{document.dispatchEvent(new CustomEvent('campus-object-state',{detail:{state:effective(),editing:!!user&&editing}}));document.dispatchEvent(new CustomEvent('campus-photo-points',{detail:view}));});
 document.addEventListener('campus-layout-admin-change',e=>{
  if(user&&user.uid!==e.detail.user?.uid){
   treeBox.cancel();cancelHold();close();closeCamera?.();closeCamera=null;
   selected=select.value='';drag=null;placing=false;
  }
  user=e.detail.user;
  if(user&&new URLSearchParams(location.search).get('editMap')==='1'){editing=true;tools.hidden=false;}
  if(!user){editing=false;tools.hidden=true;placing=false;}
  toggle.hidden=!user;redraw();
 });
 document.dispatchEvent(new Event('campus-layout-admin-request'));
 return {frame(frame){
  treeBox.cancel();
  if(batch.length)close();
  view=frame?.view??null;if(!frame?.publication||frame.publication.provisional)return apply();
  const incoming=frame.publication;
  if(!latest||incoming.revision>latest.revision){latest=structuredClone(incoming);if(!dirty){state=validateObjects(incoming.settings.objectState);base=incoming.revision;}else if(base!==incoming.revision)say('全站已有更新；草稿保留，請先匯出，再載入全站設定。');if(dirty&&user&&editing){preview({...latest.settings,objectState:state});return;}}
  apply();document.dispatchEvent(new CustomEvent('campus-object-state',{detail:{state:effective(),editing:!!user&&editing}}));
 },get state(){return state;},get editing(){return !!user&&editing;},get authorized(){return !!user;}};
}
