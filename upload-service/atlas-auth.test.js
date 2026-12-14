import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,SignJWT} from 'jose';
import {adminEmail,firebaseConfig} from '../dist/firebase-config.js';
import {AtlasAttempts,handleLogin} from './atlas-auth/worker.js';

const origin='https://school.test';
const {publicKey,privateKey}=await generateKeyPair('RS256');
const project=firebaseConfig.projectId;
const now=Math.floor(Date.now()/1000);
const sign=(email,expires=now+3600)=>new SignJWT({
 email,email_verified:true,auth_time:now,firebase:{sign_in_provider:'google.com'}
}).setProtectedHeader({alg:'RS256'}).setIssuer('https://securetoken.google.com/'+project)
 .setAudience(project).setSubject('fixture').setIssuedAt(now).setExpirationTime(expires).sign(privateKey);
const admin=await sign(adminEmail),other=await sign('not-admin@example.org');
const ip='192.0.2.1';

function setup(t){
 t.mock.timers.enable({apis:['Date'],now:now*1000});
 const objects=new Map();
 const env={ALLOWED_ORIGIN:origin,ATTEMPTS:{
  idFromName:name=>name,
  get(name){
   if(!objects.has(name)){
    const storage={kv:new Map(),setAlarm(time){this.expires=time;},deleteAlarm(){this.expires=null;}};
    storage.kv.put=storage.kv.set;
    objects.set(name,new AtlasAttempts({storage}));
   }
   return {fetch:url=>objects.get(name).fetch(new Request(url))};
  }
 }};
 function request(token,address=ip,headers={},key=publicKey){
  const url='https://local.test/'+(token?'login':'status');
  return handleLogin(new Request(url,{method:token?'POST':'GET',headers:{
   Origin:origin,'CF-Connecting-IP':address,...(token?{Authorization:'Bearer '+token}:{}),...headers
  }}),env,key);
 }
 return {request,objects};
}

test('fifth denial locks only that IP, with a fixed 15-minute expiry even for valid credentials',async t=>{
 const {request,objects}=setup(t);
 for(let i=1;i<5;i++){
  const r=await request(other,ip,{'X-Forwarded-For':'192.0.2.'+(i+10)});
  assert.equal(r.status,403);
  assert.deepEqual(await r.json(),{remaining:5-i});
 }
 t.mock.timers.tick(60000);
 const locked=await request(other);
 assert.equal(locked.status,429);
 assert.equal(locked.headers.get('Retry-After'),'900');
 assert.equal((await request(admin,'192.0.2.2')).status,200);
 t.mock.timers.tick(899999);
 assert.equal((await request(admin)).status,429);
 assert.deepEqual(await (await request()).json(),{retryAfter:1});
 t.mock.timers.tick(1);
 assert.equal((await request(admin)).status,200);
 assert.equal(objects.get(ip).storage.kv.size,0);
});

test('status reads never count, success clears failures, old failures age out individually',async t=>{
 const {request,objects}=setup(t);
 await request(other);
 for(let i=0;i<8;i++)assert.equal((await request()).status,200);
 assert.equal((await request(admin)).status,200);
 assert.deepEqual(await (await request(other)).json(),{remaining:4});
 t.mock.timers.tick(600000);
 await request(other);
 t.mock.timers.tick(300000);
 assert.deepEqual(await (await request(other)).json(),{remaining:3});
 const obj=objects.get(ip);
 await obj.alarm();
 assert.equal(obj.storage.kv.size,1);
 t.mock.timers.tick(900000);
 await obj.alarm();
 assert.equal(obj.storage.kv.size,0);
});

test('concurrent denied logins do not lose increments',async t=>{
 const {request}=setup(t);
 const results=await Promise.all(Array.from({length:7},()=>request(other)));
 assert.equal(results.filter(r=>r.status===403).length,4);
 assert.equal(results.filter(r=>r.status===429).length,3);
 assert.equal((await request()).status,429);
});

test('reject untrusted requests and fail closed on verification outages without counting them',async t=>{
 const {request}=setup(t);
 assert.equal((await request(other,ip,{Origin:'https://elsewhere.test'})).status,403);
 assert.equal((await request(admin,'')).status,503);
 assert.equal((await request(await sign(adminEmail,now-1))).status,401);
 assert.equal((await request(admin,ip,{},async()=>{throw Error('unavailable');})).status,503);
 assert.deepEqual(await (await request(other)).json(),{remaining:4});
});
