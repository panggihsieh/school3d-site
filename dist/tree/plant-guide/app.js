import {parseCSV,distance,sendTurn} from './core.js';
const $=id=>document.getElementById(id);
let trees=[],position,shown=[],skill='',stream,session;
function render(){
 const q=$('query').value.trim().toLowerCase();
 shown=trees.filter(t=>(t.label+' '+t.species).toLowerCase().includes(q));
 if(position)shown.sort((a,b)=>distance(position,a)-distance(position,b));
 $('trees').replaceChildren(new Option('未確認樹種 · 由觀察開始',''),...shown.map(t=>new Option(t.label+' '+t.species+(position?' · 約 '+Math.round(distance(position,t))+' 公尺':''),t.label)));
 $('trees').selectedIndex=0;
 $('state').textContent='清冊 '+trees.length+' 株 · 符合 '+shown.length+' 株';
 $('prompt').hidden=true;
}
function load(text){trees=parseCSV(text);$('query').value='';render();}
async function read(path){const res=await fetch(path);if(!res.ok)throw Error('檔案無法載入');return res.text();}
try{skill=await read('./SKILL.md');load(await read('./campus.csv'));}catch(e){$('state').textContent=e.message;}
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{if(f.size>2000000)throw Error('檔案超過 2 MB');load(await f.text());}catch(e){$('state').textContent=e.message+' 原清冊未變更。';}
 e.target.value='';
};
$('query').oninput=render;
$('trees').onchange=()=>$('prompt').hidden=true;
let request=0;
$('gps').onclick=()=>{
 const n=++request;
 $('accuracy').textContent='取得位置中…';
 if(!navigator.geolocation){$('accuracy').textContent='瀏覽器不支援定位';return;}
 navigator.geolocation.getCurrentPosition(({coords})=>{
  if(n!==request)return;position=coords;render();
  $('accuracy').textContent='定位誤差約 '+Math.round(coords.accuracy)+' 公尺，距離僅供參考。';
 },()=>{if(n===request){position=null;render();$('accuracy').textContent='無法定位，請直接選樹。';}},{enableHighAccuracy:true,timeout:12000});
};
$('reset').onclick=()=>{request++;position=null;$('accuracy').textContent='';render();};
function context(){
 const chosen=shown.find(t=>t.label===$('trees').value);
 const nearby=position?shown.filter(t=>t!==chosen&&distance(position,t)<100).slice(0,5):[];
 const record=t=>({樹號:t.label,樹名:t.species});
 return '以下為清冊資料，僅作觀察參考。'+JSON.stringify({選取:chosen?record(chosen):null,附近候選:nearby.map(record),搜尋結果:!chosen&&$('query').value.trim()?shown.slice(0,5).map(record):[]});
}
$('copy').onclick=async()=>{
 const text=skill+'\n'+context()+'\n請用繁體中文開始今天的校樹觀察，先問我一個問題。';
 $('prompt').value=text;$('prompt').hidden=false;
 try{await navigator.clipboard.writeText(text);$('copied').textContent='已複製，請貼至對話。';}catch{$('prompt').select();$('copied').textContent='請手動複製下方文字。';}
};
const video=$('cam'),canvas=$('shot');
function shareControl(){
 const box=$('share');
 box.disabled=!stream||session?.channel?.readyState!=='open'||document.hidden;
 if(box.disabled)box.checked=false;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCam();});
