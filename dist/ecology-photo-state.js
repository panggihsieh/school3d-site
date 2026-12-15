export const ECOLOGY_PHOTO_KEYS=new Set(['ficus','barbet','melia','bulbul','heron','ash','beetle','sap','larva','camphor','bluebottle','dregea','tiger','aristolochia','rose','koel','bug','litter','pond','fungi','guide-dragonfly','guide-nymph','guide-earthworm','guide-millipede','guide-koelreuteria']);
export const validPhotoKey=key=>ECOLOGY_PHOTO_KEYS.has(key)||/^image-[a-f0-9]{16}$/.test(key||'');
export function validatePhotoOverride(value){
 if(value===null||value===undefined)return null;
 if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.locked!=='boolean')throw Error('照片鎖定設定無效');
 const out={locked:value.locked};
 if(value.url!==undefined){
  if(typeof value.url!=='string'||!/^\.\/assets\/ecology-custom\/[a-f0-9-]{36}\.jpg$/.test(value.url))throw Error('照片路徑無效');
  out.url=value.url;
  for(const key of ['name','author','license','note']){if(typeof value[key]!=='string'||!value[key].trim()||value[key].length>(key==='note'?500:120))throw Error('請填寫照片名稱、作者、授權與說明');out[key]=value[key].trim();}
  if(value.source){let parsed;try{parsed=new URL(value.source);}catch{throw Error('來源網址無效');}if(parsed.protocol!=='https:'||parsed.username||parsed.password||value.source.length>2000)throw Error('來源限 HTTPS 網址');out.source=parsed.href;}
 }
 if(value.updatedAt!==undefined){if(typeof value.updatedAt!=='string'||!Number.isFinite(Date.parse(value.updatedAt)))throw Error('更新時間無效');out.updatedAt=value.updatedAt;}
 return out;
}
export function validatePhotoManifest(value){
 if(!value||!Number.isSafeInteger(value.version)||value.version<0||!value.items||typeof value.items!=='object'||Array.isArray(value.items))throw Error('照片設定格式無效');
 const items={};for(const [key,item] of Object.entries(value.items)){if(!validPhotoKey(key))throw Error('未知的照片');items[key]=validatePhotoOverride(item);if(!items[key])throw Error('照片設定不可為空');}
 return {version:value.version,items};
}
export const photoLocked=item=>item?.locked??true;
