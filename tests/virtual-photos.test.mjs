import test from 'node:test'
import assert from 'node:assert/strict'
import {matchingPhotos} from '../dist/virtual-campus/photos.js'
import ids from '../dist/virtual-campus/tree-ids.js'
import {readFileSync} from 'node:fs'
import {photoIdentity} from '../dist/photo-identity.js'
const url='./assets/uploads/12345678-1234-1234-1234-123456789abc.jpg'
const records=['P14','MOE212424','P15'].map(target=>({target,url,kind:'whole'}))
test('3D tree IDs match the 2D inventory',()=>{
 const data=JSON.parse(readFileSync('dist/data.json','utf8'))
 assert.equal(Object.keys(ids).length,127)
 for(const p of data.points.filter(p=>p.topic==='carbon'))assert.equal(ids[p.label],p.id)
 assert.equal(matchingPhotos('T046',records).length,1)
 assert.equal(matchingPhotos('T001',records).length,0)
})
test('shared views keep their station and exclude retired targets',()=>{
 assert.match(matchingPhotos('B953',records)[0].caption,/P14 圖書館樓梯口/)
 assert.deepEqual(matchingPhotos('B987',records),[])
})
test('local photo, managed replacement and attribution',()=>{
 const items={[photoIdentity(url)]:{url:'./assets/ecology-custom/new.jpg',author:'校方'}}
 const a=matchingPhotos('T046',records,items,'data:image/jpeg;base64,AA==')
 assert.equal(a.length,2)
 assert.match(a[1].src,/ecology-custom/)
 assert.match(a[1].caption,/校方/)
})
