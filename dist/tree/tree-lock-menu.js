export function mountTreeLockMenu({map,list,getState,onChange,fallbackFocus}){
 const menu=document.createElement('div');menu.className='tree-lock-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label','校樹位置鎖定');menu.hidden=true;
 const title=document.createElement('p'),note=document.createElement('small');title.className='tree-lock-menu-title';
 const actions=[['Lock · 鎖定位置',true],['Unlock · 解鎖位置',false]].map(([text,value])=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=text;menu.append(b);return {b,value}});
 menu.prepend(title);menu.append(note);document.body.append(menu);let id,opener;
 function close(restore=false){if(menu.hidden)return;menu.hidden=true;if(restore)(opener?.isConnected?opener:fallbackFocus)?.focus({preventScroll:true});}
 function show(event,target,treeId){const state=getState(treeId);if(!state)return;event.preventDefault();id=treeId;opener=event.target.closest('button')||fallbackFocus;
  title.textContent=state.name+(state.locked?' · 已鎖定':' · 未鎖定');note.textContent=state.disabled?'整張地圖已鎖定，請先解鎖地圖。':'變更後請儲存互動圖。';
  for(const {b,value}of actions)b.disabled=state.disabled||state.locked===value;
  menu.hidden=false;menu.style.left='0px';menu.style.top='0px';const r=target.getBoundingClientRect();
  const x=event.clientX||r.left,y=event.clientY||r.bottom;
  menu.style.left=Math.max(8,Math.min(x,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=Math.max(8,Math.min(y,innerHeight-menu.offsetHeight-8))+'px';
  const first=actions.find(a=>!a.b.disabled)?.b;if(first)first.focus({preventScroll:true});else{menu.tabIndex=-1;menu.focus()}
 }
 map.addEventListener('contextmenu',event=>{const target=event.target.closest('[data-drag]');if(target)show(event,target,target.dataset.drag)});
 list.addEventListener('contextmenu',event=>{const target=event.target.closest('[data-tree-id]');if(target)show(event,target,target.dataset.treeId)});
 list.addEventListener('keydown',event=>{if(event.key!=='ContextMenu'&&!(event.shiftKey&&event.key==='F10'))return;const target=event.target.closest('[data-tree-id]');if(target)show(event,target,target.dataset.treeId)});
 for(const {b,value}of actions)b.onclick=()=>{const state=getState(id),targetId=id;close(true);if(state&&!state.disabled&&state.locked!==value)onChange(targetId,value)};
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true)}else if(event.key==='Tab')close(true);else if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();const enabled=actions.filter(a=>!a.b.disabled).map(a=>a.b);if(!enabled.length)return;const i=enabled.indexOf(document.activeElement),next=event.key==='Home'?0:event.key==='End'?enabled.length-1:(i+(event.key==='ArrowUp'?-1:1)+enabled.length)%enabled.length;enabled[next].focus()}});
 document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target))close()});document.addEventListener('scroll',()=>close(),true);window.addEventListener('resize',()=>close());window.addEventListener('blur',()=>close());return {close};
}
