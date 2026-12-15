import {validateObjects} from '../map-object-state.js';
import {firebaseConfig} from '../firebase-config.js';
import {isAtlasAdmin} from '../admin-auth.js?v=atlas1';
import {endpoint,isPreview,pollLayers,readPublication,validatePublication} from './layer-feed.js?v=4';
import {DEFAULT_SHARED_SETTINGS} from './layer-published-default.js?v=4';
export function fingerprint(value){
 const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;
 // A saved per-station override may contain just one field. The server
 // validates and returns the equivalent, fully resolved station style.
 if(value)value={...value,objectState:validateObjects(value.objectState)};
 const stations=value?.stationState;
 if(stations)value={...value,stationState:{labelMode:'id',...stations,points:stations.points.map(p=>
  p.style?{...p,style:{...stations.style,...p.style}}:p)}};
 return JSON.stringify(sort(value));
}
// v0.3.136 saved the original 16 px seed without marking it as published.
const original=structuredClone(DEFAULT_SHARED_SETTINGS);
delete original.stationState.labelMode;
original.stationState.style.fontSize=16;
const oldSeed=fingerprint(original);
export function shouldFollow({current,remote,lastApplied,initial,restored}){
 if(current===remote)return true;
 if(lastApplied!==null)return current===lastApplied;
 if(current!==initial)return false;
 return !restored||restored.synced===true||(restored.synced===undefined&&current===oldSeed);
}
export function verifyPublishedSettings(sent,received){
 if(fingerprint(sent)!==fingerprint(received)){
  throw Error('雲端回傳的設定與送出內容不一致，請保留草稿並稍後再試');
 }
}
export async function connectLayerCloud(adapter){
 const el=id=>document.getElementById(id),say=text=>el('cloud-status').textContent=text;
 let revision=null,lastApplied=null,latest=null,user=null,busy=false,refreshing=false,disconnected=false;
 const canLoad=()=>!!user&&!busy&&!!latest;
 const canPublish=()=>canLoad()&&revision!==null&&latest.revision===revision&&!!latest.settings.stationState.labelMode;
 const update=()=>{
  el('cloud').dataset.admin=String(!!user);
  el('publishGlobal').disabled=!canPublish();
  el('loadGlobal').disabled=!canLoad();
 };
 const normalize=value=>adapter.validate(value);
 const currentKey=()=>fingerprint(normalize(adapter.read()));
 const synced=()=>say('全站第 '+revision+' 版已同步，每 5 秒檢查更新。');
 function accept(data,options){
  revision=data.revision;
  lastApplied=fingerprint(data.settings);
  adapter.remember(data,options);
 }
 async function refresh(){
  if(refreshing||busy)return;
  refreshing=true;
  try{
   const data=await readPublication();
   if(busy||data.revision<(latest?.revision??0))return;
   latest=data;
   const current=currentKey(),remote=fingerprint(data.settings);
   if(revision!==data.revision){
    const first=revision===null;
    if(shouldFollow({current,remote,lastApplied,initial:adapter.initial,restored:adapter.restored})){
     accept(data,{apply:current!==remote});
     if(first)synced();else say('已即時同步全站第 '+revision+' 版。');
    }else if(first){
     const base=adapter.restored?.baseRevision;
     revision=Number.isSafeInteger(base)&&base>=0&&base<data.revision?base:data.revision;
     lastApplied=remote;
     adapter.remember(data,{draftBase:revision});
     say('已讀取全站第 '+data.revision+' 版，已保留本機草稿。'+
      (revision===data.revision?'管理員可發布草稿或載入全站最新版。':'草稿來自較舊版本，請先匯出備份。'));
    }else{
     say('全站已更新至第 '+data.revision+' 版，已保留本機調整。可下載 JSON 備份。');
    }
   }else if(disconnected){
    if(current===remote)synced();else say('已重新連線到全站第 '+revision+' 版，保留本機草稿。');
   }
   disconnected=!data.settings.stationState.labelMode;
   if(disconnected)say('雲端尚未支援站點標籤，暫停發布。可先儲存到本機。');
  }catch(error){
   if(!busy){disconnected=true;say('全局同步尚未連線，'+error.message+'。本機調整仍保留。');}
  }finally{refreshing=false;update();}
 }
 el('loadGlobal').onclick=()=>{
  if(!canLoad())return;
  if(currentKey()!==lastApplied&&!confirm('載入全站最新版會取代目前未發布調整。已匯出備份，繼續？'))return;
  accept(latest,{apply:true,explicit:true});
  say('已載入全站第 '+revision+' 版。');update();
 };
 el('publishGlobal').onclick=async()=>{
  if(!canPublish())return;
  busy=true;update();say('正在發布到全站…');
  try{
   const settings=normalize(adapter.read());
   // A legacy JSON import is shown as IDs in the editor. Send that explicit
   // choice so the server need not infer it from another device's last edit.
   settings.stationState.labelMode??='id';
   if(adapter.beforePublish&&!adapter.beforePublish(settings)){say('已取消發布，保留本機調整。');return;}
   const token=await user.getIdToken();
   const response=await fetch(endpoint,{method:'POST',credentials:'omit',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({expectedRevision:revision,settings}),signal:AbortSignal.timeout(20000)});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'全站發布失敗');
   const posted=validatePublication(data);
   say('正在核對全站設定…');
   const saved=await readPublication();
   if(saved.revision!==posted.revision||posted.revision!==revision+1)throw Error('全站版本已變更，請先確認最新版');
   latest=saved;
   verifyPublishedSettings(settings,saved.settings);
   const unchanged=currentKey()===fingerprint(settings);
   accept(latest,{apply:false,explicit:unchanged});
   say('已發布全站第 '+revision+' 版。'+(unchanged?'其他裝置會在約 5 秒內讀取。':'發布期間的新調整仍保留在本頁，尚未發布。'));
  }catch(error){say(error.message+'。本機草稿未刪除。');}
  finally{busy=false;update();}
 };
 if(isPreview()){say('本機預覽不寫入正式全站服務。');el('cloudLogin').disabled=true;update();return;}
 pollLayers(refresh);
 try{
  const base='https://www.gstatic.com/firebasejs/13.2.0/';
  const [app,auth]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);
  const session=auth.getAuth(app.getApps().length?app.getApp():app.initializeApp(firebaseConfig));
  auth.onIdTokenChanged(session,async next=>{
   const label=el('cloudLoginLabel');
   user=null;label.textContent='管理員登入';update();if(!next)return;
   try{
    const {claims}=await next.getIdTokenResult();
    if(session.currentUser!==next)return;
    if(isAtlasAdmin(claims)){user=next;label.textContent='管理員已登入';}
    else label.textContent='切換管理員帳號';
   }catch{
    if(session.currentUser!==next)return;
    label.textContent='請重新登入管理員';
   }
   update();
  });
  el('cloudLogin').onclick=async()=>{
   try{const provider=new auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await auth.signInWithPopup(session,provider);}
   catch{say('管理員登入未完成，請允許登入視窗後重試。');}
  };
  el('cloudLogin').disabled=false;
 }catch{say('管理員登入服務無法載入；仍可讀取全站與保存本機草稿。');}
}
