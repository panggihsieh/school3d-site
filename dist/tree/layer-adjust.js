import {objectOffset} from '../map-object-state.js';
import {connectLayerCloud,fingerprint} from './layer-cloud.js?v=7';
import {W,H,PAD,offset,TREE_MARGIN,treeRadius,treeCoverage,createRenderer,loadImages,boundarySvg} from './layer-renderer.js?v=3';
import {createStationEditor,setupLabelSelect,DEFAULT_STYLE} from './station-editor.js?v=4';
import {STATIONS} from './station-data.js?v=1';
import {STATE_KEY,validateSettings} from './layer-state.js?v=5';
import {createBoundaryEditor} from './boundary-editor.js?v=3';

const DATA=window.CAMPUS_TREE_LAYER_DATA;
const $=id=>document.getElementById(id),images={},individual={};
const map=$('map'),ctx=map.getContext('2d');map.width=W;map.height=H;
const labels=$('station-labels'),labelCtx=labels.getContext('2d');labels.width=W;labels.height=H;
const renderer=createRenderer(DATA.trees),{layer,merged}=renderer;
let objectState;
let pending=false,boundaryLocked=DATA.defaultLocked??false,savedFingerprint=null;
let localRecord=null,publishedFingerprint=null,publishedRevision=null,draftBase=null;
const initialBoundary=DATA.segments.map(segment=>segment.map(([x,y])=>[x+PAD,y+PAD]));
const boundary=createBoundaryEditor($('boundary-editor'),initialBoundary,schedule);
boundary.setLocked(boundaryLocked);
const stationEditor=createStationEditor($('station-editor'),STATIONS,W,H,schedule,id=>{$('stationTarget').value=id;updateStationControls();});
setupLabelSelect($('stationLabelMode'),mode=>stationEditor.setLabelMode(mode));
for(const station of STATIONS){const option=document.createElement('option');option.value=station.id;option.textContent=station.id+' '+station.name;$('stationTarget').append(option);}

