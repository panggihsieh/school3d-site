import {TREE_IDS} from '../dist/tree/layer-inventory.js';
const IDS=new Set(TREE_IDS),CHUNK=65536,MAX_VIDEO=30*1024*1024;
export const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const str=(v,max,required=true)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail('文字欄位缺漏或過長');return v.trim();};
export function videoProcessing(info,size,sha256){if(!info)return undefined;let v;try{if(info.length>1800)fail('影片處理資訊過長');v=JSON.parse(decodeURIComponent(info));}catch{fail('影片處理資訊無效');}if(typeof v.compressed!=='boolean'||!Number.isSafeInteger(v.sourceSize)||v.sourceSize<size||v.sourceSize>200*1024*1024||!/^[a-f0-9]{64}$/.test(v.sourceSha256||'')||!Number.isFinite(v.duration)||v.duration<=0||v.duration>600||![v.width,v.height].every(n=>Number.isInteger(n)&&n>0&&n<=16384)||v.audioRemoved!==v.compressed)fail('影片處理資訊無效');if(v.compressed&&(size>=v.sourceSize||Math.max(v.width,v.height)>1280))fail('壓縮影片尺寸無效');if(!v.compressed&&(size!==v.sourceSize||sha256!==v.sourceSha256))fail('原檔資訊不符');return {compressed:v.compressed,sourceName:str(v.sourceName,180),sourceSize:v.sourceSize,sourceSha256:v.sourceSha256,width:v.width,height:v.height,duration:v.duration,audioRemoved:v.audioRemoved,method:v.compressed?'browser-canvas-mediarecorder':'original-smaller'};}
export function expertReply(v){return {expert:str(v.expert,100),name:str(v.name,120,false),scientificName:str(v.scientificName,180,false),family:str(v.family,120,false),confidence:['高','中','低','資料不足'].includes(v.confidence)?v.confidence:fail('請選擇信心程度'),basis:str(v.basis,3000),needs:str(v.needs,2000,false)};}
export function publicCase(c){const {tokenHash,owner,lastReplyAt,...safe}=c;const {uploadedBy,...video}=c.video||{};return {...safe,video:c.video?video:undefined,approval:c.approval?{name:c.approval.name,at:c.approval.at,commit:c.approval.commit}:undefined,frames:c.frames.filter(f=>c.selected.includes(f.id)),replies:c.replies.filter(r=>r.shareVersion===c.shareVersion)};}
export class ExpertCaseStore{
 constructor(ctx,env){this.storage=ctx.storage;this.env=env;this.queue=Promise.resolve();}
 async fetch(request){const run=async()=>{try{return await this.handle(request);}catch(e){return Response.json({error:e.status?e.message:'辨識服務處理失敗，請稍後重試'}, {status:e.status||500});}};if(request.method==='GET')return run();const next=this.queue.then(run);this.queue=next.then(()=>{});return next;}
 async handle(request){
  const path=new URL(request.url).pathname.split('/').filter(Boolean),treeId=path[1],id=path[2],action=path[3]||'',admin=request.headers.get('X-Verified-Uid');
  if(!IDS.has(treeId))fail('校樹編號不存在',404);
  if(!id){
   if(!admin)fail('需要管理者登入',401);
   const index=await this.storage.get('index')||[];
   if(request.method==='GET'){const cases=await Promise.all(index.map(key=>this.storage.get('case:'+key)));return Response.json({cases:cases.filter(Boolean).map(c=>({id:c.id,treeId:c.treeId,originalName:c.originalName,status:c.status,createdAt:c.createdAt,version:c.version}))});}
   if(request.method!=='POST')fail('Method not allowed',405);if(index.length>=20)fail('此株已達 20 個案件上限，請由網站維護者處理');
   const v=await request.json(),key=crypto.randomUUID(),c={id:key,treeId,owner:admin,label:str(v.label,20),originalName:str(v.originalName,120),question:str(v.question,2000),createdAt:new Date().toISOString(),version:1,status:'draft',frames:[],selected:[],replies:[],shareVersion:0};
   await this.storage.transaction(async s=>{await s.put('case:'+key,c);await s.put('index',[key,...index]);});return Response.json(c,{status:201});
  }
  if(!/^[a-f0-9-]{36}$/.test(id))fail('案件不存在',404);
  const c=await this.storage.get('case:'+id);if(!c)fail('案件不存在',404);
  if(action==='preview'){
   if(request.method!=='GET')fail('Method not allowed',405);
   if(!c.previewKey||request.headers.get('X-Preview-Key')!==c.previewKey||Date.now()>=c.expiresAt||!c.tokenHash||!['shared','responded','approved'].includes(c.status))fail('分享預覽已失效',403);
   const frame=c.frames.find(f=>f.id===c.selected[0]);if(!frame)fail('照片不存在',404);
   if(path[4]!=='image')return Response.json({label:c.label});
   const chunks=[];for(let i=0;i<frame.chunks;i++){const bytes=await this.storage.get('asset:'+id+':'+frame.id+':'+i);if(!bytes)fail('照片不完整',404);chunks.push(new Uint8Array(bytes));}
   return new Response(new Blob(chunks,{type:'image/jpeg'}),{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store'}});
  }
  const share=request.headers.get('X-Share-Hash'),validShare=share&&share===c.tokenHash&&Date.now()<c.expiresAt&&['shared','responded','approved'].includes(c.status);
  if(!admin&&!validShare)fail('連結無效、已撤銷或已到期',403);
  if(request.method==='GET'&&!action){if(admin&&c.status==='approving'&&Date.now()-(c.approvalStartedAt||0)>120000){c.status='responded';c.version++;await this.storage.put('case:'+id,c);}return Response.json(admin?{...c,tokenHash:undefined}:publicCase(c));}
  if(request.method==='GET'&&action==='media'){
   const asset=path[4],frame=c.frames.find(f=>f.id===asset),video=c.video?.id===asset?c.video:null;
   if(!frame&&!video)fail('媒體不存在',404);if(!admin&&frame&&!c.selected.includes(frame.id))fail('未分享的照片',403);
   const meta=video||frame;let cursor=0;const storage=this.storage;
   const stream=new ReadableStream({async pull(controller){if(cursor>=meta.chunks){controller.close();return;}const bytes=await storage.get('asset:'+id+':'+asset+':'+cursor++);if(!bytes){controller.error(Error('媒體不完整'));return;}controller.enqueue(new Uint8Array(bytes));}});
   return new Response(stream,{headers:{'Content-Type':meta.type,'Content-Length':String(meta.size),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(request.method!=='POST')fail('Method not allowed',405);
  if(action==='reply'){
   if(!validShare||c.status==='approved')fail('此連結無法回覆',403);if(c.replies.length>=10||Date.now()-(c.lastReplyAt||0)<30000)fail('請稍候再回覆',429);
   const reply={...expertReply(await request.json()),id:crypto.randomUUID(),shareVersion:c.shareVersion,at:new Date().toISOString()};c.replies.push(reply);c.status='responded';c.lastReplyAt=Date.now();c.version++;await this.storage.put('case:'+id,c);return Response.json({ok:true});
  }
  if(!admin)fail('需要管理者登入',401);
  if(c.status==='approving')fail('正在發布樹名，請稍後重新載入',409);
  if(action==='video'){
   if(request.headers.get('X-Media-Consent')!=='true')fail('請確認原始影片與聲音的分享權利');
   if(c.status!=='draft')fail('分享後不能修改素材，請先撤銷分享');if(c.video)fail('每案保留一份原始影片，需要另一段請新增案件');
   const type=request.headers.get('Content-Type')?.split(';')[0];if(!['video/mp4','video/webm','video/quicktime'].includes(type))fail('請上傳 MP4、WebM 或 MOV 原始影片');
   const bytes=await limitedBytes(request,MAX_VIDEO);if(bytes.length<12)fail('影片檔案無效');
   const mp4=new TextDecoder().decode(bytes.slice(4,8))==='ftyp',webm=[26,69,223,163].every((v,i)=>bytes[i]===v);if(!(type==='video/webm'?webm:mp4))fail('影片容器與格式不符');
   const sha256=await digest(bytes),processing=videoProcessing(request.headers.get('X-Video-Info'),bytes.length,sha256);const media=await this.putAsset(c,bytes,type);c.video={...media,sha256,...(processing?{processing}:{}),name:decodeURIComponent(request.headers.get('X-File-Name')||'original-video').slice(0,180),rightsConfirmedAt:new Date().toISOString(),uploadedBy:admin};c.version++;await this.storage.put('case:'+id,c);return Response.json(c.video,{status:201});
  }
  const v=await request.json();if(v.version!==c.version)fail('案件已更新，請重新載入後再試',409);
  if(action==='frame'){
   if(c.status!=='draft'||c.frames.length>=24)fail('僅草稿可加入候選照片，每案最多 24 張');
   if(typeof v.jpeg!=='string'||v.jpeg.length>360000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.jpeg))fail('候選照片須為 250KB 以下 JPEG');
   const bytes=Uint8Array.from(atob(v.jpeg.split(',')[1]),c=>c.charCodeAt(0));if(bytes.length>250000||bytes[0]!==255||bytes[1]!==216)fail('候選照片無效');
   const media=await this.putAsset(c,bytes,'image/jpeg');c.frames.push({...media,time:Number.isFinite(v.time)&&v.time>=0?v.time:null,part:str(v.part,60)});c.version++;await this.storage.put('case:'+id,c);return Response.json({version:c.version,frame:c.frames.at(-1)});
  }
  if(action==='share'){
   if(!c.video||c.status==='approved')fail('請先上傳原始影片');if(v.confirmed!==true||!Array.isArray(v.selected)||!v.selected.length||v.selected.length>24)fail('請確認並勾選至少一張清晰候選照片');
   const selected=[...new Set(v.selected)];if(selected.some(key=>!c.frames.some(f=>f.id===key)))fail('候選照片不存在');
   if(![3,7,30].includes(v.days))fail('分享期限無效');
   const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');c.selected=selected;c.tokenHash=await digest(new TextEncoder().encode(token));c.expiresAt=Date.now()+v.days*86400000;c.previewKey=crypto.randomUUID();c.shareVersion++;c.status='shared';c.version++;await this.storage.put('case:'+id,c);return Response.json({token,previewKey:c.previewKey,version:c.version,expiresAt:c.expiresAt});
  }
  if(action==='revoke'){delete c.tokenHash;delete c.previewKey;c.status=c.status==='approved'?'approved':'draft';c.version++;await this.storage.put('case:'+id,c);return Response.json({ok:true});}
  if(action==='approve'){
   const reply=c.replies.find(r=>r.id===v.replyId&&r.shareVersion===c.shareVersion);if(c.status!=='responded'||!reply||!reply.name||v.confirmed!==true)fail('請選擇本次分享的辨識結果並確認核准');
   c.status='approving';c.approvalStartedAt=Date.now();await this.storage.put('case:'+id,c);
   try{const {publishExpertName}=await import('./expert-publish.js');const result=await publishExpertName(this.env,c,reply);c.status='approved';c.approval={...result,replyId:reply.id,name:reply.name,by:admin,at:new Date().toISOString()};c.version++;await this.storage.put('case:'+id,c);return Response.json(c.approval);}catch(e){c.status='responded';await this.storage.put('case:'+id,c);throw e;}
  }
  fail('操作不存在',404);
 }
 async putAsset(c,bytes,type){const id=crypto.randomUUID(),chunks=Math.ceil(bytes.length/CHUNK),written=[];try{for(let i=0;i<chunks;i++){const key='asset:'+c.id+':'+id+':'+i;await this.storage.put(key,bytes.slice(i*CHUNK,(i+1)*CHUNK).buffer);written.push(key);}return {id,type,size:bytes.length,chunks};}catch(e){for(const key of written)await this.storage.delete(key);throw e;}}
}
export async function limitedBytes(request,max){const reader=request.body?.getReader();if(!reader)fail('缺少資料');const parts=[];let length=0;while(true){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>max){await reader.cancel();fail('檔案過大',413);}parts.push(value);}const bytes=new Uint8Array(length);let at=0;for(const p of parts){bytes.set(p,at);at+=p.length;}return bytes;}
