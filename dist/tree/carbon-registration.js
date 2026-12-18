import {photoAnchor} from './atlas-frame.js?v=grid-trees-1';
import {fitTrees} from './calibration.js';
import {objectOffset} from '../map-object-state.js';

// Carbon canvas minus its padding, then undo the 90° rotation and crop.
// Pixel edges (not OpenCV pixel centres) are used by the SVG.
export function carbonReferences(plants,trees,objects){
 const byId=new Map(trees.map(t=>[t.id,t]));
 const refs=new Map();
 for(const p of plants){
  const t=byId.get(p.id);
  if(!t||!Number.isFinite(t.px)||!Number.isFinite(t.py))continue;
  const {dx,dy}=objectOffset(objects,'tree:'+p.id);
  refs.set(p.id,{...p,...photoAnchor([155+t.py+dy,1179-t.px-dx])});
 }
 return refs;
}

export function carbonFit(refs,manual){
 // One vote per GPS pair. Manual anchors supersede the corresponding sample.
 // Individual locks affect display only and never influence the fit.
 const pairs=new Map();
 for(const p of [...refs.values(),...manual])pairs.set(p.longitude+','+p.latitude,p);
 const fit=fitTrees([...pairs.values()]);
 return fit&&{...fit,sampleCount:pairs.size};
}
