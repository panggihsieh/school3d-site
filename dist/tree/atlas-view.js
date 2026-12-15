export function validateTreeLocks(value,trees){
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>trees.length)throw Error('逐株鎖定資料不符');
 const ids=new Set();
 return value.map(p=>{
  if(!p||!trees.some(t=>t.id===p.id)||ids.has(p.id)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>600||p.y<12||p.y>497)throw Error('逐株鎖定位置不符');
  ids.add(p.id);return {id:p.id,x:p.x,y:p.y};
 });
}
export function validateView(v,trees){
 const bad=()=>{throw Error('校準檔與目前空拍圖或校樹清冊不符');};
 if(v?.image!=='campus-aerial-20261214'||!Array.isArray(v.anchors)||v.anchors.length>trees.length||
 ![0,1,2].includes(v.frame)||!Number.isFinite(v.alpha)||v.alpha<0||v.alpha>100||
 !['names','showTrees','treeNames'].every(k=>typeof v[k]==='boolean'))bad();
 if(v.selected!==undefined&&(!Array.isArray(v.selected)||v.selected.some(id=>!trees.some(t=>t.id===id))))bad();
 validateTreeLocks(v.treeLocks,trees);
 const ids=new Set(),gps=new Set();
 return v.anchors.map(a=>{
  const p=trees.find(t=>t.id===a?.id);
  if(!p||ids.has(p.id)||!Number.isFinite(a.x)||!Number.isFinite(a.y)||a.x<0||a.x>600||a.y<12||a.y>497)bad();
  const pair=p.latitude+','+p.longitude;
  if(gps.has(pair))bad();
  ids.add(p.id);gps.add(pair);
  return {...p,x:a.x,y:a.y};
 });
}

export function createTreeLocks(trees,position){
 const locks=[],unplaced=[];
 for(const t of trees){
  const p=position(t);
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>600||p.y<12||p.y>497)unplaced.push(t.id);
  else locks.push({id:t.id,x:p.x,y:p.y});
 }
 return {locks,unplaced};
}
