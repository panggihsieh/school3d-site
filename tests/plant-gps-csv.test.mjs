import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plantGpsCsv} from '../dist/tree/plant-gps-csv.js';
test('GPS CSV includes all inventory trees and Excel BOM, latitude first',()=>{
 const plants=JSON.parse(readFileSync('dist/data.json')).points.filter(p=>p.topic==='carbon');
 const csv=plantGpsCsv(plants.reverse());
 assert.ok(csv.startsWith('\uFEFF"樹號","樹名"'));
 const rows=csv.trimEnd().split('\r\n');
 assert.equal(rows.length,plants.length+1);
 assert.equal(rows[1],'"T001","芒果/芒果樹","23.558825","120.554739"');
});
test('handles missing coordinates, quotes, commas and formulas',()=>{
 assert.ok(plantGpsCsv([{label:'T002',species:'=a,"b"',latitude:null,longitude:120}]).includes('"T002","\'=a,""b""","",""'));
});
