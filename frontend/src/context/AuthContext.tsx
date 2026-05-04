import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Socket } from 'socket.io-client';
import api from '@/lib/api';
import { createSocket } from '@/lib/socket';
import type { User } from '@/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  socket: Socket | null;
  connected: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]           = useState<User | null>(null);
  const [loading, setLoading]     = useState(true);
  const [socket, setSocket]       = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const socketRef                 = useRef<Socket | null>(null);

  function openSocket(token: string) {
    socketRef.current?.disconnect();
    const s = createSocket(token);
    socketRef.current = s;
    s.on('connect',    () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    setSocket(s);
  }

  function closeSocket() {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setSocket(null);
    setConnected(false);
  }

  const logout = useCallback(() => {
    sessionStorage.removeItem('token');
    closeSocket();
    setUser(null);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const token = sessionStorage.getItem('token');
    if (!token) { setLoading(false); return; }
    api.get<User>('/auth/me')
      .then(r => { setUser(r.data); openSocket(token); })
      .catch(() => { sessionStorage.removeItem('token'); })
      .finally(() => setLoading(false));
    return () => { socketRef.current?.disconnect(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
    sessionStorage.setItem('token', data.token);
    setUser(data.user);
    openSocket(data.token);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AuthContext.Provider value={{ user, loading, socket, connected, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
