import {firebaseConfig} from './firebase-config.js';
import {isAuthorizedAdmin} from './admin-auth.js';
import {finishSchoolIam} from './schooliam.js';

try {
  const result = await finishSchoolIam();
  const base = 'https://www.gstatic.com/firebasejs/13.2.0/';
  const [app, api] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js')]);
  const auth = api.getAuth(app.getApps().length ? app.getApp() : app.initializeApp(firebaseConfig));
  const signed = await api.signInWithCustomToken(auth, result.token);
  if (!isAuthorizedAdmin(signed.user)) { await api.signOut(auth);throw Error('此帳號未獲校園管理授權。'); }
  location.replace('./field.html');
} catch (error) {
  const status = document.querySelector('#schooliam-status');status.textContent = error.message;status.setAttribute('role', 'alert');
}
