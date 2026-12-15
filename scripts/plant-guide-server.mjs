import http from 'node:http';
import {existsSync,readFileSync} from 'node:fs';
const root=new URL(existsSync(new URL('./SKILL.md',import.meta.url))?'./':'../dist/tree/plant-guide/',import.meta.url),host='127.0.0.1:8795';
const key=process.env.OPENAI_API_KEY;
const files={'/README.md':'README.md','/':'index.html','/app.js':'app.js','/core.js':'core.js','/campus.csv':'campus.csv','/SKILL.md':'SKILL.md'};
const skill=readFileSync(new URL('SKILL.md',root),'utf8');
http.createServer(async(req,res)=>{
 const reply=(n,body='',type='text/plain')=>{res.writeHead(n,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'});res.end(body);};
 if(req.headers.host!==host||req.headers.origin&&req.headers.origin!=='http://'+host)return reply(403);
 try{
  if(req.method==='GET'){
   if(req.url==='/config')return reply(200,JSON.stringify({enabled:!!key}),'application/json');
   if(!Object.hasOwn(files,req.url))return reply(404);
   const f=files[req.url];return reply(200,readFileSync(new URL(f,root)),f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'text/plain');
  }
  if(req.url!=='/call'||req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reply(403);
  if(!key)return reply(503);
  let raw='';req.setEncoding('utf8');for await(const part of req){raw+=part;if(raw.length>80000)return reply(413);}
  const {sdp,context}=JSON.parse(raw);
  if(!sdp?.startsWith('v=0')||typeof context!=='string'||context.length>5000)return reply(400);
  const form=new FormData();form.set('sdp',sdp);
  form.set('session',new Blob([JSON.stringify({type:'realtime',audio:{input:{turn_detection:{type:'server_vad',create_response:false,interrupt_response:true}}},model:process.env.OPENAI_REALTIME_MODEL||'gpt-realtime-2.1',instructions:skill+'\n'+context})],{type:'application/json'}));
  const result=await fetch('https://api.openai.com/v1/realtime/calls',{method:'POST',headers:{Authorization:'Bearer '+key},body:form,signal:AbortSignal.timeout(20000)});
  if(!result.ok)return reply(502);
  reply(200,await result.text(),'application/sdp');
 }catch{reply(500);}
}).listen(8795,'127.0.0.1',()=>console.log('http://127.0.0.1:8795'));
