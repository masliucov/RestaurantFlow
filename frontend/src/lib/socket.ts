import { io, Socket } from 'socket.io-client';

export function createSocket(token: string): Socket {
  const socket = io('/', {
    auth: { token },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1500,
  });

  socket.on('connect',       () => console.log('[Socket] connected', socket.id));
  socket.on('connect_error', (e) => console.error('[Socket] error:', e.message));
  socket.on('disconnect',    (r) => console.log('[Socket] disconnected:', r));

  return socket;
}
