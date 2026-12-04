import * as THREE from 'three';
import { io, Socket } from 'socket.io-client';
import './style.css';

const root = document.querySelector<HTMLDivElement>('#app')!;
root.innerHTML = `
  <header class="hud">
    <div class="brand"><span class="brand-mark">AR</span><div><b>AMAR RASTA</b><small>আমার রাস্তা · BANGLADESH</small></div></div>
    <div class="top-right"><span class="online-dot"></span><span id="net-status">FREE DRIVE</span><small>BUILD 0.2</small></div>
  </header>
  <aside class="help"><b>DRIVE CONTROLS</b><span>W / ↑ Accelerate</span><span>S / ↓ Reverse</span><span>A / D / ← → Steer</span><span>SPACE Handbrake</span><span class="mobile-hint">Touch controls below</span></aside>
  <div class="speed"><strong id="speed">0</strong><small>KM/H</small></div>
  <div class="bottom-note">BANGLADESH · CNG FREE DRIVE · 500m × 500m</div>
  <div class="touch-controls">
    <div class="steer-pad"><button data-key="a" aria-label="Steer left">◀</button><button data-key="d" aria-label="Steer right">▶</button></div>
    <div class="pedal-pad"><button data-key="w" class="accelerate">▲<small>GO</small></button><button data-key="s">▼<small>REV</small></button><button data-key=" " class="brake">BRAKE</button></div>
  </div>
  <div class="room-pill"><span id="room-count">1</span>/10 PLAYERS</div>\n  <div class="minimap-wrap"><div class="minimap-title">MAP · LIVE</div><canvas id="minimap" width="220" height="220"></canvas><div class="minimap-coords" id="map-coords">23.699325, 90.494060</div></div>\n  <button class="horn-button" id="horn" aria-label="Horn">HORN</button>
`;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c8c3);
scene.fog = new THREE.Fog(0xa9c8c3, 105, 390);
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, .1, 800);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe8f5ff, 0x596447, 2.0));
const sun = new THREE.DirectionalLight(0xffedcf, 2.6);
sun.position.set(-45, 75, 35); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left=-90; sun.shadow.camera.right=90; sun.shadow.camera.top=90; sun.shadow.camera.bottom=-90;
scene.add(sun);

