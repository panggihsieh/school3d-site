import {firebaseConfig} from '../firebase-config.js';
import {isAtlasAdmin} from '../admin-auth.js?v=atlas1';
import {uploadServiceURL} from '../field-config.js';
export function fingerprint(value){
 const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;
 return JSON.stringify(sort(value));
}
export async function connectLayerCloud(adapter){
 const el=id=>document.getElementById(id),say=text=>el('cloud-status').textContent=text;
 const endpoint=uploadServiceURL+'/campus/layers';let revision=null,lastApplied=null,latest=null,user=null,busy=false,refreshing=false;
 const update=()=>{el('publishGlobal').disabled=busy||!user||revision===null;el('loadGlobal').disabled=busy||!latest;};
 const normalize=value=>adapter.validate(value);
 async function refresh(){
  if(refreshing||busy)return;refreshing=true;
  try{
   const response=await fetch(endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)}),data=await response.json();
   if(!response.ok)throw Error(response.status===404?'全局同步後端尚未部署':data.error||'雲端讀取失敗');
   if(!Number.isSafeInteger(data.revision)||data.revision<0)throw Error('雲端版本格式錯誤');
   data.settings=normalize(data.settings);latest=data;
   const current=fingerprint(normalize(adapter.read())),remote=fingerprint(data.settings);
   if(revision===null){
    revision=data.revision;lastApplied=remote;
    if(current===remote||!adapter.hasLocalDraft()){adapter.apply(data.settings);say(`全站第 ${revision} 版已同步；每 5 秒檢查更新。`);}
    else say(`全站第 ${revision} 版已讀取；保留本機草稿。可發布目前草稿，或載入全站最新版。`);
   }else if(data.revision!==revision){
    if(current!==lastApplied)say(`全站已更新至第 ${data.revision} 版；本頁有未發布調整，未覆蓋。請先匯出草稿，再載入最新版。`);
    else{adapter.apply(data.settings);revision=data.revision;lastApplied=remote;say(`已即時同步全站第 ${revision} 版。`);}
   }
  }catch(error){say('全局同步尚未連線：'+error.message+'。本機調整仍保留。');}
  finally{refreshing=false;update();}
 }
 el('loadGlobal').onclick=()=>{
  if(!latest)return;
  if(fingerprint(normalize(adapter.read()))!==lastApplied&&!confirm('載入全站最新版會取代目前未發布調整。已匯出備份，繼續？'))return;
  adapter.apply(latest.settings);revision=latest.revision;lastApplied=fingerprint(latest.settings);say(`已載入全站第 ${revision} 版。`);update();
 };
 el('publishGlobal').onclick=async()=>{
  if(!user||revision===null||busy)return;
  busy=true;update();say('正在發布到全站…');
  try{
   const settings=normalize(adapter.read()),token=await user.getIdToken();
   const response=await fetch(endpoint,{method:'POST',credentials:'omit',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({expectedRevision:revision,settings}),signal:AbortSignal.timeout(20000)}),data=await response.json();
   if(!response.ok)throw Error(data.error||'全站發布失敗');
   latest=data;revision=data.revision;lastApplied=fingerprint(normalize(data.settings));adapter.saveLocal();say(`已發布全站第 ${revision} 版，其他裝置會在約 5 秒內讀取。`);
  }catch(error){say(error.message+'；本機草稿未刪除。');}
  finally{busy=false;update();}
 };
 if(['localhost','127.0.0.1'].includes(location.hostname)){say('本機預覽不寫入正式全站服務。');el('cloudLogin').disabled=true;update();return;}
 await refresh();
 setInterval(()=>{if(document.visibilityState==='visible')refresh();},5000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});
 try{
  const base='https://www.gstatic.com/firebasejs/13.2.0/';
  const [app,auth]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);
  const session=auth.getAuth(app.getApps().length?app.getApp():app.initializeApp(firebaseConfig));
  auth.onIdTokenChanged(session,async next=>{
   user=null;update();if(!next)return;
   try{const {claims}=await next.getIdTokenResult();if(session.currentUser!==next)return;if(isAtlasAdmin(claims)){user=next;el('cloudLogin').textContent='管理員已登入';}else el('cloudLogin').textContent='此帳號無全站發布權限';}catch{el('cloudLogin').textContent='請重新登入管理員';}update();
  });
  el('cloudLogin').onclick=async()=>{
   try{const provider=new auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await auth.signInWithPopup(session,provider);}
   catch{say('管理員登入未完成，請允許登入視窗後重試。');}
  };
 }catch{say('管理員登入服務無法載入；仍可讀取全站與保存本機草稿。');}
}
