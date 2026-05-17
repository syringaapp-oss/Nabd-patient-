'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function Users() {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');

  const load = async () => {
    const q: any = {};
    if (search) q.search = search;
    if (role) q.role = role;
    setUsers(await api.get(`/users${Object.keys(q).length ? '?' + new URLSearchParams(q) : ''}`));
  };
  useEffect(() => { load(); }, [role]);

  const toggle = async (id: string) => { await api.post(`/users/${id}/toggle`); load(); };
  const remove = async (id: string) => { if (confirm('حذف نهائي؟')) { await api.del(`/users/${id}`); load(); } };

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 20 }}>إدارة المستخدمين</h1>
      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <input className="input" placeholder="بحث..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} style={{ flex: 1 }} />
        <select className="input" value={role} onChange={(e) => setRole(e.target.value)} style={{ width: 200 }}>
          <option value="">كل الأدوار</option>
          <option value="patient">مرضى</option>
          <option value="doctor">أطباء</option>
          <option value="pharmacy">صيدليات</option>
          <option value="admin">أدمن</option>
        </select>
      </div>
      <div className="glass">
        <table className="table">
          <thead><tr><th>الاسم</th><th>الهاتف</th><th>الدور</th><th>حالة</th><th>إجراء</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td>{u.phone}</td>
                <td><span className="pill" style={{ background: 'rgba(34,211,238,0.15)', color: '#22D3EE' }}>{u.role}</span></td>
                <td><span className="pill" style={{ background: u.active === false ? 'rgba(231,76,60,0.15)' : 'rgba(34,197,94,0.15)', color: u.active === false ? '#E74C3C' : '#22C55E' }}>{u.active === false ? 'معطل' : 'نشط'}</span></td>
                <td>
                  {u.role !== 'admin' && <>
                    <button onClick={() => toggle(u.id)} className="btn btn-ghost" style={{ padding: '4px 10px', marginInlineEnd: 6 }}>{u.active === false ? 'تفعيل' : 'تعطيل'}</button>
                    <button onClick={() => remove(u.id)} className="btn btn-danger" style={{ padding: '4px 10px' }}>حذف</button>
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
