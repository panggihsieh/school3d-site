export const palette={'柏科':'#087e58','豆科':'#cd5909','桑科':'#933ab0','樟科':'#b92e50','楝科':'#e5a100','漆樹科':'#1467c6','葉下珠科':'#784834','其他科':'#555d72'};
export const family=t=>t.family?.split(/[（(]/)[0].trim()||'科別待補';
export const group=t=>Object.hasOwn(palette,family(t))?family(t):'其他科';
export const color=t=>palette[group(t)];
export function slots(trees,w,h,numbers){
 const max=Math.max(1,...trees.map(t=>t.species.split('/')[0].length));
 const width=numbers?54:60+max*17;
 const cols=Math.max(1,Math.floor(w/width)),rows=Math.max(Math.ceil(trees.length/cols),Math.floor(h/30));
 const dx=w/cols,dy=h/rows;
 const free=Array.from({length:cols*rows},(_,i)=>({x:(i%cols+.5)*dx,y:(Math.floor(i/cols)+.5)*dy}));
 return trees.map(t=>{
  let best=Infinity,index=0;
  free.forEach(({x,y},i)=>{
   const d=Math.hypot(x-t.x,y-t.y);
   const cost=d<dy*.5?d+dy:d;
   if(cost<best){best=cost;index=i;}
  });
  return {...free.splice(index,1)[0],t,font:Math.min(numbers?16:17,dy*.69)};
 });
}
