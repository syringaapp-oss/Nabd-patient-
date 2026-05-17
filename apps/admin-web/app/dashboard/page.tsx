'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSocket } from '@/lib/socket';
import { ShoppingBag, Stethoscope, Users, AlertTriangle, Pill, Activity } from 'lucide-react';

export default function Dashboard() {
  const [stats, setStats] = useState<any>({ orders: 0, users: 0, doctors: 0, emergencies: 0, pendingMedicines: 0 });
  const [recent, setRecent] = useState<any[]>([]);
  const socket = useSocket();

  const load = async () => {
    try {
      const [orders, users, em, peds] = await Promise.all([
        api.get('/orders').catch(() => []),
        api.get('/users').catch(() => []),
        api.get('/emergency/active').catch(() => []),
        api.get('/medicines/admin/pending-review').catch(() => []),
      ]);
      setStats({ orders: orders.length, users: users.length, doctors: users.filter((u: any) => u.role === 'doctor').length, emergencies: em.length, pendingMedicines: peds.length, revenue: orders.reduce((s: number, o: any) => s + (o.total || 0), 0) });
      setRecent(orders.slice(0, 8));
    } catch (e) { console.error(e); }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!socket) return;
    const onEv = () => load();
    socket.on('order_event', onEv);
    socket.on('emergency_event', onEv);
    socket.on('medicine_event', onEv);
    return () => { socket.off('order_event', onEv); socket.off('emergency_event', onEv); socket.off('medicine_event', onEv); };
  }, [socket]);

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 6 }}>لوحة حية 🎛️</h1>
      <p style={{ color: '#64748B', marginBottom: 24, fontSize: 13 }}>تحديث فوري عبر WebSocket</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 32 }}>
        <Stat icon={ShoppingBag} label="طلبات" value={stats.orders} color="#22D3EE" />
        <Stat icon={Users} label="مستخدمون" value={stats.users} color="#AAF0D1" />
        <Stat icon={Stethoscope} label="أطباء" value={stats.doctors} color="#A78BFA" />
        <Stat icon={AlertTriangle} label="طوارئ نشطة" value={stats.emergencies} color="#E74C3C" />
        <Stat icon={Pill} label="أدوية للمراجعة" value={stats.pendingMedicines} color="#F59E0B" />
        <Stat icon={Activity} label="إجمالي الإيرادات" value={`${stats.revenue || 0} ر.س`} color="#22C55E" />
      </div>
      <div className="glass" style={{ padding: 24 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 16 }}>أحدث الطلبات</h2>
        <table className="table">
          <thead><tr><th>الرقم</th><th>الحالة</th><th>المجموع</th><th>العميل</th><th>الوقت</th></tr></thead>
          <tbody>
            {recent.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', padding: 30, color: '#475569' }}>لا توجد طلبات حتى الآن</td></tr>}
            {recent.map((o) => (
              <tr key={o.id}>
                <td style={{ fontFamily: 'monospace' }}>{o.id?.substring(0, 8)}</td>
                <td><span className="pill" style={{ background: 'rgba(34,211,238,0.15)', color: '#22D3EE' }}>{o.state}</span></td>
                <td style={{ fontWeight: 700, color: '#AAF0D1' }}>{o.total} ر.س</td>
                <td style={{ color: '#94A3B8' }}>{o.patient_phone}</td>
                <td style={{ color: '#64748B', fontSize: 11 }}>{new Date(o.createdAt).toLocaleString('ar-SA')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, color }: any) {
  return (
    <div className="stat" style={{ borderColor: color + '40' }}>
      <Icon size={20} color={color} />
      <h3 style={{ color }}>{value}</h3>
      <p>{label}</p>
    </div>
  );
}
