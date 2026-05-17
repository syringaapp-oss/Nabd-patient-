'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSocket } from '@/lib/socket';

export default function NotifsAdmin() {
  const [items, setItems] = useState<any[]>([]);
  const socket = useSocket();
  const [form, setForm] = useState({ role: 'all', title_key: '', body_key: '', type: 'info' });

  const load = async () => setItems(await api.get('/notifications'));
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!socket) return; const f = () => load(); socket.on('notification', f); return () => { socket.off('notification', f); }; }, [socket]);

  const send = async () => {
    if (!form.title_key || !form.body_key) return alert('المفتاحين مطلوبان');
    await api.post('/notifications/admin/send', form);
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 20 }}>🔔 الإشعارات</h1>
      <div className="glass" style={{ padding: 20, marginBottom: 24 }}>
        <h3 style={{ fontWeight: 800, marginBottom: 12 }}>إرسال إشعار (i18n key)</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="all">للجميع</option>
            <option value="patient">المرضى</option>
            <option value="doctor">الأطباء</option>
            <option value="pharmacy">الصيدليات</option>
          </select>
          <input className="input" placeholder="title_key" value={form.title_key} onChange={(e) => setForm({ ...form, title_key: e.target.value })} />
          <input className="input" placeholder="body_key" value={form.body_key} onChange={(e) => setForm({ ...form, body_key: e.target.value })} />
          <button onClick={send} className="btn btn-primary">إرسال</button>
        </div>
      </div>
      <div className="glass">
        <table className="table">
          <thead><tr><th>العنوان (key)</th><th>النوع</th><th>الأولوية</th><th>المستهدف</th><th>الوقت</th></tr></thead>
          <tbody>
            {items.map((n) => (
              <tr key={n.id}>
                <td style={{ fontFamily: 'monospace', color: '#22D3EE' }}>{n.title_key}</td>
                <td>{n.type}</td>
                <td><span className="pill" style={{ background: n.priority === 'critical' ? '#E74C3C30' : '#22D3EE30', color: n.priority === 'critical' ? '#E74C3C' : '#22D3EE' }}>{n.priority}</span></td>
                <td>{n.user_id?.substring(0, 8) || n.role}</td>
                <td style={{ fontSize: 10, color: '#64748B' }}>{new Date(n.createdAt).toLocaleString('ar-SA')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
