import test from 'node:test';
import assert from 'node:assert/strict';
import {validateView} from '../dist/tree/atlas-view.js';
const trees=[{id:'a',latitude:23,longitude:120},{id:'b',latitude:23,longitude:120}];
const view={image:'campus-aerial-20261214',frame:0,alpha:36,names:true,showTrees:true,treeNames:false,anchors:[{id:'a',x:1,y:15,latitude:0}]};
test('restore uses inventory GPS only',()=>assert.equal(validateView(view,trees)[0].latitude,23));
test('reject invalid view, unknown trees, shared GPS and out of bounds',()=>{
 for(const patch of [{frame:4},{image:'other'},{alpha:200},{anchors:[{id:'c',x:1,y:22}]},{anchors:[...view.anchors,{id:'b',x:3,y:44}]},{anchors:[{id:'a',x:610,y:18}]}])assert.throws(()=>validateView({...view,...patch},trees));
});
