import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { JwtPayload } from '../types';

let io: Server;

export function initSocket(server: Server): void {
  io = server;

  io.use((socket, next) => {
    const token = socket.handshake.auth.token as string | undefined;
    if (!token) { next(new Error('Authentication required')); return; }
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;
      (socket as Socket & { user: JwtPayload }).user = payload;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = (socket as Socket & { user: JwtPayload }).user;
    console.log(`[Socket] ${user.name} [${user.permissions.join(', ')}] connected`);

    user.permissions.forEach(p => socket.join(`perm:${p}`));

    socket.on('disconnect', () => {
      console.log(`[Socket] ${user.name} disconnected`);
    });
  });
}

export function getIO(): Server {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}
