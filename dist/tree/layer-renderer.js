import {pathData} from './boundary-editor.js?v=3';

const MW=1604,MH=1345;
export const PAD=200,W=MW+PAD*2,H=MH+PAD*2,offset=PAD+20;
export function treeRadius(t,state){
 return Math.max(state.minimum,t.radius*state.size+8)*(state.individual[t.id]||1);
}
export async function loadImages(data){
 const entries=await Promise.all(['base','aerial'].map(async key=>{
  const image=new Image();
  image.src=new URL(data[key],import.meta.url).href;
  await image.decode();
  return [key,image];
 }));
 return Object.fromEntries(entries);
}

// All layer geometry stays in the editor's 2004 × 1745 reference frame.
export function createRenderer(trees){
 const make=()=>{
  const c=document.createElement('canvas');
  c.width=W;c.height=H;
  return c;
 };
 const layer=make(),mask=make(),merged=make();
 const lc=layer.getContext('2d'),mc=mask.getContext('2d'),cc=merged.getContext('2d');
 function render(images,state,{checkCoverage=false}={}){
  const {showTrees,showMask,showColors}=state.visibility;
  const crowns=trees.map(t=>({x:t.px+offset,y:t.py+offset,r:treeRadius(t,state),color:t.displayColor}));
  lc.clearRect(0,0,W,H);
  lc.drawImage(images.aerial,PAD,PAD,MW,MH);
  mc.clearRect(0,0,W,H);
  mc.globalCompositeOperation='lighten';
  let maxExtent=0;
  for(const {x,y,r} of crowns){
   const inner=r*(1-state.feather/100);
   const g=mc.createRadialGradient(x,y,inner,x,y,Math.max(inner+.01,r));
   g.addColorStop(0,'rgba(255,255,255,1)');
   g.addColorStop(.3,'rgba(255,255,255,.86)');
   g.addColorStop(.7,'rgba(255,255,255,.26)');
   g.addColorStop(1,'rgba(255,255,255,0)');
   mc.fillStyle=g;
   mc.fillRect(x-r,y-r,r*2,r*2);
   maxExtent=Math.max(maxExtent,r+48-x,r+48-y,x+r+48-W,y+r+48-H);
  }
  mc.globalCompositeOperation='source-over';
  lc.globalCompositeOperation='destination-in';
  lc.drawImage(mask,0,0);
  lc.globalCompositeOperation='source-over';
  if(showColors)for(const {x,y,color} of crowns){
   lc.beginPath();lc.arc(x,y,2.5,0,Math.PI*2);lc.fillStyle=color;lc.fill();
   lc.strokeStyle='white';lc.lineWidth=.7;lc.stroke();
  }
  cc.clearRect(0,0,W,H);
  cc.fillStyle='#e8e6d9';
  cc.fillRect(0,0,W,H);
  cc.drawImage(images.base,PAD,PAD,MW,MH);
  if(showTrees)cc.drawImage(layer,0,0);
  let protectedOutside=0;
  if(showMask){
   const curve=new Path2D(pathData(state.boundarySegments));
   mc.clearRect(0,0,W,H);mc.fillStyle='white';mc.fill(curve);
   if(state.protectTrees)for(const {x,y,r} of crowns){
    mc.beginPath();mc.arc(x,y,r+48,0,Math.PI*2);mc.fill();
    if(checkCoverage)for(let i=0;i<24;i++){
     const a=i*Math.PI/12;
     if(!mc.isPointInPath(curve,x+Math.cos(a)*(r+48),y+Math.sin(a)*(r+48))){
      protectedOutside++;break;
     }
    }
   }
   cc.globalCompositeOperation='destination-in';
   cc.drawImage(mask,0,0);
   cc.globalCompositeOperation='source-over';
  }
  return {maxExtent,protectedOutside};
 }
 return {render,layer,merged};
}
