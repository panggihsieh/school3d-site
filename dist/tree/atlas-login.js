import {firebaseConfig} from '../firebase-config.js';
import {isAtlasAdmin} from '../admin-auth.js?v=atlas1';
import {checkAtlasAccess} from './atlas-access.js?v=1';

const button=document.getElementById('login-admin');
const message=document.getElementById('access');

function unavailable(){
 message.textContent='無法確認登入狀態。請檢查網路後重試。';
 button.disabled=false;
 button.textContent='重新載入';
 button.onclick=()=>location.reload();
}

function showLock(seconds){
 const until=Date.now()+seconds*1000;
 message.textContent='此 IP 登入失敗次數過多，已暫停校樹管理員登入 15 分鐘。';
 button.disabled=true;
 function tick(){
  const left=Math.ceil((until-Date.now())/1000);
  if(left<=0){location.reload();return;}
  button.textContent='剩餘 '+Math.floor(left/60)+' 分 '+String(left%60).padStart(2,'0')+' 秒';
  setTimeout(tick,1000);
 }
 tick();
}

function offerLogin(text,changeAccount=false){
 message.textContent=text;
 button.textContent=changeAccount?'切換 Google 帳號':'使用 Google 帳號登入';
 button.disabled=false;
}

async function start(){
 const base='https://www.gstatic.com/firebasejs/13.2.0/';
 const [app,auth,status]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),checkAtlasAccess()]);
 if(status.retryAfter)return showLock(status.retryAfter);
 const session=auth.getAuth(app.initializeApp(firebaseConfig));
 await session.authStateReady();
 // A restored account or token refresh is not a new failed login attempt.
 if(session.currentUser){
  const {claims}=await session.currentUser.getIdTokenResult();
  if(isAtlasAdmin(claims))return location.replace('./aerial-review.html');
  offerLogin('此帳號沒有校樹定位權限，請切換至管理員帳號。',true);
 }else offerLogin('請使用管理員帳號登入，驗證成功後會自動開啟校樹地圖。');
 button.onclick=async()=>{
  button.disabled=true;
  message.textContent='請在 Google 視窗中完成登入。';
  let user;
  try{
   const provider=new auth.GoogleAuthProvider();
   if(session.currentUser)provider.setCustomParameters({prompt:'select_account'});
   user=(await auth.signInWithPopup(session,provider)).user;
  }catch{
   return offerLogin('登入未完成。請用 Safari 或 Chrome 開啟，允許彈出視窗後再試。',!!session.currentUser);
  }
  message.textContent='正在確認管理員權限…';
  try{
   const access=await checkAtlasAccess(await user.getIdToken());
   if(access.retryAfter)return showLock(access.retryAfter);
   if(!access.authorized)return offerLogin('此帳號沒有校樹定位權限。此 IP 再失敗 '+access.remaining+' 次將暫停登入 15 分鐘。',true);
   if(session.currentUser!==user)return location.reload();
   location.replace('./aerial-review.html');
  }catch{
   unavailable();
  }
 };
}
start().catch(unavailable);
