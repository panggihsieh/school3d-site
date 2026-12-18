import {plantGpsCsv} from './plant-gps-csv.js';
import {firebaseConfig,adminEmail} from '../firebase-config.js';
import {isAtlasAdmin} from '../admin-auth.js?v=atlas1';
import {checkAtlasAccess} from './atlas-access.js?v=1';
const el=id=>document.getElementById(id);
const say=text=>el('save-state').textContent=text;
const local=['localhost','127.0.0.1'].includes(location.hostname);
let editor,revision=null,doc,db,api,ready=false;
const loading=el('atlas-loading');
function stage(step,message){
 el('atlas-progress').value=step;
 el('access').textContent=message;
}
function failed(message){
 loading.hidden=false;
 el('atlas-progress').hidden=true;
 el('atlas-retry').hidden=false;
 el('access').textContent=message;
}
el('atlas-retry').onclick=()=>location.reload();
const backup='danan-atlas-saved-v1';
function goToLogin(){
 loading.hidden=true;
 el('workspace').hidden=true;
 el('paper').hidden=true;
 location.replace('./atlas-login.html');
}
function enable(){
 if(!ready||!editor)return;
 loading.hidden=true;
 el('workspace').hidden=false;
 el('save-map').disabled=false;
 el('restore-map').disabled=false;
}
async function loadMap(){
 const {editorReady}=await import('./aerial-trees.js?v=fast-atlas-1');
 return editorReady;
}
function openSaved(snapshot){
 if(!snapshot)return false;
 const v=JSON.parse(snapshot);
 if(editor.hasDraft()&&(JSON.stringify(editor.read().anchors)!==JSON.stringify(v.anchors)||JSON.stringify(editor.read().treeLocks||[])!==JSON.stringify(v.treeLocks||[])))return false;
 editor.restore(v);share(editor.lesson());return true;
}
async function connect(){
 const base='https://www.gstatic.com/firebasejs/13.2.0/';
 const [app,auth,fire]=await Promise.all(['app','auth','firestore'].map(n=>import(base+'firebase-'+n+'.js')));
 const instance=app.initializeApp(firebaseConfig),session=auth.getAuth(instance);
 apiUser=()=>session.currentUser.uid;api=fire;db=fire.getFirestore(instance);doc=fire.doc(db,'treeAtlas','aerial20261214');
 el('logout-admin').onclick=()=>auth.signOut(session);
 let generation=0,owner;
 auth.onIdTokenChanged(session,async user=>{
  const check=++generation;
  if(!user||(owner&&user.uid!==owner))return goToLogin();
  el('logout-admin').hidden=false;
  try{
   const {claims,token}=await user.getIdTokenResult();
   if(check!==generation||session.currentUser!==user)return;
   if(!isAtlasAdmin(claims))return goToLogin();
   if(ready)return;
   stage(2,'正在核對管理權限…');
   const access=await checkAtlasAccess(token);
   if(check!==generation||session.currentUser!==user)return;
   if(!access.authorized)return goToLogin();
   owner=user.uid;
   el('atlas-preview').hidden=false;
   stage(3,'正在載入校樹清冊、植物碳圖與存檔…');
   const archive=local?null:fire.getDocFromServer(doc);
   const [mapEditor,snap]=await Promise.all([loadMap(),archive]);
   if(check!==generation||session.currentUser!==user)return;
   editor=mapEditor;
   stage(4,'正在核對校準與鎖定樹位…');
   if(local){
    el('access').textContent='本機預覽 · 不寫入雲端';
    openSaved(localStorage.getItem(backup));
    ready=true;say('儲存至此瀏覽器，可匯出檔案帶到正式後台。');enable();return;
   }
   revision=snap.data()?.revision||0;
   el('access').textContent='管理者 · '+adminEmail;
   const loaded=revision&&openSaved(snap.data().snapshot);
   ready=true;enable();
   say(revision?'雲端第 '+revision+' 版。'+(loaded?'已載入。':'目前顯示本機草稿，按「載入存檔」可還原雲端版。'):'尚未建立雲端存檔。');
  }catch{
   if(check!==generation)return;
   el('workspace').hidden=true;
   el('paper').hidden=true;
   ready=false;
   failed('無法完成權限或地圖資料核對，請確認網路後重試。');
  }
 });
}
el('save-map').onclick=async()=>{
 const snapshot=JSON.stringify(editor.read()),lesson=editor.lesson();
 el('restore-map').disabled=true;
 el('save-map').disabled=true;
 try{
  if(local){localStorage.setItem(backup,snapshot);share(lesson);say('已儲存本機互動圖 · '+new Date().toLocaleTimeString());return;}
  const expected=revision,next=expected+1;
  await api.runTransaction(db,async tx=>{
   const prior=await tx.get(doc);
   if((prior.data()?.revision||0)!==expected)throw Error('conflict');
   tx.set(doc,{snapshot,revision:next,updatedBy:apiUser(),updatedAt:api.serverTimestamp()});
  });
  revision=next;share(lesson);say('已儲存雲端第 '+revision+' 版 · '+new Date().toLocaleTimeString());
 }catch(e){say(e.message==='conflict'?'其他裝置已更新。請先匯出草稿，再載入最新存檔。':'儲存失敗，請檢查連線或匯出備份。');}
 finally{el('save-map').disabled=false;el('restore-map').disabled=false;}
};
el('restore-map').onclick=async()=>{
 try{
  const data=local?{snapshot:localStorage.getItem(backup)}:(await api.getDocFromServer(doc)).data();
  if(!data?.snapshot){say('尚無存檔');return;}
  if(!confirm('載入存檔會取代本機目前的調整，繼續嗎？'))return;
  editor.restore(JSON.parse(data.snapshot));share(editor.lesson());revision=data.revision||0;say('已載入'+(local?'本機存檔':'雲端第 '+revision+' 版'));
 }catch{say('無法載入，請確認存檔與網路。');}
};
el('export-gps').onclick=()=>{
 if(!ready||!editor)return;
 const plants=editor.inventory();
 const link=document.createElement('a');
 const url=URL.createObjectURL(new Blob([plantGpsCsv(plants)],{type:'text/csv;charset=utf-8'}));
 link.href=url;
 link.download='大南國小校樹GPS-'+new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'})+'.csv';
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
 say('已產生 '+plants.length+' 筆校樹清冊，使用原始 GPS，不含圖上拖曳調整。');
};
el('export-map').onclick=()=>{
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(editor.read(),null,2)],{type:'application/json'}));
 link.download='school3d-atlas-'+Date.now()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
