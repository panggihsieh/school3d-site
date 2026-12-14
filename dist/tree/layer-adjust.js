import {connectLayerCloud,fingerprint} from './layer-cloud.js?v=1';
import {createStationEditor} from './station-editor.js?v=1';
import {STATIONS} from './station-data.js?v=1';
import {STATE_KEY,validateSettings} from './layer-state.js?v=2';
import {createBoundaryEditor} from './boundary-editor.js?v=3';

const DATA=window.CAMPUS_TREE_LAYER_DATA;
const $=id=>document.getElementById(id),images={},individual={},MW=1604,MH=1345,PAD=200,W=MW+PAD*2,H=MH+PAD*2,offset=20+PAD;
const map=$('map'),ctx=map.getContext('2d');map.width=W;map.height=H;
const layer=document.createElement('canvas'),mask=document.createElement('canvas'),merged=document.createElement('canvas');for(const c of [layer,mask,merged]){c.width=W;c.height=H}
let pending=false,currentLayer=null,boundaryLocked=DATA.defaultLocked??false,savedFingerprint=null,hadLocalDraft=false;
const initialBoundary=DATA.segments.map(segment=>segment.map(([x,y])=>[x+PAD,y+PAD]));
const boundary=createBoundaryEditor($('boundary-editor'),initialBoundary,schedule);
boundary.setLocked(boundaryLocked);
const stationEditor=createStationEditor($('station-editor'),STATIONS,W,H,schedule,id=>{$('stationTarget').value=id;updateStationControls();});
for(const station of STATIONS){const option=document.createElement('option');option.value=station.id;option.textContent=station.id+' '+station.name;$('stationTarget').append(option);}

