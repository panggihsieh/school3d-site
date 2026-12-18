// One transform from original photo pixels to the chosen SVG viewBox.
// The two horizontal frames rotate the photo and trim its first 155 columns.
const photoWidth=1460,photoHeight=1179,trim=155;
export function atlasFrame(mode){
 if(![0,1,2].includes(mode))throw new RangeError('未知空拍構圖');
 const width=mode===2?photoWidth:photoHeight;
 const height=mode===0?740:mode===1?photoWidth-trim:photoHeight;
 const scale=mode===2?1:height/(photoWidth-trim);
 const matrix=mode===2?[1,0,0,1,0,0]:[0,scale,-1,0,width,-trim*scale];
 return {width,height,scale,matrix};
}
export function projectAtlasPoint(x,y,mode){
 const {matrix:[a,b,c,d,e,f]}=atlasFrame(mode);
 return {x:a*x+c*y+e,y:b*x+d*y+f};
}

// Invert the same frame matrix for saved locks and student photo coordinates.
export function originalAtlasPoint({x,y},mode){
 const {matrix:[a,b,c,d,e,f]}=atlasFrame(mode);
 const det=a*d-b*c;
 return [((x-e)*d-(y-f)*c)/det,((y-f)*a-(x-e)*b)/det];
}

// The existing calibration file uses a 600 × 485 box starting at (0, 12).
export function anchorPhoto({x,y}){
 return [x*photoWidth/600,(y-12)*photoHeight/485];
}
export function photoAnchor([x,y]){
 return {x:x*600/photoWidth,y:12+y*485/photoHeight};
}

// The registered aerial has a 20 px border. Its right strip extends the
// reference photo toward negative Y. Stop before the blank road-side corner.
const extra=1604-2*20-photoHeight,stripEnd=trim+1228;
export function inCampusPhoto(x,y,mode=2){
 const eps=1e-8; // Round trips through the saved anchor scale can add a fraction of a pixel.
 return x>=(mode===2?0:trim)-eps&&x<=photoWidth+eps&&y<=photoHeight+eps&&
  (y>=-eps||(y>=-extra-eps&&x>=trim-eps&&x<=stripEnd+eps));
}

// Keep the original projection and saved coordinates, including in portrait.
// Only the viewing window grows. Its gutter is for marker rings and lock icons.
export function campusFrame(mode){
 const {width,height,matrix}=atlasFrame(mode);
 const raw=mode===2,top=raw?-extra:0;
 const w=raw?width:width+extra,h=raw?height+extra:height;
 const pad=42;
 const left=raw?0:trim;
 const outline='M'+left+' 0H'+trim+'V'+(-extra)+'H'+stripEnd+'V0H'+photoWidth+'V'+photoHeight+'H'+left+'Z';
 const inside=p=>inCampusPhoto(...originalAtlasPoint(p,mode),mode);
 return {width:w,height:h,top,matrix,inside,outline,viewBox:[-pad,top-pad,w+2*pad,h+2*pad]};
}
