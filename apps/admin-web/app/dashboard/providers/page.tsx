'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSocket } from '@/lib/socket';
import { Stethoscope, CheckCircle, XCircle, UserPlus } from 'lucide-react';

export default function Providers() {
  const [items, setItems] = useState<any[]>([]);
  const [tab, setTab] = useState<'pending' | 'all'>('pending');
  const [showCreate, setShowCreate] = useState(false);
  const socket = useSocket();

  const load = async () => {
    const path = tab === 'pending' ? '/providers/admin/pending' : '/providers/admin/all';
    setItems(await api.get(path));
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [tab]);
  useEffect(() => { if (!socket) return; const f = () => load(); socket.on('provider.pending_review', f); return () => { socket.off('provider.pending_review', f); }; }, [socket]);

  const approve = async (id: string) => { await api.post(`/providers/${id}/approve`); load(); };
  const reject = async (id: string) => { const reason = prompt('سبب الرفض؟') || ''; await api.post(`/providers/${id}/reject`, { reason }); load(); };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 900 }}>👩‍⚕️ مقدمو الخدمة</h1>
          <p style={{ color: '#64748B', fontSize: 13, marginTop: 4 }}>تسجيل ذاتي + تسجيل بمساعدة الإدارة • جميعهم يمرون عبر المراجعة</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><UserPlus size={14} /> تسجيل بمساعدة الإدارة</button>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button onClick={() => setTab('pending')} className={`btn ${tab === 'pending' ? 'btn-primary' : 'btn-ghost'}`}>بانتظار المراجعة</button>
        <button onClick={() => setTab('all')} className={`btn ${tab === 'all' ? 'btn-primary' : 'btn-ghost'}`}>الكل</button>
      </div>
      <div className="glass">
        <table className="table">
          <thead><tr><th>الاسم</th><th>النوع</th><th>التخصص/السلسلة</th><th>المدينة</th><th>الحالة</th><th>إجراء</th></tr></thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40, color: '#475569' }}>لا توجد عناصر</td></tr>}
            {items.map((p) => (
              <tr key={p.id}>
                <td>{p.name_ar}</td>
                <td><span className="pill" style={{ background: 'rgba(34,211,238,0.15)', color: '#22D3EE' }}>{p.type}</span></td>
                <td style={{ color: '#94A3B8' }}>{p.specialty || p.pharmacy_chain || '-'}</td>
                <td>{p.city || '-'}</td>
                <td><span className="pill" style={{ background: p.status === 'active' ? 'rgba(34,197,94,0.15)' : p.status === 'pending' ? 'rgba(245,158,11,0.15)' : 'rgba(231,76,60,0.15)', color: p.status === 'active' ? '#22C55E' : p.status === 'pending' ? '#F59E0B' : '#E74C3C' }}>{p.status}</span></td>
                <td>
                  {p.status === 'pending' && <>
                    <button onClick={() => approve(p.id)} className="btn btn-primary" style={{ padding: '4px 10px', marginInlineEnd: 6 }}>اعتماد</button>
                    <button onClick={() => reject(p.id)} className="btn btn-danger" style={{ padding: '4px 10px' }}>رفض</button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && <CreateModal onClose={() => { setShowCreate(false); load(); }} />}
    </div>
  );
}

function CreateModal({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState<any>({ type: 'doctor', auto_approve: true, full_name: '', phone: '+966', name_ar: '', specialty: '', city: 'الرياض' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [success, setSuccess] = useState<any>(null);

  const create = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api.post('/providers/admin/create', f);
      setSuccess(r);
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} className="glass" style={{ width: '100%', maxWidth: 560, padding: 28 }}>
        {success ? (
          <>
            <h2 style={{ fontWeight: 900, fontSize: 22, color: '#22C55E' }}>تمّ الإنشاء ✓</h2>
            <p style={{ color: '#94A3B8', fontSize: 13, marginTop: 8 }}>بيانات الدخول:</p>
            <div style={{ marginTop: 10, padding: 14, background: 'rgba(34,197,94,0.1)', borderRadius: 10, fontFamily: 'monospace', fontSize: 12 }}>
              الهاتف: {success.user.phone}<br/>
              {success.generated_password && <>كلمة المرور: <b>{success.generated_password}</b></>}
            </div>
            <button onClick={onClose} className="btn btn-primary" style={{ marginTop: 20 }}>إغلاق</button>
          </>
        ) : (
          <>
            <h2 style={{ fontWeight: 900, fontSize: 22, marginBottom: 16 }}>تسجيل مقدّم خدمة</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
                <option value="doctor">طبيب</option>
                <option value="pharmacy">صيدلية</option>
                <option value="lab">مختبر</option>
                <option value="radiology">أشعة</option>
              </select>
              <input className="input" placeholder="الاسم الكامل" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value, name_ar: e.target.value })} />
              <input className="input" placeholder="الهاتف" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
              {f.type === 'doctor' && <input className="input" placeholder="التخصص" value={f.specialty} onChange={(e) => setF({ ...f, specialty: e.target.value })} />}
              <input className="input" placeholder="المدينة" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
              <label style={{ color: '#94A3B8', fontSize: 12, display: 'flex', gap: 6, alignItems: 'center' }}>
                <input type="checkbox" checked={f.auto_approve} onChange={(e) => setF({ ...f, auto_approve: e.target.checked })} />
                اعتماد تلقائي (تجاوز المراجعة)
              </label>
              {err && <div style={{ color: '#E74C3C', fontSize: 12 }}>{err}</div>}
              <button onClick={create} disabled={busy || !f.full_name || !f.phone} className="btn btn-primary">إنشاء</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
