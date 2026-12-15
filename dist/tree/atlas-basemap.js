import {atlasFrame,projectAtlasPoint} from './atlas-frame.js?v=photo-frame-1';

// Layer 6. Coordinates are always [longitude, latitude] in degrees, including
// in the offline projection. Only the Google Maps interfaces use lat first.
const lon=120.5545,lat=23.5583,unit=.001;
const radians=Math.PI/180;
const mercator=latitude=>Math.asinh(Math.tan(latitude*radians))/radians;
const latitudeAt=y=>Math.atan(Math.sinh(y*radians))/radians;
const north=mercator(lat);

export function validCoordinate(pair){
 return Array.isArray(pair)&&pair.length===2&&pair.every(Number.isFinite)&&Math.abs(pair[0])<=180&&Math.abs(pair[1])<85.051129;
}

export function googleMapsURL(pair){
 if(!validCoordinate(pair))return null;
 const [longitude,latitude]=pair;
 const url=new URL('https://www.google.com/maps/search/');
 url.searchParams.set('api','1');
 url.searchParams.set('query',latitude.toFixed(6)+','+longitude.toFixed(6));
 return url.href;
}

// The registration uses the continuous campus fit, never an individual
// tree's locked position. Its inverse also works for a rotated, squeezed frame.
export function gridTransform(photo,mode){
 const point=(longitude,latitude)=>projectAtlasPoint(...photo({longitude,latitude}),mode);
 const o=point(lon,lat),e=point(lon+unit,lat),n=point(lon,lat+unit);
 const a=e.x-o.x,b=e.y-o.y,c=n.x-o.x,d=n.y-o.y,det=a*d-b*c;
 if(!Number.isFinite(det)||Math.abs(det)<1e-9)return null;
 return (x,y)=>[lon+unit*((x-o.x)*d-(y-o.y)*c)/det,lat+unit*((y-o.y)*a-(x-o.x)*b)/det];
}

export function localBase(photo,mode){
 const inverse=gridTransform(photo,mode);
 if(!inverse)return null;
 const {width,height}=atlasFrame(mode);
 // Linearize the northing only over the campus. This preserves the original
 // tree calibration at the origin while keeping parallels straight on the map.
 const northScale=1/Math.cos(lat*radians);
 function at(x,y){
  const [longitude,latitude]=inverse(x,y);
  return [longitude,latitudeAt(north+(latitude-lat)*northScale)];
 }
 function pixel(longitude,latitude){
  const [x,y]=photo({longitude,latitude:lat+(mercator(latitude)-north)/northScale});
  return projectAtlasPoint(x,y,mode);
 }
 const corners=[[0,0],[width,0],[width,height],[0,height]].map(([x,y])=>at(x,y));
 if(!corners.every(validCoordinate))return null;
 return {at,pixel,width,height,corners,source:'local'};
}

// Bridge the SVG viewBox to an official MapCanvasProjection. Use the Google
// inverse for grid bounds and taps, and its forward projection for grid lines.
export function googleBase(base,projection,Point){
 const {width,height}=base;
 function project(lng,lat){
  const p=projection.fromLatLngToDivPixel({lat,lng});
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))throw Error('Google 地圖尚未就緒');
  return p;
 }
 const o=project(...base.corners[0]),e=project(...base.corners[1]),s=project(...base.corners[3]);
 const a=(e.x-o.x)/width,b=(e.y-o.y)/width,c=(s.x-o.x)/height,d=(s.y-o.y)/height;
 const det=a*d-b*c;
 if(!Number.isFinite(det)||Math.abs(det)<1e-12)throw Error('地圖無法對位');
 function at(x,y){
  const ll=projection.fromDivPixelToLatLng(new Point(o.x+a*x+c*y,o.y+b*x+d*y));
  return ll?[ll.lng(),ll.lat()]:null;
 }
 function pixel(lng,lat){
  const p=project(lng,lat),u=p.x-o.x,v=p.y-o.y;
  return {x:(d*u-c*v)/det,y:(a*v-b*u)/det};
 }
 const corners=[[0,0],[width,0],[width,height],[0,height]].map(([x,y])=>at(x,y));
 if(!corners.every(validCoordinate))throw Error('地圖座標無效');
 // Undo photo rotation and frame compression around individual text labels.
 // Keep the geometric mean of the two scales so labels zoom with the campus.
 const scale=Math.sqrt(Math.abs(det))/det;
 const upright=[d*scale,-b*scale,-c*scale,a*scale,0,0];
 return {at,pixel,width,height,corners,matrix:[a,b,c,d,o.x,o.y],upright,source:'google'};
}
