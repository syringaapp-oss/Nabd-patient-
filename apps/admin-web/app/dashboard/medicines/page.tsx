'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function Medicines() {
  const [items, setItems] = useState<any[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [tab, setTab] = useState<'pending' | 'all'>('pending');

  const load = async () => {
    setItems(await api.get('/medicines'));
    setPending(await api.get('/medicines/admin/pending-review'));
  };
  useEffect(() => { load(); }, []);

  const approve = async (id: string) => { await api.post(`/medicines/${id}/approve`); load(); };
  const reject = async (id: string) => { const reason = prompt('سبب الرفض؟') || ''; await api.post(`/medicines/${id}/reject`, { reason }); load(); };

  const list = tab === 'pending' ? pending : items;
  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 6 }}>💊 قاعدة بيانات الأدوية</h1>
      <p style={{ color: '#64748B', marginBottom: 20, fontSize: 13 }}>إضافات تلقائية من المرضى/الأطباء/الصيدليات - المراجعة تتم بعد إتاحة التشغيل</p>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button onClick={() => setTab('pending')} className={`btn ${tab === 'pending' ? 'btn-primary' : 'btn-ghost'}`}>للمراجعة ({pending.length})</button>
        <button onClick={() => setTab('all')} className={`btn ${tab === 'all' ? 'btn-primary' : 'btn-ghost'}`}>الكل ({items.length})</button>
      </div>
      <div className="glass">
        <table className="table">
          <thead><tr><th>الاسم عربي</th><th>المادة الفعالة</th><th>المصدر</th><th>تم التوثيق</th><th>إجراء</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40, color: '#475569' }}>لا توجد عناصر</td></tr>}
            {list.map((m) => (
              <tr key={m.id}>
                <td>{m.name_ar}</td>
                <td style={{ color: '#22D3EE' }}>{m.active_ingredient || '-'}</td>
                <td><span className="pill" style={{ background: m.source === 'master' ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)', color: m.source === 'master' ? '#22C55E' : '#F59E0B' }}>{m.source}</span></td>
                <td>{m.verified ? '✅' : '⏳'}</td>
                <td>
                  {!m.verified && <>
                    <button onClick={() => approve(m.id)} className="btn btn-primary" style={{ padding: '4px 10px', marginInlineEnd: 6 }}>اعتماد</button>
                    <button onClick={() => reject(m.id)} className="btn btn-danger" style={{ padding: '4px 10px' }}>رفض</button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
