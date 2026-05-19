import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ActivityIndicator, Platform } from 'react-native';
import { CreditCard, ShieldCheck, FileText, Upload, X, AlertCircle, Camera as CameraIcon, FileIcon, Banknote, Lock } from 'lucide-react-native';
import { Theme } from '@/src/theme';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { getPaymentOptions, type ServiceContext, type PaymentMethod } from '@/src/utils/paymentRules';

type DocKind = 'prescription' | 'doctor_request' | 'preauth' | 'previous_report';

export interface BookingPaymentValue {
  payment_method: PaymentMethod;
  insurance_provider?: string;
  insurance_member_id?: string;
  documents: Array<{ kind: DocKind; url_or_b64: string; filename?: string }>;
}

interface Props {
  isHome: boolean; // legacy compat (true => home visit)
  value: BookingPaymentValue;
  onChange: (v: BookingPaymentValue) => void;
  /** New: explicit service context for payment-rule enforcement. */
  serviceContext?: ServiceContext;
  /** Whether the chosen provider accepts insurance. */
  acceptsInsurance?: boolean;
}

const KIND_LABEL: Record<DocKind, string> = {
  prescription: 'وصفة طبية',
  doctor_request: 'طلب طبيب',
  preauth: 'اعتماد التأمين (Pre-Auth)',
  previous_report: 'تقرير سابق',
};

const PROVIDERS = ['بوبا', 'التعاونية', 'ميدغلف', 'تأمين الراجحي', 'سند', 'أخرى'];

/**
 * Reusable payment + insurance + uploads section for labs/radiology booking screens.
 * Enforces home-rule client-side (warning banner). Backend re-validates.
 */
