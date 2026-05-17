'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Upload, FileJson, FileSpreadsheet, CheckCircle, XCircle } from 'lucide-react';

export default function BulkImport() {
  const [mode, setMode] = useState<'csv' | 'json'>('csv');
  const [text, setText] = useState('');
  const [autoApprove, setAutoApprove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const sample = mode === 'csv'
    ? 'name_ar,name_en,active_ingredient,price,category,requires_prescription\nبنادول أطفال,Panadol Kids,Paracetamol,12,medications,false\nفولتارين أقراص,Voltaren Tabs,Diclofenac,28,medications,true'
    : JSON.stringify([{ name_ar: 'بنادول أطفال', name_en: 'Panadol Kids', active_ingredient: 'Paracetamol', price: 12, category: 'medications' }], null, 2);

  const submit = async () => {
    setBusy(true); setError(''); setResult(null);
    try {
      if (mode === 'csv') {
        const r = await api.post('/medicines/admin/import-csv', { csv: text, auto_approve: autoApprove });
        setResult(r);
      } else {
        const rows = JSON.parse(text);
        const r = await api.post('/medicines/admin/import-json', { rows, auto_approve: autoApprove });
        setResult(r);
      }
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 6 }}>📥 استيراد دفعة أدوية (CSV / JSON)</h1>
      <p style={{ color: '#64748B', marginBottom: 20, fontSize: 13 }}>جميع الإضافات تدخل إلى طابور المراجعة تلقائياً. الحقول المطلوبة: name_ar.</p>
      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <button onClick={() => setMode('csv')} className={`btn ${mode === 'csv' ? 'btn-primary' : 'btn-ghost'}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><FileSpreadsheet size={16} /> CSV</button>
        <button onClick={() => setMode('json')} className={`btn ${mode === 'json' ? 'btn-primary' : 'btn-ghost'}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><FileJson size={16} /> JSON</button>
        <button onClick={() => setText(sample)} className="btn btn-ghost">إدراج عينة</button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginInlineStart: 'auto', color: '#94A3B8', fontSize: 12 }}>
          <input type="checkbox" checked={autoApprove} onChange={(e) => setAutoApprove(e.target.checked)} />
          اعتماد تلقائي (تجاوز المراجعة)
        </label>
      </div>
      <textarea
        value={text} onChange={(e) => setText(e.target.value)}
        placeholder={sample}
        style={{ width: '100%', minHeight: 280, background: 'rgba(15,23,42,0.5)', border: '1px solid rgba(148,163,184,0.3)', borderRadius: 12, padding: 14, color: '#E2E8F0', fontFamily: 'monospace', fontSize: 12 }}
      />
      <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
        <button onClick={submit} disabled={busy || !text.trim()} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '12px 22px' }}><Upload size={16} /> {busy ? 'جاري الاستيراد...' : 'بدء الاستيراد'}</button>
      </div>
      {error && <div className="glass" style={{ padding: 14, marginTop: 16, borderColor: 'rgba(231,76,60,0.4)', color: '#E74C3C' }}><XCircle size={16} style={{ verticalAlign: 'middle' }} /> {error}</div>}
      {result && (
        <div className="glass" style={{ padding: 20, marginTop: 16, borderColor: 'rgba(34,197,94,0.4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle color="#22C55E" size={20} />
            <h3 style={{ fontWeight: 800, fontSize: 16 }}>تمّ الاستيراد بنجاح</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 14 }}>
            <Stat label="مستورد" value={result.imported} color="#22C55E" />
            <Stat label="فشل" value={result.failed} color="#E74C3C" />
            <Stat label="يحتاج مراجعة" value={result.needs_review ? 'Yes' : 'No'} color="#F59E0B" />
          </div>
          {result.failed_rows?.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <h4 style={{ fontSize: 12, color: '#E74C3C', marginBottom: 8 }}>صفوف فشلت:</h4>
              <pre style={{ fontSize: 10, color: '#94A3B8', background: 'rgba(15,23,42,0.6)', padding: 12, borderRadius: 8, overflow: 'auto' }}>{JSON.stringify(result.failed_rows, null, 2)}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, color }: any) {
  return (
    <div style={{ padding: 14, borderRadius: 12, background: color + '15', border: `1px solid ${color}40` }}>
      <div style={{ fontSize: 11, color: '#94A3B8' }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 900, color, marginTop: 4 }}>{value}</div>
    </div>
  );
}
