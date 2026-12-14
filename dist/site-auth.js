import {firebaseConfig} from './firebase-config.js';
import {isAuthorizedAdmin,isAtlasAdmin} from './admin-auth.js?v=atlas1';
const logout=document.querySelector('#site-logout');
const login=document.querySelector('#teacher-login');
const mobile=document.querySelector('#mobile-admin');
const signIn=document.querySelector('#mobile-admin-login');
const statusText=document.querySelector('#mobile-admin-status');
const signInLabel=document.querySelector('#mobile-admin-label');
const atlas=document.querySelector('#atlas-entry');
function showLogin(label,message='',busy=false){
 atlas.hidden=true;
 mobile.hidden=false;
 signIn.disabled=busy;
 signInLabel.textContent=label;
 statusText.textContent=message;
}
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
async function start(){
 const base='https://www.gstatic.com/firebasejs/13.2.0/';
 const [app,api]=await Promise.all([import(`${base}firebase-app.js`),import(`${base}firebase-auth.js`)]);
 const auth=api.getAuth(app.getApps().length?app.getApp():app.initializeApp(firebaseConfig));
 const announce=()=>document.dispatchEvent(new CustomEvent('campus-admin-change',{detail:{user:isAuthorizedAdmin(auth.currentUser)?auth.currentUser:null}}));document.addEventListener('campus-admin-request',announce);
 signIn.onclick=async()=>{
  const provider=new api.GoogleAuthProvider();
  if(auth.currentUser)provider.setCustomParameters({prompt:'select_account'});
  showLogin('登入中…','',true);
  try{
   await api.signInWithPopup(auth,provider);
  }catch{
   if(atlas.hidden)showLogin('重新登入','登入未完成。請用 Safari 或 Chrome 開啟首頁，允許彈出視窗後再試。');
  }
 };
 let check=0;
 api.onIdTokenChanged(auth,async user=>{
  const current=++check;
  if(!user)return showLogin('Google 登入後使用');
  showLogin('確認權限中…','',true);
  try{
   const {claims}=await user.getIdTokenResult();
   if(current!==check||auth.currentUser!==user)return;
   if(!isAtlasAdmin(claims))return showLogin('切換帳號','此帳號沒有校樹定位權限，請使用管理員帳號。');
   mobile.hidden=true;
   atlas.hidden=false;
  }catch{
   if(current===check)showLogin('重新登入','無法確認權限，請重新登入。');
  }
 });
 api.onAuthStateChanged(auth,user=>{const admin=isAuthorizedAdmin(user);announce();logout.hidden=!admin;document.querySelector('#photo-upload-entry').hidden=!admin;login.textContent=admin?'教師後台':'教師登入';});
 logout.addEventListener('click',async()=>{
  logout.disabled=true;
  try{await api.signOut(auth);}catch{alert('登出失敗，請稍後重試。');}finally{logout.disabled=false;}
 });
}
start().catch(()=>{
 showLogin('暫時無法登入','無法連線至登入服務，請使用 Safari 或 Chrome 重新開啟。',true);
 logout.hidden=true;
 document.querySelector('#photo-upload-entry').hidden=true;
});
