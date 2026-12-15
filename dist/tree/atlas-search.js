export function normalizeTreeQuery(text){
 const q=text.normalize('NFKC').toLowerCase().replace(/[\s，。！？、,.!?-]/g,'').replace(/^(請)?(幫我)?(搜尋|查詢|找出|尋找|找|顯示)/,'').replace(/(在哪裡|在哪裏|在哪|的位置)$/,'');
 const digits='零一二三四五六七八九';
 const id=q.replace(/^(樹號|編號|第|t)/,'').replace(/號$/,'').replace(/[〇○]/g,'0').replace(/兩/g,'2').replace(/[零一二三四五六七八九]/g,c=>digits.indexOf(c));
 if(/^[0-9百十]+$/.test(id)){
  const n=id.replace(/^(\d)百0/,'$1百').match(/^(?:(\d)百)?(?:(\d?)十)?(\d)?$/);
  const num=/^\d+$/.test(id)?Number(id):n?Number(n[1]||0)*100+(n[2]===undefined?0:Number(n[2]||1)*10)+Number(n[3]||0):0;
  if(num>0)return 't'+String(num).padStart(3,'0');
 }
 return q.replace(/茄苳|佳冬/g,'茄冬').replace(/^容樹$|^榕树$/,'榕樹').replace(/^章樹$/,'樟樹').replace(/^芒果树$/,'芒果樹');
}
export function findTrees(trees,text){
 const q=normalizeTreeQuery(text);
 if(!q)return [];
 return trees.filter(t=>t.label.toLowerCase()===q||[t.species,t.family?.split('(')[0]].some(name=>name&&normalizeTreeQuery(name).includes(q)));
}
export function voiceSearch(button,status,submit){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech){button.disabled=true;status.textContent='此瀏覽器不支援語音搜尋，請輸入文字。';return;}
 let current;
 button.onclick=()=>{
  if(current){current.abort();return;}
  try{
   const mic=new Speech();current=mic;
   mic.maxAlternatives=5;mic.lang='zh-TW';mic.interimResults=false;mic.continuous=false;
   mic.onresult=e=>{if(current===mic)submit(e.results[0][0].transcript,Array.from(e.results[0],item=>item.transcript));};
   mic.onerror=e=>{status.textContent=['not-allowed','service-not-allowed'].includes(e.error)?'請允許麥克風權限，或改用文字搜尋。':e.error==='aborted'?'已取消語音搜尋。':'未能辨識，請重試或輸入文字。';};
   mic.onend=()=>{current=null;button.textContent='🎙 語音搜尋';if(status.textContent==='正在聆聽…')status.textContent='請再試一次。';};
   mic.start();button.textContent='停止聆聽';status.textContent='正在聆聽…';
  }catch{current=null;status.textContent='語音搜尋無法啟動，請輸入文字。';}
 };
}
export function matchInventory(trees,phrases){
 const candidates=[];
 for(const phrase of phrases){
  const q=normalizeTreeQuery(phrase);
  if(!q)continue;
  const id=trees.find(t=>t.label.toLowerCase()===q);
  if(id)return {query:id.label,trees:[id]};
  const exact=trees.filter(t=>t.species.split('/').some(n=>normalizeTreeQuery(n)===q));
  if(exact.length)return {query:exact[0].species,trees:exact};
  const family=trees.filter(t=>normalizeTreeQuery(t.family?.split('(')[0]||'')===q);
  if(family.length)return {query:q,trees:family};
  const partial=findTrees(trees,q);
  if(partial.length)candidates.push(partial);
 }
 const partial=candidates[0]||[];
 const choices=[...new Set(partial.map(t=>t.species))];
 return choices.length===1?{query:choices[0],trees:partial}:{query:phrases[0],trees:[],choices};
}
export function searchInventory(trees,phrases,input,choices,show){
 const match=matchInventory(trees,phrases);
 input.value=match.query;
 choices.replaceChildren();
 show(match.query,match.trees);
 for(const species of match.choices||[]){
  const b=document.createElement('button');b.textContent=species;
  b.onclick=()=>searchInventory(trees,[species.split('/')[0]],input,choices,show);
  choices.append(b);
 }
}
