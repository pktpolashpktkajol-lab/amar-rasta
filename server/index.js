import { createServer } from 'node:http';
import { Server } from 'socket.io';

const PORT = Number(process.env.PORT || 3001);
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'https://amar-rasta.netlify.app').split(',').map(s => s.trim());
const rooms = new Map();
let mapCache = null;
let mapCacheAt = 0;

const httpServer = createServer(async (req,res)=>{
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  if(pathname === '/health'){
    res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
    res.end(JSON.stringify({ok:true,service:'amar-rasta-realtime',rooms:rooms.size}));
    return;
  }
  if(pathname === '/map-data'){
    res.setHeader('access-control-allow-origin', allowedOrigins.includes('*') ? '*' : allowedOrigins[0]);
    res.setHeader('access-control-allow-methods','GET, OPTIONS');
    res.setHeader('access-control-allow-headers','Content-Type');
    res.setHeader('cache-control','no-store');
    if(req.method === 'OPTIONS'){res.writeHead(204);res.end();return;}
    if(req.method !== 'GET'){res.writeHead(405,{'content-type':'application/json'});res.end(JSON.stringify({error:'Method not allowed'}));return;}
    if(mapCache && Date.now()-mapCacheAt < 6*60*60*1000){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(mapCache));return;}
    const lat=23.699325, lon=90.494060, latM=111320, lonM=111320*Math.cos(lat*Math.PI/180), half=250;
    const s=lat-half/latM, n=lat+half/latM, w=lon-half/lonM, e=lon+half/lonM;
    const query='[out:json][timeout:45];(way["highway"]('+s+','+w+','+n+','+e+');way["building"]('+s+','+w+','+n+','+e+'););out geom;';
    let lastError='No Overpass provider returned valid JSON';
    const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
    for(const endpoint of endpoints){
      let timer;
      try{
        const controller=new AbortController();
        timer=setTimeout(()=>controller.abort(),55000);
        const upstream=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded;charset=UTF-8','accept':'application/json','user-agent':'AMAR-RASTA/0.4 (OpenStreetMap data client)'},body:'data='+encodeURIComponent(query),signal:controller.signal});
        const body=await upstream.text();
        clearTimeout(timer);
        if(!upstream.ok){lastError=endpoint+' returned HTTP '+upstream.status+' '+body.slice(0,180);continue;}
        let data;
        try{data=JSON.parse(body);}catch{lastError=endpoint+' returned non-JSON: '+body.slice(0,180).replace(/\s+/g,' ');continue;}
        if(!Array.isArray(data.elements)){lastError=endpoint+' returned an invalid OSM response';continue;}
        mapCache=data;mapCacheAt=Date.now();
        res.writeHead(200,{'content-type':'application/json','cache-control':'public, max-age=3600'});res.end(JSON.stringify(data));return;
      }catch(error){if(timer)clearTimeout(timer);lastError=String(error?.message||error);}
    }
    // Fallback: the official OSM map API returns XML by design. Convert its nodes/ways
    // into the same geometry shape consumed by the Three.js client.
    try{
      const mapUrl='https://api.openstreetmap.org/api/0.6/map?bbox='+[w,s,e,n].join(',');
      const fallback=await fetch(mapUrl,{headers:{'accept':'application/xml','user-agent':'AMAR-RASTA/0.4 (OpenStreetMap data client)'} ,signal:AbortSignal.timeout(30000)});
      const xml=await fallback.text();
      if(fallback.ok && /<\\s*osm[\\s>]/i.test(xml)){
        const nodes=new Map();
        for(const m of xml.matchAll(/<node\\b([^>]*)\\/?>/g)){
          const a=m[1],id=a.match(/\\bid="(\\d+)"/),lat=a.match(/\\blat="([^"]+)"/),lon=a.match(/\\blon="([^"]+)"/);
          if(id&&lat&&lon)nodes.set(id[1],{lat:Number(lat[1]),lon:Number(lon[1])});
        }
        const elements=[];
        for(const m of xml.matchAll(/<way\\b([^>]*)>([\\s\\S]*?)<\\/way>/g)){
          const id=m[1].match(/\\bid="(\\d+)"/);if(!id)continue;
          const body=m[2],tags={};
          for(const t of body.matchAll(/<tag\\b([^>]*)\\/?>/g)){
            const k=t[1].match(/\\bk="([^"]*)"/),v=t[1].match(/\\bv="([^"]*)"/);
            if(k&&v)tags[k[1]]=v[1].replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
          }
          if(!tags.highway&&!tags.building)continue;
          const geometry=[];
          for(const nd of body.matchAll(/<nd\\b[^>]*\\bref="(\\d+)"[^>]*\\/?>/g)){const p=nodes.get(nd[1]);if(p)geometry.push(p);}
          if(geometry.length>=2)elements.push({type:'way',id:Number(id[1]),tags,geometry});
        }
        if(elements.length){
          mapCache={version:0.6,generator:'OSM API XML fallback',elements};mapCacheAt=Date.now();
          res.writeHead(200,{'content-type':'application/json','cache-control':'public, max-age=3600'});res.end(JSON.stringify(mapCache));return;
        }
        lastError+='; OSM API XML contained no usable highway/building ways';
      }else{lastError+='; OSM API fallback HTTP '+fallback.status+': '+xml.slice(0,120).replace(/\\s+/g,' ');}
    }catch(error){lastError+='; OSM API fallback: '+String(error?.message||error);}
    res.writeHead(502,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({error:'OpenStreetMap data is temporarily unavailable',detail:lastError}));
    return;
  }
  res.writeHead(200,{'content-type':'text/plain'});
  res.end('AMAR RASTA realtime server');
});
const io = new Server(httpServer,{
  cors:{origin:allowedOrigins,methods:['GET','POST']},
  maxHttpBufferSize:16_384,
  pingInterval:25000,
  pingTimeout:20000,
  connectionStateRecovery:{maxDisconnectionDuration:120000,skipMiddlewares:true}
});
const MAX_PLAYERS=10, UPDATE_INTERVAL=50, WORLD_LIMIT=248;
io.on('connection',socket=>{
  let roomName=null,lastUpdate=0;
  socket.on('join-room',rawName=>{
    if(roomName)return;
    const requested=String(rawName||'bangladesh-free-drive').replace(/[^a-z0-9_-]/gi,'').slice(0,40);
    roomName=requested||'bangladesh-free-drive';
    let room=rooms.get(roomName);if(!room){room=new Map();rooms.set(roomName,room);}
    if(room.size>=MAX_PLAYERS){socket.emit('room-full');roomName=null;return;}
    socket.join(roomName);
    room.set(socket.id,{id:socket.id,x:0,z:12,rotation:0});
    io.to(roomName).emit('room-state',[...room.values()]);
  });
  socket.on('player-update',data=>{
    if(!roomName||!data||typeof data!=='object')return;
    const now=Date.now();if(now-lastUpdate<UPDATE_INTERVAL)return;lastUpdate=now;
    const x=Number(data.x),z=Number(data.z),rotation=Number(data.rotation);
    if(![x,z,rotation].every(Number.isFinite))return;
    if(Math.abs(x)>WORLD_LIMIT||Math.abs(z)>WORLD_LIMIT||Math.abs(rotation)>Math.PI*100)return;
    const room=rooms.get(roomName);if(!room||!room.has(socket.id))return;
    const prev=room.get(socket.id);
    const distance=Math.hypot(x-prev.x,z-prev.z);
    if(distance>3.5)return;
    room.set(socket.id,{id:socket.id,x,z,rotation:Math.atan2(Math.sin(rotation),Math.cos(rotation))});
    socket.to(roomName).emit('room-state',[...room.values()]);
  });
  socket.on('disconnect',()=>{
    if(!roomName)return;
    const room=rooms.get(roomName);
    if(room){room.delete(socket.id);io.to(roomName).emit('room-state',[...room.values()]);if(!room.size)rooms.delete(roomName);}
  });
});
httpServer.listen(PORT,'0.0.0.0',()=>console.log('AMAR RASTA realtime server listening on '+PORT));
