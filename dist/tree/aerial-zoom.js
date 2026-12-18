const pane=document.getElementById('map-pane');
const map=document.getElementById('aerial-map');
const slider=document.getElementById('zoom');
let zoom=1,pan=null;
function resize(value,reset=false){
 if(!pane.clientWidth||pane.classList.contains('online'))return;
 const x=map.clientWidth>pane.clientWidth?(pane.scrollLeft+pane.clientWidth/2)/map.clientWidth:.5;
 const y=map.clientHeight>pane.clientHeight?(pane.scrollTop+pane.clientHeight/2)/map.clientHeight:.5;
 zoom=Math.min(4,Math.max(.5,value));
 const box=map.viewBox.baseVal;
 pane.style.setProperty('--map-height',Math.ceil(pane.offsetWidth*box.height/box.width*Math.max(1,zoom))+'px');
 const width=Math.min(pane.offsetWidth,pane.offsetHeight*box.width/box.height);
 map.style.width=width*zoom+'px';
 slider.value=Math.round(zoom*100);
 document.getElementById('zoom-level').textContent=slider.value+'%';
 pane.scrollLeft=(reset ? .5 : x)*map.clientWidth-pane.clientWidth/2;
 pane.scrollTop=(reset ? .5 : y)*map.clientHeight-pane.clientHeight/2;
}
pane.addEventListener('local-map',()=>resize(zoom,true));
slider.oninput=()=>resize(slider.value/100);
document.getElementById('zoom-in').onclick=()=>resize(zoom+.25);
document.getElementById('zoom-out').onclick=()=>resize(zoom-.25);
document.getElementById('zoom-fit').onclick=()=>{
 resize(1,true);
 const bar=document.getElementById('zoom-bar');
 if(pane.offsetHeight+bar.offsetHeight>innerHeight)pane.scrollIntoView({block:'end'});
 else bar.scrollIntoView({block:'start'});
};
document.getElementById('zoom-wide').onclick=()=>{
 const box=map.viewBox.baseVal;
 resize(Math.max(1,pane.offsetWidth*box.height/(pane.offsetHeight*box.width)),true);
};
map.addEventListener('frame-layout',()=>resize(1,true));
new ResizeObserver(()=>resize(zoom)).observe(pane);
pane.onpointerdown=e=>{
 if(pane.classList.contains('online')||e.defaultPrevented)return;
 if(e.target.closest('[data-drag]')||e.button!==0||e.pointerType==='touch'||e.target===pane)return;
 pan={id:e.pointerId,x:e.clientX+pane.scrollLeft,y:e.clientY+pane.scrollTop};
 pane.setPointerCapture(e.pointerId);
};
pane.onpointermove=e=>{
 if(pan?.id!==e.pointerId)return;
 pane.scrollLeft=pan.x-e.clientX;pane.scrollTop=pan.y-e.clientY;
};
pane.onlostpointercapture=e=>{if(e.pointerId===pan?.id)pan=null;};
pane.addEventListener('wheel',e=>{
 if(!e.shiftKey||pane.classList.contains('online'))return;
 e.preventDefault();resize(zoom-Math.sign(e.deltaY||e.deltaX)*.15);
},{passive:false});
resize(1,true);

