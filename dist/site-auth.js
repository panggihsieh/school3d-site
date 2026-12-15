import {firebaseConfig} from './firebase-config.js';
import {isAuthorizedAdmin,isAtlasAdmin} from './admin-auth.js?v=atlas1';
const logout=document.querySelector('#site-logout');
const login=document.querySelector('#teacher-login');
const mobile=document.querySelector('#mobile-admin');
const atlas=document.querySelector('#atlas-entry');
function setAtlasAccess(authorized){
 atlas.hidden=!authorized;
 mobile.hidden=authorized;
}
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
async function start(){
 const base='https://www.gstatic.com/firebasejs/13.2.0/';
 const [app,api]=await Promise.all([import(`${base}firebase-app.js`),import(`${base}firebase-auth.js`)]);
 const auth=api.getAuth(app.getApps().length?app.getApp():app.initializeApp(firebaseConfig));
 login.addEventListener('click',async event=>{
  event.preventDefault();
  if(isAuthorizedAdmin(auth.currentUser)){location.assign('./field.html');return;}
  if(login.getAttribute('aria-busy')==='true')return;
  login.setAttribute('aria-busy','true');
  const status=document.querySelector('#schooliam-status');status.textContent='請在 Google 視窗中完成教師登入。';
  try{
   const provider=new api.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
   const {user}=await api.signInWithPopup(auth,provider);
   if(!isAuthorizedAdmin(user)){await api.signOut(auth);status.textContent='此帳號沒有教師後台權限，請使用指定管理員帳號。';return;}
   location.assign('./field.html');
  }catch{status.textContent='登入未完成，請允許彈出視窗後再試。';}
  finally{login.removeAttribute('aria-busy');}
 });
 const announce=()=>document.dispatchEvent(new CustomEvent('campus-admin-change',{detail:{user:isAuthorizedAdmin(auth.currentUser)?auth.currentUser:null}}));document.addEventListener('campus-admin-request',announce);
 let layoutUser=null;const announceLayout=()=>document.dispatchEvent(new CustomEvent('campus-layout-admin-change',{detail:{user:layoutUser}}));document.addEventListener('campus-layout-admin-request',announceLayout);
 let check=0;
 api.onIdTokenChanged(auth,async user=>{
  const current=++check;
  setAtlasAccess(false);layoutUser=null;announceLayout();
  if(!user)return;
  try{
   const {claims}=await user.getIdTokenResult();
   if(current!==check||auth.currentUser!==user)return;
   setAtlasAccess(isAtlasAdmin(claims));layoutUser=isAtlasAdmin(claims)?user:null;announceLayout();
  }catch{
   if(current===check)setAtlasAccess(false);
  }
 });
 api.onAuthStateChanged(auth,user=>{const admin=isAuthorizedAdmin(user);announce();logout.hidden=!admin;document.querySelector('#photo-upload-entry').hidden=!admin;login.textContent=admin?'教師後台':'教師登入';});
 logout.addEventListener('click',async()=>{
  logout.disabled=true;
  try{await api.signOut(auth);}catch{alert('登出失敗，請稍後重試。');}finally{logout.disabled=false;}
 });
}
start().catch(()=>{
 setAtlasAccess(false);
 logout.hidden=true;
 document.querySelector('#photo-upload-entry').hidden=true;
});
