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
 const announce=()=>document.dispatchEvent(new CustomEvent('campus-admin-change',{detail:{user:isAuthorizedAdmin(auth.currentUser)?auth.currentUser:null}}));document.addEventListener('campus-admin-request',announce);
 let check=0;
 api.onIdTokenChanged(auth,async user=>{
  const current=++check;
  setAtlasAccess(false);
  if(!user)return;
  try{
   const {claims}=await user.getIdTokenResult();
   if(current!==check||auth.currentUser!==user)return;
   setAtlasAccess(isAtlasAdmin(claims));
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
