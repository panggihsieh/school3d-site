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
