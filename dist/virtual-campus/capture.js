import {firebaseConfig} from '../firebase-config.js'
import {isAtlasAdmin} from '../admin-auth.js'
import {uploadServiceURL} from '../field-config.js'
import {photoKinds} from '../field-domain.js'
import {stations,directions} from '../space-domain.js'
import {compress,store,treeDraft,uploadDraft} from '../field-photos.js'
import {compressVideo,normalizeVideoFile} from '../expert-media.js'
import ids from './tree-ids.js'
import {nearby} from './photos.js'

const box=document.querySelector('#capture')
let current,user,session,active
export function captureTarget(id){
  current=id
  box.replaceChildren()
  box.hidden=!id||!user
  if(box.hidden)return
  const button=document.createElement('button')
  button.textContent='拍照或錄影上傳'
  button.onclick=()=>openCapture(id,user)
  box.append(button)
}

async function connect(){
  const base='https://www.gstatic.com/firebasejs/13.2.0/'
  const [app,auth]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')])
  session=auth.getAuth(app.getApps().length?app.getApp():app.initializeApp(firebaseConfig))
  auth.onIdTokenChanged(session,async next=>{
    if(next===user)return
    user=null
    active?.close()
    captureTarget(current)
    if(!next)return
    try{
      const {claims}=await next.getIdTokenResult()
      if(session.currentUser===next&&isAtlasAdmin(claims)){user=next;captureTarget(current)}
    }catch{console.warn('管理員登入狀態無法確認')}
  })
}
connect().catch(()=>console.warn('未連線至管理員服務'))

function openCapture(id,owner){
  if(!owner||session.currentUser!==owner||active)return
  const dialog=active=document.createElement('dialog')
  dialog.className='shoot'
  dialog.innerHTML='<button class="cancel">關閉 ×</button><h2></h2><label>拍攝位置<select></select></label><label>照片類別／方向<select></select></label><div class="tools"><button>拍照</button><button>錄影</button><button>從相簿選取</button></div><p>建議錄影 15～30 秒。影片將壓縮並移除聲音，成品限 6 MB。請避免拍入學生臉孔及個資。</p><section></section><label><input type="checkbox"> 我已核對位置，並同意將此影像公開至網站與 GitHub 儲存庫</label><button class="send" disabled>確認上傳</button><p role="status"></p>'
  document.body.append(dialog)
  const [target,kind]=dialog.querySelectorAll('select')
  const send=dialog.querySelector('.send'),cancel=dialog.querySelector('.cancel'),status=dialog.querySelector('[role=status]')
  const check=dialog.querySelector('input'),preview=dialog.querySelector('section')
  const name=document.querySelector('article h2').textContent
  // Selection is captured before the native camera leaves the page.
  const tree=ids[id]
  dialog.querySelector('h2').textContent=(tree?id+' ':'')+name
  if(tree)target.add(new Option(id+' '+name,tree))
  else for(const key of nearby[id])target.add(new Option(key+' '+stations.find(s=>s.id===key).name,key))
  for(const [key,title] of tree?photoKinds:directions)kind.add(new Option(title,key))
  let blob,url,video,busy=false,asset
  const buttons=[...dialog.querySelectorAll('.tools button')]
  function sync(){
    send.disabled=busy||!blob||!check.checked
    target.disabled=busy||!!tree
    kind.disabled=busy||!!video
    for(const b of buttons)b.disabled=busy
    cancel.disabled=busy
  }
  function clear(){
    if(url)URL.revokeObjectURL(url)
    preview.replaceChildren()
    blob=null;check.checked=false;status.textContent='';video=false;sync()
  }
  target.onchange=kind.onchange=()=>{check.checked=false;sync()}
  check.onchange=sync
  cancel.onclick=()=>dialog.close()
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  dialog.onclose=()=>{clear();dialog.remove();active=null}
  const valid=()=>dialog.open&&user===owner&&session.currentUser===owner
  buttons.forEach((button,i)=>{
    const input=document.createElement('input')
    input.type='file';input.hidden=true
    input.accept=['image/*','video/*','image/*,video/*'][i]
    if(i<2)input.setAttribute('capture','environment')
    dialog.append(input)
    button.onclick=()=>input.click()
    input.onchange=async()=>{
      const file=input.files[0]
      if(!file||!valid())return
      input.value='';clear();busy=true;sync()
      try{
        asset=crypto.randomUUID()
        video=i===1||file.type.startsWith('video/')||/\.(mov|mp4|webm|m4v)$/i.test(file.name)
        status.textContent='正在壓縮…'
        const result=video?(await compressVideo(normalizeVideoFile(file),n=>status.textContent=n==null?'請回到本頁':'影片壓縮 '+n+'%',true)).file:await compress(file)
        if(!valid())return
        if(video&&result.size>6*1024*1024)throw Error('影片過大，請縮短後重試')
        blob=result
        const media=document.createElement(video?'video':'img')
        if(video)media.controls=media.playsInline=true
        media.src=url=URL.createObjectURL(blob)
        preview.append(media)
        status.textContent='請確認預覽 · '+(blob.size/1048576).toFixed(2)+' MB'
      }catch(e){status.textContent=e.message}
      finally{busy=false;sync()}
    }
  })
  send.onclick=async()=>{
    if(!valid()||send.disabled)return
    busy=true;sync();status.textContent='正在上傳，請留在本頁…'
    try{
      const key=target.value
      if(video){
        const token=await owner.getIdToken()
        if(!valid())return
        const r=await fetch(uploadServiceURL+'/campus-clip?'+new URLSearchParams({target:key,id:asset}),{
          method:'POST',headers:{Authorization:'Bearer '+token},body:blob,signal:AbortSignal.timeout(120000)
        })
        const result=await r.json()
        if(!r.ok)throw Error(result.error||'影片上傳失敗')
      }else{
        const draft=tree?treeDraft(owner.uid,{id:key,label:id,name},kind.value,blob):
          {owner:owner.uid,target:key,label:key,title:target.selectedOptions[0].text+' '+kind.selectedOptions[0].text,kind:kind.value,description:'校舍周邊實景',blob,createdAt:Date.now(),state:'draft'}
        draft.id=asset
        await store('put',draft)
        if(!valid())return
        await uploadDraft(draft,owner)
      }
      clear()
      status.textContent='已提交，網站發布完成後請重新點選此位置查看。'
    }catch(e){status.textContent='上傳未完成，請重試。'+e.message}
    finally{busy=false;sync()}
  }
  sync();dialog.showModal()
}
