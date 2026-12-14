const service=['localhost','127.0.0.1'].includes(location.hostname)
 ? 'http://127.0.0.1:18965'
 : 'https://school3d-atlas-login.teacher-hsieh.workers.dev';

export async function checkAtlasAccess(token){
 const statusOnly=token===undefined;
 if(!statusOnly&&!token)throw Error('Missing ID token');
 const response=await fetch(service+(statusOnly?'/status':'/login'),{
  method:statusOnly?'GET':'POST',
  headers:statusOnly?{}:{Authorization:'Bearer '+token},
  cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)
 });
 const data=await response.json();
 if(response.status===429&&Number.isInteger(data.retryAfter)&&data.retryAfter>0)return {retryAfter:data.retryAfter};
 if(!statusOnly&&response.status===403&&Number.isInteger(data.remaining))return {remaining:data.remaining};
 if(response.ok&&(statusOnly?data.retryAfter===0:data.authorized===true))return {authorized:!statusOnly};
 throw Error('Login verification unavailable');
}
