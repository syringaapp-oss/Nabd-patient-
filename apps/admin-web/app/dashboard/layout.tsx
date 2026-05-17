'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { setToken, getToken, api } from '@/lib/api';
import { useSocket } from '@/lib/socket';
import { LayoutDashboard, ShoppingBag, Users, Stethoscope, AlertTriangle, Pill, Bell, Activity, LogOut, Languages, Upload } from 'lucide-react';

const NAV = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'لوحة حية' },
  { href: '/dashboard/orders', icon: ShoppingBag, label: 'الطلبات' },
  { href: '/dashboard/users', icon: Users, label: 'المستخدمون' },
  { href: '/dashboard/providers', icon: Stethoscope, label: 'مقدمو الخدمة' },
  { href: '/dashboard/medicines', icon: Pill, label: 'الأدوية' },
  { href: '/dashboard/bulk-import', icon: Upload, label: 'استيراد دفعة' },
  { href: '/dashboard/emergencies', icon: AlertTriangle, label: 'الطوارئ' },
  { href: '/dashboard/notifications', icon: Bell, label: 'الإشعارات' },
  { href: '/dashboard/live-feed', icon: Activity, label: 'الحدث المباشر' },
];

export default function DashLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<any>(null);
  const [connected, setConnected] = useState(false);
  const socket = useSocket();

  useEffect(() => {
    if (!getToken()) { router.replace('/login'); return; }
    api.get('/auth/me').then(setMe).catch(() => { setToken(null); router.replace('/login'); });
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onConn = () => setConnected(true);
    const onDis = () => setConnected(false);
    socket.on('connect', onConn); socket.on('disconnect', onDis);
    return () => { socket.off('connect', onConn); socket.off('disconnect', onDis); };
  }, [socket]);

  const logout = () => { setToken(null); router.replace('/login'); };

  if (!me) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>...</div>;

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <aside style={{ width: 240, padding: 20, borderLeft: '1px solid rgba(148,163,184,0.1)', background: 'rgba(15,23,42,0.5)' }}>
        <div style={{ marginBottom: 32, textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, margin: '0 auto', background: 'linear-gradient(135deg, #AAF0D1, #22D3EE)', borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>💚</div>
          <h2 style={{ marginTop: 8, fontSize: 16, fontWeight: 900, color: '#AAF0D1' }}>نبض Admin</h2>
          <p style={{ fontSize: 11, color: '#475569' }}>v2.0 - NestJS</p>
        </div>
        <nav style={{ display: 'grid', gap: 4 }}>
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = pathname === n.href;
            return (
              <Link key={n.href} href={n.href} style={{ padding: '10px 14px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 700, background: active ? 'rgba(34,211,238,0.15)' : 'transparent', color: active ? '#22D3EE' : '#94A3B8', transition: '0.2s' }}>
                <Icon size={16} />
                {n.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <header style={{ padding: '16px 28px', borderBottom: '1px solid rgba(148,163,184,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(15,23,42,0.3)' }}>
          <div className="row">
            <span className={`dot ${connected ? 'green' : 'red'}`} />
            <span style={{ fontSize: 12, color: '#94A3B8' }}>{connected ? 'Live - WebSocket Connected' : 'Disconnected'}</span>
          </div>
          <div className="row">
            <span style={{ fontSize: 13, color: '#94A3B8' }}>{me.full_name}</span>
            <button onClick={logout} className="btn btn-ghost" style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}><LogOut size={14} /> خروج</button>
          </div>
        </header>
        <div style={{ flex: 1, padding: 28 }}>{children}</div>
      </main>
    </div>
  );
}
