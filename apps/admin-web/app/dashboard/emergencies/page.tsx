'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSocket } from '@/lib/socket';

export default function Emergencies() {
  const [items, setItems] = useState<any[]>([]);
  const socket = useSocket();
  const load = async () => setItems(await api.get('/emergency/active'));
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!socket) return; const f = () => load(); socket.on('emergency_event', f); return () => { socket.off('emergency_event', f); }; }, [socket]);

  const resolve = async (id: string) => { await api.post(`/emergency/${id}/resolve`, { notes: 'resolved by admin' }); load(); };

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 6, color: '#E74C3C' }}>🚨 مركز الطوارئ</h1>
      <p style={{ color: '#64748B', marginBottom: 24, fontSize: 13 }}>{items.length} طوارئ نشطة • تحديث فوري</p>
      <div style={{ display: 'grid', gap: 12 }}>
        {items.length === 0 && <div className="glass" style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>✅ لا توجد حالات طوارئ نشطة</div>}
        {items.map((e) => (
          <div key={e.id} className="glass" style={{ padding: 20, borderColor: 'rgba(231,76,60,0.4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800 }}>{e.patient_name || e.patient_phone}</h3>
              <span className="pill" style={{ background: 'rgba(231,76,60,0.15)', color: '#E74C3C' }}>{e.state}</span>
            </div>
            <p style={{ fontSize: 13, color: '#94A3B8', marginBottom: 8 }}>الأعراض: {e.symptoms}</p>
            <p style={{ fontSize: 11, color: '#64748B' }}>الموقع: {e.location?.lat?.toFixed(4)}, {e.location?.lng?.toFixed(4)}</p>
            <p style={{ fontSize: 10, color: '#475569', marginTop: 6 }}>تم الإبلاغ: {new Date(e.createdAt).toLocaleString('ar-SA')}</p>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button onClick={() => resolve(e.id)} className="btn btn-primary" style={{ padding: '8px 14px' }}>حل الحالة</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
