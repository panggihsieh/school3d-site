import {firebaseConfig} from './firebase-config.js';
import {isAuthorizedAdmin,isAtlasAdmin} from './admin-auth.js?v=atlas1';
const logout=document.querySelector('#site-logout');
const login=document.querySelector('#teacher-login');
const mobile=document.querySelector('#mobile-admin');
const signIn=document.querySelector('#mobile-admin-login');
const statusText=document.querySelector('#mobile-admin-status');
const hint=statusText.textContent;
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
async function start(){
 const base='https://www.gstatic.com/firebasejs/13.2.0/';
 const [app,api]=await Promise.all([import(`${base}firebase-app.js`),import(`${base}firebase-auth.js`)]);
 const auth=api.getAuth(app.getApps().length?app.getApp():app.initializeApp(firebaseConfig));
 const announce=()=>document.dispatchEvent(new CustomEvent('campus-admin-change',{detail:{user:isAuthorizedAdmin(auth.currentUser)?auth.currentUser:null}}));document.addEventListener('campus-admin-request',announce);
 const atlas=document.querySelector('#atlas-entry');
 signIn.onclick=async()=>{
  signIn.disabled=true;
  try{
   if(auth.currentUser)await api.signOut(auth);
   else await api.signInWithPopup(auth,new api.GoogleAuthProvider());
  }catch{
   statusText.textContent='登入未完成。請用 Safari 或 Chrome 開啟首頁，允許彈出視窗後再試。';
  }finally{signIn.disabled=false;}
 };
 let check=0;
 api.onIdTokenChanged(auth,async user=>{
  const current=++check;
  atlas.hidden=true;
  mobile.hidden=false;
  signIn.disabled=false;
  signIn.textContent=user?'登出並切換帳號':'Google 管理員登入';
  statusText.textContent=user?'正在確認校樹地圖權限…':hint;
  if(!user)return;
  try{
   const {claims}=await user.getIdTokenResult();
   if(current!==check||auth.currentUser!==user)return;
   mobile.hidden=isAtlasAdmin(claims);
   atlas.hidden=!mobile.hidden;
   if(atlas.hidden)statusText.textContent='此帳號沒有校樹定位權限，請使用管理員帳號。';
  }catch{
   if(current===check)statusText.textContent='無法確認權限，請重新整理。';
  }
 });
 api.onAuthStateChanged(auth,user=>{const admin=isAuthorizedAdmin(user);announce();logout.hidden=!admin;document.querySelector('#photo-upload-entry').hidden=!admin;login.textContent=admin?'教師後台':'教師登入';});
 logout.addEventListener('click',async()=>{
  logout.disabled=true;
  try{await api.signOut(auth);}catch{alert('登出失敗，請稍後重試。');}finally{logout.disabled=false;}
 });
}
start().catch(()=>{statusText.textContent="無法連線至登入服務，請使用 Safari 或 Chrome 重新開啟。";logout.hidden=true;document.querySelector('#photo-upload-entry').hidden=true;});
