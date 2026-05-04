import { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';

export function useSocketEvent<T>(event: string, handler: (data: T) => void): void {
  const { socket } = useAuth();

  useEffect(() => {
    if (!socket) return;
    socket.on(event, handler);
    return () => { socket.off(event, handler); };
  }, [socket, event, handler]);
}
