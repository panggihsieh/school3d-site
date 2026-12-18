import test from 'node:test';import assert from 'node:assert/strict';import {mergeOfficialData} from '../dist/domain.js';
test('expert-approved names supersede cached taxonomy without erasing local measurements, photos or positioning drafts',()=>{
 const saved={dataset:'same',points:[{id:'MOE212344',name:'舊名',species:'舊名',x:40,z:50,height:12,photoData:'local-photo',stock:42},{id:'other',name:'自訂名稱'}]};
 const official={dataset:'same',points:[{id:'MOE212344',name:'核准新名｜T001',species:'核准新名',scientificName:'New name',family:'新科',sourceSpeciesCode:'',originalTaxonomy:{species:'舊名'},identification:{caseId:'approved-case'},x:0,z:0,height:8}]};
 const result=mergeOfficialData(official,saved,{points:[]});assert.equal(result.points[0].species,'核准新名');for(const key of ['x','z','height','photoData','stock'])assert.equal(result.points[0][key],saved.points[0][key]);assert.equal(result.points[1].name,'自訂名稱');assert.equal(saved.points[0].name,'舊名');
});
