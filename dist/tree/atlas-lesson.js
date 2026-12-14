import {projectAtlasPoint} from './atlas-frame.js?v=wall-strip-20261214';
const get=id=>document.getElementById(id);
export function showLesson({plants},drawLabels,svg){
 const {points,frame,alpha,names}=JSON.parse(atob(location.hash.slice(6)));
 if(!Array.isArray(points)||!points.length||points.length>plants.length||![0,1,2].includes(frame))throw Error();
 const trees=points.map(([id,a,b])=>{
  const t=plants.find(t=>t.id===id);
  if(!t||!Number.isFinite(a)||!Number.isFinite(b))throw Error();
  return {...t,a,b};
 });
 const workspace=get('workspace'),bar=get('zoom-bar'),pane=get('map-pane');
 const intro=document.createElement('p'),list=document.createElement('nav');
 intro.textContent='依照編號和樹名找樹，找到後在下方打勾。位置僅供參考，請跟著老師在校園內活動。';
 const title='校園找樹任務';
 document.title=title;
 document.querySelector('h1').textContent=title;
 document.querySelector('header a').remove();
 get('lock-map').remove();
 bar.querySelector('small').textContent='放大地圖或拖曳空白處查看位置';
 const mode=get('frame'),opacity=get('alpha'),buildings=get('names');
 opacity.value=alpha;buildings.checked=names===true;
 opacity.dispatchEvent(new Event('input'));
 function project(m){
  return trees.map(t=>({...t,...projectAtlasPoint(t.a,t.b,m)}));
 }
 const inside=t=>t.a>=0&&t.a<=1460&&t.b>=0&&t.b<=1179;
 const useFull=frame!==2&&project(frame).some(t=>inside(t)&&(t.x<0||t.y<0));
 mode.selectedIndex=useFull?2:frame;
 mode.dispatchEvent(new Event('change'));
 const layer=get('trees'),{width,height}=layer.ownerSVGElement.viewBox.baseVal;
 const shown=project(mode.selectedIndex).filter(inside);
 const markers=new Map();
 for(const t of shown){
  markers.set(t.id,svg('circle',{cx:t.x,cy:t.y,r:11,stroke:'white','stroke-width':3,fill:'#bd4816'},layer));
 }
 drawLabels(layer,shown,width,height,false,false);
 const found=new Set();
 function progress(){
  get('access').textContent='已找到 '+found.size+' / '+trees.length+' 棵'+(found.size===trees.length?'，全部完成！':'');
 }
 for(const t of trees){
  const label=document.createElement('label'),box=document.createElement('input');
  box.type='checkbox';
  const marker=markers.get(t.id);
  label.append(box,' '+t.label+' '+t.species+(marker?'':'（圖外）'));
  box.onchange=()=>{
   if(box.checked)found.add(t.id);else found.delete(t.id);
   marker?.setAttribute('fill',box.checked?'#087e58':'#bd4816');
   progress();
  };
  list.append(label);
 }
 progress();
 workspace.replaceChildren(intro,bar,pane,list);
 workspace.hidden=false;
}
