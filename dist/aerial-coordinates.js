import {objectOffset} from './map-object-state.js';
import {W,H,offset} from './tree/layer-renderer.js?v=fast-map-1';

// The v3 editor, ecology API and existing browser drafts store percentages
// of the illustration. Register them to the *uncropped* aerial canvas first.
// These tie points follow the gates, courts, roofs and road in the photo.
// They are approximate image coordinates, never GPS measurements.
const horizontal=[[0,0],[22,409],[29,555],[33.5,732],[40,793],[42,841],
 [44,875],[49,945],[60.3,1045],[63,1180],[66,1200],[68,1345],[77.6,1410],[100,W]];
const vertical=[[0,0],[17,460],[24.5,522],[30.9,642],[39,733],[44,788],
 [52,905],[58,955],[63,1032],[68,1090],[72,1140],[77,1200],[83,1290],
 [88,1380],[91.5,1435],[100,H]];

function interpolate(value,axis,from=0){
 const to=1-from;
 for(let i=1;i<axis.length;i++){
  const a=axis[i-1],b=axis[i];
  if(value<=b[from])return a[to]+(value-a[from])*(b[to]-a[to])/(b[from]-a[from]);
 }
 return axis.at(-1)[to];
}

export function inView(point,view){
 return {x:(point.x-view.x)*100/view.width,y:(point.y-view.y)*100/view.height};
}

export function treePoint(tree,view,objects){
 const {dx,dy}=objectOffset(objects,'tree:'+tree.id);
 return inView({x:tree.px+offset+dx,y:tree.py+offset+dy},view);
}

export function mapPoint(point,view){
 if(!point||!view)return point;
 return inView({x:interpolate(point.x,horizontal),y:interpolate(point.y,vertical)},view);
}

// Invert the current crop before saving so a new mask cannot move a draft.
export function storedPoint(point,view){
 if(!point||!view)return point;
 return {
  x:interpolate(view.x+point.x*view.width/100,horizontal,1),
  y:interpolate(view.y+point.y*view.height/100,vertical,1)
 };
}

// Offsets for landmarks displaced by perspective or by long labels on v3.
// Retain subsequent teacher edits to both names and positions.
const corrections={
 R03:[-158,0],R04:[-100,-118],R05:[0,47],R06:[-42,0],R10:[36,0],
 R14:[-67,0],R17:[0,65],R19:[30,28],R20:[-40,0],R21:[-47,0],R22:[-35,0]
};
export function regionPoint(region,view){
 const p=mapPoint(region,view);
 if(!view||!corrections[region.id])return p;
 const [dx,dy]=corrections[region.id];
 return {x:p.x+dx*100/view.width,y:p.y+dy*100/view.height};
}
