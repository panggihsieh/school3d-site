import {TREE_IDS} from './tree/layer-inventory.js';
export function createPinnedTreeLabels(storage,key='danan-pinned-tree-labels-v1'){
 const valid=new Set(TREE_IDS);let values=[];try{const saved=JSON.parse(storage?.getItem(key)||'[]');if(Array.isArray(saved))values=saved.filter(id=>valid.has(id));}catch{}
 const pinned=new Set(values);
 return {has:id=>pinned.has(id),toggle(id){if(!valid.has(id))return false;if(pinned.has(id))pinned.delete(id);else pinned.add(id);try{storage?.setItem(key,JSON.stringify([...pinned]));}catch{}return pinned.has(id);}};
}
