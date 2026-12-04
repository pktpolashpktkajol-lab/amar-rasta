import { createServer } from 'node:http';
import { Server } from 'socket.io';

const PORT = Number(process.env.PORT || 3001);
const ORIGIN = (process.env.CLIENT_ORIGIN || '*').split(',').map(s => s.trim());
const httpServer = createServer((req,res)=>{
  if(req.url==='/health'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:true,service:'amar-rasta-realtime'}));return;}
  res.writeHead(200,{'content-type':'text/plain'});res.end('AMAR RASTA realtime server');
});
const io = new Server(httpServer,{cors:{origin:ORIGIN.includes('*')?'*':ORIGIN,methods:['GET','POST']},maxHttpBufferSize:1e5});
const rooms = new Map();
io.on('connection',socket=>{
  let roomName='bangladesh-free-drive';
  socket.on('join-room',name=>{
    roomName=String(name||'bangladesh-free-drive').slice(0,48);
    let room=rooms.get(roomName);if(!room){room=new Map();rooms.set(roomName,room);}
    if(room.size>=10){socket.emit('room-full');return;}
    socket.join(roomName);room.set(socket.id,{id:socket.id,x:0,z:0,rotation:0});
    io.to(roomName).emit('room-state',[...room.values()]);
  });
  socket.on('player-update',data=>{
    const room=rooms.get(roomName);if(!room||!room.has(socket.id)||!data)return;
    const safe={x:Number(data.x),z:Number(data.z),rotation:Number(data.rotation)};
    if(!Object.values(safe).every(Number.isFinite))return;
    room.set(socket.id,{id:socket.id,x:Math.max(-240,Math.min(240,safe.x)),z:Math.max(-240,Math.min(240,safe.z)),rotation:safe.rotation});
    socket.to(roomName).emit('room-state',[...room.values()]);
  });
  socket.on('disconnect',()=>{
    const room=rooms.get(roomName);if(room){room.delete(socket.id);io.to(roomName).emit('room-state',[...room.values()]);if(!room.size)rooms.delete(roomName);}
  });
});
httpServer.listen(PORT,'0.0.0.0',()=>console.log('AMAR RASTA server listening on '+PORT));