for(const t of DATA.trees){const option=document.createElement('option');option.value=t.id;option.textContent=(t.label||t.name)+' '+t.species.split('/')[0];$('tree').append(option)}
for(const [name,color] of Object.entries(DATA.palette)){const s=document.createElement('span');const d=document.createElement('i');d.className='dot';d.style.background=color;s.append(d,document.createTextNode(name));$('legend').append(s)}
function settings(){return {...(objectState?{objectState}:{}),stationState:stationEditor.getState(),schemaVersion:1,canvas:[W,H],locked:boundaryLocked,visibility:Object.fromEntries(['showTrees','showStations','showColors','showMask'].map(id=>[id,$(id).checked])),size:+$('size').value,minimum:+$('minimum').value,feather:+$('feather').value,individual:{...individual},boundarySegments:boundary.getSegments(),protectTrees:$('protectTrees').checked,smoothHandles:$('smoothHandles').checked}}
function radius(t){return treeRadius(t,{minimum:+$('minimum').value,size:+$('size').value,individual})}
function coverageMessage(state,coverage){
 if(!state.visibility.showMask)return '邊界遮罩已關閉，顯示完整底圖。';
 if(!coverage)return '沿青線裁切，已關閉樹冠餘裕檢查。';
 const {clipped,near}=coverage;
 if(clipped.length)return `青線會切到 ${clipped.length} 棵樹冠（${clipped.slice(0,5).join('、')}${clipped.length>5?'…':''}）。請調整邊界或縮小樹冠範圍。`;
 return '樹冠全數在青線內。'+(near.length?`${near.length} 棵餘裕不足 ${TREE_MARGIN} px。`:`每棵至少保留 ${TREE_MARGIN} px。`);
}
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;render()})}
function render({exporting=false}={}){
 if(!images.base||!images.aerial)return;
 stationEditor.setEnabled(false);updateStationControls();
 const selection=boundary.getSelection();$('node-status').textContent=selection.adding?'新增模式：請點選曲線上的位置。':`共 ${selection.count} 個節點｜${selection.active<0?'請點選白色節點':`已選第 ${selection.active+1} 點`}`;$('splitBoundaryPoint').disabled=boundaryLocked||selection.active<0;$('deleteBoundaryPoint').disabled=boundaryLocked||selection.active<0||selection.count<=3;$('smoothBoundaryPoint').disabled=boundaryLocked||selection.active<0;
 syncLock();
 const state=settings(),current=fingerprint(state);
 $('dirty-note').textContent=current===publishedFingerprint?'目前畫面與全站第 '+publishedRevision+' 版一致。':
  current===savedFingerprint?'':'目前變更尚未儲存。';
 $('sizeValue').value=state.size.toFixed(1)+' 倍';$('minimumValue').value=state.minimum+' px';$('featherValue').value=state.feather+'%';$('individualValue').value=(+$('individual').value).toFixed(1)+' 倍';
 renderer.render(images,state);
 const coverage=treeCoverage(ctx,DATA.trees,state);
 // Keep the cyan editor outline behind station text. Compose labels into
 // the downloaded PNG only, without the selection ring or editing handles.
 labelCtx.clearRect(0,0,W,H);
 if(state.visibility.showStations)stationEditor.draw(labelCtx,objectState);
 ctx.fillStyle='#fffdf8';ctx.fillRect(0,0,W,H);ctx.drawImage(merged,0,0);
 if(exporting)ctx.drawImage(labels,0,0);
 else if($('tree').value){
  const t=DATA.trees.find(t=>t.id===$('tree').value);
  ctx.save();
  if(state.visibility.showMask)ctx.clip(new Path2D(boundary.getPath()));
  const shift=objectOffset(objectState,'tree:'+t.id);
  ctx.beginPath();ctx.arc(t.px+offset+shift.dx,t.py+offset+shift.dy,radius(t)+3,0,2*Math.PI);
  ctx.strokeStyle='#eeac1c';ctx.lineWidth=2;ctx.stroke();ctx.restore();
 }
 const message=coverageMessage(state,coverage);
 $('curve-note').textContent=coverage?.near.length?`餘裕不足 ${TREE_MARGIN} px 的校樹有 ${coverage.near.join('、')}。`:'白點是節點，橘點是控制把手。調整曲線可即時預覽裁切範圍。';
 $('status').textContent=`${DATA.trees.length} 棵校樹 · ${STATIONS.length} 個站點｜`+message;
 $('coverage-warning').hidden=!coverage?.clipped.length;
 $('coverage-warning').textContent=coverage?.clipped.length?message:'';
}
for(const id of ['size','minimum','feather','showTrees','showStations','showColors','showMask'])$(id).addEventListener('input',schedule);
$('tree').onchange=()=>{$('individual').disabled=!$('tree').value;$('individual').value=individual[$('tree').value]||1;schedule()};$('individual').oninput=()=>{individual[$('tree').value]=+$('individual').value;schedule()};
function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;a.click()}
$('export').onclick=()=>{render({exporting:true});download(map.toDataURL('image/png'),'campus-adjusted-preview.png');schedule()};
$('exportTrees').onclick=()=>{render();download(layer.toDataURL('image/png'),'original-tree-layer-adjusted.png')};
$('save').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(settings(),null,2)],{type:'application/json'}));download(url,'tree-layer-settings.json');setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('reset').onclick=()=>{$('size').value=3;$('minimum').value=30;$('feather').value=28;for(const k of Object.keys(individual))delete individual[k];$('individual').value=1;schedule()};
loadImages(DATA).then(loaded=>{Object.assign(images,loaded);render();}).catch(()=>{$('status').textContent='圖層載入失敗，請重新開啟此 HTML。'});
window.previewReady=()=>Object.keys(images).length===2;

