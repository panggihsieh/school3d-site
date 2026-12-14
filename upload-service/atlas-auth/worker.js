import {createRemoteJWKSet,jwtVerify} from 'jose';
import {firebaseConfig} from '../../dist/firebase-config.js';
import {isAtlasAdmin} from '../../dist/admin-auth.js';

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
const windowMs=15*60*1000;
const limit=5;

// One object per Cloudflare client IP. Only timestamps are stored.
export class AtlasAttempts {
 constructor(ctx){this.storage=ctx.storage;}

 async fetch(request){
  const action=new URL(request.url).pathname;
  const now=Date.now();
  const state=this.storage.kv.get('attempts');
  if(state?.lockedUntil>now){
   return Response.json({retryAfter:Math.ceil((state.lockedUntil-now)/1000)});
  }
  if(action==='/success'&&state){
   this.storage.kv.delete('attempts');
   await this.storage.deleteAlarm();
  }
  if(action!=='/failure')return Response.json({retryAfter:0});
  // Synchronous read and write, with no await between them, serialize concurrent failures.
  const failures=(state?.failures??[]).filter(time=>time>now-windowMs);
  failures.push(now);
  const locked=failures.length>=limit;
  const expires=now+windowMs;
  this.storage.kv.put('attempts',locked?{lockedUntil:expires}:{failures});
  await this.storage.setAlarm(expires);
  return Response.json({retryAfter:locked?windowMs/1000:0,remaining:limit-failures.length});
 }

 async alarm(){
  const state=this.storage.kv.get('attempts');
  if(!state)return;
  const expires=state.lockedUntil??state.failures.at(-1)+windowMs;
  if(expires>Date.now())await this.storage.setAlarm(expires);
  else this.storage.kv.delete('attempts');
 }
}

async function verify(token,keySet){
 const project=firebaseConfig.projectId;
 const {payload}=await jwtVerify(token,keySet,{
  algorithms:['RS256'],issuer:'https://securetoken.google.com/'+project,audience:project,
  requiredClaims:['exp','iat','sub','auth_time']
 });
 const now=Date.now()/1000;
 return typeof payload.sub==='string'&&payload.sub.length>0&&payload.sub.length<=128&&
  payload.iat<=now&&Number.isFinite(payload.auth_time)&&payload.auth_time<=now&&isAtlasAdmin(payload);
}

export async function handleLogin(request,env,keySet=keys){
 const headers={'Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Origin':env.ALLOWED_ORIGIN};
 const reply=(body,status=200)=>Response.json(body,{status,headers});
 if(request.headers.get('Origin')!==env.ALLOWED_ORIGIN)return reply({},403);
 if(request.method==='OPTIONS'){
  return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
   'Access-Control-Allow-Headers':'Authorization','Access-Control-Max-Age':'3600'}});
 }
 const path=new URL(request.url).pathname;
 const statusOnly=path==='/status'&&request.method==='GET';
 if(!statusOnly&&!(path==='/login'&&request.method==='POST'))return reply({},404);
 const ip=request.headers.get('CF-Connecting-IP');
 if(!ip)return reply({},503);
 try{
  const counter=env.ATTEMPTS.get(env.ATTEMPTS.idFromName(ip));
  async function update(action){
   const response=await counter.fetch('https://attempts.internal/'+action);
   if(!response.ok)throw Error('counter unavailable');
   return response.json();
  }
  function locked(seconds){
   headers['Retry-After']=String(seconds);
   return reply({retryAfter:seconds},429);
  }
  const current=await update('status');
  if(current.retryAfter)return locked(current.retryAfter);
  if(statusOnly)return reply({retryAfter:0});
  const token=request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if(!token)return reply({},401);
  let allowed;
  try{
   allowed=await verify(token,keySet);
  }catch(error){
   // Missing/expired credentials and key service failures are not user login attempts.
   if(error.code==='ERR_JWT_EXPIRED')return reply({},401);
   if(!['ERR_JWS_INVALID','ERR_JWT_INVALID','ERR_JOSE_ALG_NOT_ALLOWED','ERR_JWT_CLAIM_VALIDATION_FAILED',
        'ERR_JWS_SIGNATURE_VERIFICATION_FAILED'].includes(error.code))throw error;
   allowed=false;
  }
  const result=await update(allowed?'success':'failure');
  if(result.retryAfter)return locked(result.retryAfter);
  return allowed?reply({authorized:true}):reply({remaining:result.remaining},403);
 }catch{
  return reply({},503);
 }
}

export default {fetch:(request,env)=>handleLogin(request,env)};