const mat = (color:number, roughness=.82, metalness=0) => new THREE.MeshStandardMaterial({color, roughness, metalness});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(520,520), mat(0x78945e));
ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);
function box(parent:THREE.Object3D,w:number,h:number,d:number,color:number,x:number,y:number,z:number, material?:THREE.Material) {
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material||mat(color)); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; parent.add(m); return m;
}
// Asphalt and lane markings.
box(scene,19,.14,490,0x414747,0,.07,0); box(scene,490,.14,19,0x414747,0,.08,0);
for(let n=-230;n<=230;n+=18){ box(scene,.16,.025,6,0xf0e6b5,0,.15,n); box(scene,6,.025,.16,0xf0e6b5,n,.16,0); }
for(const side of [-1,1]) for(let n=-220;n<=220;n+=18){
 box(scene,.35,.2,7,0xd6d0b8,side*10,.12,n);
 box(scene,7,.2,.35,0xd6d0b8,n,.13,side*10);
}
// Procedural neighbourhood blocks, shop fronts, windows and trees.
const buildingPalette=[0xc6b394,0xb6c1b5,0xd2c6ad,0x9daea9,0xc9a98b,0xb8b2a1];
for(let x=-215;x<=215;x+=38) for(let z=-215;z<=215;z+=38){
 if(Math.abs(x)<28||Math.abs(z)<28) continue;
 const w=13+(Math.abs(x*z)%8), h=9+(Math.abs(x*3+z)%19), d=13+(Math.abs(x+z*2)%9);
 const b=new THREE.Group(); b.position.set(x,0,z); scene.add(b);
 box(b,w,h,d,buildingPalette[Math.abs(x+z)%buildingPalette.length],0,h/2,0);
 box(b,w+.35,.35,d+.35,0x77766b,0,h+.12,0);
 const windowMat=mat(0x8db6b5,.28,.1);
 for(let yy=2.4;yy<h-1;yy+=3.2) for(let xx=-w/2+2;xx<w/2-1;xx+=3.2){
   box(b,1.25,1.55,.07,0x8db6b5,xx,yy,d/2+.045,windowMat);
 }
 if(Math.abs(x)%3===0) box(b,w*.7,1.2,.35,0x8d4d36,0,1.25,d/2+.2);
}
// Small roadside trees.
for(let n=-200;n<=200;n+=34) for(const s of [-1,1]){
 const tx=s*15, tz=n; const tree=new THREE.Group(); tree.position.set(tx,0,tz); scene.add(tree);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,2.2,7),mat(0x72533b)); trunk.position.y=1.1; tree.add(trunk);
 const crown=new THREE.Mesh(new THREE.SphereGeometry(1.65,9,7),mat(0x477a49)); crown.position.y=3; crown.castShadow=true; tree.add(crown);
}
// Detailed green Bangladesh-style CNG auto-rickshaw.
const cng=new THREE.Group(); scene.add(cng);
const green=mat(0x078b48,.48), greenLight=mat(0x16ad5c,.48), black=mat(0x141b1b,.72), rubber=mat(0x111515), chrome=mat(0xb7c3bd,.3,.72);
const glass= new THREE.MeshPhysicalMaterial({color:0x75b7bb,transparent:true,opacity:.48,roughness:.12,metalness:.12});
box(cng,2.05,.72,2.9,0x078b48,0,1.03,0,green);
box(cng,1.9,.5,1.12,0x078b48,0,1.62,-.55,greenLight);
box(cng,1.95,.13,2.15,0x141b1b,0,2.48,-.28,black);
box(cng,1.82,.12,1.65,0x16ad5c,0,2.34,-.32,greenLight);
// Passenger cabin frame and glazing.
for(const x of [-.91,.91]) for(const z of [-.94,.48]) box(cng,.09,1.05,.09,0x078b48,x,1.93,z,green);
box(cng,1.68,.72,.055,0x75b7bb,0,1.98,.5,glass);
box(cng,1.58,.62,.05,0x75b7bb,0,1.94,-.97,glass);
for(const x of [-.91,.91]) box(cng,.055,.68,1.25,0x75b7bb,x,1.97,-.22,glass);
// Dashboard, seat, backrest, front mudguard and lights.
box(cng,1.45,.16,.45,0x202b29,0,1.52,.48,black);
box(cng,1.25,.22,.58,0x222b29,0,1.42,-.65,black);
box(cng,1.35,.65,.16,0x202b29,0,1.78,-.9,black);
box(cng,1.65,.22,.22,0x0a703c,0,.83,1.42,green);
for(const x of [-.67,.67]){
 const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.08,16),mat(0xfff1bd,.25)); lamp.rotation.x=Math.PI/2; lamp.position.set(x,1.15,1.48); cng.add(lamp);
 box(cng,.12,.12,.12,0xb72f22,x,.91,1.49);
 const mirror=new THREE.Group(); mirror.position.set(x*1.12,2.02,.48); cng.add(mirror);
 const arm=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.42,6),chrome); arm.rotation.z=Math.PI/3; arm.position.y=.19; mirror.add(arm);
 box(mirror,.18,.13,.08,0x202b29,0,.39,.04,black);
}
function wheel(x:number,z:number){
 const pivot=new THREE.Group(); pivot.position.set(x,.48,z); cng.add(pivot);
 const tire=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.22,24),rubber); tire.rotation.z=Math.PI/2; tire.castShadow=true; pivot.add(tire);
 const hub=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.235,16),chrome); hub.rotation.z=Math.PI/2; pivot.add(hub);
 return pivot;
}
const wheels=[wheel(-1.08,.94),wheel(1.08,.94),wheel(0,-1.2)];
cng.position.set(0,0,12);

