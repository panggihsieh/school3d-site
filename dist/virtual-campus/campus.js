import {captureTarget} from './capture.js'
import {showPhotos} from './photos.js'
import {T,OrbitControls} from './engine.js'
import data from './model.js'
const [geo,trees]=data,$=q=>document.querySelector(q), main=$('main'), info=$('article')
const buildings={B564:['東邊校舍','沿操場延伸的長棟，包含辦公室、韻律教室與美勞教室。'],B463:['校長室與保健室','位於前門旁，經彩虹走廊通往東邊校舍。'],B693:['西邊校舍・電腦教室','位於中間庭院旁，電腦教室在二樓。'],B813:['西邊校舍・多功能教室','靠近後門，二樓為多功能教室。'],B953:['圖書室與鼓隊練習室','一樓為鼓隊練習室，二樓為圖書室。'],B987:['視聽大樓','位於操場旁，一樓為幼兒園，二樓為視聽大樓。']}
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,8000)
let renderer
try{renderer=new T.WebGLRenderer({antialias:true,alpha:true})}catch(e){$('#msg').textContent='請使用支援 WebGL 2 的瀏覽器並開啟硬體加速';throw e}
const canvas=renderer.domElement;main.prepend(canvas);renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
const sun=new T.DirectionalLight(0xffebc7,2.5);sun.position.set(-1200,1650,800);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-1100,right:1100,top:1050,bottom:-1050,near:20,far:4000});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=1.1
scene.add(sun,new T.HemisphereLight(0xfffdf4,0xe4ebe9,1.78))
const ground=new T.Mesh(new T.PlaneGeometry(6000,6000),new T.ShadowMaterial({opacity:.19}));ground.rotation.x=-Math.PI/2;ground.position.y=-70;ground.receiveShadow=true;scene.add(ground)
const parts={},color=new T.Color()
for(const [id,str] of Object.entries(geo)){
 const d=new DataView(Uint8Array.from(atob(str),c=>c.charCodeAt(0)).buffer),pos=[],rgb=[]
 for(let i=0;i<d.byteLength;i+=21){
 color.setRGB(d.getUint8(i)/255,d.getUint8(i+1)/255,d.getUint8(i+2)/255,T.SRGBColorSpace)
 for(let j=3;j<21;j+=2)pos.push(d.getInt16(i+j,true)/10)
 for(let j=0;j<3;j++)rgb.push(color.r,color.g,color.b)
 }
 const g=new T.BufferGeometry()
 for(const [key,val] of [['position',pos],['color',rgb]])g.setAttribute(key,new T.Float32BufferAttribute(val,3))
 g.computeVertexNormals();g.computeBoundingBox()
 const mesh=parts[id]=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide}))
 mesh.name=id;mesh.receiveShadow=mesh.castShadow=true;scene.add(mesh)
}
renderer.shadowMap.needsUpdate=true
const controls=new OrbitControls(cam,canvas)
controls.touches.ONE=T.TOUCH.ROTATE
controls.touches.TWO=T.TOUCH.DOLLY_PAN
controls.minZoom=.62;controls.maxZoom=12;controls.maxPolarAngle=1.39
function draw(){renderer.render(scene,cam)}
function reset(){cam.position.set(-670,2220,2000);controls.target.set(0,0,0);cam.zoom=1;cam.updateProjectionMatrix();controls.update();draw()}
function size(){let w=main.clientWidth,h=main.clientHeight,f=Math.max(1820/w,1440/h)/2;renderer.setSize(w,h,false);Object.assign(cam,{left:-w*f,right:w*f,top:h*f,bottom:-h*f});cam.updateProjectionMatrix();draw()}
controls.addEventListener('change',draw);reset();size();window.onresize=size;$('#msg').remove()
let selected,tab=0
const tabs=[...document.querySelectorAll('#tabs button')],input=$('input')
function list(){
 const q=input.value.trim().toLowerCase()
 tabs.forEach((el,i)=>el.classList.toggle('active',i===tab))
 const entries=Object.entries(tab?trees:buildings)
 $('#list').replaceChildren()
 entries.forEach(([id,[name]],i)=>{
 if(!(name+id).toLowerCase().includes(q))return
 const btn=document.createElement('button');btn.innerHTML='<i>'+(tab?id:'0'+(i+1))+'</i>'+name;btn.classList.toggle('on',selected===id);btn.onclick=()=>select(id);$('#list').append(btn)
 })
 if(!$('#list').children.length)$('#list').textContent='找不到符合的項目'
}
tabs.forEach((el,i)=>el.onclick=()=>{tab=i;input.value='';list()})
input.oninput=()=>{if(input.value)tab=+!Object.values(buildings).some(([n])=>n.includes(input.value));list()}
$('#toggle').onclick=()=>$('aside').classList.toggle('open')
function select(id){
 if(selected)parts[selected].material.emissive.set(0)
 selected=id;info.hidden=!id;info.scrollTop=0;showPhotos(id);captureTarget(id)
 if(id){
 const t=trees[id],m=parts[id];tab=+!!t
 m.material.emissive.set(0x985407)
 $('article small').textContent=t?'校樹  /  '+id:'校園空間  /  校舍'
 $('article h2').textContent=(t||buildings[id])[0]
 $('article div').textContent=t?[t[1],t[2]?'樹高 '+t[2]+' m':'樹高待補',t[3]?'胸徑 '+t[3]+' cm':'胸徑待補','清冊資料 · 樹位待現場核對'].join('　'):buildings[id][1]
 const center=m.geometry.boundingBox.getCenter(new T.Vector3())
 cam.position.sub(controls.target).add(center);controls.target.copy(center);cam.zoom=t?3.5:1.75;cam.updateProjectionMatrix();controls.update()
 $('aside').classList.remove('open')
 }
 list();draw()
}
$('article button').onclick=()=>select(null);$('#home').onclick=()=>{select(null);reset()}
document.querySelectorAll('nav button').forEach((el,i)=>el.onclick=()=>{cam.zoom=T.MathUtils.clamp(cam.zoom*(i ? .8 : 1.25),.62,12);cam.updateProjectionMatrix();draw()})
const ray=new T.Raycaster()
canvas.addEventListener('webglcontextrestored',()=>{renderer.shadowMap.needsUpdate=true;draw()})
let start
canvas.addEventListener('pointerdown',e=>start=e.isPrimary?[e.clientX,e.clientY]:null)
canvas.addEventListener('pointercancel',()=>start=null)
canvas.addEventListener('pointermove',e=>{
 if(start && Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>6)start=null
})
canvas.addEventListener('pointerup',e=>{
 if(!start||Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>6)return
 const r=canvas.getBoundingClientRect()
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},cam)
 const id=ray.intersectObjects(Object.values(parts),false)[0]?.object.name
 if(id&&id!=='land'){input.value='';select(id)}
})
list()
