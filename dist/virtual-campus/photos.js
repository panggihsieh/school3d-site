import ids from './tree-ids.js'
import {stations,directions} from '../space-domain.js'
import {photoKinds} from '../field-domain.js'
import {photoIdentity} from '../photo-identity.js'
import {validatePhotoManifest} from '../ecology-photo-state.js'

// Shared courtyards and paths are nearby viewpoints, not classroom interiors.
export const nearby = {
  B564:['P05','P06','P04'], B463:['P02','P03','P04'],
  B693:['P04','P05'], B813:['P04','P16'],
  B953:['P13','P14'], B987:['P11','P12']
}
const labels = Object.fromEntries([...directions,...photoKinds,['panorama','環景']])
const root = new URL('../',import.meta.url)
const url = path => new URL(path,root).href
export function matchingPhotos(id,records,items={},local=''){
  const tree=ids[id], targets=tree?[tree]:nearby[id]||[]
  const result=[]
  function add(src,key,caption){
    const edit=items[key]
    if(edit?.url){
      src=url(edit.url)
      caption+=[edit.name,edit.author,edit.license,edit.note].map(v=>' · '+v).join('')
    }
    if(src)result.push({src,caption})
  }
  if(tree){
    const key='image-'+tree.replace(/\D/g,'').padStart(16,'0')
    const src=/^data:image\/(jpeg|png|webp);base64,/i.test(local)?local:''
    add(src,key,id+(items[key]?.url?' · 實拍':' · 此瀏覽器實拍'))
  }
  for(const p of records){
    if(!targets.includes(p.target)||!/^\.\/assets\/uploads\/[a-f0-9-]{36}\.jpg$/i.test(p.url))continue
    const place=tree?id:p.target+' '+stations.find(s=>s.id===p.target).name
    add(url(p.url),photoIdentity(p.url),[place,labels[p.kind],p.description||p.title].filter(Boolean).join(' · '))
  }
  return result
}

let revision=0
async function read(path){
  const r=await fetch(url(path),{cache:'no-store'})
  if(!r.ok)throw Error(path)
  return r.json()
}
export async function showPhotos(id){
  const ticket=++revision
  const gallery=document.querySelector('#gallery')
  gallery.replaceChildren()
  if(!id)return
  gallery.textContent='讀取實景照片…'
  const [album,edits,clips]=await Promise.allSettled([
    read('public-photos.json'),read('ecology-photo-overrides.json').then(validatePhotoManifest),read("virtual-campus/clips.json")
  ])
  if(ticket!==revision)return
  let local=''
  if(ids[id])try{
    local=JSON.parse(localStorage.getItem('danan-ecology-v1'))?.points?.find(p=>p.id===ids[id])?.photoData
  }catch{}
  const photos=matchingPhotos(id,Array.isArray(album.value)?album.value:[],edits.value?.items,local)
  gallery.textContent=ids[id]?'校樹實拍':'校舍周邊實景'
  if(!Array.isArray(album.value)||!edits.value||!Array.isArray(clips.value)){
    const retry=document.createElement('button')
    retry.textContent='相簿讀取不完整 · 點此重試'
    retry.onclick=()=>showPhotos(id)
    gallery.append(retry)
  }else if(!photos.length)gallery.append(' · 尚無照片')
  const targets=ids[id]?[ids[id]]:nearby[id]
  for(const clip of Array.isArray(clips.value)?clips.value:[]){
    if(!targets.includes(clip.target)||!/^([a-f0-9-]{36})$/.test(clip.id)||!['mp4','webm'].includes(clip.ext))continue
    const video=document.createElement('video')
    video.controls=video.playsInline=true
    video.preload='none'
    video.src=new URL('./clips/'+clip.id+'.'+clip.ext,import.meta.url)
    gallery.append(document.createElement('br'),(ids[id]?id:clip.target)+' · 實景影片',video)
  }
  for(const {src,caption} of photos){
    const button=document.createElement('button'), img=new Image()
    img.alt=caption
    img.loading='lazy'
    img.onerror=()=>{button.textContent='照片無法顯示 · 點此重試';button.onclick=()=>showPhotos(id)}
    img.src=src
    button.append(img,caption+' ↗')
    button.onclick=()=>{
      const dialog=document.querySelector('dialog'),full=dialog.querySelector('img')
      full.src=src
      full.alt=caption
      dialog.querySelector('p').textContent=caption
      dialog.querySelector('button').onclick=()=>dialog.close()
      dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
      dialog.onclose=()=>full.removeAttribute('src')
      dialog.showModal()
    }
    gallery.append(button)
  }
}