const keys=new Set<string>();
function keyDown(k:string){keys.add(k);}
function keyUp(k:string){keys.delete(k);}
addEventListener('keydown',e=>{const k=e.key.toLowerCase(); if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key))e.preventDefault();keyDown(k);});
addEventListener('keyup',e=>keyUp(e.key.toLowerCase()));
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(btn=>{
 const k=btn.dataset.key!;
 const down=(e:Event)=>{e.preventDefault();keyDown(k);};
 const up=(e:Event)=>{e.preventDefault();keyUp(k);};
 btn.addEventListener('pointerdown',down); btn.addEventListener('pointerup',up); btn.addEventListener('pointerleave',up); btn.addEventListener('pointercancel',up);
});
const speedEl=document.querySelector<HTMLElement>('#speed')!;
const clock=new THREE.Clock(); let speed=0, heading=0;
const remotePlayers=new Map<string,{mesh:THREE.Mesh,target:THREE.Vector3,rotation:number}>();
let socket:Socket|null=null;
const serverUrl=(import.meta as any).env.VITE_SERVER_URL as string|undefined;
if(serverUrl){
 socket=io(serverUrl,{transports:['websocket','polling']});
 socket.on('connect',()=>{document.querySelector('#net-status')!.textContent='ONLINE ROOM';socket!.emit('join-room','bangladesh-free-drive');});
 socket.on('disconnect',()=>{document.querySelector('#net-status')!.textContent='FREE DRIVE';});
 socket.on('room-state',(players:Array<{id:string,x:number,z:number,rotation:number}>)=>{
  document.querySelector('#room-count')!.textContent=String(Math.min(10,players.length));
  const ids=new Set(players.map(p=>p.id));
  for(const [id,item] of remotePlayers) if(!ids.has(id)){scene.remove(item.mesh);remotePlayers.delete(id);}
  for(const p of players){if(p.id===socket!.id)continue;let item=remotePlayers.get(p.id);if(!item){const mesh=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.5,2.6),green);mesh.castShadow=true;scene.add(mesh);item={mesh,target:new THREE.Vector3(p.x,.9,p.z),rotation:p.rotation};remotePlayers.set(p.id,item);}item.target.set(p.x,.9,p.z);item.rotation=p.rotation;}
 });
}
let sendTimer=0;

