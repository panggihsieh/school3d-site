import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSettings} from '../dist/tree/layer-state.js';
const ids=new Set(['MOE1']);
const state=()=>({schemaVersion:1,canvas:[2004,1745],size:3,minimum:30,feather:28,individual:{MOE1:1.5},locked:true,smoothHandles:true,protectTrees:true,boundarySegments:[[[0,0],[3,0],[7,0],[10,0]],[[10,0],[10,3],[3,10],[0,10]],[[0,10],[0,7],[0,3],[0,0]]],visibility:{showTrees:true,showMask:false}});
test('saved settings round-trip retains node coordinates, lock and tree-layer adjustments',()=>{
 const input=state(),out=validateSettings(JSON.parse(JSON.stringify(input)),ids,2004,1745);
 assert.equal(out.locked,true);assert.equal(out.individual.MOE1,1.5);assert.equal(out.visibility.showMask,false);assert.deepEqual(out.boundarySegments,input.boundarySegments);
 out.boundarySegments[0][0][0]=4;assert.equal(input.boundarySegments[0][0][0],0);
});
test('reject incompatible, malformed or unbounded settings before applying anything',()=>{
 for(const mutate of [s=>s.size=Infinity,s=>s.individual.MOE2=1,s=>s.boundarySegments[0][3]=[15,0],s=>s.locked='true',s=>s.canvas=[600,400],s=>s.boundarySegments[0][1]=[NaN,0],s=>s.visibility.showTrees='false']){
  const s=state();mutate(s);assert.throws(()=>validateSettings(s,ids,2004,1745));
 }
});
test('earlier exported settings remain importable with an unlocked default',()=>{
 const s=state();delete s.locked;delete s.schemaVersion;delete s.canvas;delete s.visibility;
 const out=validateSettings(s,ids,2004,1745);assert.equal(out.locked,false);assert.equal(out.visibility.showMask,true);
});
