import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
const r=new T.WebGLRenderer({antialias:true,alpha:true})
r.toneMapping=T.ACESFilmicToneMapping
r.toneMappingExposure=.84
r.setPixelRatio(Math.min(2, Math.max(devicePixelRatio, 1.6)))
const s=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.04,80)
document.body.appendChild(r.domElement)
const controls=new OrbitControls(cam,r.domElement)
controls.target.set(0,.65,0)
controls.maxPolarAngle=Math.PI*.49
controls.enablePan=false
const room=new RoomEnvironment()
// Long, soft panels reveal the shape of the fenders as the model turns.
for(const [x,y,z,w,h] of [[-5,3,-3,7,.45],[4,4,1,9,.7],[-1,5,4,7,1],[0,6,0,2,8]]){
 const soft=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(5.2,5.6,6.2),side:T.DoubleSide}))
 soft.position.set(x,y,z)
 soft.lookAt(0,.55,0)
 room.add(soft)
}
s.environment=new T.PMREMGenerator(r).fromScene(room,.028).texture
s.environmentIntensity=.67
const key=new T.DirectionalLight(0xfff3e3,1.76)
key.position.set(-3,6,-3)
s.add(key,new T.HemisphereLight(0xdeecff,0x88817d,.48))
const canvas=document.createElement('canvas')
canvas.width=canvas.height=256
const ctx=canvas.getContext('2d')
for(let n=0;n<75;n++){
 const t=n/75,inset=3+48*t
 ctx.fillStyle='rgba(0,0,0,'+(.042*t)+')'
 ctx.beginPath()
 ctx.roundRect(inset,inset*.81,256-2*inset,256-1.62*inset,47-25*t)
 ctx.fill()
}
const shade=new T.Mesh(new T.PlaneGeometry(2.94,5.68),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true}))
shade.rotation.x=-Math.PI/2
s.add(shade)
const render=()=>r.render(s,cam)
controls.addEventListener('change',render)
const positions=[[-4,1.94,-5.52],[0,1.64,-6.5],[6.92,1.43,0],[-4.25,2.14,5.37],[0,1.67,6.56],[-1.18,1.11,-4.12],[-2.86,1.12,1.81],[-.94,.93,4.18]]
let idx=0
function reset(){
 const k=Math.max(1,1.58*innerHeight/innerWidth)
 const target=[[0,.525,-2.06],[-.81,.52,.93],[0,.484,2.04]][idx-5]
 document.body.classList.toggle('detail',!!target)
 controls.target.fromArray(target??[0,.65,0])
 controls.minDistance=target?.67:2.75
 controls.maxPolarAngle=target?Math.PI*.54:Math.PI*.49
 document.querySelectorAll('footer button').forEach((b,i)=>b.setAttribute('aria-pressed',String(idx===i)))
 controls.maxDistance=14*k
 cam.position.fromArray(positions[idx]).sub(controls.target).multiplyScalar(k*(idx===6?1.42:target?1.25:1.04)).add(controls.target)
 controls.update()
 render()
}
function resize(){
 cam.aspect=innerWidth/innerHeight
 r.setSize(innerWidth,innerHeight)
 cam.updateProjectionMatrix()
 reset()
}
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{idx=i;reset()})
window.addEventListener('resize',resize)
resize()
new GLTFLoader().parse(Uint8Array.from(atob(document.querySelector('#model').textContent),c=>c.charCodeAt(0)).buffer,'',g=>{
 s.add(g.scene)
 let bodyPaint
 g.scene.traverse(o=>{
  if(o.material?.name==='Marrakesh brown (metallic)')bodyPaint=o.material
  if(o.material?.name==='Glass')o.material.depthWrite=false
 })
 if(bodyPaint){
  const panel=document.createElement('form')
  panel.style.cssText='position:absolute;right:5vw;top:5vh;display:flex;align-items:center;gap:10px;padding:8px 12px;background:#111a'
  panel.innerHTML='<label>Màu sơn <input type=color></label><button type=reset>Màu gốc</button>'
  const input=panel.querySelector('input'),original=bodyPaint.color.clone()
  input.defaultValue='#'+original.getHexString()
  input.oninput=()=>{bodyPaint.color.set(input.value);render()}
  panel.onreset=()=>{bodyPaint.color.copy(original);render()}
  document.body.appendChild(panel)
 }
 render()
 document.body.classList.add('loaded')
})
