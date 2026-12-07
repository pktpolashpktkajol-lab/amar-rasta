import * as THREE from 'three';
import { io, Socket } from 'socket.io-client';
import './style.css';

const root=document.querySelector<HTMLDivElement>('#app')!;
root.innerHTML=`
<header class="hud"><div class="brand"><span class="brand-mark">AR</span><div><b>AMAR RASTA</b><small>REAL BANGLADESH MAP · OPEN WORLD</small></div></div><div class="top-right"><span class="online-dot"></span><span id="net-status">CITY FREE ROAM</span></div></header>
<aside class="help"><b>DRIVE CONTROLS</b><span>W / ↑ Accelerate</span><span>S / ↓ Reverse</span><span>A / D / ← → Steer</span><span>SPACE Handbrake</span><span>H Horn</span></aside>
<div class="mission"><small>BANGLADESH · FREE ROAM</small><b>AMAR RASTA</b><span>Explore your real neighborhood</span></div><div id="map-status" class="map-credit">LOADING OPENSTREETMAP…</div>
<div class="speed"><strong id="speed">0</strong><small>KM/H</small></div>
<div class="bottom-note">BANGLADESH · 500m × 500m · OPEN WORLD</div>
<div class="touch-controls"><div class="steer-pad"><button data-key="a">◀</button><button data-key="d">▶</button></div><div class="pedal-pad"><button data-key="w" class="accelerate">▲<small>GO</small></button><button data-key="s">▼<small>REV</small></button><button data-key=" " class="brake">BRAKE</button></div></div>
<div class="room-pill"><span id="room-count">1</span>/10 PLAYERS</div>
<div class="minimap-wrap"><div class="minimap-title">LOCAL MAP · GPS</div><canvas id="minimap" width="160" height="160"></canvas><div class="minimap-coords" id="map-coords">CITY CENTER</div></div>
<button class="horn-button" id="horn">HORN</button>`;

