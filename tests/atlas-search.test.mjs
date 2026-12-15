import test from 'node:test';
import assert from 'node:assert/strict';
import {findTrees} from '../dist/tree/atlas-search.js';
import {readFileSync} from 'node:fs';
const trees=JSON.parse(readFileSync('dist/data.json')).points.filter(t=>t.topic==='carbon');
test('spoken names, family and numeric IDs',()=>{
 for(const q of ['T058','Ｔ０５８','樹號五十八','零五八','第58號'])assert.deepEqual(findTrees(trees,q).map(t=>t.label),['T058']);
 for(const [q,n] of [['請幫我找榕樹。',5],['柏科',27],['桃花心木',2],['茄苳',2],['',0],['T999',0]])assert.equal(findTrees(trees,q).length,n);
});
test('spoken hundreds and microphone result forwarding',async()=>{
 const {voiceSearch}=await import('../dist/tree/atlas-search.js');
 let mic,called;
 globalThis.window={SpeechRecognition:class{start(){mic=this;}}};
 try{
  const b={},s={};voiceSearch(b,s,text=>called=findTrees(trees,text));
  assert.equal(mic,undefined);b.onclick();assert.equal(mic.lang,'zh-TW');
  mic.onresult({results:[[{transcript:'一百零五'}]]});mic.onend();
  assert.equal(called[0].label,'T105');
 }finally{delete globalThis.window;}
});
test('inventory exact result outranks a partial transcript and ambiguous names require selection',async()=>{
 const {matchInventory}=await import('../dist/tree/atlas-search.js');
 assert.equal(matchInventory(trees,['木','容樹']).trees.length,5);
 assert.equal(matchInventory(trees,['佳冬']).trees.length,2);
 assert.equal(matchInventory(trees,['T058']).query,'T058');
 assert.ok(matchInventory(trees,['木']).choices.length>1);
 assert.equal(matchInventory(trees,['不存在的樹']).trees.length,0);
});
