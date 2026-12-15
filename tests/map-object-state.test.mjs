import test from 'node:test';
import assert from 'node:assert/strict';
import {validateObjects,objectLocked,objectOffset,lockObjects,moveObject,OBJECT_IDS} from '../dist/map-object-state.js';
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
