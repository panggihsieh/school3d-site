import test from 'node:test';
import assert from 'node:assert/strict';
import {movePoint,pathData,splitSegment,removeNode,smoothNode} from '../dist/tree/boundary-editor.js';
const square=()=>[[[0,0],[3,0],[7,0],[10,0]],[[10,0],[10,3],[10,7],[10,10]],[[10,10],[7,10],[3,10],[0,10]],[[0,10],[0,7],[0,3],[0,0]]];
test('moving a shared node keeps the closed curve connected and translates adjacent handles',()=>{
 const s=square();movePoint(s,0,0,2,4);
 assert.deepEqual(s[0][0],[2,4]);assert.deepEqual(s[3][3],[2,4]);
 assert.deepEqual(s[0][1],[5,4]);assert.deepEqual(s[3][2],[2,7]);
 assert.deepEqual(s[1][0],[10,0]);
});
const at=(s,t)=>[0,1].map(i=>(1-t)**3*s[0][i]+3*(1-t)**2*t*s[1][i]+3*(1-t)*t*t*s[2][i]+t**3*s[3][i]);
const connected=s=>s.forEach((v,i)=>assert.deepEqual(v[3],s[(i+1)%s.length][0]));
test('adding a node preserves the cubic curve exactly via de Casteljau subdivision',()=>{
 const s=square();s[0][1]=[2,-7];s[0][2]=[9,4];const original=structuredClone(s[0]);
 splitSegment(s,0,.37);assert.equal(s.length,5);connected(s);
 for(let i=0;i<=100;i++){const t=i/100,actual=t<=.37?at(s[0],t/.37):at(s[1],(t-.37)/.63),expected=at(original,t);assert.ok(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<1e-10);}
});
test('deleting the first or an interior node preserves closure and minimum three nodes',()=>{
 for(const index of [0,2,3]){const s=square();assert.ok(removeNode(s,index));assert.equal(s.length,3);connected(s);assert.equal(removeNode(s,0),false);}
});
test('smooth handles stay collinear with opposite direction while preserving the opposite length',()=>{
 const s=square(),length=Math.hypot(...s[3][2]);movePoint(s,0,1,5,-2,true);
 assert.ok(Math.abs(Math.hypot(...s[3][2])-length)<1e-10);
 assert.ok(Math.abs(s[0][1][0]*s[3][2][1]-s[0][1][1]*s[3][2][0])<1e-10);
 assert.ok(s[0][1][0]*s[3][2][0]+s[0][1][1]*s[3][2][1]<0);
 smoothNode(s,1);connected(s);
});
test('control handles remain independently editable and export actual cubic SVG commands',()=>{
 const s=square();movePoint(s,1,1,15,6);assert.deepEqual(s[1][1],[15,6]);assert.deepEqual(s[1][0],[10,0]);
 const d=pathData(s);assert.equal((d.match(/C /g)||[]).length,4);assert.ok(d.endsWith(' Z'));assert.match(d,/15 6/);
});
