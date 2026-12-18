import {expertHelpTitle,expertHelpMessage} from './expert-share.js?v=cover2';
import {uploadServiceURL} from './field-config.js';
import {firebaseConfig} from './firebase-config.js';
import {isAtlasAdmin} from './admin-auth.js';
import {extractFrames,compressVideo,normalizeVideoFile,PARTS} from './expert-media.js?v=mobile-capture-1';
const $=s=>document.querySelector(s),query=new URLSearchParams(location.search),treeId=query.get('tree'),caseId=query.get('case'),shareToken=new URLSearchParams(location.hash.slice(1)).get('token');
let user=null,tree,c,frames=[],busy=false,videoBlob,videoURL,authSession,authAPI,urls=[],authGeneration=0,recordingCase=null,capturedSource=null;
function say(text,error=false){$('#status').textContent=text;$('#status').dataset.error=String(error);}
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
async function api(action='',body,raw,info){const authorization=user?'Bearer '+await user.getIdToken():shareToken?'Share '+shareToken:'';if(!authorization)throw Error('請先登入管理者');const route='/expert/'+encodeURIComponent(treeId)+(c?'/'+c.id:'')+(action?'/'+action:'');const response=await fetch(uploadServiceURL+route,{method:body!==undefined||raw?'POST':'GET',headers:{Authorization:authorization,...(raw?{'Content-Type':raw.type,'X-File-Name':encodeURIComponent(raw.name||'original-video'),'X-Media-Consent':'true',...(info?{'X-Video-Info':encodeURIComponent(JSON.stringify(info))}:{})}:{'Content-Type':'application/json'})},body:raw||body!==undefined&&JSON.stringify(body)||undefined});if(!response.ok){let error;try{error=(await response.json()).error;}catch{}throw Error(error||'辨識服務回應 '+response.status);}return response.json();}
async function media(asset){const authorization=user?'Bearer '+await user.getIdToken():'Share '+shareToken;const r=await fetch(uploadServiceURL+'/expert/'+treeId+'/'+c.id+'/media/'+asset,{headers:{Authorization:authorization}});if(!r.ok)throw Error('媒體無法讀取，請確認分享仍有效');return r.blob();}
async function task(fn){if(busy)return;busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);try{await fn();}catch(e){say(e.message,true);}finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);$('#copy').disabled=!$('#share-url').value;$('#share-native').disabled=!$('#share-url').value;}}
async function listCases(){const old=c;c=null;const {cases}=await api();c=old;$('#case-list').replaceChildren();for(const entry of cases){const b=node('button',entry.originalName+' · '+entry.status+' · '+entry.createdAt.slice(0,10));b.onclick=()=>task(async()=>{c={id:entry.id};await loadCase();});$('#case-list').append(b);}}
function resetVideo(){document.getElementById("video-file").value="";document.getElementById("camera-video").value="";capturedSource=null;recordingCase=null;videoBlob=null;if(videoURL)URL.revokeObjectURL(videoURL);videoURL=null;const video=$('#original-video');video.pause();video.removeAttribute('src');video.load();video.hidden=true;$('#download-video').hidden=true;$('#download-video').removeAttribute('href');}
async function loadCase(){c=await api();frames=c.frames.map(f=>({...f,checked:c.selected.includes(f.id)}));resetVideo();$('#share-url').value='';render();say('案件已載入。');}
function release(){urls.forEach(URL.revokeObjectURL);urls=[];}
function previewCover(){
 const card=$('#preview'),i=$('#cover').value;
 const src=i!=='' && frames[i]?.checked && $('#frames').children[i].querySelector('img').src;
 card.hidden=!src;
 if(src){
  card.querySelector('img').src=src;
  card.querySelector('strong').textContent=expertHelpTitle(c);
 }else card.querySelector('img').removeAttribute('src');
}
function listCovers(current){
 const select=$('#cover');
 select.replaceChildren();
 frames.forEach((f,i)=>{
  if(f.checked)select.add(new Option('第 '+(i+1)+' 張 · '+(f.time??0).toFixed(2)+' 秒 · '+f.part,String(i)));
 });
 if(frames[current]?.checked)select.value=String(current);
 select.disabled=!select.options.length;
 if(select.disabled)select.add(new Option('請先勾選照片',''));
 $('#confirmed').checked=false;
 previewCover();
}
$('#cover').onchange=()=>{
 $('#confirmed').checked=false;
 previewCover();
 if($('#share-url').value){
  $('#share-url').value='';
  $('#copy').disabled=$('#share-native').disabled=true;
  say('縮圖已變更，請重新確認並產生連結。原連結仍使用舊縮圖。');
 }
};
function render(){
 release();$('#case').hidden=!c;if(!c)return;$('#case-title').textContent=c.label+' · '+c.originalName;$('#case-question').textContent=c.question;$('#case-state').textContent='狀態：'+({draft:'老師草稿',shared:'已分享，等待專家回覆',responded:'已有專家意見，待管理者確認',approved:'已核准，樹名部署中或已更新',approving:'正在發布樹名'}[c.status]||c.status);
 const draft=!!user&&c.status==='draft';$('#capture').hidden=!draft;$('#share').hidden=!user||c.status==='approving';$('#make-share').hidden=c.status==='approved';$('#reply-section').hidden=!!user||!shareToken||c.status==='approved';$('#extract').hidden=!c.video;$('#video-file').disabled=!!c.video;$('#upload-video').hidden=!!c.video;$('#record-video').hidden=!!c.video;$('#camera-video').disabled=!!c.video;$('#load-video').hidden=!c.video;$('#video-info').textContent=c.video?c.video.name+' · '+(c.video.size/1024/1024).toFixed(2)+' MB · '+(c.video.processing?.compressed?'壓縮版（無聲音）；原檔 '+(c.video.processing.sourceSize/1048576).toFixed(2)+' MB，請老師自行保留':'原始影片')+' · 上傳檔 SHA-256：'+c.video.sha256:'尚未上傳影片';
 $('#frames').replaceChildren();for(const f of frames){const figure=node('figure'),img=node('img');img.alt='影片 '+(f.time??0).toFixed(2)+' 秒 · '+f.part;figure.append(img);if(f.local)img.src=f.jpeg;else media(f.id).then(blob=>{if(!img.isConnected)return;const url=URL.createObjectURL(blob);urls.push(url);img.src=url;if(user)previewCover();}).catch(e=>say(e.message,true));img.onclick=()=>{const d=node('dialog'),full=node('img'),close=node('button','關閉');full.src=img.src;full.alt=img.alt;d.append(close,full);document.body.append(d);close.onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();};figure.append(node('p',(f.time??0).toFixed(2)+' 秒 · '+f.part));if(user){const label=node('label'),check=node('input');check.type='checkbox';check.checked=f.checked;check.disabled=!draft;check.onchange=()=>{f.checked=check.checked;listCovers($('#cover').value);};label.append(check,document.createTextNode(' 確認此張可供辨識'));figure.append(label);if(f.local){const select=node('select');select.setAttribute('aria-label','候選照片植物部位');PARTS.forEach(p=>select.add(new Option(p,p)));select.value=f.part;select.onchange=()=>{f.part=select.value;listCovers($('#cover').value);};figure.append(select);}}$('#frames').append(figure);}
 if(user)listCovers(frames.findIndex(f=>f.id&&f.id===c.selected[0]));
 $('#responses').replaceChildren();for(const r of c.replies){const wrap=node('article');wrap.className='response';wrap.append(node('h4',r.expert+' · '+r.at),node('p','建議：'+(r.name||'尚無法確認')+' '+r.scientificName+' '+r.family+'\n信心：'+r.confidence+'\n依據：'+r.basis+'\n補拍需求：'+(r.needs||'未填寫')));if(user&&c.status==='responded'&&r.shareVersion===c.shareVersion&&r.name){const b=node('button','確認採用「'+r.name+'」並更新清冊');b.onclick=()=>{if(!confirm('確認採用專家建議「'+r.name+'」？這會更新全站樹名，原始名稱與 GPS 保留。'))return;task(async()=>{const result=await api('approve',{version:c.version,replyId:r.id,confirmed:true});await loadCase();say('已核准並提交 '+result.commit.slice(0,7)+'，部署完成後全站樹名更新。');});};wrap.append(b);}$('#responses').append(wrap);}if(c.approval)$('#responses').append(node('p','已核准：'+c.approval.name+' · 提交 '+c.approval.commit+' · '+c.approval.at));
}
$('#create').onclick=()=>task(async()=>{if(!tree)throw Error('找不到校樹');c=null;c=await api('',{label:tree.label,originalName:tree.species,question:$('#question').value});frames=[];resetVideo();$('#share-url').value='';render();await listCases();say('草稿已建立，請上傳原始影片。');});
async function candidates(blob,durationHint){say('正在擷取候選照片…');frames=await extractFrames(blob,+$('#samples').value,(i,n)=>say('擷取候選照片 '+i+'／'+n),durationHint);render();say('請逐張放大檢查、標註植物部位，勾選可供辨識的照片。');}
async function processVideo(source){const file=normalizeVideoFile(source);if(!file||file.size>200*1024*1024)throw Error('請選取 200 MB 以下的影片');if(!$('#rights').checked)throw Error('請先確認影片與聲音的分享權利');if(!['video/mp4','video/webm','video/quicktime'].includes(file.type))throw Error('請選取 MP4、WebM 或 MOV');const encoded=await compressVideo(file,p=>say(p===null?'壓縮已暫停，請回到此分頁繼續。':'正在本機壓縮影片 '+p+'%，約需影片播放時間，請保持此頁開啟。'));const hash=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');encoded.info.sourceSha256=await hash(file);say('上傳 '+(encoded.info.compressed?'壓縮版':'較小原檔')+'：'+(file.size/1048576).toFixed(2)+' → '+(encoded.file.size/1048576).toFixed(2)+' MB…');const result=await api('video',undefined,encoded.file,encoded.info);if(await hash(encoded.file)!==result.sha256)throw Error('上傳影片雜湊核對失敗');await loadCase();await candidates(file); }
$('#extract').onclick=()=>task(async()=>{videoBlob=videoBlob||await media(c.video.id);await candidates(videoBlob,c.video.processing?.duration);});
$('#load-video').onclick=()=>task(async()=>{say('正在載入雲端影片…');videoBlob=videoBlob||await media(c.video.id);if(videoURL)URL.revokeObjectURL(videoURL);videoURL=URL.createObjectURL(videoBlob);$('#original-video').src=videoURL;$('#original-video').hidden=false;$('#download-video').href=videoURL;$('#download-video').download=c.video.name;$('#download-video').hidden=false;say('雲端影片已載入，可播放或下載。');});
$('#make-share').onclick=()=>task(async()=>{if(!$('#confirmed').checked)throw Error('請先確認已檢查候選照片');const cover=frames[$('#cover').value];
 if(!cover?.checked||$('#preview').hidden)throw Error('請勾選照片並確認縮圖已載入');
 // The preview service reads selected[0].
 const selected=[cover,...frames.filter(f=>f.checked&&f!==cover)];
 for(const f of selected.filter(f=>f.local)){say('正在儲存確認照片…');const result=await api('frame',{version:c.version,jpeg:f.jpeg,time:f.time,part:f.part});c.version=result.version;Object.assign(f,result.frame,{local:false});}const result=await api('share',{version:c.version,selected:selected.map(f=>f.id),confirmed:true,days:+$('#days').value});await loadCase();if(!result.previewKey)throw Error('分享預覽尚未啟用，請更新服務後重新產生連結');const url=new URL(uploadServiceURL+'/expert-preview/'+treeId+'/'+c.id+'/'+result.previewKey);url.hash='token='+result.token;$('#share-url').value=url.href;$('#copy').disabled=false;say('已產生專家連結，有效至 '+new Date(result.expiresAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})+'。請自行傳給專家。');});
