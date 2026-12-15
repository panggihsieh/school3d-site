import {objectOffset} from '../map-object-state.js';
import {pathData} from './boundary-editor.js?v=3';

const MW=1604,MH=1345;
export const PAD=200,W=MW+PAD*2,H=MH+PAD*2,offset=PAD+20;
export function treeRadius(t,state){
 return Math.max(state.minimum,t.radius*state.size+8)*(state.individual[t.id]||1);
}
export const TREE_MARGIN=48;

// Test the distance from the tree centre to the continuous Bézier curve.
// A round stroke of width 2r reaches the centre iff the curve touches the
// disk. Keep these checks separate from the mask: no extra pixels are drawn.
export function treeCoverage(ctx,trees,state){
 if(!state.visibility.showMask||!state.protectTrees)return null;
 const path=new Path2D(pathData(state.boundarySegments)),clipped=[],near=[];
 ctx.save();
 ctx.lineJoin='round';
 for(const tree of trees){
  const shift=objectOffset(state.objectState,'tree:'+tree.id),x=tree.px+offset+shift.dx,y=tree.py+offset+shift.dy,r=treeRadius(tree,state);
  const id=tree.label||tree.id;
  ctx.lineWidth=2*(r+TREE_MARGIN);
  if(!ctx.isPointInPath(path,x,y))clipped.push(id);
  else if(ctx.isPointInStroke(path,x,y)){
   ctx.lineWidth=2*r;
   if(ctx.isPointInStroke(path,x,y))clipped.push(id);
   else near.push(id);
  }
 }
 ctx.restore();
 return {clipped,near};
}

export function boundarySvg(segments){
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<title>可編輯校園邊界遮罩（待現勘）</title>
<desc>編輯 boundary-curve 的貝茲節點可同時調整裁切範圍與青色邊線。</desc>
<defs>
 <path id="boundary-curve" d="${pathData(segments)}"/>
 <mask id="outside-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" style="mask-type:luminance">
  <rect width="${W}" height="${H}" fill="white"/>
  <use href="#boundary-curve" fill="black"/>
 </mask>
</defs>
<rect id="outside-cover" width="${W}" height="${H}" fill="#fffdf8" mask="url(#outside-mask)"/>
<use id="boundary-outline" href="#boundary-curve" fill="none" stroke="#007d92" stroke-width="3"/>
</svg>`;
}

const decodedImages=new Map();
function decodeImage(source){
 const url=new URL(source,import.meta.url).href;
 if(!decodedImages.has(url)){
  const image=new Image();image.decoding='async';image.src=url;
  const ready=image.decode().then(()=>image).catch(error=>{decodedImages.delete(url);throw error;});
  decodedImages.set(url,ready);
 }
 return decodedImages.get(url);
}
export async function loadImages(data){
 return Object.fromEntries(await Promise.all(['base','aerial'].map(async key=>{
  let image;
  try{image=await decodeImage(data.webp?.[key]||data[key]);}
  catch(error){if(!data.webp?.[key])throw error;image=await decodeImage(data[key]);}
  return [key,image];
 })));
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
 function render(images,state){
  const {showTrees,showMask,showColors}=state.visibility;
  const crowns=trees.map(t=>({x:t.px+offset,y:t.py+offset,r:treeRadius(t,state),color:t.displayColor}));
  lc.clearRect(0,0,W,H);
  lc.drawImage(images.aerial,PAD,PAD,MW,MH);
  mc.clearRect(0,0,W,H);
  mc.globalCompositeOperation='lighten';
  for(const {x,y,r} of crowns){
   const inner=r*(1-state.feather/100);
   const g=mc.createRadialGradient(x,y,inner,x,y,Math.max(inner+.01,r));
   g.addColorStop(0,'rgba(255,255,255,1)');
   g.addColorStop(.3,'rgba(255,255,255,.86)');
   g.addColorStop(.7,'rgba(255,255,255,.26)');
   g.addColorStop(1,'rgba(255,255,255,0)');
   mc.fillStyle=g;
   mc.fillRect(x-r,y-r,r*2,r*2);
  }
  mc.globalCompositeOperation='source-over';
  lc.globalCompositeOperation='destination-in';
  lc.drawImage(mask,0,0);
  lc.globalCompositeOperation='source-over';
  const moved=trees.some(t=>{const p=objectOffset(state.objectState,'tree:'+t.id);return p.dx||p.dy;});
  if(moved){
   lc.clearRect(0,0,W,H);
   const piece=document.createElement('canvas'),pc=piece.getContext('2d');
   for(let i=0;i<trees.length;i++){
    const {x,y,r}=crowns[i],{dx,dy}=objectOffset(state.objectState,'tree:'+trees[i].id),size=Math.ceil(r*2);
    piece.width=size;piece.height=size;
    pc.drawImage(images.aerial,PAD-x+r,PAD-y+r,MW,MH);
    pc.globalCompositeOperation='destination-in';
    const inner=r*(1-state.feather/100),g=pc.createRadialGradient(r,r,inner,r,r,Math.max(inner+.01,r));
    g.addColorStop(0,'white');g.addColorStop(.3,'rgba(255,255,255,.86)');g.addColorStop(.7,'rgba(255,255,255,.26)');g.addColorStop(1,'transparent');
    pc.fillStyle=g;pc.fillRect(0,0,size,size);pc.globalCompositeOperation='source-over';
    lc.drawImage(piece,x-r+dx,y-r+dy);
   }
  }
  if(showColors)for(let i=0;i<crowns.length;i++){
   const source=crowns[i],p=objectOffset(state.objectState,'tree:'+trees[i].id),x=source.x+p.dx,y=source.y+p.dy,color=source.color;

   lc.beginPath();lc.arc(x,y,2.5,0,Math.PI*2);lc.fillStyle=color;lc.fill();
   lc.strokeStyle='white';lc.lineWidth=.7;lc.stroke();
  }
  cc.clearRect(0,0,W,H);
  cc.fillStyle='#e8e6d9';
  cc.fillRect(0,0,W,H);
  cc.drawImage(images.base,PAD,PAD,MW,MH);
  if(showTrees)cc.drawImage(layer,0,0);
  if(showMask){
   const curve=new Path2D(pathData(state.boundarySegments));
   mc.clearRect(0,0,W,H);mc.fillStyle='white';mc.fill(curve);
   // Apply the same mask once to each output, after assembling the composite.
   for(const ctx of [cc,lc]){
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(mask,0,0);
    ctx.globalCompositeOperation='source-over';
   }
  }
 }
 return {render,layer,merged};
}
