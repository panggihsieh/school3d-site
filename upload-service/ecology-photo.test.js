import test from 'node:test';import assert from 'node:assert/strict';import worker,{publishEcologyPhoto} from './worker.js';
const env={ALLOWED_ORIGIN:'https://panggihsieh.github.io',GITHUB_REPO:'owner/repo',GITHUB_TOKEN:'test'};
const metadata={name:'榕樹',author:'攝影者',license:'自行拍攝',note:'校園實拍'},image=Buffer.from([255,216,255,217]).toString('base64');
test('unauthenticated photo writes never reach GitHub',async()=>{
 const r=await worker.fetch(new Request('https://worker/ecology/photos',{method:'POST',headers:{Origin:env.ALLOWED_ORIGIN},body:'{}'}),env);assert.equal(r.status,401);
});
test('photo locks are enforced on the server; replacements and metadata publish atomically without force',async t=>{
 const priorFetch=globalThis.fetch;let manifest={version:0,items:{}},writes=[];
 globalThis.fetch=async(url,options={})=>{let result;if(url.includes('git/ref/heads'))result={object:{sha:'head'}};else if(url.includes('git/commits/head'))result={tree:{sha:'base'}};else if(url.includes('contents/dist/ecology-photo-overrides.json'))result={content:Buffer.from(JSON.stringify(manifest)).toString('base64')};else if(url.includes('contents/dist/'))result={content:Buffer.from('版本：v0.3.169 ｜ 最後修改：old').toString('base64')};else{if(options.method)writes.push({url,body:JSON.parse(options.body)});result={sha:'new'};}return Response.json(result);};t.after(()=>globalThis.fetch=priorFetch);
 await assert.rejects(()=>publishEcologyPhoto(env,{key:'ficus',action:'replace',previous:null,rightsConfirmed:true,metadata,image}),/先 Unlock/);assert.equal(writes.length,0);
 const unlocked=await publishEcologyPhoto(env,{key:'ficus',action:'unlock',previous:null});assert.equal(unlocked.item.locked,false);manifest={version:unlocked.version,items:{ficus:unlocked.item}};
 writes=[];const replaced=await publishEcologyPhoto(env,{key:'ficus',action:'replace',previous:unlocked.item,rightsConfirmed:true,metadata,image});
 const tree=writes.find(r=>r.url.endsWith('git/trees')).body.tree;assert.equal(tree.length,10);assert.ok(tree.some(p=>p.path==='dist/ecology-photo-overrides.json'));assert.ok(tree.some(p=>p.path.startsWith('dist/assets/ecology-custom/')));assert.equal(writes.find(r=>r.body.force!==undefined).body.force,false);assert.equal(replaced.item.author,metadata.author);
 manifest={version:replaced.version,items:{ficus:replaced.item}};
 await assert.rejects(()=>publishEcologyPhoto(env,{key:'ficus',action:'lock',previous:unlocked.item}),/已由其他裝置/);
 const locked=await publishEcologyPhoto(env,{key:'ficus',action:'lock',previous:replaced.item});assert.equal(locked.item.locked,true);assert.equal(locked.item.url,replaced.item.url);
 manifest={version:locked.version,items:{ficus:locked.item}};
 await assert.rejects(()=>publishEcologyPhoto(env,{key:'ficus',action:'replace',previous:locked.item,rightsConfirmed:true,metadata,image}),/先 Unlock/);
 await assert.rejects(()=>publishEcologyPhoto(env,{key:'ficus',action:'replace',previous:locked.item,metadata,image}),/授權/);
});

