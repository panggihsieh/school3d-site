import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {expertHelpTitle,expertHelpMessage} from '../dist/expert-share.js';
test('clipboard help includes tree label and preserves complete guest URL',()=>{
 const url='https://example.com/expert.html?tree=MOE1&case=case#token=secret';
 const message=expertHelpMessage({label:'T046',question:'private question'},url);
 assert.equal(expertHelpTitle({label:'T046'}),'【校樹辨識求救】大南國小 T046');
 assert.ok(message.endsWith('\n'+url));
 assert.ok(!message.includes('private question'));
 assert.throws(()=>expertHelpMessage({},''));
});
test('LINE metadata is static and uses a public PNG without case credentials',async()=>{
 const html=await readFile(new URL('../dist/expert.html',import.meta.url),'utf8');
 assert.match(html,/<meta property="og:title" content="校樹辨識求救｜大南國小">/);
 assert.match(html,/<meta property="og:image" content="https:\/\/panggihsieh.github.io\/school3d-site\/assets\/expert-help-preview.png">/);
 const png=await readFile(new URL('../dist/assets/expert-help-preview.png',import.meta.url));
 assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),630);
});