$('#copy').onclick=()=>task(async()=>{const url=$('#share-url').value;if(!url)throw Error('請先確認照片並產生專家連結');await navigator.clipboard.writeText(expertHelpMessage(c,url));say('已複製求助標題與專家連結，請貼到 LINE 或郵件。');});
$('#revoke').onclick=()=>task(async()=>{await api('revoke',{version:c.version});await loadCase();say('分享已撤銷；舊連結無法再讀取或回覆。');});
$('#reply').onsubmit=e=>{e.preventDefault();task(async()=>{const body=Object.fromEntries(new FormData(e.target));await api('reply',body);await loadCase();say('辨識意見與補拍需求已送出，等待管理者確認。');});};
async function initialize(){if(!/^MOE\d+$/.test(treeId||''))throw Error('請從校樹的「請專家協助辨識」進入');if(shareToken){$('#login').hidden=true;$('#admin').hidden=true;if(!caseId)throw Error('分享連結不完整');c={id:caseId};await loadCase();$('#tree-title').textContent=c.label+' · '+c.originalName;return;}
 const base='https://www.gstatic.com/firebasejs/13.2.0/',[app,auth]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);authAPI=auth;authSession=auth.getAuth(app.getApps().length?app.getApp():app.initializeApp(firebaseConfig));auth.onIdTokenChanged(authSession,async next=>{const ticket=++authGeneration;try{user=null;$('#admin').hidden=true;$('#case').hidden=true;if(!next){say('請使用管理者帳號登入，或開啟老師提供的專家連結。');return;}const {claims}=await next.getIdTokenResult();if(ticket!==authGeneration||authSession.currentUser!==next)return;if(!isAtlasAdmin(claims))throw Error('此帳號沒有管理權限');user=next;$('#login').hidden=true;const r=await fetch('./data.json',{cache:'no-store'});tree=(await r.json()).points.find(t=>t.id===treeId&&t.topic==='carbon');if(!tree)throw Error('清冊找不到此株');$('#tree-title').textContent=tree.label+' · '+tree.species;$('#admin').hidden=false;await listCases();if(caseId){c={id:caseId};await loadCase();}say('請選擇案件或建立新案件。');}catch(e){say(e.message,true);}});
}
$('#login').onclick=()=>task(async()=>{if(!authAPI)throw Error('登入功能尚未就緒');await authAPI.signInWithPopup(authSession,new authAPI.GoogleAuthProvider());});
initialize().catch(e=>say(e.message,true));window.addEventListener('pagehide',()=>{release();if(videoURL)URL.revokeObjectURL(videoURL);});
$('#upload-video').onclick=()=>task(()=>processVideo(capturedSource||$('#video-file').files[0]));
$('#video-file').onchange=()=>{capturedSource=null;};
$('#record-video').onclick=()=>{if(busy||!user||!c||c.status!=='draft'||c.video)return say('請先建立或開啟未上傳影片的草稿案件',true);if(!$('#rights').checked)return say('錄影前請先勾選影片及聲音的分享權利',true);recordingCase=c.id;$('#camera-video').value='';say('請在系統相機錄影，完成返回此頁後會自動處理。');$('#camera-video').click();};
$('#camera-video').onchange=()=>{const file=$('#camera-video').files[0];if(!file)return say('未選取錄影，尚未上傳。');if(!c||c.id!==recordingCase||c.video||c.status!=='draft')return say('案件已切換，請重新選取影片，避免上傳到錯誤校樹',true);capturedSource=file;task(()=>processVideo(file));};$('#share-native').onclick=()=>task(async()=>{const url=$('#share-url').value;if(!url)throw Error('請先確認候選照片並產生專家連結');try{if(navigator.share){await navigator.share({title:expertHelpTitle(c),text:'請協助確認樹種，並提供辨識依據與補拍需求。',url});say('已開啟系統分享。');}else{await navigator.clipboard.writeText(expertHelpMessage(c,url));say('已複製求助標題與專家 URL，請貼給專家。');}}catch(e){if(e.name==='AbortError')say('已取消分享，連結仍可複製。');else throw e;}});
