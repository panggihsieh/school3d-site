import {firebaseConfig} from '../firebase-config.js';
import {isAtlasAdmin} from '../admin-auth.js?v=atlas1';

const button=document.getElementById('login-admin');
const message=document.getElementById('access');

function offerLogin(text,changeAccount=false){
 message.textContent=text;
 button.textContent=changeAccount?'切換 Google 帳號':'使用 Google 帳號登入';
 button.disabled=false;
}

async function start(){
 const base='https://www.gstatic.com/firebasejs/13.2.0/';
 const [app,auth]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);
 const session=auth.getAuth(app.initializeApp(firebaseConfig));
 button.onclick=async()=>{
  button.disabled=true;
  message.textContent='請在 Google 視窗中完成登入。';
  try{
   const provider=new auth.GoogleAuthProvider();
   if(session.currentUser)provider.setCustomParameters({prompt:'select_account'});
   await auth.signInWithPopup(session,provider);
  }catch{
   offerLogin('登入未完成。請用 Safari 或 Chrome 開啟，允許彈出視窗後再試。',!!session.currentUser);
  }
 };
 let generation=0;
 auth.onIdTokenChanged(session,async user=>{
  const current=++generation;
  if(!user)return offerLogin('請使用管理員帳號登入，驗證成功後會自動開啟校樹地圖。');
  button.disabled=true;
  message.textContent='正在確認管理員權限…';
  try{
   const {claims}=await user.getIdTokenResult();
   if(current!==generation||session.currentUser!==user)return;
   if(!isAtlasAdmin(claims))return offerLogin('此帳號沒有校樹定位權限，請切換至管理員帳號。',true);
   location.replace('./aerial-review.html');
  }catch{
   if(current===generation)offerLogin('無法確認權限，請檢查網路後重新登入。',true);
  }
 });
}
start().catch(()=>{
 message.textContent='無法連線至登入服務。請檢查網路後重試。';
 button.disabled=false;
 button.textContent='重新載入';
 button.onclick=()=>location.reload();
});
