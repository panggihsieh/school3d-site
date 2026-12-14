import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {slots,color,group} from '../dist/tree/atlas-labels.js';
const trees=JSON.parse(readFileSync('dist/data.json')).points.filter(t=>t.topic==='carbon');
test('family color normalizes whitespace and species aliases',()=>{
 const beans=trees.filter(t=>t.family.startsWith('豆科'));
 assert.equal(new Set(beans.map(color)).size,1);
 assert.equal(group(beans[0]),'豆科');
 assert.ok(new Set(trees.map(color)).size<=10);
});
test('all tree IDs get distinct in-bounds print slots even with duplicate GPS',()=>{
 for(const numbers of [true,false])for(const [w,h] of [[1020,740],[1020,1305],[1460,1179]]){
 const labels=slots(trees.map(t=>({...t,x:0,y:0})),w,h,numbers);
 assert.equal(new Set(labels.map(t=>[t.x,t.y].join())).size,trees.length);
 assert.ok(labels.every(t=>t.x>=0&&t.x<w&&t.y>=0&&t.y<h));
 }
});
