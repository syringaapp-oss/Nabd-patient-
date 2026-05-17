/**
 * WebSocket realtime client. Connects to NestJS Socket.IO gateway.
 * In dev: localhost:8002 ; in deployed preview, the FastAPI proxy doesn't forward WS,
 * but Socket.IO falls back to long-polling transport which works through the proxy.
 */
import { io, Socket } from 'socket.io-client';
import { useEffect, useRef } from 'react';
import { getToken } from './client';

const BASE = (process.env.EXPO_PUBLIC_BACKEND_URL || 'https://flutter-pharmacy.preview.emergentagent.com').replace(/\/$/, '');
let socket: Socket | null = null;

export async function getSocket(): Promise<Socket> {
  if (socket && socket.connected) return socket;
  const token = await getToken();
  socket = io(BASE, {
    transports: ['polling'],
    auth: token ? { token } : undefined,
    query: token ? { token } : undefined,
    path: '/socket.io',
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1500,
  });
  return socket;
}

export function disconnectSocket() {
  try { socket?.disconnect(); } catch {}
  socket = null;
}

export function useRealtime(events: Record<string, (payload: any) => void>, deps: any[] = []) {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    let s: Socket | null = null;
    (async () => {
      s = await getSocket();
      for (const [e, fn] of Object.entries(events)) {
        s.on(e, (data: any) => { if (mounted.current) fn(data); });
      }
    })();
    return () => {
      mounted.current = false;
      if (s) for (const e of Object.keys(events)) s.off(e);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
