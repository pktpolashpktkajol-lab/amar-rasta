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
  <div class="room-pill"><span id="room-count">1</span>/10 PLAYERS</div>\n  <div class="minimap-wrap"><div class="minimap-title">MAP · LIVE</div><canvas id="minimap" width="160" height="160"></canvas><div class="minimap-coords" id="map-coords">23.699325, 90.494060</div></div>\n  <button class="horn-button" id="horn" aria-label="Horn">HORN</button>
`;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c8c3);
scene.fog = new THREE.Fog(0xa9c8c3, 105, 390);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .1, 800);
const isMobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.15 : 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !isMobile;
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
// OpenStreetMap geometry for the selected 500m Bangladesh play area.
const MAP_CENTER={lat:23.699325,lon:90.494060};
const LAT_M=111320,LON_M=111320*Math.cos(MAP_CENTER.lat*Math.PI/180);
const geoToWorld=(lat:number,lon:number)=>({x:(lon-MAP_CENTER.lon)*LON_M,z:-(lat-MAP_CENTER.lat)*LAT_M});
const buildingBounds:Array<{minX:number,maxX:number,minZ:number,maxZ:number}>=[];
const osmRoads:Array<Array<{x:number,z:number}>>=[];
async function loadOSM(){
 const half=250,s=MAP_CENTER.lat-half/LAT_M,n=MAP_CENTER.lat+half/LAT_M,w=MAP_CENTER.lon-half/LON_M,e=MAP_CENTER.lon+half/LON_M;
 const q='[out:json][timeout:35];(way["highway"]('+s+','+w+','+n+','+e+');way["building"]('+s+','+w+','+n+','+e+'););out geom;';
 let data:any=null;try{const r=await fetch('https://amar-rasta.onrender.com/map-data');if(r.ok)data=await r.json();else console.warn('OSM proxy HTTP',r.status);}catch(err){console.warn('OSM proxy error',err);}
 if(!data)throw new Error('OSM unavailable');let roads=0,buildings=0;
 for(const el of data.elements||[]){if(!el.geometry)continue;const pts=el.geometry as Array<{lat:number,lon:number}>;const xy=pts.map(p=>geoToWorld(p.lat,p.lon));
 if(el.tags?.highway){osmRoads.push(xy);const widths:Record<string,number>={primary:10,secondary:8,tertiary:7,residential:5.5,service:3.5};const width=widths[el.tags.highway]||4;for(let i=1;i<xy.length;i++){const p=xy[i-1],t=xy[i],dx=t.x-p.x,dz=t.z-p.z,len=Math.hypot(dx,dz);if(len<.5)continue;const road=new THREE.Mesh(new THREE.PlaneGeometry(width,len),mat(0x343b3a,.98));road.rotation.x=-Math.PI/2;road.rotation.y=Math.atan2(dx,dz)+Math.PI;road.position.set((p.x+t.x)/2,.035,(p.z+t.z)/2);scene.add(road);road.receiveShadow=true;}roads++;
 }else if(el.tags?.building&&xy.length>=4){const shape=new THREE.Shape();shape.moveTo(xy[0].x,-xy[0].z);for(let i=1;i<xy.length;i++)shape.lineTo(xy[i].x,-xy[i].z);shape.closePath();const levels=Number.parseInt(String(el.tags['building:levels']||'1'),10)||1;const rawHeight=Number.parseFloat(String(el.tags.height||''));const h=Math.min(16,Math.max(3,Number.isFinite(rawHeight)?rawHeight:levels*2.8));const geom=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});geom.rotateX(-Math.PI/2);const building=new THREE.Mesh(geom,mat(0xc5b69d));building.castShadow=true;scene.add(building);const xs=xy.map(p=>p.x),zs=xy.map(p=>p.z);buildingBounds.push({minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)});buildings++;}}
 if(roads){
  let best={x:0,z:12,d:Infinity};
  for(const path of osmRoads)for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz;
   const t=len2?THREE.MathUtils.clamp(((0-a.x)*dx+(12-a.z)*dz)/len2,0,1):0;
   const x=a.x+t*dx,z=a.z+t*dz,d=x*x+(z-12)*(z-12);
   if(d<best.d)best={x,z,d};
  }
  cng.position.set(best.x,0,best.z);
 }
 const label=document.querySelector('#map-status');if(label)label.textContent='OSM · '+roads+' ROADS · '+buildings+' BUILDINGS';if(!roads)throw new Error('No mapped roads');
}
const mapStatus=document.createElement('div');mapStatus.id='map-status';mapStatus.className='map-credit';mapStatus.textContent='Loading OpenStreetMap…';document.body.appendChild(mapStatus);
loadOSM().catch(err=>{console.warn(err);mapStatus.textContent='OSM map data unavailable';});
// Detailed green Bangladesh-style CNG auto-rickshaw.
const cng=new THREE.Group(); scene.add(cng);
const green=mat(0x087d3e,.38), greenLight=mat(0x12a653,.38), black=mat(0x141b1b,.72), rubber=mat(0x111515), chrome=mat(0xb7c3bd,.3,.72);
const glass= new THREE.MeshPhysicalMaterial({color:0x75b7bb,transparent:true,opacity:.48,roughness:.12,metalness:.12});
box(cng,1.92,.68,2.72,0x078b48,0,1.02,0,green);
box(cng,1.82,.48,1.08,0x078b48,0,1.58,-.55,greenLight);
box(cng,1.88,.12,2.08,0x141b1b,0,2.42,-.28,black);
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
const traffic:Array<{mesh:THREE.Group,dir:number,speed:number}> = [];
const walkers:Array<{mesh:THREE.Group,phase:number,x:number,z:number}> = [];
let audioCtx:AudioContext|null=null,engineOsc:OscillatorNode|null=null,engineGain:GainNode|null=null,ambientSource:AudioBufferSourceNode|null=null;
let socket:Socket|null=null;
const serverUrl=((import.meta as any).env.VITE_SERVER_URL as string|undefined)||'https://amar-rasta.onrender.com';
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
 for(const path of osmRoads){if(path.length<2)continue;miniCtx.strokeStyle='#a7aaa0';miniCtx.lineWidth=2;miniCtx.beginPath();path.forEach((p,i)=>{const x=w/2+p.x*scale,y=h/2+p.z*scale;if(i===0)miniCtx.moveTo(x,y);else miniCtx.lineTo(x,y);});miniCtx.stroke();}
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
function addTraffic(x:number,z:number,dir:number){
 const g=new THREE.Group();g.position.set(x,.12,z);scene.add(g);
 const body=new THREE.Mesh(new THREE.BoxGeometry(1.8,.72,3.4),mat(0x9c3e2f));body.position.y=.7;g.add(body);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.5,.7,1.5),mat(0x8eb8bd,.25));cabin.position.set(0,1.35,-.2);g.add(cabin);traffic.push({mesh:g,dir,speed:4+Math.random()*3});
}
function addWalker(x:number,z:number){
 const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.2,.62,3,7),mat(0x315d92));body.position.y=1;g.add(body);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),mat(0xb98768));head.position.y=1.5;g.add(head);walkers.push({mesh:g,phase:Math.random()*6,x,z});
}
function startEngine(){
 const Ctx=window.AudioContext||(window as any).webkitAudioContext;if(!Ctx)return;
 audioCtx??=new Ctx();if(audioCtx.state==='suspended')void audioCtx.resume();if(engineOsc)return;
 engineOsc=audioCtx.createOscillator();engineGain=audioCtx.createGain();const filter=audioCtx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=360;
 engineOsc.type='sawtooth';engineOsc.frequency.value=65;engineGain.gain.value=.0001;engineOsc.connect(filter);filter.connect(engineGain);engineGain.connect(audioCtx.destination);engineOsc.start();
 const buffer=audioCtx.createBuffer(1,audioCtx.sampleRate*2,audioCtx.sampleRate);const samples=buffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*.16;
 ambientSource=audioCtx.createBufferSource();ambientSource.buffer=buffer;ambientSource.loop=true;const ambientFilter=audioCtx.createBiquadFilter();ambientFilter.type='lowpass';ambientFilter.frequency.value=520;const ambientGain=audioCtx.createGain();ambientGain.gain.value=.012;ambientSource.connect(ambientFilter);ambientFilter.connect(ambientGain);ambientGain.connect(audioCtx.destination);ambientSource.start();
}
function updateEngine(){if(!audioCtx||!engineOsc||!engineGain)return;const throttle=keys.has('w')||keys.has('arrowup');engineOsc.frequency.setTargetAtTime(58+Math.abs(speed)*4,audioCtx.currentTime,.1);engineGain.gain.setTargetAtTime(throttle ? 0.035 : 0.009,audioCtx.currentTime,.15);}

function playHorn(){
 const AudioCtor=window.AudioContext||(window as any).webkitAudioContext;if(!AudioCtor)return;
 audioCtx??=new AudioCtor();if(audioCtx.state==='suspended')void audioCtx.resume();startEngine();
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
 if(f)speed=Math.min(speed+8.5*dt,23);else if(r)speed=Math.max(speed-12*dt,-6);else speed*=Math.pow(.992,dt*60);
 if(keys.has(' '))speed*=Math.pow(.72,dt*60);
 if(Math.abs(speed)>.2){const steer=(l?1:0)-(rt?1:0);heading+=steer*Math.sign(speed)*1.55*dt*Math.min(1,Math.abs(speed)/4);}
 cng.rotation.y=heading;
 const oldX=cng.position.x,oldZ=cng.position.z;cng.position.x-=Math.sin(heading)*speed*dt;cng.position.z-=Math.cos(heading)*speed*dt;
 cng.position.x=THREE.MathUtils.clamp(cng.position.x,-248,248);cng.position.z=THREE.MathUtils.clamp(cng.position.z,-248,248);
 for(const b of buildingBounds){if(cng.position.x>b.minX-1.1&&cng.position.x<b.maxX+1.1&&cng.position.z>b.minZ-1.5&&cng.position.z<b.maxZ+1.5){cng.position.set(oldX,0,oldZ);speed=0;break;}}
 for(const car of traffic){car.mesh.position.x+=car.dir*car.speed*dt;if(Math.abs(car.mesh.position.x)>235)car.dir*=-1;if(Math.abs(cng.position.x-car.mesh.position.x)<1.8&&Math.abs(cng.position.z-car.mesh.position.z)<2.7){cng.position.set(oldX,0,oldZ);speed=0;}}
 for(const p of walkers){p.phase+=dt*.7;p.mesh.position.x=p.x+Math.sin(p.phase)*.8;p.mesh.position.z=p.z+Math.cos(p.phase)*.8;if(Math.hypot(cng.position.x-p.mesh.position.x,cng.position.z-p.mesh.position.z)<1.25){cng.position.set(oldX,0,oldZ);speed=0;}}
 updateEngine();
 const steering=(l?1:0)-(rt?1:0);wheels[0].rotation.y=steering*.38;wheels[1].rotation.y=steering*.38;
 wheels.forEach(w=>{w.children[0].rotation.x-=speed*dt*1.8;w.children[1].rotation.x-=speed*dt*1.8;});
 speedEl.textContent=String(Math.round(Math.abs(speed)*3.6));
 const target=new THREE.Vector3(cng.position.x,2.8,cng.position.z);
 const offset=new THREE.Vector3(-Math.sin(heading)*13,8.5,Math.cos(heading)*13);
 camera.position.lerp(target.clone().add(offset),1-Math.pow(.001,dt));camera.lookAt(target);
 if(socket?.connected){sendTimer+=dt;if(sendTimer>.05){sendTimer=0;socket.emit('player-update',{x:cng.position.x,z:cng.position.z,rotation:heading});}}
 for(const item of remotePlayers.values()){item.mesh.position.lerp(item.target,Math.min(1,dt*12));item.mesh.rotation.y=THREE.MathUtils.lerp(item.mesh.rotation.y,item.rotation,Math.min(1,dt*12));}
 drawMinimap();
 renderer.render(scene,camera);
}
for(let i=0;i<6;i++)addTraffic(-190+i*70,-10,i%2?1:-1);
for(let i=0;i<8;i++)addWalker(i%2?13:-13,-190+i*50);
animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
