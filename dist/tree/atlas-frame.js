export function atlasFrame(mode){
 if(![0,1,2].includes(mode))throw new RangeError('未知空拍構圖');
 const width=mode===2?1460:1179,height=mode===0?740:mode===1?1305:1179;
 return {width,height,scale:height/1305};
}
export function projectAtlasPoint(a,b,mode){
 const {width,scale}=atlasFrame(mode);
 return mode===2?{x:a,y:b}:{x:width-b,y:(a-155)*scale};
}
