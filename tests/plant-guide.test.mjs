import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseCSV,distance} from '../dist/tree/plant-guide/core.js';
test('campus inventory and distances',()=>{
 const trees=parseCSV(readFileSync('dist/tree/plant-guide/campus.csv','utf8'));
 assert.equal(trees.length,127);
 assert.equal(trees[0].label,'T001');
 assert.equal(distance(trees[0],trees[0]),0);
 assert.equal(Math.round(distance(trees[0],{...trees[0],latitude:trees[0].latitude+.001})),111);
});
test('quoted names, BOM and generated ids',()=>{
 assert.deepEqual(parseCSV('\uFEFF樹名,緯度,經度\r\n"榕,樹""",23,120'),[{label:'T001',species:'榕,樹"',latitude:23,longitude:120}]);
});
test('invalid rows',()=>{
 for(const line of ['a,x,,120','a,x,91,120','a,x,23,181','a,x,23,120\na,y,24,121','a,"x,23,120'])assert.throws(()=>parseCSV('id,name,lat,lon\n'+line));
});
