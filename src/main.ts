import * as THREE from 'three';
import './style.css';

const root = document.querySelector<HTMLDivElement>('#app')!;
root.innerHTML = `
  <div class="hud">
    <div class="brand"><span class="brand-mark">AR</span><div><b>AMAR RASTA</b><small>আমার রাস্তা · BANGLADESH</small></div></div>
    <div class="status"><i></i> FREE DRIVE <span>PROTOTYPE 0.1</span></div>
  </div>
  <div class="help"><b>DRIVE CONTROLS</b><span>W / ↑ Accelerate</span><span>S / ↓ Reverse</span><span>A D / ← → Steer</span><span>SPACE Brake</span></div>
  <div class="speed"><strong id="speed">0</strong><small>KM/H</small></div>
  <div class="crosshair">+</div>
  <div class="bottom-note">DEMO WORLD · 500m × 500m · CNG AUTO</div>
`;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc5c5);
scene.fog = new THREE.Fog(0x9fc5c5, 90, 330);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 700);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe4f5ff, 0x68734c, 2.1));
const sun = new THREE.DirectionalLight(0xffedcf, 2.2);
sun.position.set(-35, 65, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshStandardMaterial({ color: 0x718d58 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

function box(w:number,h:number,d:number,color:number,x:number,y:number,z:number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshStandardMaterial({ color, roughness: 0.88 }));
  mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}

// Simple cross-road layout for the first playable build.
box(18, 0.12, 460, 0x424747, 0, 0.06, 0);
box(460, 0.12, 18, 0x424747, 0, 0.07, 0);
for (let n=-210;n<=210;n+=18) {
  box(0.22,0.025,7,0xe8dfb3,0,0.14,n);
  box(7,0.025,0.22,0xe8dfb3,n,0.15,0);
}
const buildingColors = [0xbda98e,0xc8c1aa,0x9dafa9,0xd0b99c,0xaaa7a0];
for (let x=-210;x<=210;x+=34) for (let z=-210;z<=210;z+=34) {
  if (Math.abs(x)<25 || Math.abs(z)<25) continue;
  const w=12+(Math.abs(x*z)%7), h=8+(Math.abs(x*3+z)%18), d=12+(Math.abs(x+z*2)%8);
  box(w,h,d,buildingColors[Math.abs(x+z)%buildingColors.length],x,h/2,z);
}

// CNG auto-rickshaw model: green body, black canopy, three wheels.
const cng = new THREE.Group();
scene.add(cng);
const green = new THREE.MeshStandardMaterial({color:0x168b48,roughness:0.55});
const dark = new THREE.MeshStandardMaterial({color:0x172222,roughness:0.75});
const glass = new THREE.MeshStandardMaterial({color:0x7eb9bd,metalness:0.15,roughness:0.2});
const body = new THREE.Mesh(new THREE.BoxGeometry(2.15,0.85,3.0),green); body.position.y=1.05; body.castShadow=true; cng.add(body);
const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.95,1.05,1.55),green); cabin.position.set(0,1.9,-0.38); cabin.castShadow=true; cng.add(cabin);
const roof = new THREE.Mesh(new THREE.BoxGeometry(2.15,0.16,2.2),dark); roof.position.set(0,2.52,-0.28); roof.castShadow=true; cng.add(roof);
const wind = new THREE.Mesh(new THREE.BoxGeometry(1.55,0.65,0.06),glass); wind.position.set(0,2.03,0.42); cng.add(wind);
const seat = new THREE.Mesh(new THREE.BoxGeometry(1.35,0.22,0.5),dark); seat.position.set(0,1.55,-0.68); cng.add(seat);
function wheel(x:number,z:number) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.43,0.43,0.22,20),dark);
  m.rotation.z=Math.PI/2; m.position.set(x,0.48,z); m.castShadow=true; cng.add(m);
}
wheel(-1.12,0.95); wheel(1.12,0.95); wheel(0,-1.18);
cng.position.set(0,0,12);

const keys = new Set<string>();
addEventListener('keydown',e=>{keys.add(e.key.toLowerCase()); if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
let speed=0, heading=0;
const speedEl=document.querySelector<HTMLElement>('#speed')!;
const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),0.04);
  const forward=keys.has('w')||keys.has('arrowup');
  const reverse=keys.has('s')||keys.has('arrowdown');
  const left=keys.has('a')||keys.has('arrowleft');
  const right=keys.has('d')||keys.has('arrowright');
  if(forward) speed=Math.min(speed+13*dt,28);
  else if(reverse) speed=Math.max(speed-17*dt,-9);
  else speed*=Math.pow(0.965,dt*60);
  if(keys.has(' ')) speed*=Math.pow(0.82,dt*60);
  if(Math.abs(speed)>0.25) heading+=(left?1:0)-(right?1:0) ? ((left?1:-1)*Math.sign(speed)*1.45*dt) : 0;
  cng.rotation.y=heading;
  cng.position.x-=Math.sin(heading)*speed*dt;
  cng.position.z-=Math.cos(heading)*speed*dt;
  cng.position.x=THREE.MathUtils.clamp(cng.position.x,-235,235);
  cng.position.z=THREE.MathUtils.clamp(cng.position.z,-235,235);
  speedEl.textContent=String(Math.round(Math.abs(speed)*3.6));
  const target=new THREE.Vector3(cng.position.x,4.2,cng.position.z);
  const behind=new THREE.Vector3(Math.sin(heading)*-9,6.2,Math.cos(heading)*9);
  camera.position.lerp(target.clone().add(behind),1-Math.pow(0.001,dt));
  camera.lookAt(target);
  renderer.render(scene,camera);
}
animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
