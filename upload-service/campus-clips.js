export function videoTarget(target) {
  return /^(?:MOE\d{1,12}|P(?:0[1-6]|1[1-4]|16))$/.test(target)
}
export function videoExtension(bytes) {
  if(bytes.length>=16){
    if(String.fromCharCode(...bytes.slice(4,8))==='ftyp')return 'mp4'
    if(bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163)return 'webm'
  }
  throw Error('請使用 MP4 或 WebM 影片')
}
export async function publishClip(env,target,id,bytes,github,encode){
  if(!videoTarget(target)||!/^[a-f0-9-]{36}$/.test(id))throw Error('位置或影片編號有誤')
  const ext=videoExtension(bytes)
  const branch=env.GITHUB_BRANCH||'main'
  const head=(await github(env,'git/ref/heads/'+branch)).object.sha
  const base=(await github(env,'git/commits/'+head)).tree.sha
  async function read(path){
    const r=await github(env,'contents/dist/'+path+'?ref='+head)
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(r.content.replace(/\s/g,'')),c=>c.charCodeAt(0))))
  }
  if(target.startsWith('MOE')&&!(await read('data.json')).points.some(p=>p.topic==='carbon'&&p.id===target))throw Error('查無樹號')
  const index='virtual-campus/clips.json'
  const clips=await read(index)
  if(clips.some(c=>c.id===id))return {commit:head}
  const path='virtual-campus/clips/'+id+'.'+ext
  clips.unshift({target,id,ext,publishedAt:new Date().toISOString()})
  // Encode complete groups of three bytes to keep temporary allocations small.
  let content=''
  for(let i=0;i<bytes.length;i+=24576)content+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)))
  const blob=async(path,content)=>({path:'dist/'+path,mode:'100644',type:'blob',sha:(await github(env,'git/blobs','POST',{content,encoding:'base64'})).sha})
  const tree=[await blob(path,content),await blob(index,encode(JSON.stringify(clips,null,2)))]
  const next=await github(env,'git/trees','POST',{base_tree:base,tree})
  const commit=await github(env,'git/commits','POST',{message:'Publish campus clip '+target,tree:next.sha,parents:[head]})
  await github(env,'git/refs/heads/'+branch,'PATCH',{sha:commit.sha,force:false})
  return {commit:commit.sha}
}
