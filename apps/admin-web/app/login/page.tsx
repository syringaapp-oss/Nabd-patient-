'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setToken, getToken } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('+966500000000');
  const [password, setPassword] = useState('Admin@123');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (getToken()) router.replace('/dashboard');
  }, []);

  const submit = async (e: any) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await api.post('/auth/login', { phone, password });
      if (r.user.role !== 'admin') throw new Error('لا تملك صلاحية إدارة');
      setToken(r.token);
      router.push('/dashboard');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'radial-gradient(circle at 30% 20%, rgba(170,240,209,0.15), transparent 50%), radial-gradient(circle at 70% 80%, rgba(34,211,238,0.1), transparent 50%), #0F172A' }}>
      <div className="glass" style={{ padding: 40, width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ width: 72, height: 72, margin: '0 auto', background: 'linear-gradient(135deg, #AAF0D1, #22D3EE)', borderRadius: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, fontWeight: 900, color: '#0F172A' }}>💚</div>
          <h1 style={{ fontSize: 24, fontWeight: 900, marginTop: 16, color: '#AAF0D1' }}>نبض | Command Center</h1>
          <p style={{ color: '#64748B', fontSize: 13, marginTop: 4 }}>لوحة تحكم الإدارة</p>
        </div>
        <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
          <div>
            <label style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6, display: 'block' }}>رقم الهاتف</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" />
          </div>
          <div>
            <label style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6, display: 'block' }}>كلمة المرور</label>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {err && <div style={{ color: '#E74C3C', fontSize: 12, padding: 10, background: 'rgba(231,76,60,0.1)', borderRadius: 10 }}>{err}</div>}
          <button className="btn btn-primary" disabled={busy} style={{ padding: 14, marginTop: 8 }}>{busy ? 'جاري...' : 'دخول'}</button>
          <p style={{ fontSize: 11, color: '#475569', textAlign: 'center', marginTop: 8 }}>NestJS Backend • Port 8002</p>
        </form>
      </div>
    </div>
  );
}