const scene=new THREE.Scene();
scene.background=new THREE.Color(0xf0a77e);
scene.fog=new THREE.Fog(0xf0a77e,260,1050);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,1800);
const isMobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const renderer=new THREE.WebGLRenderer({antialias:!isMobile,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.15:1.65));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=!isMobile;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
document.body.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffe9d5,0x34465b,2.0));
const sun=new THREE.DirectionalLight(0xffc18b,3.1);sun.position.set(-170,260,110);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-280;sun.shadow.camera.right=280;sun.shadow.camera.top=280;sun.shadow.camera.bottom=-280;scene.add(sun);
const mat=(color:number,roughness=.82,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const asphalt=mat(0x303a46,.96),sidewalk=mat(0xb9a99a),grass=mat(0x536c58),yellow=mat(0xf6c45a),white=mat(0xe9e4d7),dark=mat(0x101820);
function box(parent:THREE.Object3D,w:number,h:number,d:number,color:number,x:number,y:number,z:number,material?:THREE.Material){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material||mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}

// Actual OpenStreetMap neighborhood around the user's chosen Bangladesh coordinates.
const WORLD=500, ROAD=10, CENTER_LAT=23.699325, CENTER_LON=90.494060;
const buildingBounds:Array<{minX:number,maxX:number,minZ:number,maxZ:number}>=[];
const roadLines:Array<Array<{x:number,z:number}>>=[];
const ground=new THREE.Mesh(new THREE.PlaneGeometry(WORLD,WORLD),grass);ground.rotation.x=-Math.PI/2;ground.position.y=-.16;ground.receiveShadow=true;scene.add(ground);
let seed=27;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const roadMat=mat(0x34383b,.98),buildingMats=[0xc9b99e,0xd8cbb5,0xb9c1b7,0xd6d1c5,0xb9a98f,0xc5b9a5].map(c=>mat(c));
function localPoint(lat:number,lon:number){return{x:(lon-CENTER_LON)*111320*Math.cos(CENTER_LAT*Math.PI/180),z:-(lat-CENTER_LAT)*111320};}
function addMappedRoad(points:Array<{x:number,z:number}>,width:number){if(points.length<2)return;roadLines.push(points);for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<.5)continue;const angle=Math.atan2(-dz,dx);const mesh=new THREE.Mesh(new THREE.PlaneGeometry(len,width),roadMat);mesh.rotation.set(-Math.PI/2,0,angle);mesh.position.set((a.x+b.x)/2,.02,(a.z+b.z)/2);mesh.receiveShadow=true;scene.add(mesh);}}
function addMappedBuilding(points:Array<{x:number,z:number}>,index:number){if(points.length<4)return;const xs=points.map(p=>p.x),zs=points.map(p=>p.z),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);if(maxX-minX<2||maxZ-minZ<2)return;const shape=new THREE.Shape();shape.moveTo(points[0].x,-points[0].z);for(let i=1;i<points.length;i++)shape.lineTo(points[i].x,-points[i].z);shape.closePath();const height=5+(index%5)*1.7;const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false}),buildingMats[index%buildingMats.length]);mesh.rotation.x=-Math.PI/2;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);buildingBounds.push({minX,maxX,minZ,maxZ});}
async function loadRealMap(){const status=document.querySelector<HTMLElement>('#map-status');try{const response=await fetch(serverUrl+'/map-data');if(!response.ok)throw new Error('HTTP '+response.status);const data=await response.json();if(!Array.isArray(data.elements))throw new Error(data.error||'No OSM features');let roads=0,buildings=0;for(const el of data.elements){if(!Array.isArray(el.geometry))continue;const pts=el.geometry.map((p:any)=>localPoint(Number(p.lat),Number(p.lon))).filter((p:any)=>Number.isFinite(p.x)&&Number.isFinite(p.z));if(el.tags?.highway&&pts.length>1){const h=String(el.tags.highway);const width=['primary','trunk','secondary'].includes(h)?8:['tertiary','residential','unclassified'].includes(h)?5.5:3.5;addMappedRoad(pts,width);roads++;}else if(el.tags?.building&&pts.length>=4){addMappedBuilding(pts,buildings++);}}if(status)status.textContent='OSM MAP · '+roads+' ROADS · '+buildings+' BUILDINGS';if(!roads)throw new Error('No mapped roads in selected area');}catch(err){if(status)status.textContent='OSM MAP UNAVAILABLE · '+String(err).slice(0,60);console.error(err);}}
// Player vehicle: original Vice City-inspired four-wheel sports coupe (not a SPORTS CAR).
const playerCar=new THREE.Group();scene.add(playerCar);
const paint=mat(0xc92d45,.28,.38),paintDark=mat(0x761b2a,.3,.35),rubber=mat(0x101214,.82),chrome=mat(0xb9c6c1,.22,.8);
const windowGlass=new THREE.MeshPhysicalMaterial({color:0x7faeb8,transparent:true,opacity:.58,roughness:.12,metalness:.12});
const lampMat=mat(0xffedc2,.18),tailMat=mat(0xff2525,.2);
box(playerCar,2.05,.62,4.15,0,0,.72,0,paint);
box(playerCar,1.92,.24,1.1,0,0,1.13,1.42,paint);
box(playerCar,1.72,.76,1.92,0,0,1.48,-.12,paintDark);
box(playerCar,1.66,.58,1.72,0,0,1.53,-.1,windowGlass);
box(playerCar,1.78,.13,1.15,0,0,1.91,-.12,paint);
box(playerCar,1.96,.12,.34,0,0,.42,2.03,paintDark);
box(playerCar,1.95,.12,.28,0,0,.42,-2.03,paintDark);
box(playerCar,1.82,.08,.16,0,0,1.12,2.08,chrome);
for(const x of [-.78,.78]){
  const head=new THREE.Mesh(new THREE.BoxGeometry(.42,.13,.08),lampMat);head.position.set(x,.91,2.09);playerCar.add(head);
  const tail=new THREE.Mesh(new THREE.BoxGeometry(.38,.16,.08),tailMat);tail.position.set(x,.82,-2.09);playerCar.add(tail);
}
box(playerCar,1.72,.08,.18,0,0,1.88,-1.55,paintDark);
function carWheel(x:number,z:number,front:boolean){const pivot=new THREE.Group();pivot.position.set(x,.43,z);playerCar.add(pivot);const tire=new THREE.Mesh(new THREE.CylinderGeometry(.39,.39,.25,24),rubber);tire.rotation.z=Math.PI/2;tire.castShadow=true;pivot.add(tire);const rim=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.265,16),chrome);rim.rotation.z=Math.PI/2;pivot.add(rim);return pivot;}
const wheels=[carWheel(-1.04,1.28,true),carWheel(1.04,1.28,true),carWheel(-1.04,-1.32,false),carWheel(1.04,-1.32,false)];
const keys=new Set<string>();const keyDown=(k:string)=>keys.add(k),keyUp=(k:string)=>keys.delete(k);
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key))e.preventDefault();keyDown(k);});
addEventListener('keyup',e=>keyUp(e.key.toLowerCase()));
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(btn=>{const k=btn.dataset.key!;const down=(e:Event)=>{e.preventDefault();keyDown(k);};const up=(e:Event)=>{e.preventDefault();keyUp(k);};btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointerleave',up);btn.addEventListener('pointercancel',up);});
const speedEl=document.querySelector<HTMLElement>('#speed')!,clock=new THREE.Clock();let speed=0,heading=0,sendTimer=0;
const remotePlayers=new Map<string,{mesh:THREE.Group,target:THREE.Vector3,rotation:number}>();
const traffic:Array<{mesh:THREE.Group,axis:'x'|'z',dir:number,speed:number,base:number}>=[];
function makeTraffic(x:number,z:number,color:number,axis:'x'|'z',dir:number){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);box(g,1.9,.75,3.5,color,0,.8,0);box(g,1.5,.7,1.55,0,0,1.4,-.25,windowGlass);for(const wx of [-.85,.85])for(const wz of [-1.05,1.05]){const t=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.18,12),rubber);t.rotation.z=Math.PI/2;t.position.set(wx,.42,wz);g.add(t);}traffic.push({mesh:g,axis,dir,speed:8+rand()*6,base:axis==='x'?x:z});}
for(let i=0;i<16;i++){const p=-430+i*56;makeTraffic(p,-ROAD/2+5,i%3===0?0xd34f43:i%3===1?0xe5b64f:0x3c78a0,'x',i%2?1:-1);makeTraffic(ROAD/2+5,p,0xd9ddd8,'z',i%2?-1:1);}
const walkers:Array<{mesh:THREE.Group,phase:number,x:number,z:number}>=[];
function addWalker(x:number,z:number){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);const body=new THREE.Mesh(new THREE.CapsuleGeometry(.2,.62,3,7),mat(0x315d92));body.position.y=1;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),mat(0xb98768));head.position.y=1.5;g.add(head);walkers.push({mesh:g,phase:rand()*6,x,z});}
// Walkers will be placed on mapped sidewalks in a later update.
let audioCtx:AudioContext|null=null,engineOsc:OscillatorNode|null=null,engineGain:GainNode|null=null;
function startEngine(){const Ctx=window.AudioContext||(window as any).webkitAudioContext;if(!Ctx)return;audioCtx??=new Ctx();if(audioCtx.state==='suspended')void audioCtx.resume();if(engineOsc)return;engineOsc=audioCtx.createOscillator();engineGain=audioCtx.createGain();const filter=audioCtx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=360;engineOsc.type='sawtooth';engineOsc.frequency.value=65;engineGain.gain.value=.0001;engineOsc.connect(filter);filter.connect(engineGain);engineGain.connect(audioCtx.destination);engineOsc.start();}
function playHorn(){const Ctx=window.AudioContext||(window as any).webkitAudioContext;if(!Ctx)return;audioCtx??=new Ctx();if(audioCtx.state==='suspended')void audioCtx.resume();startEngine();const now=audioCtx.currentTime,osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type='sawtooth';osc.frequency.setValueAtTime(390,now);osc.frequency.setValueAtTime(470,now+.12);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.14,now+.025);gain.gain.setValueAtTime(.14,now+.2);gain.gain.exponentialRampToValueAtTime(.0001,now+.4);osc.connect(gain);gain.connect(audioCtx.destination);osc.start(now);osc.stop(now+.42);}
document.querySelector('#horn')!.addEventListener('pointerdown',playHorn);addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h'&&!e.repeat)playHorn();});
function updateEngine(){if(!audioCtx||!engineOsc||!engineGain)return;engineOsc.frequency.setTargetAtTime(58+Math.abs(speed)*4,audioCtx.currentTime,.1);engineGain.gain.setTargetAtTime((keys.has('w')||keys.has('arrowup')) ? .035 : .008,audioCtx.currentTime,.15);}
const serverUrl=((import.meta as any).env.VITE_SERVER_URL as string|undefined)||'https://amar-rasta.onrender.com';let socket:Socket|null=null;void loadRealMap();
if(serverUrl){socket=io(serverUrl,{transports:['websocket','polling']});socket.on('connect',()=>{document.querySelector('#net-status')!.textContent='ONLINE CITY';socket!.emit('join-room','amar-rasta-bangladesh');});socket.on('disconnect',()=>{document.querySelector('#net-status')!.textContent='CITY FREE ROAM';});socket.on('room-state',(players:Array<{id:string,x:number,z:number,rotation:number}>)=>{document.querySelector('#room-count')!.textContent=String(Math.min(10,players.length));const ids=new Set(players.map(p=>p.id));for(const [id,item] of remotePlayers)if(!ids.has(id)){scene.remove(item.mesh);remotePlayers.delete(id);}for(const p of players){if(p.id===socket!.id)continue;let item=remotePlayers.get(p.id);if(!item){const mesh=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.5,2.6),mat(0x159b62,.38,.12));body.position.y=.9;mesh.add(body);scene.add(mesh);item={mesh,target:new THREE.Vector3(p.x,0,p.z),rotation:p.rotation};remotePlayers.set(p.id,item);}item.target.set(p.x,0,p.z);item.rotation=p.rotation;}});}
const mini=document.querySelector<HTMLCanvasElement>('#minimap')!,ctx=mini.getContext('2d')!;
function drawMinimap(){const w=mini.width,h=mini.height,s=w/WORLD;ctx.fillStyle='#173c3b';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#c9c2aa';ctx.lineCap='round';for(const line of roadLines){ctx.lineWidth=2;ctx.beginPath();line.forEach((p,i)=>{const x=w/2+p.x*s,y=h/2+p.z*s;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();}ctx.save();ctx.translate(w/2+playerCar.position.x*s,h/2+playerCar.position.z*s);ctx.rotate(-heading);ctx.fillStyle='#5af2a1';ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(7,8);ctx.lineTo(-7,8);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();for(const p of remotePlayers.values()){ctx.fillStyle='#ffc45c';ctx.beginPath();ctx.arc(w/2+p.target.x*s,h/2+p.target.z*s,3,0,Math.PI*2);ctx.fill();}document.querySelector('#map-coords')!.textContent='X '+Math.round(playerCar.position.x)+' · Z '+Math.round(playerCar.position.z);}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);const f=keys.has('w')||keys.has('arrowup'),r=keys.has('s')||keys.has('arrowdown'),l=keys.has('a')||keys.has('arrowleft'),rt=keys.has('d')||keys.has('arrowright');if(f)speed=Math.min(speed+10*dt,34);else if(r)speed=Math.max(speed-14*dt,-8);else speed*=Math.pow(.994,dt*60);if(keys.has(' '))speed*=Math.pow(.72,dt*60);if(Math.abs(speed)>.2)heading+=((l?1:0)-(rt?1:0))*Math.sign(speed)*1.45*dt*Math.min(1,Math.abs(speed)/4);playerCar.rotation.y=heading;const ox=playerCar.position.x,oz=playerCar.position.z;playerCar.position.x-=Math.sin(heading)*speed*dt;playerCar.position.z-=Math.cos(heading)*speed*dt;playerCar.position.x=THREE.MathUtils.clamp(playerCar.position.x,-WORLD/2+12,WORLD/2-12);playerCar.position.z=THREE.MathUtils.clamp(playerCar.position.z,-WORLD/2+12,WORLD/2-12);for(const b of buildingBounds)if(playerCar.position.x>b.minX-1&&playerCar.position.x<b.maxX+1&&playerCar.position.z>b.minZ-1&&playerCar.position.z<b.maxZ+1){playerCar.position.set(ox,0,oz);speed=0;break;}for(const car of traffic){car.mesh.position[car.axis]+=car.dir*car.speed*dt;if(Math.abs(car.mesh.position[car.axis])>490)car.dir*=-1;if(Math.abs(playerCar.position.x-car.mesh.position.x)<2.2&&Math.abs(playerCar.position.z-car.mesh.position.z)<3){playerCar.position.set(ox,0,oz);speed=0;}}for(const p of walkers){p.phase+=dt*.7;p.mesh.position.x=p.x+Math.sin(p.phase)*.8;p.mesh.position.z=p.z+Math.cos(p.phase)*.8;if(Math.hypot(playerCar.position.x-p.mesh.position.x,playerCar.position.z-p.mesh.position.z)<1.25){playerCar.position.set(ox,0,oz);speed=0;}}if(audioCtx&&engineOsc&&engineGain)updateEngine();const steer=(l?1:0)-(rt?1:0);wheels[0].rotation.y=steer*.38;wheels[1].rotation.y=steer*.38;wheels.forEach(w=>{w.children[0].rotation.x-=speed*dt*1.8;w.children[1].rotation.x-=speed*dt*1.8;});speedEl.textContent=String(Math.round(Math.abs(speed)*3.6));const target=new THREE.Vector3(playerCar.position.x,2.8,playerCar.position.z),offset=new THREE.Vector3(-Math.sin(heading)*15,9.5,Math.cos(heading)*15);camera.position.lerp(target.clone().add(offset),1-Math.pow(.001,dt));camera.lookAt(target);if(socket?.connected){sendTimer+=dt;if(sendTimer>.05){sendTimer=0;socket.emit('player-update',{x:playerCar.position.x,z:playerCar.position.z,rotation:heading});}}for(const p of remotePlayers.values()){p.mesh.position.lerp(p.target,Math.min(1,dt*12));p.mesh.rotation.y=THREE.MathUtils.lerp(p.mesh.rotation.y,p.rotation,Math.min(1,dt*12));}drawMinimap();renderer.render(scene,camera);}
animate();addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
