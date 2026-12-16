import test from 'node:test';
import assert from 'node:assert/strict';
import {validateObjects,objectLocked,objectOffset,lockObjects,setObjectLocks,moveObject,OBJECT_IDS} from '../dist/map-object-state.js';
import {treesInBox} from '../dist/tree-box-selection.js';
import {TREE_IDS} from '../dist/tree/layer-inventory.js';
import {validatePublication} from '../dist/tree/layer-feed.js';
import {DEFAULT_SHARED_SETTINGS} from '../dist/tree/layer-published-default.js';
import {treePoint} from '../dist/aerial-coordinates.js';
import {viewBounds} from '../dist/tree/layer-view.js';
test('legacy maps start locked and the inventory covers every tree, both birds and eleven ecology topics',()=>{
 const state=validateObjects();assert.equal(state.defaultLocked,true);
 for(const id of TREE_IDS){assert.ok(OBJECT_IDS.has('tree:'+id));assert.ok(OBJECT_IDS.has('label:'+id));assert.equal(objectLocked(state,'tree:'+id),true);}
 for(const id of ['building:R05','region:R05','station:P16','bird:B01','bird-label:B02','ecology:EC01','ecology:EC11'])assert.ok(OBJECT_IDS.has(id));
 assert.ok(!OBJECT_IDS.has('station:P15'));assert.ok(!OBJECT_IDS.has('region:R07'));
 assert.throws(()=>moveObject(state,'building:R05',10,20),/Unlock/);
});
test('global locks cover filtered or unopened topics and individual exceptions can override them',()=>{
 let state=validateObjects({defaultLocked:true,items:{'bird:B01':{locked:false,dx:32,dy:4},'building:R05':{locked:true}}});
 state=lockObjects(state,false);for(const id of OBJECT_IDS)assert.equal(objectLocked(state,id),false);
 state.items['ecology:EC10']={locked:true};assert.equal(objectLocked(state,'ecology:EC10'),true);
 state=lockObjects(state,true);for(const id of OBJECT_IDS)assert.equal(objectLocked(state,id),true);
 assert.deepEqual(objectOffset(state,'bird:B01'),{dx:32,dy:4});
});
test('box selection includes pin centres on edges and coincident trees in every drag direction',()=>{
 const points=[{x:40,y:51},{x:25,y:30},{x:25,y:30},{x:10,y:20},{x:41,y:50},{x:10,y:19}];
 for(const x of [10,40])for(const y of [20,51]){
  const box=treesInBox(points,{x,y},{x:50-x,y:71-y});
  assert.deepEqual(box,{left:10,top:20,width:30,height:31,hits:points.slice(0,4)});
 }
 assert.deepEqual(treesInBox(points,{x:0,y:0},{x:3,y:5}).hits,[]);
});
test('locking a mixed selection preserves offsets, filtered trees, labels and the global default',()=>{
 const [a,b,other]=TREE_IDS.map(id=>'tree:'+id);
 const items={[a]:{dx:17,dy:-6,locked:false},[b]:{locked:true},[other]:{dx:2,dy:3},['label:'+TREE_IDS[0]]:{locked:false},'region:R08':{locked:true}};
 for(const defaultLocked of [true,false]){
  const initial=validateObjects({defaultLocked,items});
  for(const value of [true,false]){
   const changed=setObjectLocks(initial,[a,b],value);
   assert.deepEqual(changed,{defaultLocked,items:{...items,[a]:{dx:17,dy:-6,locked:value},[b]:{locked:value}}});
   const shared=validatePublication({revision:4,settings:{...DEFAULT_SHARED_SETTINGS,objectState:changed}});
   assert.deepEqual(shared.settings.objectState,changed);
  }
  assert.throws(()=>setObjectLocks(initial,[a,'tree:unknown'],true));
  assert.throws(()=>setObjectLocks(initial,[a,b],'true'));
  assert.deepEqual(initial,{defaultLocked,items});
 }
});
test('building outlines and names move independently and validated publications retain locks across readers',()=>{
 let state=lockObjects(validateObjects(),false);state=moveObject(state,'building:R05',58,-21);
 assert.deepEqual(objectOffset(state,'region:R05'),{dx:0,dy:0});
 state.items['building:R05'].locked=true;
 const input={...structuredClone(DEFAULT_SHARED_SETTINGS),objectState:state};
 const a=validatePublication({revision:9,settings:input}),b=validatePublication(JSON.parse(JSON.stringify(a)));
 assert.deepEqual(b,a);assert.equal(objectLocked(b.settings.objectState,'building:R05'),true);
 assert.throws(()=>moveObject(b.settings.objectState,'building:R05',0,0));
 assert.deepEqual(viewBounds(input),viewBounds(DEFAULT_SHARED_SETTINGS));
 state.items['building:R05'].dx=99;assert.equal(a.settings.objectState.items['building:R05'].dx,58);
});
test('tree marker centres use the same canonical displacement as their image layer after recropping',()=>{
 const tree={id:TREE_IDS[0],px:400,py:500};const objects=moveObject(lockObjects(validateObjects(),false),'tree:'+tree.id,40,-25);
 for(const view of [{x:100,y:200,width:1000,height:800},{x:0,y:0,width:2004,height:1745}]){
  const original=treePoint(tree,view),moved=treePoint(tree,view,objects);
  assert.ok(Math.abs(moved.x-original.x-40*100/view.width)<1e-10);assert.ok(Math.abs(moved.y-original.y+25*100/view.height)<1e-10);
 }
});
test('malformed, foreign and unbounded object overrides are rejected before publication',()=>{
 for(const value of [null,[],{defaultLocked:'true',items:{}},{defaultLocked:true,items:[]},...[
  ['not-a-tree',{locked:false}],['bird:B01',{locked:'false'}],['bird:B01',{dx:10}],['building:R05',{dx:Infinity,dy:0}],['ecology:EC10',{dx:0,dy:1746}],['tree:'+TREE_IDS[0],{dx:2005,dy:0}]
 ].map(([id,p])=>({defaultLocked:true,items:{[id]:p}}))])assert.throws(()=>validateObjects(value));
});
