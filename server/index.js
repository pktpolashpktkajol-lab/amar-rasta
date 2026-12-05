import { createServer } from 'node:http';
import { Server } from 'socket.io';

const PORT = Number(process.env.PORT || 3001);
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'https://amar-rasta.netlify.app').split(',').map(s => s.trim());
const rooms = new Map();

const httpServer = createServer((req,res)=>{
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  if(pathname === '/health'){
    res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
    res.end(JSON.stringify({ok:true,service:'amar-rasta-realtime',rooms:rooms.size}));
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
