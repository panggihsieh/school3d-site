const bridge = 'https://schooliam-api-wbsmtcxqga-de.a.run.app/v1/firebase-login/';
const bindingKey = 'school3d-schooliam-binding';
export async function schoolIamRequest(action, data = {}) {
  const response = await fetch(bridge + action, {method: 'POST', credentials: 'omit', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({client_id: 'school3d', ...data}), signal: AbortSignal.timeout(20000)});
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'SchoolIAM 登入暫時無法完成。');
  return result;
}
export async function startSchoolIam() {
  const result = await schoolIamRequest('start');
  const url = new URL(result.url);
  if (url.origin !== 'https://school-iam.web.app' || url.pathname !== '/authorize.html' || !/^[A-Za-z0-9_-]{43}$/.test(result.binding)) throw Error('登入服務回應不正確。');
  sessionStorage.setItem(bindingKey, result.binding);
  location.assign(url.href);
}
export async function finishSchoolIam() {
  const query = new URLSearchParams(location.search), binding = sessionStorage.getItem(bindingKey);
  history.replaceState(null, '', './schooliam-callback.html');
  sessionStorage.removeItem(bindingKey);
  if (query.has('error') || query.getAll('code').length !== 1 || query.getAll('state').length !== 1 || !binding) throw Error('登入狀態已失效，請從原網站重新登入。');
  return schoolIamRequest('exchange', {code: query.get('code'), state: query.get('state'), binding});
}
for (const button of document.querySelectorAll('[data-schooliam-login]')) {
  button.addEventListener('click', async () => {
    button.disabled = true;
    try { await startSchoolIam(); }
    catch (error) { button.disabled = false; const status = document.querySelector('#schooliam-status');if (status) status.textContent = error.message; }
  });
}
