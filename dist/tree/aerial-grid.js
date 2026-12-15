import {atlasFrame, projectAtlasPoint} from './atlas-frame.js?v=wall-strip-20261214';

// Both calibration models are affine. Sample the continuous projection,
// bypassing the manual pixel override for individual anchor trees.
export function gridTransform(photo,mode){
 const point=(longitude,latitude)=>projectAtlasPoint(...photo({longitude,latitude}),mode);
 const lon=120.5545,lat=23.5583,unit=.001;
 const o=point(lon,lat),e=point(lon+unit,lat),n=point(lon,lat+unit);
 const a=e.x-o.x,b=e.y-o.y,c=n.x-o.x,d=n.y-o.y,det=a*d-b*c;
 if(!Number.isFinite(det)||!det)return null;
 return (x,y)=>[lon+unit*((x-o.x)*d-(y-o.y)*c)/det,lat+unit*((y-o.y)*a-(x-o.x)*b)/det];
}

export function setupGrid(map,photo,svg){
 const get=id=>document.getElementById(id);
 const layer=get('gps-grid'),toggle=get('gps-toggle'),spacing=get('gps-step'),readout=get('gps-position');
 let inverse;
 function inspect(event){
  if(!inverse||!toggle.checked)return;
  const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(map.getScreenCTM().inverse());
  const [lon,lat]=inverse(p.x,p.y);
  readout.textContent='圖上推估　北緯 '+lat.toFixed(6)+'°　東經 '+lon.toFixed(6)+'°';
 }
 map.addEventListener('pointermove',inspect);
 map.addEventListener('pointerdown',inspect);
 return (mode,controls,fit)=>{
  layer.replaceChildren();
  inverse=null;
  get('gps-info').hidden=!toggle.checked;
  if(!toggle.checked)return;
  readout.textContent='移動游標或輕點地圖查看座標';
  const status=get('gps-fit');
  status.textContent=!fit?'尚未校準，僅供示意。請拖曳至少兩棵相距較遠的基準樹。':
   controls.length===2?'已用兩棵樹對位，請用其他已知樹核對。':
   '基準樹對位偏差（公尺） '+controls.map(t=>t.label+' '+fit.error(t).toFixed(1)).join('、')+'。請另用未固定的樹核對。';
  const {width:w,height:h}=atlasFrame(mode);
  inverse=gridTransform(photo,mode);
  const corners=[[0,0],[w,0],[w,h],[0,h]];
  const coords=inverse&&corners.map(p=>inverse(...p));
  const step=Number(spacing.value);
  const labels=[];
  for(const axis of [0,1]){
   const values=coords?.map(p=>p[axis]);
   if(!values||Math.max(...values)-Math.min(...values)>step*300){
    inverse=null;layer.replaceChildren();readout.textContent='對位範圍異常，請檢查基準樹間距或加大格距。';return;
   }
   for(let i=Math.ceil(Math.min(...values)/step);i<=Math.floor(Math.max(...values)/step);i++){
    const value=i*step,ends=[];
    corners.forEach(([x,y],j)=>{
     const k=(j+1)%4,t=(value-values[j])/(values[k]-values[j]);
     if(t>=0&&t<=1)ends.push([x+t*(corners[k][0]-x),y+t*(corners[k][1]-y)]);
    });
    if(ends.length<2)continue;
    const [[x1,y1],[x2,y2]]=ends,major=i%5===0;
    const attrs={x1,y1,x2,y2,'vector-effect':'non-scaling-stroke'};
    svg('line',{...attrs,stroke:'#102632','stroke-width':major?3:2,opacity:.48},layer);
    svg('line',{...attrs,stroke:axis?'#ffdf78':'#86faff','stroke-width':major?1.8:.9,opacity:major?1:.68},layer);
    if(!major)continue;
    for(const t of [.15,.85,.32,.68,.5]){
     const x=x1+t*(x2-x1),y=y1+t*(y2-y1);
     if(x<62||x>w-62||y<15||y>h-15||labels.some(l=>Math.abs(l.x-x)<123&&Math.abs(l.y-y)<28))continue;
     labels.push({x,y,text:value.toFixed(5)+'°'+(axis?'N':'E'),axis});break;
    }
   }
  }
  for(const {x,y,text,axis} of labels)svg('text',{x,y:y+6,style:'font:bold 17px monospace;stroke:#112733;stroke-width:5;fill:'+(axis?'#ffdf78':'#86faff')},layer,text);
 };
}
