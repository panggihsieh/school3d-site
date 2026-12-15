export function parseCSV(text){
 const rows=[];let row=[],s='',quote=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='"'){
   if(quote&&text[i+1]==='"'){s+='"';i++;}else quote=!quote;
  }else if(!quote&&[',','\n','\r'].includes(c)){
   row.push(s.trim());s='';
   if(c!==','){if(row.some(Boolean))rows.push(row);row=[];}
  }else s+=c;
 }
 if(quote)throw Error('CSV 引號未配對');
 row.push(s.trim());if(row.some(Boolean))rows.push(row);
 const header=(rows.shift()||[]).map(k=>k.toLowerCase().replace(/[\s()（）_]/g,''));
 const col=names=>header.findIndex(h=>names.includes(h));
 const id=col(['樹號','編號','id','label','treeid']),name=col(['樹名','樹種','名稱','name','species']),lat=col(['緯度latitude','latitude','lat','緯度']),lon=col(['經度longitude','longitude','lng','lon','經度']);
 if(Math.min(name,lat,lon)<0||!rows.length)throw Error('請提供含樹名、緯度、經度的 CSV。');
 const ids=new Set();
 return rows.map((r,i)=>{
  const label=r[id]||'T'+String(i+1).padStart(3,'0'),species=r[name],latitude=Number(r[lat]),longitude=Number(r[lon]);
  if(!species||!r[lat]||!r[lon]||!(Math.abs(latitude)<=90&&Math.abs(longitude)<=180)||ids.has(label))throw Error('第 '+(i+1)+' 筆樹名、座標或樹號有誤，請確認無重複樹號。');
  ids.add(label);return {label,species,latitude,longitude};
 });
}
export function distance(a,b){
 const r=Math.PI/180;
 return 12742000*Math.asin(Math.min(1,Math.sqrt(Math.sin((a.latitude-b.latitude)*r/2)**2+Math.cos(a.latitude*r)*Math.cos(b.latitude*r)*Math.sin((a.longitude-b.longitude)*r/2)**2)));
}

export function sendTurn(channel,context,frame){
 let image;
 if(frame){
  try{image=frame();}catch{ /* A missing camera frame must not block voice. */ }
 }
 const content=[{type:'input_text',text:context+(image?' 本次發言附上當下鏡頭快照。':' 本次發言沒有新影像，請勿把舊照片當成目前畫面。')}];
 if(image)content.push({type:'input_image',image_url:image});
 channel.send(JSON.stringify({type:'conversation.item.create',item:{type:'message',role:'user',content}}));
 channel.send(JSON.stringify({type:'response.create'}));
 return Boolean(image);
}
