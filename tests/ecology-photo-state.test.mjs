import test from 'node:test';import assert from 'node:assert/strict';
import {validatePhotoOverride,validatePhotoManifest,photoLocked} from '../dist/ecology-photo-state.js';
import {createPinnedTreeLabels} from '../dist/tree-labels.js';import {TREE_IDS} from '../dist/tree/layer-inventory.js';
test('reference photographs start locked; replacements require local image paths and separate provenance',()=>{
 assert.equal(photoLocked(null),true);assert.deepEqual(validatePhotoOverride({locked:false}),{locked:false});
 const p={locked:false,url:'./assets/ecology-custom/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg',name:'榕樹',author:'攝影者',license:'自行拍攝',note:'校園拍攝'};
 assert.equal(validatePhotoOverride(p).author,'攝影者');
 assert.equal(validatePhotoManifest({version:1,items:{'image-1234567890abcdef':p}}).items['image-1234567890abcdef'].author,'攝影者');
 assert.throws(()=>validatePhotoManifest({version:1,items:{'image-../../outside':p}}));
 for(const bad of [{...p,url:'https://evil.test/a.jpg'},{...p,source:'javascript:alert(1)'},{...p,source:'https://user:password@example.com/a'},{...p,author:''},{locked:'false'}])assert.throws(()=>validatePhotoOverride(bad));
 assert.throws(()=>validatePhotoManifest({version:1,items:{unknown:p}}));assert.throws(()=>validatePhotoManifest({version:1,items:{ficus:null}}));
});
test('double-click label preferences toggle independently and survive a reload without altering map locks',()=>{
 let saved;const storage={getItem:()=>saved,setItem:(_,value)=>saved=value};const labels=createPinnedTreeLabels(storage),id=TREE_IDS[0];
 assert.equal(labels.has(id),false);assert.equal(labels.toggle(id),true);assert.equal(createPinnedTreeLabels(storage).has(id),true);
 assert.equal(labels.toggle(id),false);assert.equal(createPinnedTreeLabels(storage).has(id),false);assert.equal(labels.toggle('unknown'),false);
 assert.doesNotThrow(()=>createPinnedTreeLabels({getItem(){throw Error();},setItem(){throw Error();}}).toggle(id));
});