el('import-map').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{if(file.size>64000)throw Error();editor.restore(JSON.parse(await file.text()));say('已匯入草稿，確認後請按「儲存互動圖」。');}
 catch{say('校準檔格式不符，請選擇本頁匯出的 JSON。');}
 e.target.value='';
};
let apiUser;
function share(lesson){
 const link=el('student-link'),copy=el('copy-lesson'),count=lesson.points.length;
 link.hidden=copy.hidden=!count;
 el('lesson-state').textContent=count?'已存 '+count+' 棵 · 連結只包含本次存檔':'尚未選取上課用樹木';
 if(!count){link.removeAttribute('href');return;}
 const url=new URL(location.href);
 url.hash='find='+btoa(JSON.stringify(lesson));
 link.href=url.href;
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(link.href);el('lesson-state').textContent='已複製 '+count+' 棵樹的學生連結';}
  catch{prompt('請複製學生連結',link.href);}
 };
}
const student=location.hash.startsWith('#find=');
window.addEventListener('hashchange',()=>location.reload());
if(!student)window.addEventListener('pageshow',event=>{
 if(event.persisted){
  el('workspace').hidden=true;
  el('paper').hidden=true;
  location.reload();
 }
});
if(student)stage(2,'正在載入找樹任務…');
(student?loadMap():connect()).then(()=>{if(student)loading.hidden=true;}).catch(()=>{
 failed(student?'找樹連結無法開啟，請向老師索取新連結。':'無法連線，請重新整理。');
});
