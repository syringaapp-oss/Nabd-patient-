/**
 * useSocket — singleton Socket.IO client wired to the backend WebSocket gateway.
 * Auto-connects when the user is authenticated, auto-disconnects on logout.
 * Exposes a typed event subscription API.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useApp } from '@/src/contexts/AppContext';

// Resolve base URL from env (fallback to same origin)
const BASE = (process.env.EXPO_PUBLIC_BACKEND_URL || '').replace(/\/$/, '');

let _socket: Socket | null = null;
const _listeners: Map<string, Set<(payload: any) => void>> = new Map();

function ensureSocket(token: string | null): Socket | null {
  if (!token) {
    if (_socket) { _socket.disconnect(); _socket = null; }
    return null;
  }
  if (_socket && _socket.connected) return _socket;
  if (_socket) { _socket.disconnect(); _socket = null; }
  const url = BASE || (typeof window !== 'undefined' ? window.location.origin : '');
  _socket = io(url, {
    transports: ['websocket', 'polling'],
    auth: { token },
    reconnection: true,
    reconnectionDelay: 1500,
  });
  _socket.on('connect', () => { /* connected */ });
  _socket.on('disconnect', () => { /* disconnected */ });
  // Bridge to local listeners
  ['appointment_event', 'order_event', 'notification', 'prescription_event', 'delivery_event', 'medication_event', 'medicine_event', 'chat_event', 'request_event', 'emergency_event'].forEach((ev) => {
    _socket!.on(ev, (payload: any) => {
      _listeners.get(ev)?.forEach((cb) => { try { cb(payload); } catch {} });
    });
  });
  return _socket;
}

export function useSocket() {
  const { token } = useApp();
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const s = ensureSocket(token);
    if (!s) { setConnected(false); return; }
    const onC = () => setConnected(true);
    const onD = () => setConnected(false);
    s.on('connect', onC); s.on('disconnect', onD);
    setConnected(s.connected);
    return () => { s.off('connect', onC); s.off('disconnect', onD); };
  }, [token]);
  return { connected, socket: _socket };
}

/** Subscribe to a server event. Returns unsubscribe fn. */
export function onSocket(event: string, cb: (payload: any) => void): () => void {
  if (!_listeners.has(event)) _listeners.set(event, new Set());
  _listeners.get(event)!.add(cb);
  return () => _listeners.get(event)?.delete(cb);
}

/** React hook variant */
export function useSocketEvent(event: string, cb: (payload: any) => void) {
  const cbRef = useRef(cb); cbRef.current = cb;
  useEffect(() => onSocket(event, (p) => cbRef.current(p)), [event]);
}
