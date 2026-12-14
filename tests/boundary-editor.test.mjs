import test from 'node:test';
import assert from 'node:assert/strict';
import {movePoint,pathData} from '../dist/tree/boundary-editor.js';
const square=()=>[[[0,0],[3,0],[7,0],[10,0]],[[10,0],[10,3],[10,7],[10,10]],[[10,10],[7,10],[3,10],[0,10]],[[0,10],[0,7],[0,3],[0,0]]];
test('moving a shared node keeps the closed curve connected and translates adjacent handles',()=>{
 const s=square();movePoint(s,0,0,2,4);
 assert.deepEqual(s[0][0],[2,4]);assert.deepEqual(s[3][3],[2,4]);
 assert.deepEqual(s[0][1],[5,4]);assert.deepEqual(s[3][2],[2,7]);
 assert.deepEqual(s[1][0],[10,0]);
});
test('control handles remain independently editable and export actual cubic SVG commands',()=>{
 const s=square();movePoint(s,1,1,15,6);assert.deepEqual(s[1][1],[15,6]);assert.deepEqual(s[1][0],[10,0]);
 const d=pathData(s);assert.equal((d.match(/C /g)||[]).length,4);assert.ok(d.endsWith(' Z'));assert.match(d,/15 6/);
});