for(const t of DATA.trees){const option=document.createElement('option');option.value=t.id;option.textContent=(t.label||t.name)+' '+t.species.split('/')[0];$('tree').append(option)}
for(const [name,color] of Object.entries(DATA.palette)){const s=document.createElement('span');const d=document.createElement('i');d.className='dot';d.style.background=color;s.append(d,document.createTextNode(name));$('legend').append(s)}
function settings(){return {stationState:stationEditor.getState(),schemaVersion:1,canvas:[W,H],locked:boundaryLocked,visibility:Object.fromEntries(['showTrees','showStations','showColors','showMask'].map(id=>[id,$(id).checked])),size:+$('size').value,minimum:+$('minimum').value,feather:+$('feather').value,individual:{...individual},boundarySegments:boundary.getSegments(),protectTrees:$('protectTrees').checked,smoothHandles:$('smoothHandles').checked}}
function radius(t){return Math.max(+$('minimum').value,t.radius*+$('size').value+8)*(individual[t.id]||1)}
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;render()})}
function render(){
 if(!images.base||!images.aerial)return;
 stationEditor.setEnabled($('editStations').checked&&$('showStations').checked);updateStationControls();
 const selection=boundary.getSelection();$('node-status').textContent=selection.adding?'新增模式：請點選曲線上的位置。':`共 ${selection.count} 個節點｜${selection.active<0?'請點選白色節點':`已選第 ${selection.active+1} 點`}`;$('splitBoundaryPoint').disabled=boundaryLocked||selection.active<0;$('deleteBoundaryPoint').disabled=boundaryLocked||selection.active<0||selection.count<=3;$('smoothBoundaryPoint').disabled=boundaryLocked||selection.active<0;
 syncLock();$('dirty-note').textContent=savedFingerprint===JSON.stringify(settings())?'已儲存的設定與目前一致。':'目前變更尚未儲存。';
 const state=settings();$('sizeValue').value=state.size.toFixed(1)+' 倍';$('minimumValue').value=state.minimum+' px';$('featherValue').value=state.feather+'%';$('individualValue').value=(+$('individual').value).toFixed(1)+' 倍';
 const lc=layer.getContext('2d');lc.clearRect(0,0,W,H);lc.drawImage(images.aerial,PAD,PAD,MW,MH);
 const mc=mask.getContext('2d');mc.clearRect(0,0,W,H);mc.globalCompositeOperation='lighten';
 let expanded=0,maxExtent=0;
 for(const t of DATA.trees){let r=radius(t);const x=t.px+offset,y=t.py+offset;let inner=r*(1-state.feather/100);const g=mc.createRadialGradient(x,y,inner,x,y,Math.max(inner+.01,r));g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.86)');g.addColorStop(.7,'rgba(255,255,255,.26)');g.addColorStop(1,'rgba(255,255,255,0)');mc.fillStyle=g;mc.fillRect(x-r,y-r,r*2,r*2);if(r>t.photoRadius)expanded++;maxExtent=Math.max(maxExtent,r+48-x,r+48-y,x+r+48-W,y+r+48-H)}
 mc.globalCompositeOperation='source-over';lc.globalCompositeOperation='destination-in';lc.drawImage(mask,0,0);lc.globalCompositeOperation='source-over';
 if($('showColors').checked)for(const t of DATA.trees){lc.beginPath();lc.arc(t.px+offset,t.py+offset,2.5,0,Math.PI*2);lc.fillStyle=t.displayColor;lc.fill();lc.strokeStyle='white';lc.lineWidth=.7;lc.stroke()}
 const cc=merged.getContext('2d');cc.clearRect(0,0,W,H);cc.fillStyle="#e8e6d9";cc.fillRect(0,0,W,H);cc.drawImage(images.base,PAD,PAD,MW,MH);if($('showTrees').checked)cc.drawImage(layer,0,0);
 let protectedOutside=0;const curvePath=new Path2D(boundary.getPath());
 if($('showMask').checked){mc.clearRect(0,0,W,H);mc.fillStyle='white';mc.fill(curvePath);if($('protectTrees').checked)for(const t of DATA.trees){mc.beginPath();mc.arc(t.px+offset,t.py+offset,radius(t)+48,0,Math.PI*2);mc.fill();if(Array.from({length:24},(_,i)=>i*Math.PI/12).some(a=>!mc.isPointInPath(curvePath,t.px+offset+Math.cos(a)*(radius(t)+48),t.py+offset+Math.sin(a)*(radius(t)+48))))protectedOutside++}cc.globalCompositeOperation='destination-in';cc.drawImage(mask,0,0);cc.globalCompositeOperation='source-over'}
 if($('showStations').checked)stationEditor.draw(cc);
 ctx.fillStyle='#fffdf8';ctx.fillRect(0,0,W,H);ctx.drawImage(merged,0,0);if($('tree').value){const t=DATA.trees.find(t=>t.id===$('tree').value);ctx.beginPath();ctx.arc(t.px+offset,t.py+offset,radius(t)+3,0,2*Math.PI);ctx.strokeStyle='#eeac1c';ctx.lineWidth=2;ctx.stroke()}
 $('curve-note').textContent=protectedOutside?`有 ${protectedOutside} 棵校樹的保護範圍超出青線，實際遮罩已保留該區。若要完全依青線裁切，解鎖後關閉校樹保護；可能切到校樹。`:'白點為節點、橘點為控制棒。曲線修改會即時套用遮罩，請按儲存保留；可增刪節點或平滑控制棒。';
 $('status').textContent='127 棵校樹 · 15 個站點｜'+(maxExtent>0?'部分保留範圍接近畫布邊緣，請降低倍率。':($('protectTrees').checked?'校樹範圍含 48 px 遮罩餘裕。':'已關閉校樹保護；編輯邊界可能裁切校樹。'));
}
for(const id of ['size','minimum','feather','showTrees','showStations','showColors','showMask'])$(id).addEventListener('input',schedule);
$('tree').onchange=()=>{$('individual').disabled=!$('tree').value;$('individual').value=individual[$('tree').value]||1;schedule()};$('individual').oninput=()=>{individual[$('tree').value]=+$('individual').value;schedule()};
function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;a.click()}
$('export').onclick=()=>{render();download(map.toDataURL('image/png'),'campus-adjusted-preview.png')};$('exportTrees').onclick=()=>{render();download(layer.toDataURL('image/png'),'original-tree-layer-adjusted.png')};$('save').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(settings(),null,2)],{type:'application/json'}));download(url,'tree-layer-settings.json');setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('reset').onclick=()=>{$('size').value=3;$('minimum').value=30;$('feather').value=28;for(const k of Object.keys(individual))delete individual[k];$('individual').value=1;schedule()};
Promise.all(['base','aerial'].map(key=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{images[key]=im;resolve()};im.onerror=reject;im.src=DATA[key]}))).then(render).catch(()=>{$('status').textContent='圖層載入失敗，請重新開啟此 HTML。'});
window.previewReady=()=>Object.keys(images).length===2;

