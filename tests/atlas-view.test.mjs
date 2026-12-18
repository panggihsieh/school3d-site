import test from 'node:test';
import assert from 'node:assert/strict';
import {validateView,validateTreeLocks,createTreeLocks} from '../dist/tree/atlas-view.js';
import {photoAnchor} from '../dist/tree/atlas-frame.js';
const trees=[{id:'a',latitude:23,longitude:120},{id:'b',latitude:23,longitude:120}];
const view={image:'campus-aerial-20261214',frame:0,alpha:36,names:true,showTrees:true,treeNames:false,anchors:[{id:'a',x:1,y:15,latitude:0}]};
test('restore uses inventory GPS only',()=>assert.equal(validateView(view,trees)[0].latitude,23));
test('reject invalid view, unknown trees, shared GPS and out of bounds',()=>{
 for(const patch of [{frame:4},{image:'other'},{alpha:200},{anchors:[{id:'c',x:1,y:22}]},{anchors:[...view.anchors,{id:'b',x:3,y:44}]},{anchors:[{id:'a',x:610,y:18}]}])assert.throws(()=>validateView({...view,...patch},trees));
});

test('per-tree locks keep independent image positions even with shared inventory GPS',()=>{
 const locks=[{id:'a',x:50,y:100},{id:'b',x:60,y:110}];
 assert.deepEqual(validateTreeLocks(locks,trees),locks);
 assert.deepEqual(validateTreeLocks(undefined,trees),[]);
 assert.doesNotThrow(()=>validateView({...view,treeLocks:locks},trees));
 for(const invalid of [null,{},[{id:'c',x:50,y:100}],[locks[0],locks[0]],[{id:'a',x:601,y:12}],[{id:'a',x:0,y:11}],[{id:'a',x:NaN,y:100}]]){
  assert.throws(()=>validateTreeLocks(invalid,trees));
  assert.throws(()=>validateView({...view,treeLocks:invalid},trees));
 }
});

test('global lock captures the whole inventory and reports positions that cannot be locked',()=>{
 const all=[...trees,{id:'c'},{id:'d'}],positions={a:{x:0,y:12},b:{x:600,y:497},c:{x:-1,y:50},d:{x:NaN,y:60}};
 const result=createTreeLocks(all,t=>positions[t.id]);
 assert.deepEqual(result.locks,[{id:'a',x:0,y:12},{id:'b',x:600,y:497}]);
 assert.deepEqual(result.unplaced,['c','d']);
 assert.deepEqual(validateTreeLocks(result.locks,all),result.locks);
});

test('anchors and locks round-trip in the extension but cannot land on unphotographed corners',()=>{
 const entry=xy=>({id:'a',...photoAnchor(xy)});
 for(const xy of [[155,-385],[1383,-385],[1017,-307],[1300,0]]){
  const p=entry(xy);
  assert.deepEqual(validateTreeLocks([p],trees),[p]);
  assert.deepEqual(validateView({...view,anchors:[p]},trees),[{...trees[0],...p}]);
 }
 for(const xy of [[154,-1],[1384,-2],[300,-386]]){
  const p=entry(xy);
  assert.throws(()=>validateTreeLocks([p],trees));
  assert.throws(()=>validateView({...view,anchors:[p]},trees));
 }
});
