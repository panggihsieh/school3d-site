import test from 'node:test';
import assert from 'node:assert/strict';
import {STATIONS} from '../dist/tree/station-data.js';
import {DEFAULT_STYLE,validateStationState,labelBox} from '../dist/tree/station-editor.js';
const state=()=>({style:{...DEFAULT_STYLE},points:STATIONS.map(({id,x,y})=>({id,x,y}))});
test('preserve exactly 15 official station IDs including P16 without inventing P15',()=>{
 const value=validateStationState(state(),STATIONS,2004,1745);assert.equal(value.points.length,15);assert.ok(value.points.some(p=>p.id==='P16'));assert.ok(!value.points.some(p=>p.id==='P15'));
});
test('position and per-station styles survive persistence validation',()=>{
 const s=state();s.points[0].x=700;s.points[0].y=900;s.points[0].style={fontSize:40,boxScale:2,strokeWidth:4};
 const restored=validateStationState(JSON.parse(JSON.stringify(s)),STATIONS,2004,1745);assert.deepEqual(restored,s);
});
test('a single font override inherits global frame settings when restoring',()=>{
 const s=state();s.style.boxScale=1.5;s.style.strokeWidth=4;s.points[6].style={fontSize:40};
 const restored=validateStationState(s,STATIONS,2004,1745);assert.deepEqual(restored.points[6].style,{fontSize:40,boxScale:1.5,strokeWidth:4});
});
test('reject missing or duplicate IDs, invalid positions and oversized styles',()=>{
 for(const mutate of [s=>s.points.pop(),s=>s.points[0].id='P15',s=>s.points[0].id=s.points[1].id,s=>s.points[0].x=Infinity,s=>s.points[0].y=-1,s=>s.style.fontSize=500,s=>s.style.strokeWidth=-1]){const s=state();mutate(s);assert.throws(()=>validateStationState(s,STATIONS,2004,1745));}
});
test('large labels stay inside the canvas and small frames still contain their text',()=>{
 const s={fontSize:60,boxScale:.6,strokeWidth:8},b=labelBox({x:-100,y:10000},s,2004,1745);assert.ok(b.x-b.width/2>=s.strokeWidth);assert.ok(b.y+b.height/2<=1745-s.strokeWidth);assert.ok(b.height>=70);assert.ok(b.width>=144);
});
