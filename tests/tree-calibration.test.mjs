import test from 'node:test';
import assert from 'node:assert/strict';
import {fitTrees} from '../dist/tree/calibration.js';
const a={latitude:23,longitude:120,x:100,y:100};
const b={...a,longitude:120.001,y:300};
test('two GPS anchors rotate and scale, invalid anchors rejected',()=>{
 assert.equal(fitTrees([a]),null);
 assert.equal(fitTrees([a,a]),null);
 const f=fitTrees([a,b]);
 assert.equal(f.project({}),null);
 const [x,y]=f.project({...a,longitude:120.0005});
 assert.ok(Math.abs(x-100)<1e-6&&Math.abs(y-200)<1e-6);
 assert.ok(f.project({...a,latitude:23.0005})[0]>100);
});
test('additional anchors expose inconsistent observations',()=>{
 const c={...a,latitude:23.0005,x:200,y:130};
 const f=fitTrees([a,b,c]);
 assert.ok(f.error(c)>1);
 assert.ok(f.error(a)>0);
});
