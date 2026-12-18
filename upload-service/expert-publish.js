import {github,stampedPages,utf8base64} from './worker.js';
export function applyExpertName(tree,c,reply){
 if(tree.species!==c.originalName)throw Object.assign(Error('目前樹名已變更，請重新核對後建立新案件'),{status:409});
 return {...tree,originalTaxonomy:tree.originalTaxonomy||{species:tree.species,name:tree.name,scientificName:tree.scientificName||'',family:tree.family||'',sourceSpeciesCode:tree.sourceSpeciesCode||''},species:reply.name,name:reply.name+'｜'+tree.label,scientificName:reply.scientificName,family:reply.family,sourceSpeciesCode:'',identification:{caseId:c.id,expert:reply.expert,basis:reply.basis,confidence:reply.confidence,approvedAt:new Date().toISOString()}};
}
export async function publishExpertName(env,c,reply){
 const branch=env.GITHUB_BRANCH||'main',head=await github(env,'git/ref/heads/'+branch),parent=await github(env,'git/commits/'+head.object.sha);
 const read=async path=>{const file=await github(env,'contents/'+path+'?ref='+head.object.sha);return new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g,'')),c=>c.charCodeAt(0)));};
 const data=JSON.parse(await read('dist/data.json')),tree=data.points.find(t=>t.id===c.treeId&&t.topic==='carbon');if(!tree)throw Object.assign(Error('清冊找不到此株'),{status:404});
 if(tree.identification?.caseId===c.id)return {commit:head.object.sha};
 const updated=applyExpertName(tree,c,reply);data.points=data.points.map(t=>t.id===c.treeId?updated:t);
 const backup=JSON.parse(await read('dist/tree/plants.json')).map(t=>t.id===c.treeId?{...t,...updated}:t);
 const layerText=await read('dist/tree/layer-data.js'),layer=JSON.parse(layerText.slice(layerText.indexOf('=')+1).trim().replace(/;$/,''));
 layer.trees=layer.trees.map(t=>t.id===c.treeId?{...t,species:updated.species,name:updated.name,scientificName:updated.scientificName,family:updated.family,displayCategory:'其他科',displayColor:layer.palette['其他科'],identification:updated.identification}:t);
 const entries=[];for(const [path,text]of [['dist/data.json',JSON.stringify(data,null,2)],['dist/tree/plants.json',JSON.stringify(backup,null,2)],['dist/tree/layer-data.js','window.CAMPUS_TREE_LAYER_DATA='+JSON.stringify(layer)+';']]){const blob=await github(env,'git/blobs','POST',{content:utf8base64(text),encoding:'base64'});entries.push({path,mode:'100644',type:'blob',sha:blob.sha});}
 entries.push(...await stampedPages(env,head.object.sha,['index.html','field.html','capture.html','tour.html','ecology.html','photos.html','speech-diagnostic.html','schooliam-callback.html','schooliam-login.html','expert.html','tree/index.html','tree/aerial-review.html','tree/atlas-login.html','tree/atlas-public.html','tree/layer-adjust.html','tree/maintenance.html','tree/plant-guide/index.html']));const result=await github(env,'git/trees','POST',{base_tree:parent.tree.sha,tree:entries}),commit=await github(env,'git/commits','POST',{message:'管理者核准校樹辨識 '+c.treeId+' '+reply.name,tree:result.sha,parents:[head.object.sha]});await github(env,'git/refs/heads/'+branch,'PATCH',{sha:commit.sha,force:false});return {commit:commit.sha};
}
