import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {treeDraft,uploadDraft} from '../dist/field-photos.js';
import {photoKinds} from '../dist/field-domain.js';
import {TREE_IDS} from '../dist/tree/layer-inventory.js';
import {hasPublishedTreePhoto} from '../dist/published-photos.js';

const trees=JSON.parse(readFileSync(new URL('../dist/data.json',import.meta.url),'utf8')).points.filter(p=>p.topic==='carbon');
const image=new Blob(['test'],{type:'image/jpeg'});

test('map photos keep the individual tree ID across shared species and overlapping coordinates',()=>{
 const ids=new Set(TREE_IDS);
 assert.deepEqual(new Set(trees.map(t=>t.id)),ids);
 for(const tree of trees){
  for(const [kind,label] of photoKinds){
   const photo=treeDraft('teacher',tree,kind,image,'  校園觀察  ');
   assert.equal(photo.owner,'teacher');
   assert.equal(photo.target,tree.id);
   assert.equal(photo.label,tree.label);
   assert.equal(photo.title,tree.name+' '+label);
   assert.equal(photo.description,'校園觀察');
   assert.equal(photo.state,'draft');
   assert.equal(photo.blob,image);
   assert.equal(photo.location,undefined);
   const record={...photo,url:'./assets/uploads/'+photo.id+'.jpg'};
   assert.ok(hasPublishedTreePhoto([record],tree.id));
   assert.equal(hasPublishedTreePhoto([record],trees.find(other=>other.id!==tree.id).id),false);
  }
 }
});

test('tree photos require a teacher, a tree and a plant photo category',()=>{
 assert.throws(()=>treeDraft(null,trees[0],'bark',image));
 assert.throws(()=>treeDraft('teacher',{id:'P01'},'whole',image));
 assert.throws(()=>treeDraft('teacher',trees[0],'panorama',image));
});

test('logged-out users, other accounts and published photos cannot initiate an upload',async()=>{
 const photo=treeDraft('teacher',trees[0],'whole',image);
 const user={uid:'teacher',getIdToken:()=>assert.fail('should not request a token')};
 await assert.rejects(uploadDraft(photo,null),/登入帳號/);
 await assert.rejects(uploadDraft(photo,{...user,uid:'other'}),/登入帳號/);
 await assert.rejects(uploadDraft({...photo,state:'published'},user),/照片狀態/);
});
