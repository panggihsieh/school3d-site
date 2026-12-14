
const DATA=window.CAMPUS_TREE_LAYER_DATA;
const $=id=>document.getElementById(id),images={},individual={},MW=1604,MH=1345,PAD=200,W=MW+PAD*2,H=MH+PAD*2,offset=20+PAD;
const map=$('map'),ctx=map.getContext('2d');map.width=W;map.height=H;
const layer=document.createElement('canvas'),mask=document.createElement('canvas'),merged=document.createElement('canvas');for(const c of [layer,mask,merged]){c.width=W;c.height=H}
let pending=false,currentLayer=null;
const paths=new Path2D();let start=DATA.segments[0][0];paths.moveTo(start[0]+PAD,start[1]+PAD);for(const [,b,c,d] of DATA.segments)paths.bezierCurveTo(b[0]+PAD,b[1]+PAD,c[0]+PAD,c[1]+PAD,d[0]+PAD,d[1]+PAD);paths.closePath();
for(const t of DATA.trees){const option=document.createElement('option');option.value=t.id;option.textContent=(t.label||t.name)+' '+t.species.split('/')[0];$('tree').append(option)}
for(const [name,color] of Object.entries(DATA.palette)){const s=document.createElement('span');const d=document.createElement('i');d.className='dot';d.style.background=color;s.append(d,document.createTextNode(name));$('legend').append(s)}
function settings(){return {size:+$('size').value,minimum:+$('minimum').value,feather:+$('feather').value,individual:{...individual}}}
function radius(t){return Math.max(+$('minimum').value,t.radius*+$('size').value+8)*(individual[t.id]||1)}
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;render()})}
function render(){
 const state=settings();$('sizeValue').value=state.size.toFixed(1)+' 倍';$('minimumValue').value=state.minimum+' px';$('featherValue').value=state.feather+'%';$('individualValue').value=(+$('individual').value).toFixed(1)+' 倍';
 const lc=layer.getContext('2d');lc.clearRect(0,0,W,H);lc.drawImage(images.aerial,PAD,PAD,MW,MH);
 const mc=mask.getContext('2d');mc.clearRect(0,0,W,H);mc.globalCompositeOperation='lighten';
 let expanded=0,maxExtent=0;
 for(const t of DATA.trees){let r=radius(t);const x=t.px+offset,y=t.py+offset;let inner=r*(1-state.feather/100);const g=mc.createRadialGradient(x,y,inner,x,y,Math.max(inner+.01,r));g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.86)');g.addColorStop(.7,'rgba(255,255,255,.26)');g.addColorStop(1,'rgba(255,255,255,0)');mc.fillStyle=g;mc.fillRect(x-r,y-r,r*2,r*2);if(r>t.photoRadius)expanded++;maxExtent=Math.max(maxExtent,r+48-x,r+48-y,x+r+48-W,y+r+48-H)}
 mc.globalCompositeOperation='source-over';lc.globalCompositeOperation='destination-in';lc.drawImage(mask,0,0);lc.globalCompositeOperation='source-over';
 if($('showColors').checked)for(const t of DATA.trees){lc.beginPath();lc.arc(t.px+offset,t.py+offset,2.5,0,Math.PI*2);lc.fillStyle=t.displayColor;lc.fill();lc.strokeStyle='white';lc.lineWidth=.7;lc.stroke()}
 const cc=merged.getContext('2d');cc.clearRect(0,0,W,H);cc.fillStyle="#e8e6d9";cc.fillRect(0,0,W,H);cc.drawImage(images.base,PAD,PAD,MW,MH);if($('showTrees').checked)cc.drawImage(layer,0,0);if($('showStations').checked)cc.drawImage(images.stations,PAD,PAD,MW,MH);
 if($('showMask').checked){mc.clearRect(0,0,W,H);mc.fillStyle='white';mc.fill(paths);for(const t of DATA.trees){mc.beginPath();mc.arc(t.px+offset,t.py+offset,radius(t)+48,0,Math.PI*2);mc.fill()}cc.globalCompositeOperation='destination-in';cc.drawImage(mask,0,0);cc.globalCompositeOperation='source-over'}
 ctx.fillStyle='#fffdf8';ctx.fillRect(0,0,W,H);ctx.drawImage(merged,0,0);if($('tree').value){const t=DATA.trees.find(t=>t.id===$('tree').value);ctx.beginPath();ctx.arc(t.px+offset,t.py+offset,radius(t)+3,0,2*Math.PI);ctx.strokeStyle='#eeac1c';ctx.lineWidth=2;ctx.stroke()}
 $('status').textContent='127 棵校樹 · 15 個站點｜'+(maxExtent>0?'部分保留範圍接近畫布邊緣，請降低倍率。':'校樹範圍含 48 px 遮罩餘裕。');
}
for(const id of ['size','minimum','feather','showTrees','showStations','showColors','showMask'])$(id).addEventListener('input',schedule);
$('tree').onchange=()=>{$('individual').disabled=!$('tree').value;$('individual').value=individual[$('tree').value]||1;schedule()};$('individual').oninput=()=>{individual[$('tree').value]=+$('individual').value;schedule()};
function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;a.click()}
$('export').onclick=()=>{render();download(map.toDataURL('image/png'),'campus-adjusted-preview.png')};$('exportTrees').onclick=()=>{render();download(layer.toDataURL('image/png'),'original-tree-layer-adjusted.png')};$('save').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(settings(),null,2)],{type:'application/json'}));download(url,'tree-layer-settings.json');setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('reset').onclick=()=>{$('size').value=3;$('minimum').value=30;$('feather').value=28;for(const k of Object.keys(individual))delete individual[k];$('individual').value=1;schedule()};
Promise.all(['base','aerial','stations'].map(key=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{images[key]=im;resolve()};im.onerror=reject;im.src=DATA[key]}))).then(render).catch(()=>{$('status').textContent='圖層載入失敗，請重新開啟此 HTML。'});
window.previewReady=()=>Object.keys(images).length===3;
