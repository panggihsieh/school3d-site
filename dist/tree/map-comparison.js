const defaults={alpha:50,angle:-90,scale:70,x:0,y:0};
const state={...defaults};
const fields=[
 ['alpha','舊圖不透明度 α',0,100,'%'],
 ['angle','旋轉',-180,180,'°'],
 ['scale','縮放',30,160,'%'],
 ['x','水平',-300,300,''],
 ['y','垂直',-250,250,'']
];

export function comparisonControls(){
 return '<div class="map-controls" id="layers">'+fields.map(([key,title,min,max])=>
  `<label style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${title}<input type="range" data-layer="${key}" min="${min}" max="${max}" value="${state[key]}"><output></output></label>`
 ).join('')+'<button id="layers-reset">重設對位</button></div>';
}

export function mountComparison(){
 const layer=document.querySelector('#old-layer');
 const controls=document.querySelector('#layers');
 function render(){
  for(const [key,,, ,unit] of fields){
   const input=controls.querySelector('[data-layer="'+key+'"]');
   input.value=state[key];
   input.nextElementSibling.value=state[key]+unit;
  }
  layer.setAttribute('opacity',state.alpha/100);
  // Approximate track centres in the two image coordinate systems.
  layer.setAttribute('transform',`translate(${296+state.x} ${258+state.y}) rotate(${state.angle}) scale(${state.scale/100}) translate(-260 -157)`);
 }
 controls.oninput=e=>{
  if(!e.target.dataset.layer)return;
  state[e.target.dataset.layer]=Number(e.target.value);
  render();
 };
 controls.querySelector('button').onclick=()=>{Object.assign(state,defaults);render();};
 render();
}