const miniCanvas=document.querySelector<HTMLCanvasElement>('#minimap')!;
const miniCtx=miniCanvas.getContext('2d')!;
function drawMinimap(){
 const w=miniCanvas.width,h=miniCanvas.height,scale=w/500;
 miniCtx.clearRect(0,0,w,h);miniCtx.fillStyle='#263c35';miniCtx.fillRect(0,0,w,h);
 miniCtx.strokeStyle='#899184';miniCtx.lineWidth=8;miniCtx.beginPath();
 miniCtx.moveTo(w/2,0);miniCtx.lineTo(w/2,h);miniCtx.moveTo(0,h/2);miniCtx.lineTo(w,h/2);miniCtx.stroke();
 miniCtx.strokeStyle='#d6d3b3';miniCtx.lineWidth=1.5;miniCtx.setLineDash([7,7]);miniCtx.beginPath();
 miniCtx.moveTo(w/2,0);miniCtx.lineTo(w/2,h);miniCtx.moveTo(0,h/2);miniCtx.lineTo(w,h/2);miniCtx.stroke();miniCtx.setLineDash([]);
 miniCtx.save();miniCtx.translate(w/2+cng.position.x*scale,h/2+cng.position.z*scale);miniCtx.rotate(-heading);
 miniCtx.fillStyle='#4cf29a';miniCtx.strokeStyle='#eafff3';miniCtx.lineWidth=2;miniCtx.beginPath();
 miniCtx.moveTo(0,-10);miniCtx.lineTo(7,8);miniCtx.lineTo(0,5);miniCtx.lineTo(-7,8);miniCtx.closePath();miniCtx.fill();miniCtx.stroke();miniCtx.restore();
 for(const item of remotePlayers.values()){miniCtx.fillStyle='#ffca62';miniCtx.beginPath();miniCtx.arc(w/2+item.target.x*scale,h/2+item.target.z*scale,4,0,Math.PI*2);miniCtx.fill();}
 document.querySelector('#map-coords')!.textContent='X '+Math.round(cng.position.x)+'m · Z '+Math.round(cng.position.z)+'m';
}
let audioCtx:AudioContext|null=null;
function playHorn(){
 const AudioCtor=window.AudioContext||(window as any).webkitAudioContext;if(!AudioCtor)return;
 audioCtx??=new AudioCtor();if(audioCtx.state==='suspended')void audioCtx.resume();
 const now=audioCtx.currentTime,osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
 osc.type='sawtooth';osc.frequency.setValueAtTime(390,now);osc.frequency.setValueAtTime(470,now+.12);
 gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.16,now+.025);gain.gain.setValueAtTime(.16,now+.22);gain.gain.exponentialRampToValueAtTime(.0001,now+.42);
 osc.connect(gain);gain.connect(audioCtx.destination);osc.start(now);osc.stop(now+.44);
}
document.querySelector('#horn')!.addEventListener('pointerdown',playHorn);
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h'&&!e.repeat)playHorn();});

function animate(){
 requestAnimationFrame(animate); const dt=Math.min(clock.getDelta(),.04);
 const f=keys.has('w')||keys.has('arrowup'), r=keys.has('s')||keys.has('arrowdown'), l=keys.has('a')||keys.has('arrowleft'), rt=keys.has('d')||keys.has('arrowright');
 if(f)speed=Math.min(speed+12*dt,27);else if(r)speed=Math.max(speed-16*dt,-7);else speed*=Math.pow(.982,dt*60);
 if(keys.has(' '))speed*=Math.pow(.72,dt*60);
 if(Math.abs(speed)>.2){const steer=(l?1:0)-(rt?1:0);heading+=steer*Math.sign(speed)*1.55*dt*Math.min(1,Math.abs(speed)/4);}
 cng.rotation.y=heading; cng.position.x-=Math.sin(heading)*speed*dt;cng.position.z-=Math.cos(heading)*speed*dt;
 cng.position.x=THREE.MathUtils.clamp(cng.position.x,-238,238);cng.position.z=THREE.MathUtils.clamp(cng.position.z,-238,238);
 wheels[0].rotation.y=heading*.25;wheels[1].rotation.y=heading*.25;
 wheels.forEach(w=>{w.children[0].rotation.x-=speed*dt*1.8;w.children[1].rotation.x-=speed*dt*1.8;});
 speedEl.textContent=String(Math.round(Math.abs(speed)*3.6));
 const target=new THREE.Vector3(cng.position.x,3.6,cng.position.z);
 const offset=new THREE.Vector3(-Math.sin(heading)*8,5.2,Math.cos(heading)*8);
 camera.position.lerp(target.clone().add(offset),1-Math.pow(.001,dt));camera.lookAt(target);
 if(socket?.connected){sendTimer+=dt;if(sendTimer>.05){sendTimer=0;socket.emit('player-update',{x:cng.position.x,z:cng.position.z,rotation:heading});}}
 for(const item of remotePlayers.values()){item.mesh.position.lerp(item.target,Math.min(1,dt*12));item.mesh.rotation.y=THREE.MathUtils.lerp(item.mesh.rotation.y,item.rotation,Math.min(1,dt*12));}
 drawMinimap();
 renderer.render(scene,camera);
}
animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