$('editBoundary').onchange=()=>{if($('editBoundary').checked){$('editStations').checked=false;stationEditor.setEnabled(false);}boundary.setEnabled($('editBoundary').checked);};
$('protectTrees').onchange=schedule;
$('undoBoundary').onclick=()=>boundary.undo();$('resetBoundary').onclick=()=>boundary.reset();
$('exportBoundary').onclick=()=>{
 const guard=$('protectTrees').checked?DATA.trees.map(t=>`<circle cx="${t.px+offset}" cy="${t.py+offset}" r="${radius(t)+48}"/>`).join(''):'';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><title>可編輯校園邊界遮罩（待現勘）</title><desc>修改 defs 中 boundary-curve 的貝茲節點。校樹保護圈為獨立群組，可於向量編輯器另行編輯。</desc><defs><path id="boundary-curve" d="${boundary.getPath()}"/><mask id="outside-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" style="mask-type:luminance"><rect width="${W}" height="${H}" fill="white"/><use href="#boundary-curve" fill="black"/><g id="tree-safety" fill="black">${guard}</g></mask></defs><rect id="outside-cover" width="${W}" height="${H}" fill="#fffdf8" mask="url(#outside-mask)"/><use id="boundary-outline" href="#boundary-curve" fill="none" stroke="#007d92" stroke-width="3"/></svg>`;
 const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));download(url,'editable-campus-boundary.svg');setTimeout(()=>URL.revokeObjectURL(url),1000);
};

$('smoothHandles').onchange=()=>boundary.setSmooth($('smoothHandles').checked);
$('addBoundaryPoint').onclick=()=>{$('editStations').checked=false;stationEditor.setEnabled(false);$('editBoundary').checked=true;boundary.startAdd();};
$('splitBoundaryPoint').onclick=()=>boundary.addAfter();
$('deleteBoundaryPoint').onclick=()=>boundary.deleteSelected();
$('smoothBoundaryPoint').onclick=()=>boundary.smoothSelected();

function syncLock(){
 $('lockBoundary').textContent=boundaryLocked?'🔒 Lock・解鎖邊界節點':'🔓 Unlock・鎖定邊界節點';$('lockBoundary').setAttribute('aria-pressed',String(boundaryLocked));
 for(const id of ['editBoundary','smoothHandles','protectTrees','addBoundaryPoint','undoBoundary','resetBoundary'])$(id).disabled=boundaryLocked;
 if(boundaryLocked)$('editBoundary').checked=false;
}
function saveLocal(message='已儲存到此裝置'){
 try{localStorage.setItem(STATE_KEY,JSON.stringify({...settings(),savedAt:new Date().toISOString()}));savedFingerprint=JSON.stringify(settings());$('save-note').textContent=message+'・'+new Date().toLocaleString('zh-TW');schedule();return true;}
 catch{$('save-note').textContent='此瀏覽器無法儲存。請下載設定 JSON 備份；目前調整仍保留在本頁。';return false;}
}
function applySettings(raw){
 const state=validateSettings(raw,new Set(DATA.trees.map(t=>t.id)),W,H,STATIONS);
 for(const id of ['size','minimum','feather'])$(id).value=state[id];
 if(state.stationState)stationEditor.restore(state.stationState);else stationEditor.reset();
 $('stationTarget').value='';updateStationControls();
 for(const id of Object.keys(individual))delete individual[id];Object.assign(individual,state.individual);
 for(const [id,value]of Object.entries(state.visibility))$(id).checked=value;
 $('protectTrees').checked=state.protectTrees;$('smoothHandles').checked=state.smoothHandles;
 boundary.restore(state.boundarySegments,state.smoothHandles);boundaryLocked=state.locked;boundary.setLocked(boundaryLocked);$('editBoundary').checked=false;boundary.setEnabled(false);
 $('individual').value=individual[$('tree').value]||1;syncLock();schedule();
}
$('saveLocal').onclick=()=>saveLocal();
$('lockBoundary').onclick=()=>{boundaryLocked=!boundaryLocked;boundary.setLocked(boundaryLocked);syncLock();saveLocal(boundaryLocked?'已鎖定邊界節點並儲存到此裝置':'已解鎖邊界節點並儲存到此裝置');schedule();};
$('importSettings').onclick=()=>$('settingsFile').click();
$('settingsFile').onchange=async()=>{
 const file=$('settingsFile').files[0];if(!file)return;
 try{if(file.size>2*1024*1024)throw Error('設定檔超過 2 MB');applySettings(JSON.parse(await file.text()));$('save-note').textContent='已匯入設定，請按「儲存到此裝置」保存。';}
 catch(error){$('save-note').textContent='無法匯入：'+error.message;}
 $('settingsFile').value='';
};
try{const saved=localStorage.getItem(STATE_KEY);if(saved){hadLocalDraft=true;applySettings(JSON.parse(saved));savedFingerprint=JSON.stringify(settings());$('save-note').textContent='已還原此瀏覽器儲存的設定與 Lock 狀態。';}}
catch{$('save-note').textContent='無法還原此裝置的設定；目前使用原始設定，可匯入 JSON 備份。';}
syncLock();

function updateStationControls(){
 const style=stationEditor.getStyle($('stationTarget').value);
 for(const [id,key,suffix]of [['stationFont','fontSize',' px'],['stationBox','boxScale',' 倍'],['stationStroke','strokeWidth',' px']]){$(id).value=style[key];$(id+'Value').value=style[key]+suffix;}
}
$('stationTarget').onchange=()=>{stationEditor.select($('stationTarget').value);updateStationControls();};
for(const [id,key]of [['stationFont','fontSize'],['stationBox','boxScale'],['stationStroke','strokeWidth']])$(id).oninput=()=>{stationEditor.changeStyle($('stationTarget').value,key,+$(id).value);updateStationControls();};
$('editStations').onchange=()=>{if($('editStations').checked){$('editBoundary').checked=false;boundary.setEnabled(false);}$('showStations').checked=true;stationEditor.setEnabled($('editStations').checked);schedule();};
$('resetStations').onclick=()=>{stationEditor.reset();$('stationTarget').value='';updateStationControls();};
$('exportStations').onclick=()=>{const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;stationEditor.draw(canvas.getContext('2d'));download(canvas.toDataURL('image/png'),'capture-stations-adjusted.png');};
updateStationControls();

const initialSettingsFingerprint=fingerprint(settings());
connectLayerCloud({read:settings,validate:raw=>validateSettings(raw,new Set(DATA.trees.map(t=>t.id)),W,H,STATIONS),apply:applySettings,saveLocal,hasLocalDraft:()=>hadLocalDraft||fingerprint(settings())!==initialSettingsFingerprint}).catch(()=>{$('cloud-status').textContent='無法讀取全站設定，本機調整仍可使用。';});
