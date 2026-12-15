function cell(value){
 let text=String(value??'');
 if(typeof value==='string'&&/^\s*[=+@-]/.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
export function plantGpsCsv(plants){
 const rows=[['樹號','樹名','緯度 (Latitude)','經度 (Longitude)']];
 for(const p of [...plants].sort((a,b)=>a.label.localeCompare(b.label,'en',{numeric:true}))){
  const valid=Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180;
  rows.push([p.label,p.species,valid?p.latitude:'',valid?p.longitude:'']);
 }
 return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
