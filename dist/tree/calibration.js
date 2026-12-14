const key='danan-aerial-20261214-anchors-v1';
const valid=p=>Number.isFinite(p?.latitude)&&Number.isFinite(p.longitude);
export function fitTrees(points){
 if(points.length<2)return null;
 const {latitude,longitude}=points[0];
 const xy=p=>[(p.longitude-longitude)*111320*Math.cos(latitude*Math.PI/180),(latitude-p.latitude)*111320];
 const mean=f=>points.reduce((s,p)=>s+f(p),0)/points.length;
 const u=mean(p=>xy(p)[0]),v=mean(p=>xy(p)[1]),x=mean(p=>p.x),y=mean(p=>p.y);
 let a=0,b=0,d=0;
 for(const p of points){
  const [i,j]=xy(p),h=i-u,k=j-v;
  a+=h*(p.x-x)+k*(p.y-y);b+=h*(p.y-y)-k*(p.x-x);d+=h*h+k*k;
 }
 if(d<12.5||Math.hypot(a,b)<1e-8)return null;
 a/=d;b/=d;
 const project=p=>{
  if(!valid(p))return null;
  const [i,j]=xy(p);
  return [x+a*(i-u)-b*(j-v),y+b*(i-u)+a*(j-v)];
 };
 const error=p=>{const [i,j]=project(p);return Math.hypot(i-p.x,j-p.y)/Math.hypot(a,b);};
 return {project,error};
}

let anchors=[],selected='',placing=false,warning='';
try{const data=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(data))anchors=data.filter(p=>typeof p?.id==='string'&&Number.isFinite(p.x)&&Number.isFinite(p.y));}catch{}
export function calibration(plants,esc){
 const trees=plants.filter(valid);
 const points=anchors.map(p=>{const t=trees.find(t=>t.id===p.id);return t&&{...t,x:p.x,y:p.y};}).filter(Boolean);
 const fit=fitTrees(points);
 const inside=([x,y])=>x>=0&&x<=600&&y>=12&&y<=497;
 const position=p=>{
  const q=points.find(t=>t.id===p?.id);
  if(q)return [q.x,q.y];
  const z=fit?.project(p);return z&&inside(z)?z:null;
 };
 const count=trees.filter(position).length;
 const controls=`<div class="map-controls">
 <strong>GPS 校準 · ${points.length} 棵基準樹</strong>
 <span>${fit?'圖內 '+count+' / '+trees.length+' 棵（含基準樹）':points.length>1?'無法對位，請檢查基準樹間距及落點':'先選兩棵相距較遠的樹'}</span>
 <label>基準樹 <select id="anchor-tree"><option value="">請選樹號</option>${trees.map(t=>`<option value="${esc(t.id)}" ${selected===t.id?'selected':''}>${esc(t.label+' '+t.species)}</option>`).join('')}</select></label>
 <button id="place-anchor" class="primary"></button>
 <button id="export-anchors" ${points.length?'':'disabled'}>下載校準資料</button>
 <div class="hint">選樹後按「指定位置」，再點空拍照上的樹幹位置。重新指定同一棵可移動它。建議分散選 3～5 棵。白圈為手動位置，其他點依 GPS 等比例旋轉、縮放及平移。T108／109、T120／121 各共用座標，請各選一棵。僅存此瀏覽器。</div>
 ${points.map(p=>`<button data-edit-anchor="${esc(p.id)}">${esc(p.label)}${fit&&points.length>2?' 偏差 '+fit.error(p).toFixed(1)+' m':''}</button><button data-remove-anchor="${esc(p.id)}">移除 ${esc(p.label)}</button>`).join('')}
 <div role="status" id="anchor-status">${esc(warning)}</div></div>`;
 const rings=points.map(p=>`<g pointer-events="none"><circle cx="${p.x}" cy="${p.y}" r="6" fill="none" stroke="white" stroke-width="2"/><text x="${p.x}" y="${p.y-9}" text-anchor="middle" font-size="11" stroke="#123" stroke-width="3" paint-order="stroke" fill="white">${esc(p.label)}</text></g>`).join('');
 function mount(refresh){
  const el=id=>document.getElementById(id);
  const svg=el('tree-atlas'),select=el('anchor-tree'),button=el('place-anchor');
  function update(){
   button.disabled=!selected;
   button.textContent=placing?'取消指定': '指定位置';
   svg.style.cursor=placing?'crosshair':'';
   el('anchor-status').textContent=placing?'請點圖指定 '+select.selectedOptions[0].textContent:warning;
  }
  function save(next){
   anchors=next;placing=false;warning='';
   try{localStorage.setItem(key,JSON.stringify(next));}catch{warning='瀏覽器無法保存，請下載校準資料。';}
   refresh();
  }
  select.onchange=()=>{selected=select.value;placing=false;update();};
  button.onclick=()=>{placing=!placing;update();};
  document.querySelectorAll('[data-edit-anchor]').forEach(b=>b.onclick=()=>{select.value=selected=b.dataset.editAnchor;placing=true;update();});
  document.querySelectorAll('[data-remove-anchor]').forEach(b=>b.onclick=()=>save(anchors.filter(p=>p.id!==b.dataset.removeAnchor)));
  svg.addEventListener('click',e=>{
   if(!placing||!selected)return;
   e.stopPropagation();
   const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   if(!inside([x,y]))return;
   const tree=trees.find(p=>p.id===selected);
   const duplicate=points.find(p=>p.id!==selected&&p.latitude===tree.latitude&&p.longitude===tree.longitude);
   if(duplicate){el('anchor-status').textContent='GPS 與 '+duplicate.label+' 相同，請改選其他樹。';return;}
   if(points.some(p=>p.id!==selected&&Math.hypot(x-p.x,y-p.y)<3)){el('anchor-status').textContent='落點太近，請選相距更遠的樹。';return;}
   save([...anchors.filter(p=>p.id!==selected),{id:selected,x,y}]);
  },true);
  el('export-anchors').onclick=()=>{
   const a=document.createElement('a');
   a.download='campus-calibration.json';
   a.href=URL.createObjectURL(new Blob([JSON.stringify({image:'campus-aerial-20261214.jpg',imageBox:[0,12,600,485],anchors,trees:trees.map(p=>({id:p.id,label:p.label,latitude:p.latitude,longitude:p.longitude,position:position(p)||null}))},null,2)],{type:'application/json'}));
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  update();
 }
 return {controls,rings,position,mount};
}
