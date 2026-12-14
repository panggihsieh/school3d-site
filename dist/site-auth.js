import {firebaseConfig} from './firebase-config.js';
import {isAuthorizedAdmin,isAtlasAdmin} from './admin-auth.js?v=atlas1';
const logout=document.querySelector('#site-logout');
const login=document.querySelector('#teacher-login');
async function start(){
 const base='https://www.gstatic.com/firebasejs/13.2.0/';
 const [app,api]=await Promise.all([import(`${base}firebase-app.js`),import(`${base}firebase-auth.js`)]);
 const auth=api.getAuth(app.getApps().length?app.getApp():app.initializeApp(firebaseConfig));
 const announce=()=>document.dispatchEvent(new CustomEvent('campus-admin-change',{detail:{user:isAuthorizedAdmin(auth.currentUser)?auth.currentUser:null}}));document.addEventListener('campus-admin-request',announce);
 const atlas=document.querySelector('#atlas-entry');
 let check=0;
 api.onIdTokenChanged(auth,async user=>{
  const current=++check;
  atlas.hidden=true;
  if(!user)return;
  try{
   const {claims}=await user.getIdTokenResult();
   if(current===check&&auth.currentUser===user)atlas.hidden=!isAtlasAdmin(claims);
  }catch{ /* Keep the entry hidden when verification fails. */ }
 });
 api.onAuthStateChanged(auth,user=>{const admin=isAuthorizedAdmin(user);announce();logout.hidden=!admin;document.querySelector('#photo-upload-entry').hidden=!admin;login.textContent=admin?'教師後台':'教師登入';});
 logout.addEventListener('click',async()=>{
  logout.disabled=true;
  try{await api.signOut(auth);}catch{alert('登出失敗，請稍後重試。');}finally{logout.disabled=false;}
 });
}
start().catch(()=>{logout.hidden=true;document.querySelector('#photo-upload-entry').hidden=true;});
