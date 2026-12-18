import {managePhoto} from './photo-management.js?v=all-photos-1';
export function showTreeCard(p,parent,onPhoto){
 const card=document.createElement('section');card.className='tree-visual-card';
 const heading=document.createElement('h4');heading.textContent='樹木資料與實拍';card.append(heading);
 const expert=document.createElement('a');expert.href='./expert.html?tree='+encodeURIComponent(p.id);expert.textContent='請專家協助辨識（影片／多視角照片） ↗';card.append(expert);
 const caption=document.createElement('p');caption.className='coverage';caption.textContent=`樹高 ${p.height>0?p.height+' m':'待補'} · 胸徑 ${p.dbh>0?p.dbh+' cm':'待補'}。`;card.append(caption);
 if(p.photoData){const img=document.createElement('img');img.src=p.photoData;img.alt=`${p.name}，使用者上傳的實拍照片`;img.className='tree-photo';card.append(img);managePhoto(img,{key:'image-'+p.id.replace(/\D/g,'').padStart(16,'0'),name:p.name,note:'此株實拍照片'});}
 const label=document.createElement('label');label.className='file-button';label.textContent=p.photoData?'更換此株實拍照片':'加入此株實拍照片';
 const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;label.append(input);card.append(label);
 const status=document.createElement('p');status.className='coverage';status.textContent='實拍照片上限 2 MB，隨導覽資料存於此瀏覽器並可匯出 JSON。';card.append(status);
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return;
  if(file.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){status.textContent='請選擇 2 MB 以下的 JPG、PNG 或 WebP。';return;}
  try{
   const url=URL.createObjectURL(file),probe=new Image();
   try{probe.src=url;await probe.decode();}finally{URL.revokeObjectURL(url);}
   const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});onPhoto(p.id,data);
  }catch{status.textContent='照片無法讀取，請改用有效的圖片檔。';}
 };
 if(p.photoData){const remove=document.createElement('button');remove.className='text-button';remove.textContent='移除實拍照片';remove.onclick=()=>onPhoto(p.id,'');card.append(remove);}
 const description=parent.querySelector('.detail-description');if(description)description.after(card);else parent.append(card);
}
