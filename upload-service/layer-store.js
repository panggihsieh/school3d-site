import {validateObjects} from '../dist/map-object-state.js';
import {validateSettings} from '../dist/tree/layer-state.js';
import {TREE_IDS} from '../dist/tree/layer-inventory.js';
import {STATIONS} from '../dist/tree/station-data.js';
import {DEFAULT_SHARED_SETTINGS} from '../dist/tree/layer-published-default.js';
export function validSharedSettings(value){
 const settings=validateSettings(value,new Set(TREE_IDS),2004,1745,STATIONS);
 if(!settings.stationState)throw Error('缺少拍攝站點圖層');
 return settings;
}
// Older publications only displayed IDs. Make the mode explicit on a read so
// the editor can tell when the storage service supports the new field.
function publicState({revision,settings,updatedAt}){
 const stationState={labelMode:'id',...settings.stationState};
 return {revision,settings:{...settings,stationState,objectState:validateObjects(settings.objectState)},updatedAt};
}
export class CampusLayerStore {
 constructor(ctx){this.storage=ctx.storage;}
 async fetch(request){
  const initial=()=>({revision:0,settings:validSharedSettings(DEFAULT_SHARED_SETTINGS),updatedAt:null});
  if(request.method==='GET')return Response.json(publicState(await this.storage.get('published')||initial()));
  if(request.method!=='POST')return Response.json({error:'Method not allowed'}, {status:405});
  try{
   const uid=request.headers.get('X-Verified-Uid');if(!uid)return Response.json({error:'Unauthorized'}, {status:401});
   const body=await request.json();if(!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0)return Response.json({error:'版本無效'}, {status:400});
   const settings=validSharedSettings(body.settings);
   const result=await this.storage.transaction(async tx=>{
    const prior=await tx.get('published')||initial();
    if(prior.revision!==body.expectedRevision)return null;
    // Editors predating the label switch cannot send a mode. Keep the last
    // published choice when such an editor moves a point or changes a style.
    settings.stationState.labelMode??=prior.settings.stationState.labelMode??'id';
    if(body.settings.objectState===undefined)settings.objectState=validateObjects(prior.settings.objectState);
    const next={revision:prior.revision+1,settings,updatedAt:new Date().toISOString(),updatedBy:uid};
    await tx.put('published',next);return next;
   });
   return result?Response.json(publicState(result)):Response.json({error:'其他裝置已更新，請先匯出草稿，再載入全站最新版。'}, {status:409});
  }catch(error){return Response.json({error:error.message||'格式錯誤'}, {status:400});}
 }
}
