import {validateObjects} from '../map-object-state.js';
import {validateStationState} from './station-editor.js?v=4';
export const STATE_KEY='danan-tree-layer-editor-v1';
export function validateSettings(input,treeIds,width,height,stations=[]){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('設定格式錯誤');
 if(input.schemaVersion!==undefined&&input.schemaVersion!==1)throw Error('不支援的設定版本');
 if(input.canvas&&(input.canvas[0]!==width||input.canvas[1]!==height))throw Error('設定的畫布尺寸不同');
 const number=(key,min,max)=>{const n=input[key];if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw Error(`${key} 超出範圍`);return n;};
 const individual={};
 if(!input.individual||typeof input.individual!=='object'||Array.isArray(input.individual))throw Error('單棵校樹設定錯誤');
 for(const [id,value] of Object.entries(input.individual)){if(!treeIds.has(id)||typeof value!=='number'||!Number.isFinite(value)||value<.5||value>3)throw Error('單棵校樹設定無效');individual[id]=value;}
 const segments=input.boundarySegments;
 if(!Array.isArray(segments)||segments.length<3||segments.length>500)throw Error('邊界節點數須介於 3 至 500');
 for(const s of segments){if(!Array.isArray(s)||s.length!==4)throw Error('貝茲控制點不完整');for(const p of s)if(!Array.isArray(p)||p.length!==2||p.some(v=>typeof v!=='number'||!Number.isFinite(v))||p[0]<-width||p[0]>width*2||p[1]<-height||p[1]>height*2)throw Error('邊界座標無效');}
 segments.forEach((s,i)=>{const next=segments[(i+1)%segments.length];if(Math.hypot(s[3][0]-next[0][0],s[3][1]-next[0][1])>.01)throw Error('邊界曲線未連接閉合');});
 for(const key of ['protectTrees','smoothHandles','locked'])if(input[key]!==undefined&&typeof input[key]!=='boolean')throw Error('鎖定或控制模式格式錯誤');
 const visibility={};for(const key of ['showTrees','showStations','showColors','showMask']){const value=input.visibility?.[key];if(value!==undefined&&typeof value!=='boolean')throw Error('圖層顯示設定錯誤');visibility[key]=value??true;}
 return {objectState:validateObjects(input.objectState),schemaVersion:1,canvas:[width,height],size:number('size',1,6),minimum:number('minimum',12,70),feather:number('feather',0,65),individual,boundarySegments:structuredClone(segments),protectTrees:input.protectTrees??true,smoothHandles:input.smoothHandles??true,locked:input.locked??false,visibility,...(input.stationState?{stationState:validateStationState(input.stationState,stations,width,height)}:{})};
}