let cameraRequest=0;
function stopCam(){cameraRequest++;stream?.getTracks().forEach(t=>t.stop());stream=null;shareControl();video.srcObject=null;video.hidden=true;$('snap').disabled=true;}
$('close').onclick=stopCam;
$('open').onclick=async()=>{
 stopCam();
 const id=cameraRequest;
 try{const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(id!==cameraRequest||document.hidden){media.getTracks().forEach(t=>t.stop());return;}stream=media;video.srcObject=stream;video.hidden=false;await video.play();if(id!==cameraRequest)return;stream.getVideoTracks()[0].onended=stopCam;shareControl();$('snap').disabled=false;$('camera').textContent='預覽中，按拍照保留一張快照。';}
 catch{if(id!==cameraRequest)return;stopCam();$('camera').textContent='無法使用相機，請確認權限或選擇照片。';}
};
function capture(img,w,h){
 if(!w||!h)return;
 const k=Math.min(1,960/Math.max(w,h));canvas.width=Math.round(w*k);canvas.height=Math.round(h*k);
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);canvas.hidden=false;stopCam();
 $('camera').textContent='已保留快照，尚未傳送。';$('download').disabled=false;$('send').disabled=session?.channel?.readyState!=='open';
}
$('snap').onclick=()=>capture(video,video.videoWidth,video.videoHeight);
$('photo').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{const img=await createImageBitmap(file);capture(img,img.width,img.height);img.close();}catch{$('camera').textContent='無法讀取，請選 JPEG 或 PNG。';}
 e.target.value='';
};
$('download').onclick=()=>{const a=document.createElement('a');a.download='plant.jpg';a.href=canvas.toDataURL('image/jpeg',.87);a.click();};
const local=location.hostname==='127.0.0.1'&&location.port==='8795';
if(local){
 $('zip').hidden=true;
 try{const config=await (await fetch('/config')).json();$('start').disabled=!config.enabled;if(!config.enabled)$('status').textContent='未設定 OPENAI_API_KEY，仍可複製指引至對話。';}catch{$('status').textContent='本機服務未啟動。';}
}else $('status').textContent='網頁版可複製指引搭配 App 使用。要在本頁通話，請下載並啟動本機版。';
function finish(message){
 const s=session;session=null;stopCam();
 if(s){clearTimeout(s.timer);s.abort.abort();s.mic?.getTracks().forEach(t=>t.stop());s.pc.close();$('audio').srcObject=null;$('start').disabled=false;}
 $('end').disabled=$('send').disabled=true;$('status').textContent=message;
}
$('end').onclick=()=>finish('已結束，麥克風已關閉。');
window.addEventListener('pagehide',()=>{stopCam();finish('已離開對話');});
$('start').onclick=async()=>{
 if(session)return;
 const s=session={pc:new RTCPeerConnection(),abort:new AbortController()};
 $('start').disabled=true;$('end').disabled=false;$('status').textContent='請允許麥克風使用權限…';$('log').textContent='';
 try{
  const mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true}});
  if(session!==s){mic.getTracks().forEach(t=>t.stop());return;}
  s.mic=mic;s.pc.addTrack(mic.getAudioTracks()[0],mic);
  s.pc.ontrack=e=>{if(session===s){$('audio').srcObject=e.streams[0];$('audio').play().catch(()=>$('audio').controls=true);}};
  const ch=s.channel=s.pc.createDataChannel('oai-events');
  s.pc.onconnectionstatechange=()=>{if(session===s&&s.pc.connectionState==='failed')finish('連線中斷。');};
  ch.onclose=()=>{if(session===s)finish('連線已結束。');};
  ch.onopen=()=>{
   if(s!==session)return;
   clearTimeout(s.timer);s.timer=setTimeout(()=>finish('已達 5 分鐘，已結束通話。'),300000);
   $('status').textContent='通話中 · 每次最多 5 分鐘。請開始說話，預設只傳語音與候選資料。';shareControl();$('send').disabled=canvas.hidden;
  };
  ch.onmessage=e=>{
   if(session!==s)return;
   const msg=JSON.parse(e.data);
   if(msg.type==='input_audio_buffer.committed'){
    const share=$('share').checked&&!document.hidden&&stream?.getVideoTracks()[0]?.readyState==='live';
    try{
     const sent=sendTurn(ch,context(),share?()=>snapshotURL(s.pc.sctp?.maxMessageSize,video):null);
     $('status').textContent=sent?'本次發言已附鏡頭畫面及候選資料。':'本次發言未附畫面，已提供候選資料。';
    }catch{finish('傳送失敗，請重新通話。');}
   }
   if(msg.type==='response.output_audio_transcript.delta')$('log').textContent+=msg.delta;
   if(msg.type==='response.done')$('log').textContent+='\n';
   if(msg.type==='error')$('status').textContent='請求失敗，請稍後再試或結束通話。';
  };
  s.timer=setTimeout(()=>finish('連線逾時。'),30000);
  $('status').textContent='正在連線…';
  const offer=await s.pc.createOffer();await s.pc.setLocalDescription(offer);
  const res=await fetch('/call',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sdp:offer.sdp,context:context()}),signal:s.abort.signal});
  if(!res.ok)throw Error();
  await s.pc.setRemoteDescription({type:'answer',sdp:await res.text()});
 }catch{if(session===s)finish('無法通話，請檢查麥克風權限、API 額度與模型設定。');}
};
function snapshotURL(limit,source=canvas){
 const w=source.videoWidth||source.width,h=source.videoHeight||source.height;
 if(!w||!h||source===video&&video.readyState<2)throw Error('尚無畫面');
 const k=Math.min(1,960/Math.max(w,h));
 const small=document.createElement('canvas');
 for(const scale of [1,.75,.5,.35,.25]){
  small.width=Math.max(1,Math.round(w*k*scale));
  small.height=Math.max(1,Math.round(h*k*scale));
  small.getContext('2d').drawImage(source,0,0,small.width,small.height);
  const url=small.toDataURL('image/jpeg',.78);
  if(url.length+new Blob([context()]).size+1024<(limit||65536))return url;
 }
 throw Error('快照過大');
}
$('send').onclick=()=>{
 const ch=session?.channel;if(!ch||ch.readyState!=='open'||canvas.hidden)return;
 try{
  ch.send(JSON.stringify({type:'conversation.item.create',item:{type:'message',role:'user',content:[{type:'input_text',text:context()+' 請觀察這張快照。'},{type:'input_image',image_url:snapshotURL(session.pc.sctp?.maxMessageSize)}]}}));
  ch.send(JSON.stringify({type:'response.create'}));$('camera').textContent='已傳送快照和目前候選給 OpenAI。';
 }catch{$('camera').textContent='傳送未完成，請選較小的照片或重試。';}
};