$('editBoundary').onchange=()=>{if($('editBoundary').checked){$('editStations').checked=false;stationEditor.setEnabled(false);}boundary.setEnabled($('editBoundary').checked);};
$('protectTrees').onchange=schedule;
$('undoBoundary').onclick=()=>boundary.undo();$('resetBoundary').onclick=()=>boundary.reset();
$('exportBoundary').onclick=()=>{
 const svg=boundarySvg(boundary.getSegments());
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
function saveLocal(message='已儲存到本機'){
 const state=settings(),key=fingerprint(state);
 try{
  const record=JSON.stringify({...state,savedAt:new Date().toISOString(),baseRevision:draftBase,
   synced:publishedRevision!==null&&key===publishedFingerprint});
  localStorage.setItem(STATE_KEY,record);localRecord=record;savedFingerprint=key;
  $('save-note').textContent=message+'・'+new Date().toLocaleString('zh-TW');schedule();return true;
 }catch{$('save-note').textContent='此瀏覽器無法儲存。請下載設定 JSON 備份。';return false;}
}
function rememberPublication(data,{apply=false,explicit=false,draftBase:base=data.revision}={}){
 if(apply)applySettings(data.settings);
 draftBase=base;
 publishedRevision=data.revision;publishedFingerprint=fingerprint(data.settings);
 // Another tab may have saved a draft during the network request.
 if(fingerprint(settings())===publishedFingerprint){
  $('save-note').textContent='已讀取全站設定。';
  try{
   const stored=localStorage.getItem(STATE_KEY);
   if(stored===localRecord&&(explicit||localRecord))
    saveLocal('已同步全站設定到此裝置');
   else if(stored!==localRecord)$('save-note').textContent='其他分頁已儲存設定，本機資料保持原樣。';
  }catch{$('save-note').textContent='已套用雲端版本，無法寫入本機。';}
 }
 schedule();
}
function applySettings(raw){
 const state=validateSettings(raw,new Set(DATA.trees.map(t=>t.id)),W,H,STATIONS);
 for(const id of ['size','minimum','feather'])$(id).value=state[id];
 if(raw.objectState!==undefined)objectState=state.objectState;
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
 try{if(file.size>2*1024*1024)throw Error('設定檔超過 2 MB');applySettings(JSON.parse(await file.text()));$('save-note').textContent='已匯入設定，請按「學生儲存到本機」保存。';}
 catch(error){$('save-note').textContent='無法匯入：'+error.message;}
 $('settingsFile').value='';
};
let restored=null;
try{
 const saved=localStorage.getItem(STATE_KEY);
 if(saved){
  restored=JSON.parse(saved);applySettings(restored);savedFingerprint=fingerprint(settings());localRecord=saved;
  draftBase=restored.baseRevision??null;
  $('save-note').textContent='已還原此瀏覽器儲存的設定與 Lock 狀態。';
 }
}
catch{$('save-note').textContent='無法還原此裝置的設定；目前使用原始設定，可匯入 JSON 備份。';}
syncLock();

function updateStationControls(){
 $('stationLabelMode').value=stationEditor.getLabelMode();
 const style=stationEditor.getStyle($('stationTarget').value);
 for(const [id,key,suffix]of [['stationFont','fontSize',' px'],['stationBox','boxScale',' 倍'],['stationStroke','strokeWidth',' px']]){$(id).value=style[key];$(id+'Value').value=style[key]+suffix;}
}
$('stationTarget').onchange=()=>{stationEditor.select($('stationTarget').value);updateStationControls();};
for(const [id,key]of [['stationFont','fontSize'],['stationBox','boxScale'],['stationStroke','strokeWidth']])$(id).oninput=()=>{stationEditor.changeStyle($('stationTarget').value,key,+$(id).value);updateStationControls();};
$('editStations').disabled=true;
$('resetStations').onclick=()=>{const next=stationEditor.getState();next.style={...DEFAULT_STYLE};for(const p of next.points)delete p.style;stationEditor.restore(next);$('stationTarget').value='';updateStationControls();};
$('exportStations').onclick=()=>{const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;stationEditor.draw(canvas.getContext('2d'),objectState);download(canvas.toDataURL('image/png'),'capture-stations-adjusted.png');};
updateStationControls();

const initialSettingsFingerprint=fingerprint(settings());
connectLayerCloud({
 read:settings,validate:raw=>validateSettings(raw,new Set(DATA.trees.map(t=>t.id)),W,H,STATIONS),
 beforePublish(state){
  const coverage=treeCoverage(ctx,DATA.trees,state);
  return !coverage?.clipped.length||confirm(coverageMessage(state,coverage)+'仍要發布這個裁切結果嗎？');
 },
 remember:rememberPublication,
 initial:initialSettingsFingerprint,
 restored:savedFingerprint?restored:null
}).catch(()=>{$('cloud-status').textContent='無法讀取全站設定，本機調整仍可使用。';});
