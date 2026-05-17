'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSocket } from '@/lib/socket';

const STATES = ['CREATED', 'VALIDATED', 'PHARMACY_RECEIVED', 'ACCEPTED', 'REJECTED', 'PREPARING', 'READY_FOR_DISPATCH', 'ASSIGNED_TO_DELIVERY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'ESCALATED_TO_ADMIN'];

export default function Orders() {
  const [orders, setOrders] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [sel, setSel] = useState<any>(null);
  const socket = useSocket();

  const load = async () => {
    const q: any = {};
    if (filter) q.state = filter;
    if (search) q.search = search;
    const qs = new URLSearchParams(q).toString();
    setOrders(await api.get(`/orders${qs ? '?' + qs : ''}`));
  };
  useEffect(() => { load(); }, [filter]);
  useEffect(() => { if (!socket) return; const f = () => load(); socket.on('order_event', f); return () => { socket.off('order_event', f); }; }, [socket]);

  const transition = async (id: string, to: string) => {
    await api.post(`/orders/${id}/admin/transition`, { to });
    load();
    if (sel?.id === id) setSel({ ...sel, state: to });
  };

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 6 }}>إدارة الطلبات</h1>
      <p style={{ color: '#64748B', marginBottom: 20, fontSize: 13 }}>تحديث لحظي عبر WebSocket • تحكم كامل في State Machine</p>
      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <input className="input" placeholder="بحث..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} style={{ flex: 1 }} />
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 200 }}>
          <option value="">كل الحالات</option>
          {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="glass" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="table">
          <thead><tr><th>#</th><th>العميل</th><th>عناصر</th><th>الحالة</th><th>المجموع</th><th>إجراء</th></tr></thead>
          <tbody>
            {orders.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 50, color: '#475569' }}>لا توجد طلبات</td></tr>}
            {orders.map((o) => (
              <tr key={o.id} onClick={() => setSel(o)}>
                <td style={{ fontFamily: 'monospace' }}>{o.id.substring(0, 8)}</td>
                <td>{o.patient_phone}</td>
                <td>{o.items?.length}</td>
                <td><span className="pill" style={{ background: stateBg(o.state), color: stateColor(o.state) }}>{o.state}</span></td>
                <td style={{ fontWeight: 700, color: '#AAF0D1' }}>{o.total} ر.س</td>
                <td><button className="btn btn-ghost" style={{ padding: '4px 10px' }}>عرض</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sel && (
        <div onClick={() => setSel(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} className="glass" style={{ width: '100%', maxWidth: 720, maxHeight: '90vh', overflow: 'auto', padding: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 22, fontWeight: 900 }}>طلب #{sel.id.substring(0, 8)}</h2>
              <span className="pill" style={{ background: stateBg(sel.state), color: stateColor(sel.state), fontSize: 13 }}>{sel.state}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
              <Info label="العميل" value={sel.patient_phone} />
              <Info label="المجموع" value={`${sel.total} ر.س`} />
              <Info label="التاريخ" value={new Date(sel.createdAt).toLocaleString('ar-SA')} />
              <Info label="توصيل" value={`${sel.delivery_fee} ر.س`} />
            </div>
            <h3 style={{ fontSize: 14, fontWeight: 800, color: '#AAF0D1', marginBottom: 10 }}>العناصر</h3>
            <div style={{ display: 'grid', gap: 6, marginBottom: 20 }}>
              {sel.items?.map((it: any, i: number) => (
                <div key={i} style={{ padding: 10, borderRadius: 10, background: 'rgba(15,23,42,0.5)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{it.name_ar} × {it.qty} {it.is_manual_entry && <span className="pill" style={{ background: '#F59E0B30', color: '#F59E0B', marginInlineStart: 6 }}>يدوي</span>}</span>
                  <span style={{ fontWeight: 700 }}>{it.price * it.qty} ر.س</span>
                </div>
              ))}
            </div>
            <h3 style={{ fontSize: 14, fontWeight: 800, color: '#AAF0D1', marginBottom: 10 }}>تاريخ الحالات (State Machine)</h3>
            <div style={{ display: 'grid', gap: 4, marginBottom: 20, maxHeight: 200, overflowY: 'auto' }}>
              {sel.state_history?.map((h: any, i: number) => (
                <div key={i} style={{ fontSize: 11, padding: 8, background: 'rgba(15,23,42,0.5)', borderRadius: 8, color: '#94A3B8' }}>
                  {h.from || '∅'} → <span style={{ color: '#22D3EE', fontWeight: 700 }}>{h.to}</span> • {h.by_role} • {new Date(h.at).toLocaleString('ar-SA')}
                </div>
              ))}
            </div>
            <h3 style={{ fontSize: 14, fontWeight: 800, color: '#AAF0D1', marginBottom: 10 }}>تغيير الحالة (تجاوز Admin)</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {STATES.map((s) => (
                <button key={s} onClick={() => transition(sel.id, s)} className={`btn ${sel.state === s ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '6px 10px', fontSize: 11 }}>{s}</button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Info({ label, value }: any) {
  return <div><div style={{ fontSize: 11, color: '#64748B' }}>{label}</div><div style={{ fontSize: 14, fontWeight: 700 }}>{value}</div></div>;
}
function stateBg(s: string) { return { DELIVERED: 'rgba(34,197,94,0.15)', CANCELLED: 'rgba(231,76,60,0.15)', REJECTED: 'rgba(231,76,60,0.15)', ESCALATED_TO_ADMIN: 'rgba(245,158,11,0.15)', PREPARING: 'rgba(167,139,250,0.15)', OUT_FOR_DELIVERY: 'rgba(34,211,238,0.15)' }[s] || 'rgba(34,211,238,0.1)'; }
function stateColor(s: string) { return { DELIVERED: '#22C55E', CANCELLED: '#E74C3C', REJECTED: '#E74C3C', ESCALATED_TO_ADMIN: '#F59E0B', PREPARING: '#A78BFA', OUT_FOR_DELIVERY: '#22D3EE' }[s] || '#22D3EE'; }
