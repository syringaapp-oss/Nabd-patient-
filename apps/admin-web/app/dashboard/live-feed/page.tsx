'use client';
import { useEffect, useState } from 'react';
import { useSocket } from '@/lib/socket';

export default function LiveFeed() {
  const [events, setEvents] = useState<any[]>([]);
  const socket = useSocket();
  useEffect(() => {
    if (!socket) return;
    const handler = (kind: string) => (data: any) => setEvents((p) => [{ kind, data, at: new Date() }, ...p].slice(0, 100));
    socket.on('order_event', handler('order'));
    socket.on('prescription_event', handler('prescription'));
    socket.on('emergency_event', handler('emergency'));
    socket.on('delivery_event', handler('delivery'));
    socket.on('notification', handler('notification'));
    socket.on('medicine_event', handler('medicine'));
    return () => {
      ['order_event','prescription_event','emergency_event','delivery_event','notification','medicine_event'].forEach((e) => socket.off(e));
    };
  }, [socket]);

  const color = (k: string) => ({ order: '#22D3EE', emergency: '#E74C3C', prescription: '#A78BFA', delivery: '#F59E0B', notification: '#AAF0D1', medicine: '#22C55E' }[k] || '#94A3B8');

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 6 }}>📺 الحدث المباشر</h1>
      <p style={{ color: '#64748B', marginBottom: 20, fontSize: 13 }}>أحداث WebSocket فورية من NestJS Event Bus</p>
      <div className="glass" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: 16, borderBottom: '1px solid rgba(148,163,184,0.1)', display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ color: '#94A3B8', fontSize: 12 }}>{events.length} حدث في الذاكرة</span>
          <button onClick={() => setEvents([])} className="btn btn-ghost" style={{ padding: '4px 12px', fontSize: 11 }}>مسح</button>
        </div>
        <div style={{ maxHeight: 'calc(100vh - 300px)', overflow: 'auto', padding: 16 }}>
          {events.length === 0 && <div style={{ padding: 40, textAlign: 'center', color: '#475569' }}>في انتظار الأحداث...</div>}
          {events.map((e, i) => (
            <div key={i} style={{ padding: 12, marginBottom: 8, background: 'rgba(15,23,42,0.5)', borderRadius: 10, borderRight: `3px solid ${color(e.kind)}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span className="pill" style={{ background: color(e.kind) + '20', color: color(e.kind) }}>{e.kind.toUpperCase()}</span>
                <span style={{ fontSize: 10, color: '#64748B' }}>{e.at.toLocaleTimeString('ar-SA')}</span>
              </div>
              <pre style={{ fontSize: 11, color: '#94A3B8', whiteSpace: 'pre-wrap', wordBreak: 'break-all', marginTop: 4 }}>{JSON.stringify(e.data, null, 2)}</pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
