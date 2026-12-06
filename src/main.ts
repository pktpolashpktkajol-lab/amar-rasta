import * as THREE from 'three';
import { io, Socket } from 'socket.io-client';
import './style.css';

const root=document.querySelector<HTMLDivElement>('#app')!;
root.innerHTML=`
<header class="hud"><div class="brand"><span class="brand-mark">AR</span><div><b>AMAR RASTA</b><small>VICE CITY-INSPIRED OPEN WORLD</small></div></div><div class="top-right"><span class="online-dot"></span><span id="net-status">CITY FREE ROAM</span></div></header>
<aside class="help"><b>DRIVE CONTROLS</b><span>W / ↑ Accelerate</span><span>S / ↓ Reverse</span><span>A / D / ← → Steer</span><span>SPACE Handbrake</span><span>H Horn</span></aside>
<div class="mission"><small>FREE ROAM</small><b>WELCOME TO NEON BAY</b><span>Explore the city. Make your own route.</span></div>
<div class="speed"><strong id="speed">0</strong><small>KM/H</small></div>
<div class="bottom-note">NEON BAY · OPEN WORLD · AMAR RASTA</div>
<div class="touch-controls"><div class="steer-pad"><button data-key="a">◀</button><button data-key="d">▶</button></div><div class="pedal-pad"><button data-key="w" class="accelerate">▲<small>GO</small></button><button data-key="s">▼<small>REV</small></button><button data-key=" " class="brake">BRAKE</button></div></div>
<div class="room-pill"><span id="room-count">1</span>/10 PLAYERS</div>
<div class="minimap-wrap"><div class="minimap-title">NEON BAY · GPS</div><canvas id="minimap" width="160" height="160"></canvas><div class="minimap-coords" id="map-coords">CITY CENTER</div></div>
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

// Fictional coastal city: a hand-built street grid, not copied from any real game/map.
const WORLD=1100,ROAD=24,STEP=120;
const ground=new THREE.Mesh(new THREE.PlaneGeometry(WORLD,WORLD),grass);ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;scene.add(ground);
const water=new THREE.Mesh(new THREE.PlaneGeometry(330,WORLD),new THREE.MeshStandardMaterial({color:0x167d9a,roughness:.22,metalness:.18}));water.rotation.x=-Math.PI/2;water.position.set(-535,-.02,0);scene.add(water);
const roadRects:Array<{x:number,z:number,w:number,d:number}>=[];
function road(x:number,z:number,w:number,d:number){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),asphalt);m.rotation.x=-Math.PI/2;m.position.set(x,.012,z);m.receiveShadow=true;scene.add(m);roadRects.push({x,z,w,d});}
for(let p=-480;p<=480;p+=STEP){road(p,0,ROAD,WORLD);road(0,p,WORLD,ROAD);}
for(let p=-480;p<=480;p+=STEP){for(let q=-480;q<=480;q+=STEP){for(const side of [-1,1]){const stripe=new THREE.Mesh(new THREE.PlaneGeometry(.28,5),yellow);stripe.rotation.x=-Math.PI/2;stripe.position.set(p+side*4,.025,q);scene.add(stripe);}}}
for(let p=-480;p<=480;p+=STEP){for(let q=-480;q<=480;q+=STEP){const cross=new THREE.Mesh(new THREE.PlaneGeometry(ROAD-2,1.3),white);cross.rotation.x=-Math.PI/2;cross.position.set(p,.03,q-8);scene.add(cross);}}
const buildingBounds:Array<{minX:number,maxX:number,minZ:number,maxZ:number}>=[];
const buildingMats=[0xd8a77e,0xe2c6a0,0xb7c4c5,0xe4dfd0,0xc58e7b,0x9fb9b4,0xe9c98a,0x9dacc4].map(c=>mat(c));
function addBuilding(x:number,z:number,w:number,d:number,h:number,index:number){
 const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
 box(group,w,h,d,0,x, h/2,0,buildingMats[index%buildingMats.length]);
 // Flat rooftop and colorful facade bands.
 box(group,w+.5,.55,d+.5,0x4a5360,0,h+.25,0);
 const floors=Math.max(2,Math.floor(h/3.2));
 for(let f=0;f<floors;f++){const y=1.45+f*3.0;if(y>h-1)break;
  for(let side of [-1,1])for(let col=-1;col<=1;col++){const win=box(group,Math.min(2.4,w*.23),1.35,.09,0x28516a,col*w*.29,y,side*(d/2+.052));win.material= new THREE.MeshStandardMaterial({color:0x315d72,roughness:.24,metalness:.35,emissive:0x102c38});}
 }
 const awning=box(group,w*.75,.35,.7,[0xf2b64e,0x29a6a0,0xe76c58][index%3],0,2.1,d/2+.35);
 buildingBounds.push({minX:x-w/2-1.3,maxX:x+w/2+1.3,minZ:z-d/2-1.3,maxZ:z+d/2+1.3});
}
let seed=27;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
let buildingIndex=0;
for(let gx=-420;gx<=420;gx+=STEP){for(let gz=-420;gz<=420;gz+=STEP){
 if(Math.abs(gx)<70&&Math.abs(gz)<70)continue;
 const w=48+rand()*30,d=45+rand()*32,h=12+rand()*48;
 addBuilding(gx+(rand()-.5)*18,gz+(rand()-.5)*18,w,d,h,buildingIndex++);
 // small park courtyards in selected blocks
 if((buildingIndex%7)===0){const park=new THREE.Mesh(new THREE.PlaneGeometry(23,22),mat(0x477c56));park.rotation.x=-Math.PI/2;park.position.set(gx+24,.025,gz+24);scene.add(park);}
}}
function addPalm(x:number,z:number){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.24,.42,6,7),mat(0x79543b));trunk.position.y=3;g.add(trunk);
 for(let i=0;i<7;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.48,5,5),mat(0x2b805c));leaf.position.y=5.7;leaf.rotation.z=Math.PI/2;leaf.rotation.y=i*Math.PI*2/7;leaf.scale.set(.7,1,.45);g.add(leaf);}
}
for(let p=-480;p<=480;p+=40){addPalm(-ROAD/2-8,p);addPalm(ROAD/2+8,p);}
function addStreetLight(x:number,z:number){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,7,8),dark);pole.position.y=3.5;g.add(pole);const arm=box(g,2.2,.12,.12,0x26313b,.9,6.8,0);arm.rotation.z=-.12;const lamp=new THREE.Mesh(new THREE.SphereGeometry(.32,10,8),new THREE.MeshBasicMaterial({color:0xffe4a0}));lamp.position.set(1.8,6.65,0);g.add(lamp);}
for(let p=-450;p<=450;p+=120){addStreetLight(p,ROAD/2+5);addStreetLight(ROAD/2+5,p);}
// Promenade along the coast and a long causeway.
road(-500,0,30,WORLD);const pier=box(scene,80,1,500,0x92765c,-500,.2,0);void pier;

const cng=new THREE.Group();scene.add(cng);
const green=mat(0x078b48,.36),green2=mat(0x15b75d,.38),rubber=mat(0x101414,.82),chrome=mat(0xb9c6c1,.25,.75);
const glass=new THREE.MeshPhysicalMaterial({color:0x8bc9d0,transparent:true,opacity:.48,roughness:.13,metalness:.1});
box(cng,1.95,.72,2.8,0,0,1.02,0,green);box(cng,1.82,.5,1.08,0,0,1.6,-.55,green2);
box(cng,1.9,.13,2.12,0,0,2.42,-.28,dark);
for(const x of [-.9,.9])for(const z of [-.94,.48])box(cng,.09,1.05,.09,0,x,1.93,z,green);
box(cng,1.68,.72,.06,0,0,1.98,.5,glass);box(cng,1.58,.62,.06,0,0,1.94,-.97,glass);
for(const x of [-.91,.91])box(cng,.06,.68,1.25,0,x,1.97,-.22,glass);
box(cng,1.45,.16,.45,0,0,1.52,.48,dark);box(cng,1.25,.22,.58,0,0,1.42,-.65,dark);
for(const x of [-.67,.67]){const lamp=new THREE.Mesh(new THREE.SphereGeometry(.16,12,10),mat(0xfff0bd,.2));lamp.position.set(x,1.17,1.48);cng.add(lamp);}
function wheel(x:number,z:number){const pivot=new THREE.Group();pivot.position.set(x,.48,z);cng.add(pivot);const tire=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.22,24),rubber);tire.rotation.z=Math.PI/2;tire.castShadow=true;pivot.add(tire);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.235,16),chrome);hub.rotation.z=Math.PI/2;pivot.add(hub);return pivot;}
const wheels=[wheel(-1.08,.94),wheel(1.08,.94),wheel(0,-1.2)];cng.position.set(0,0,12);

const keys=new Set<string>();const keyDown=(k:string)=>keys.add(k),keyUp=(k:string)=>keys.delete(k);
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key))e.preventDefault();keyDown(k);});
addEventListener('keyup',e=>keyUp(e.key.toLowerCase()));
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(btn=>{const k=btn.dataset.key!;const down=(e:Event)=>{e.preventDefault();keyDown(k);};const up=(e:Event)=>{e.preventDefault();keyUp(k);};btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointerleave',up);btn.addEventListener('pointercancel',up);});
const speedEl=document.querySelector<HTMLElement>('#speed')!,clock=new THREE.Clock();let speed=0,heading=0,sendTimer=0;
const remotePlayers=new Map<string,{mesh:THREE.Group,target:THREE.Vector3,rotation:number}>();
const traffic:Array<{mesh:THREE.Group,axis:'x'|'z',dir:number,speed:number,base:number}>=[];
function makeTraffic(x:number,z:number,color:number,axis:'x'|'z',dir:number){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);box(g,1.9,.75,3.5,color,0,.8,0);box(g,1.5,.7,1.55,0,0,1.4,-.25,glass);for(const wx of [-.85,.85])for(const wz of [-1.05,1.05]){const t=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.18,12),rubber);t.rotation.z=Math.PI/2;t.position.set(wx,.42,wz);g.add(t);}traffic.push({mesh:g,axis,dir,speed:8+rand()*6,base:axis==='x'?x:z});}
for(let i=0;i<16;i++){const p=-430+i*56;makeTraffic(p,-ROAD/2+5,i%3===0?0xd34f43:i%3===1?0xe5b64f:0x3c78a0,'x',i%2?1:-1);makeTraffic(ROAD/2+5,p,0xd9ddd8,'z',i%2?-1:1);}
const walkers:Array<{mesh:THREE.Group,phase:number,x:number,z:number}>=[];
function addWalker(x:number,z:number){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);const body=new THREE.Mesh(new THREE.CapsuleGeometry(.2,.62,3,7),mat(0x315d92));body.position.y=1;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),mat(0xb98768));head.position.y=1.5;g.add(head);walkers.push({mesh:g,phase:rand()*6,x,z});}
for(let i=0;i<38;i++)addWalker((Math.floor(rand()*8)-4)*STEP+34,-450+rand()*900);
let audioCtx:AudioContext|null=null,engineOsc:OscillatorNode|null=null,engineGain:GainNode|null=null;
function startEngine(){const Ctx=window.AudioContext||(window as any).webkitAudioContext;if(!Ctx)return;audioCtx??=new Ctx();if(audioCtx.state==='suspended')void audioCtx.resume();if(engineOsc)return;engineOsc=audioCtx.createOscillator();engineGain=audioCtx.createGain();const filter=audioCtx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=360;engineOsc.type='sawtooth';engineOsc.frequency.value=65;engineGain.gain.value=.0001;engineOsc.connect(filter);filter.connect(engineGain);engineGain.connect(audioCtx.destination);engineOsc.start();}
function playHorn(){const Ctx=window.AudioContext||(window as any).webkitAudioContext;if(!Ctx)return;audioCtx??=new Ctx();if(audioCtx.state==='suspended')void audioCtx.resume();startEngine();const now=audioCtx.currentTime,osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type='sawtooth';osc.frequency.setValueAtTime(390,now);osc.frequency.setValueAtTime(470,now+.12);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.14,now+.025);gain.gain.setValueAtTime(.14,now+.2);gain.gain.exponentialRampToValueAtTime(.0001,now+.4);osc.connect(gain);gain.connect(audioCtx.destination);osc.start(now);osc.stop(now+.42);}
document.querySelector('#horn')!.addEventListener('pointerdown',playHorn);addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h'&&!e.repeat)playHorn();});
function updateEngine(){if(!audioCtx||!engineOsc||!engineGain)return;engineOsc.frequency.setTargetAtTime(58+Math.abs(speed)*4,audioCtx.currentTime,.1);engineGain.gain.setTargetAtTime((keys.has('w')||keys.has('arrowup')) ? .035 : .008,audioCtx.currentTime,.15);}
const serverUrl=((import.meta as any).env.VITE_SERVER_URL as string|undefined)||'https://amar-rasta.onrender.com';let socket:Socket|null=null;
if(serverUrl){socket=io(serverUrl,{transports:['websocket','polling']});socket.on('connect',()=>{document.querySelector('#net-status')!.textContent='ONLINE CITY';socket!.emit('join-room','neon-bay');});socket.on('disconnect',()=>{document.querySelector('#net-status')!.textContent='CITY FREE ROAM';});socket.on('room-state',(players:Array<{id:string,x:number,z:number,rotation:number}>)=>{document.querySelector('#room-count')!.textContent=String(Math.min(10,players.length));const ids=new Set(players.map(p=>p.id));for(const [id,item] of remotePlayers)if(!ids.has(id)){scene.remove(item.mesh);remotePlayers.delete(id);}for(const p of players){if(p.id===socket!.id)continue;let item=remotePlayers.get(p.id);if(!item){const mesh=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.5,2.6),green);body.position.y=.9;mesh.add(body);scene.add(mesh);item={mesh,target:new THREE.Vector3(p.x,0,p.z),rotation:p.rotation};remotePlayers.set(p.id,item);}item.target.set(p.x,0,p.z);item.rotation=p.rotation;}});}
const mini=document.querySelector<HTMLCanvasElement>('#minimap')!,ctx=mini.getContext('2d')!;
function drawMinimap(){const w=mini.width,h=mini.height,s=w/WORLD;ctx.fillStyle='#173c3b';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#b9b6a6';ctx.lineWidth=5;for(let p=-480;p<=480;p+=STEP){const v=w/2+p*s;ctx.beginPath();ctx.moveTo(v,0);ctx.lineTo(v,h);ctx.moveTo(0,v);ctx.lineTo(w,v);ctx.stroke();}ctx.save();ctx.translate(w/2+cng.position.x*s,h/2+cng.position.z*s);ctx.rotate(-heading);ctx.fillStyle='#5af2a1';ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(7,8);ctx.lineTo(-7,8);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();for(const p of remotePlayers.values()){ctx.fillStyle='#ffc45c';ctx.beginPath();ctx.arc(w/2+p.target.x*s,h/2+p.target.z*s,3,0,Math.PI*2);ctx.fill();}document.querySelector('#map-coords')!.textContent='X '+Math.round(cng.position.x)+' · Z '+Math.round(cng.position.z);}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);const f=keys.has('w')||keys.has('arrowup'),r=keys.has('s')||keys.has('arrowdown'),l=keys.has('a')||keys.has('arrowleft'),rt=keys.has('d')||keys.has('arrowright');if(f)speed=Math.min(speed+10*dt,34);else if(r)speed=Math.max(speed-14*dt,-8);else speed*=Math.pow(.994,dt*60);if(keys.has(' '))speed*=Math.pow(.72,dt*60);if(Math.abs(speed)>.2)heading+=((l?1:0)-(rt?1:0))*Math.sign(speed)*1.45*dt*Math.min(1,Math.abs(speed)/4);cng.rotation.y=heading;const ox=cng.position.x,oz=cng.position.z;cng.position.x-=Math.sin(heading)*speed*dt;cng.position.z-=Math.cos(heading)*speed*dt;cng.position.x=THREE.MathUtils.clamp(cng.position.x,-WORLD/2+12,WORLD/2-12);cng.position.z=THREE.MathUtils.clamp(cng.position.z,-WORLD/2+12,WORLD/2-12);for(const b of buildingBounds)if(cng.position.x>b.minX-1&&cng.position.x<b.maxX+1&&cng.position.z>b.minZ-1&&cng.position.z<b.maxZ+1){cng.position.set(ox,0,oz);speed=0;break;}for(const car of traffic){car.mesh.position[car.axis]+=car.dir*car.speed*dt;if(Math.abs(car.mesh.position[car.axis])>490)car.dir*=-1;if(Math.abs(cng.position.x-car.mesh.position.x)<2.2&&Math.abs(cng.position.z-car.mesh.position.z)<3){cng.position.set(ox,0,oz);speed=0;}}for(const p of walkers){p.phase+=dt*.7;p.mesh.position.x=p.x+Math.sin(p.phase)*.8;p.mesh.position.z=p.z+Math.cos(p.phase)*.8;if(Math.hypot(cng.position.x-p.mesh.position.x,cng.position.z-p.mesh.position.z)<1.25){cng.position.set(ox,0,oz);speed=0;}}if(audioCtx&&engineOsc&&engineGain)updateEngine();const steer=(l?1:0)-(rt?1:0);wheels[0].rotation.y=steer*.38;wheels[1].rotation.y=steer*.38;wheels.forEach(w=>{w.children[0].rotation.x-=speed*dt*1.8;w.children[1].rotation.x-=speed*dt*1.8;});speedEl.textContent=String(Math.round(Math.abs(speed)*3.6));const target=new THREE.Vector3(cng.position.x,2.8,cng.position.z),offset=new THREE.Vector3(-Math.sin(heading)*15,9.5,Math.cos(heading)*15);camera.position.lerp(target.clone().add(offset),1-Math.pow(.001,dt));camera.lookAt(target);if(socket?.connected){sendTimer+=dt;if(sendTimer>.05){sendTimer=0;socket.emit('player-update',{x:cng.position.x,z:cng.position.z,rotation:heading});}}for(const p of remotePlayers.values()){p.mesh.position.lerp(p.target,Math.min(1,dt*12));p.mesh.rotation.y=THREE.MathUtils.lerp(p.mesh.rotation.y,p.rotation,Math.min(1,dt*12));}drawMinimap();renderer.render(scene,camera);}
animate();addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