export function BookingPaymentSection({ isHome, value, onChange, serviceContext, acceptsInsurance }: Props) {
  const [busy, setBusy] = useState<DocKind | ''>('');
  const hasProof = value.documents.some(d => d.kind === 'doctor_request' || d.kind === 'preauth');
  const blocked = isHome && value.payment_method === 'insurance' && !hasProof;
  // Derive context if not explicitly passed
  const ctx: ServiceContext = serviceContext || (isHome ? 'home_visit' : 'in_clinic');
  const options = getPaymentOptions(ctx, { acceptsInsurance });
  const isMethodAllowed = (m: PaymentMethod) => options.find(o => o.method === m)?.enabled !== false;
  const methodReason = (m: PaymentMethod) => options.find(o => o.method === m)?.reason;

  // Auto-fallback if current method became disabled (e.g. user toggled to home visit)
  React.useEffect(() => {
    if (!isMethodAllowed(value.payment_method)) {
      const first = options.find(o => o.enabled);
      if (first) onChange({ ...value, payment_method: first.method });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, acceptsInsurance]);

  const setMethod = (m: PaymentMethod) => {
    if (!isMethodAllowed(m)) {
      Alert.alert('غير متاح', methodReason(m) || 'هذه الطريقة غير متاحة لهذه الخدمة');
      return;
    }
    onChange({ ...value, payment_method: m });
  };

  const pick = async (kind: DocKind) => {
    setBusy(kind);
    try {
      // Try document picker first (PDF + images), fallback to image picker
      const docRes = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], multiple: false, copyToCacheDirectory: true, base64: true } as any).catch(() => null);
      if (docRes && !docRes.canceled && docRes.assets?.[0]) {
        const a: any = docRes.assets[0];
        let b64 = '';
        if (a.base64) b64 = `data:${a.mimeType || 'application/octet-stream'};base64,${a.base64}`;
        else if (a.uri?.startsWith('data:')) b64 = a.uri;
        else if (a.uri && Platform.OS === 'web') {
          // Fetch the file as blob and convert
          const r = await fetch(a.uri); const blob = await r.blob();
          b64 = await new Promise<string>((res) => { const fr = new FileReader(); fr.onloadend = () => res(String(fr.result || '')); fr.readAsDataURL(blob); });
        }
        if (!b64) throw new Error('cant_read_file');
        const filename = a.name || `${kind}-${Date.now()}.${(a.mimeType || '').includes('pdf') ? 'pdf' : 'jpg'}`;
        const docs = [...value.documents.filter(d => d.kind !== kind), { kind, url_or_b64: b64, filename }];
        onChange({ ...value, documents: docs });
        return;
      }
      // Fallback: image gallery
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert('رفض الإذن', 'يلزم منح الإذن للوصول إلى المعرض'); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, base64: true });
      if (res.canceled || !res.assets?.[0]) return;
      const a = res.assets[0];
      let b64 = a.base64 ? `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` : '';
      if (!b64 && Platform.OS === 'web' && a.uri?.startsWith('data:')) b64 = a.uri;
      if (!b64) throw new Error('cant_read_file');
      const filename = a.fileName || `${kind}-${Date.now()}.jpg`;
      const docs = [...value.documents.filter(d => d.kind !== kind), { kind, url_or_b64: b64, filename }];
      onChange({ ...value, documents: docs });
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'failed'); }
    finally { setBusy(''); }
  };

  const remove = (kind: DocKind) => onChange({ ...value, documents: value.documents.filter(d => d.kind !== kind) });

  return (
    <View>
      {/* Payment toggle (rule-driven 3 options) */}
      <Text style={styles.section}>طريقة الدفع</Text>
      <View style={styles.row}>
        {(['cash', 'card', 'insurance'] as PaymentMethod[]).map((m) => {
          const enabled = isMethodAllowed(m);
          const active = value.payment_method === m;
          const reason = methodReason(m);
          const Icon = m === 'cash' ? Banknote : m === 'card' ? CreditCard : ShieldCheck;
          const labelMap = { cash: 'نقدي', card: 'بطاقة', insurance: 'تأمين' } as const;
          return (
            <TouchableOpacity
              key={m}
              onPress={() => setMethod(m)}
              disabled={!enabled}
              style={[styles.payBtn, active && styles.payBtnActive, !enabled && styles.payBtnDisabled]}
            >
              {!enabled && <View style={styles.lockBadge}><Lock color="#fff" size={9} /></View>}
              <Icon color={active ? Theme.primary : (enabled ? Theme.textMuted : Theme.textSubtle)} size={16} />
              <Text style={[styles.payTxt, active && { color: Theme.primary }, !enabled && { color: Theme.textSubtle }]}>{labelMap[m]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {/* If any method is disabled, show short reasons */}
      {options.filter(o => !o.enabled).map((o, i) => (
        <Text key={i} style={styles.ruleHint}>• {o.reason}</Text>
      ))}

      {value.payment_method === 'card' && (
        <View style={styles.cardNotice}>
          <Lock color={Theme.primary} size={12} />
          <Text style={styles.cardNoticeText}>سيتم توجيهك لبوابة الدفع الآمنة عند تأكيد الحجز.</Text>
        </View>
      )}

      {value.payment_method === 'insurance' && (
        <View style={{ marginTop: 12 }}>
          <Text style={styles.label}>شركة التأمين</Text>
          <View style={styles.providerRow}>
            {PROVIDERS.map((p) => (
              <TouchableOpacity key={p} onPress={() => onChange({ ...value, insurance_provider: p })} style={[styles.provBtn, value.insurance_provider === p && styles.provBtnActive]}>
                <Text style={[styles.provTxt, value.insurance_provider === p && { color: '#fff' }]}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>رقم العضوية</Text>
          <TextInput value={value.insurance_member_id || ''} onChangeText={(t) => onChange({ ...value, insurance_member_id: t })} placeholder="رقم العضوية" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" />
        </View>
      )}

      {/* Home rule warning */}
      {blocked && (
        <View style={styles.warnBanner}>
          <AlertCircle color={Theme.danger} size={14} />
          <Text style={styles.warnTxt}>للحجز المنزلي بالتأمين يجب رفع طلب طبيب أو اعتماد التأمين</Text>
        </View>
      )}

      {/* Document uploads */}
      <Text style={styles.section}>المستندات</Text>
      {(['prescription', 'doctor_request', 'preauth', 'previous_report'] as DocKind[]).map((kind) => {
        const existing = value.documents.find(d => d.kind === kind);
        const required = isHome && value.payment_method === 'insurance' && (kind === 'doctor_request' || kind === 'preauth');
        return (
          <View key={kind} style={[styles.docRow, existing && styles.docRowFilled, required && !existing && { borderColor: Theme.danger }]}>
            <FileText color={existing ? Theme.success : (required ? Theme.danger : Theme.textMuted)} size={14} />
            <View style={{ flex: 1 }}>
              <Text style={styles.docLbl}>{KIND_LABEL[kind]}{required && !existing ? ' *' : ''}</Text>
              {existing && <Text style={styles.docFile} numberOfLines={1}>{existing.filename || 'مرفوع'}</Text>}
            </View>
            {existing ? (
              <TouchableOpacity onPress={() => remove(kind)} style={styles.removeBtn}><X color={Theme.danger} size={14} /></TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => pick(kind)} disabled={busy === kind} style={styles.uploadBtn}>
                {busy === kind ? <ActivityIndicator color="#fff" size="small" /> : <><Upload color="#fff" size={12} /><Text style={styles.uploadTxt}>رفع</Text></>}
              </TouchableOpacity>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 14, marginBottom: 6 },
  label: { color: Theme.text, fontSize: 11, marginTop: 8, marginBottom: 4, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8 },
  payBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 10, borderWidth: 1.5, borderColor: Theme.borderSoft, backgroundColor: Theme.surface },
  payBtnActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  payTxt: { color: Theme.textMuted, fontWeight: '900', fontSize: 12 },
  payBtnDisabled: { opacity: 0.45, backgroundColor: Theme.bgSoft, borderColor: Theme.borderSoft },
  lockBadge: { position: 'absolute', top: 4, right: 4, width: 14, height: 14, borderRadius: 7, backgroundColor: '#6b7280', alignItems: 'center', justifyContent: 'center' },
  ruleHint: { color: Theme.textMuted, fontSize: 10, marginTop: 4, lineHeight: 14 },
  cardNotice: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, backgroundColor: Theme.primarySoft, borderRadius: 10, marginTop: 10 },
  cardNoticeText: { color: Theme.primary, fontSize: 11, flex: 1, fontWeight: '700' },
  providerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  provBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: Theme.bgSoft },
  provBtnActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  provTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  warnBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, backgroundColor: Theme.dangerSoft, borderRadius: 10, marginTop: 12 },
  warnTxt: { color: Theme.danger, fontSize: 11, flex: 1, fontWeight: '700' },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, marginBottom: 6, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  docRowFilled: { borderColor: Theme.success, backgroundColor: Theme.successSoft },
  docLbl: { color: Theme.text, fontSize: 12, fontWeight: '700' },
  docFile: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: Theme.primary },
  uploadTxt: { color: '#fff', fontSize: 11, fontWeight: '900' },
  removeBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: Theme.dangerSoft, alignItems: 'center', justifyContent: 'center' },
});

export function isBookingBlocked(v: BookingPaymentValue, isHome: boolean): boolean {
  if (isHome && v.payment_method === 'insurance') {
    return !v.documents.some(d => d.kind === 'doctor_request' || d.kind === 'preauth');
  }
  return false;
}
