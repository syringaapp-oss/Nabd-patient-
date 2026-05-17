'use client';
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { WS_URL, getToken } from './api';

export function useSocket(): Socket | null {
  const [socket, setSocket] = useState<Socket | null>(null);
  const ref = useRef<Socket | null>(null);
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const s = io(WS_URL, { auth: { token }, transports: ['websocket', 'polling'] });
    ref.current = s;
    setSocket(s);
    return () => { s.disconnect(); };
  }, []);
  return socket;
}
