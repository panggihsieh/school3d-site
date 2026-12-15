import {mountSimpleTour} from './simple-tour.js?v=map-only-1';
const $=selector=>document.querySelector(selector);
let simpleTour;
$('#reset').onclick=()=>simpleTour?.reset();
$('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else $('#tour-status').textContent='此裝置未提供全螢幕功能，可橫放瀏覽。';}catch{$('#tour-status').textContent='無法啟用全螢幕，可繼續瀏覽實景照片。';}};
async function start(){
 const [photoResult,ecologyResult]=await Promise.allSettled([
  fetch('./public-photos.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('相簿載入失敗');return r.json();}),
  fetch('./campus-ecology.json').then(r=>{if(!r.ok)throw Error('生態主題載入失敗');return r.json();})
 ]);
 const records=photoResult.status==='fulfilled'?photoResult.value:[],ecology=ecologyResult.status==='fulfilled'?ecologyResult.value.rows.map(r=>({id:r.id,name:r.title})):[];
 simpleTour=mountSimpleTour(records,ecology);
 $('#tour-status').textContent=photoResult.status==='fulfilled'?'四向實景照片導覽：可左右滑動或按方向鍵。':'相簿載入失敗；可選擇站點，稍後重新整理重試。';
 const requested=new URLSearchParams(location.search).get('photo');
 const selected=records.find(p=>p.id===requested),recent=records.slice(-30).reverse();
 const photos=selected?[selected,...recent.filter(p=>p.id!==selected.id)]:recent;
 for(const p of photos){const a=document.createElement('a');a.href=p.url;a.target='_blank';a.rel='noopener';const img=document.createElement('img');img.src=p.url;img.alt=p.title;img.loading='lazy';const text=document.createElement('span');text.textContent=p.title;a.append(img,text);$('#photo-strip').append(a);}
 if(!photos.length)$('#photo-strip').textContent='尚未發布實景照片。';
}
start().catch(()=>{$('#tour-status').textContent='導覽資料載入失敗，請重新整理重試。';});
