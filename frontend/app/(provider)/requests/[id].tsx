import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, ArrowLeft, Check, X, Play, Clock, User, Phone, MapPin, FileText, AlertCircle, PauseCircle, CheckCircle2, MessageCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi, REQUEST_STATUS_LABEL_AR, REQUEST_TYPE_LABEL_AR } from '@/src/api/provider';
import { typeIcon, typeColor, statusColor, statusSoftBg, formatDateTimeAr } from '@/src/utils/providerHelpers';

export default function RequestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [req, setReq] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const r = await providerApi.requests.detail(String(id));
      setReq(r);
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'تعذر تحميل الطلب');
      router.back();
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => { load(); }, [load]);

  const doAction = async (action: 'accept' | 'start' | 'complete', body?: any) => {
    if (busy) return;
    setBusy(true);
    try {
      const fn = (providerApi.requests as any)[action];
      await fn(String(id), body || {});
      await load();
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'تعذر تنفيذ الإجراء');
    } finally {
      setBusy(false);
    }
  };

  const doReject = async () => {
    if (!rejectReason.trim()) { Alert.alert('تنبيه', 'يفضل جداً إدخال سبب الرفض'); return; }
    setBusy(true);
    try {
      await providerApi.requests.reject(String(id), { reason: rejectReason.trim() });
      setRejectOpen(false);
      setRejectReason('');
      await load();
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'تعذر الرفض');
    } finally {
      setBusy(false);
    }
  };

  const doCancel = async () => {
    setBusy(true);
    try {
      await providerApi.requests.cancel(String(id), { reason: cancelReason.trim() || undefined });
      setCancelOpen(false);
      setCancelReason('');
      await load();
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'تعذر الإلغاء');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>;
  if (!req) return null;

  const TypeIcon = typeIcon(req.type);
  const tColor = typeColor(req.type);
  const sColor = statusColor(req.status);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.topTitle}>تفاصيل الطلب</Text>
        <TouchableOpacity onPress={() => router.push(`/chat/${req?.type === 'doctor' ? 'consultation' : req?.type}/${id}` as any)} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}>
          <MessageCircle color="#fff" size={18} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 140 }}>
        {/* HERO */}
        <GlassCard style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.typeIconWrap, { backgroundColor: tColor + '20' }]}><TypeIcon color={tColor} size={28} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.typeLabel}>{REQUEST_TYPE_LABEL_AR[req.type]}</Text>
              <Text style={styles.summary} numberOfLines={2}>{req.summary_ar || '-'}</Text>
              <View style={[styles.statusPill, { backgroundColor: statusSoftBg(req.status), borderColor: sColor + '40', marginTop: 6 }]}>
                <Text style={[styles.statusPillTxt, { color: sColor }]}>{REQUEST_STATUS_LABEL_AR[req.status]}</Text>
              </View>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.metaLbl}>المبلغ</Text>
            <Text style={styles.metaVal}>{(req.amount_total || 0).toFixed(2)} {req.currency || 'SAR'}</Text>
          </View>
          <View style={styles.dividerSoft} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.metaLbl}>رقم الطلب</Text>
            <Text style={[styles.metaVal, { fontSize: 11 }]}>{req.id?.slice(0, 8)}</Text>
          </View>
          {req.scheduled_at && (<>
            <View style={styles.dividerSoft} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={styles.metaLbl}>موعد مجدول</Text>
              <Text style={styles.metaVal}>{formatDateTimeAr(req.scheduled_at)}</Text>
            </View>
          </>)}
          {req.priority === 'urgent' && (
            <View style={styles.urgentBanner}>
              <AlertCircle color={Theme.danger} size={14} />
              <Text style={styles.urgentTxt}>عاجل</Text>
            </View>
          )}
        </GlassCard>

        {/* PATIENT */}
        <Text style={styles.section}>بيانات العميل</Text>
        <GlassCard style={{ padding: 14 }}>
          <InfoRow icon={User} label="الاسم" value={req.patient?.name} />
          {req.patient?.phone && <InfoRow icon={Phone} label="الجوال" value={req.patient.phone} />}
          {req.patient?.age && <InfoRow icon={User} label="العمر" value={`${req.patient.age} سنة`} />}
          {req.patient?.gender && <InfoRow icon={User} label="الجنس" value={req.patient.gender === 'male' ? 'ذكر' : 'أنثى'} />}
        </GlassCard>

        {/* PAYLOAD (type-specific) */}
        <Text style={styles.section}>تفاصيل الطلب</Text>
        <PayloadView type={req.type} payload={req.payload} id={String(id)} />

        {/* TIMELINE */}
        {req.timeline && req.timeline.length > 0 && (<>
          <Text style={styles.section}>التحديثات</Text>
          <GlassCard style={{ padding: 14 }}>
            {req.timeline.slice().reverse().map((t: any, idx: number) => (
              <View key={idx} style={styles.tlRow}>
                <View style={[styles.tlDot, { backgroundColor: statusColor(t.status) }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.tlStatus}>{REQUEST_STATUS_LABEL_AR[t.status] || t.status}</Text>
                  {t.note ? <Text style={styles.tlNote}>{t.note}</Text> : null}
                  <Text style={styles.tlTime}>{formatDateTimeAr(t.at)} · {t.by_role}</Text>
                </View>
              </View>
            ))}
          </GlassCard>
        </>)}

        {req.rejection_reason && (
          <GlassCard style={{ padding: 14, marginTop: 14, backgroundColor: Theme.dangerSoft, borderColor: Theme.danger + '30' }}>
            <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 12 }}>سبب الرفض</Text>
            <Text style={{ color: Theme.danger, fontSize: 12, marginTop: 4 }}>{req.rejection_reason}</Text>
          </GlassCard>
        )}
      </ScrollView>

      {/* ACTION BAR */}
      <View style={[styles.actionBar, { paddingBottom: insets.bottom + 12 }]}>
        {req.status === 'pending' && (<>
          <ActionBtn icon={X} label="رفض" color={Theme.danger} bg={Theme.dangerSoft} onPress={() => setRejectOpen(true)} disabled={busy} />
          <ActionBtn icon={Check} label="قبول" color={'#fff'} bg={Theme.primary} onPress={() => doAction('accept')} disabled={busy} loading={busy} primary />
        </>)}
        {req.status === 'accepted' && (<>
          <ActionBtn icon={PauseCircle} label="إلغاء" color={Theme.danger} bg={Theme.dangerSoft} onPress={() => setCancelOpen(true)} disabled={busy} />
          {req.type === 'home_care' && (
            <ActionBtn icon={Check} label="تعيين موظف" color={Theme.primary} bg={Theme.primarySoft} onPress={() => router.push(`/(provider)/homecare/assign/${req.id}` as any)} disabled={busy} />
          )}
          <ActionBtn icon={Play} label="بدء التنفيذ" color={'#fff'} bg={Theme.purple} onPress={() => doAction('start')} disabled={busy} loading={busy} primary />
        </>)}
        {req.status === 'in_progress' && (<>
          <ActionBtn icon={PauseCircle} label="إلغاء" color={Theme.danger} bg={Theme.dangerSoft} onPress={() => setCancelOpen(true)} disabled={busy} />
          {req.type === 'doctor' ? (
            <ActionBtn icon={CheckCircle2} label="إكمال الاستشارة" color={'#fff'} bg={Theme.success} onPress={() => router.push(`/(provider)/care/complete/${req.payload?.appointment_id || req.id}` as any)} disabled={busy} primary />
          ) : (req.type === 'lab' || req.type === 'radiology') ? (
            <ActionBtn icon={CheckCircle2} label="إدخال النتائج" color={'#fff'} bg={Theme.success} onPress={() => router.push(`/(provider)/diagnostics/result/${req.payload?.booking_id || req.id}?kind=${req.type}` as any)} disabled={busy} primary />
          ) : (
            <ActionBtn icon={CheckCircle2} label="إتمام" color={'#fff'} bg={Theme.success} onPress={() => doAction('complete')} disabled={busy} loading={busy} primary />
          )}
        </>)}
        {(req.status === 'completed' || req.status === 'rejected' || req.status === 'cancelled') && (
          <View style={[styles.terminalBox, { backgroundColor: statusSoftBg(req.status), borderColor: statusColor(req.status) + '30' }]}>
            <Text style={[styles.terminalTxt, { color: statusColor(req.status) }]}>الطلب بحالة نهائية: {REQUEST_STATUS_LABEL_AR[req.status]}</Text>
          </View>
        )}
      </View>

      {/* REJECT MODAL */}
      <ReasonModal
        open={rejectOpen}
        title="سبب الرفض"
        placeholder="اكتب سبب رفض الطلب (إجباري)"
        value={rejectReason}
        onChange={setRejectReason}
        onCancel={() => { setRejectOpen(false); setRejectReason(''); }}
        onConfirm={doReject}
        confirmTxt="رفض الطلب"
        confirmColor={Theme.danger}
        loading={busy}
      />

      {/* CANCEL MODAL */}
      <ReasonModal
        open={cancelOpen}
        title="إلغاء الطلب"
        placeholder="سبب الإلغاء (اختياري)"
        value={cancelReason}
        onChange={setCancelReason}
        onCancel={() => { setCancelOpen(false); setCancelReason(''); }}
        onConfirm={doCancel}
        confirmTxt="إلغاء"
        confirmColor={Theme.danger}
        loading={busy}
      />
    </ScreenGradient>
  );
}

function InfoRow({ icon: Icon, label, value }: any) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Icon color={Theme.textMuted} size={14} />
      <Text style={styles.infoLbl}>{label}</Text>
      <Text style={styles.infoVal} numberOfLines={2}>{value}</Text>
    </View>
  );
}

function PayloadView({ type, payload, id }: { type: string; payload: any; id?: string }) {
  const router = useRouter();
  if (!payload) return null;
  if (type === 'pharmacy') {
    return (
      <GlassCard style={{ padding: 14 }}>
        {payload.items?.map((it: any, i: number) => (
          <View key={i} style={styles.itemRow}>
            <Text style={styles.itemName}>{it.name}</Text>
            <Text style={styles.itemQty}>x{it.qty}</Text>
          </View>
        ))}
        {payload.delivery_address && (<>
          <View style={styles.dividerSoft} />
          <InfoRow icon={MapPin} label="عنوان التوصيل" value={[payload.delivery_address.city, payload.delivery_address.district, payload.delivery_address.street].filter(Boolean).join(' · ')} />
        </>)}
        {id && (
          <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/items/${id}` as any)} style={[styles.itemRow, { marginTop: 10, backgroundColor: Theme.primary, borderRadius: 12, justifyContent: 'center', paddingVertical: 12 }]}>
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>إدارة الأصناف وعرض الاستبدالات</Text>
          </TouchableOpacity>
        )}
      </GlassCard>
    );
  }
  if (type === 'lab') {
    return (
      <GlassCard style={{ padding: 14 }}>
        {payload.tests?.map((t: any, i: number) => (
          <View key={i} style={styles.itemRow}>
            <Text style={styles.itemName}>{t.name}</Text>
            <Text style={styles.itemQty}>{t.code}</Text>
          </View>
        ))}
        <View style={styles.dividerSoft} />
        <InfoRow icon={FileText} label="نوع العينة" value={payload.sample_type} />
        <InfoRow icon={FileText} label="سحب منزلي" value={payload.home_collection ? 'نعم' : 'لا'} />
        <InfoRow icon={Clock} label="الوقت المفضل" value={payload.preferred_time_window} />
      </GlassCard>
    );
  }
  if (type === 'radiology') {
    return (
      <GlassCard style={{ padding: 14 }}>
        <InfoRow icon={FileText} label="نوع الفحص" value={payload.scan_type} />
        <InfoRow icon={FileText} label="المنطقة" value={payload.body_part} />
        <InfoRow icon={FileText} label="صبغة" value={payload.contrast ? 'نعم' : 'لا'} />
        <InfoRow icon={Clock} label="الوقت المفضل" value={payload.preferred_time_window} />
        {payload.referral_note && <InfoRow icon={FileText} label="ملاحظة الإحالة" value={payload.referral_note} />}
      </GlassCard>
    );
  }
  if (type === 'doctor') {
    return (
      <GlassCard style={{ padding: 14 }}>
        <InfoRow icon={FileText} label="نوع الاستشارة" value={payload.consultation_type} />
        <InfoRow icon={Clock} label="المدة" value={payload.duration_minutes ? `${payload.duration_minutes} دقيقة` : undefined} />
        {payload.symptoms?.length > 0 && (
          <>
            <View style={styles.dividerSoft} />
            <Text style={styles.infoLbl}>الأعراض:</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {payload.symptoms.map((s: string, i: number) => (
                <View key={i} style={styles.tag}><Text style={styles.tagTxt}>{s}</Text></View>
              ))}
            </View>
          </>
        )}
        {payload.notes && <InfoRow icon={FileText} label="ملاحظات" value={payload.notes} />}
      </GlassCard>
    );
  }
  if (type === 'home_care') {
    return (
      <GlassCard style={{ padding: 14 }}>
        <InfoRow icon={FileText} label="نوع الخدمة" value={payload.service_type} />
        <InfoRow icon={Clock} label="المدة" value={payload.duration_hours ? `${payload.duration_hours} ساعات` : undefined} />
        {payload.address && <InfoRow icon={MapPin} label="العنوان" value={[payload.address.city, payload.address.district, payload.address.notes].filter(Boolean).join(' · ')} />}
        {payload.medical_notes && <InfoRow icon={FileText} label="ملاحظات طبية" value={payload.medical_notes} />}
      </GlassCard>
    );
  }
  return null;
}

function ActionBtn({ icon: Icon, label, color, bg, onPress, disabled, loading, primary }: any) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} activeOpacity={0.85} style={[styles.actionBtn, { backgroundColor: bg, flex: primary ? 1.5 : 1, opacity: disabled ? 0.6 : 1 }]}>
      {loading ? <ActivityIndicator color={color} /> : (<>
        <Icon color={color} size={16} />
        <Text style={[styles.actionTxt, { color }]}>{label}</Text>
      </>)}
    </TouchableOpacity>
  );
}

function ReasonModal({ open, title, placeholder, value, onChange, onCancel, onConfirm, confirmTxt, confirmColor, loading }: any) {
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{title}</Text>
          <TextInput
            placeholder={placeholder}
            placeholderTextColor={Theme.textSubtle}
            value={value}
            onChangeText={onChange}
            multiline
            numberOfLines={4}
            style={styles.modalInput}
            textAlign="right"
          />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <TouchableOpacity onPress={onCancel} style={[styles.modalBtn, { backgroundColor: Theme.bgSoft }]} activeOpacity={0.85}>
              <Text style={{ color: Theme.textMuted, fontWeight: '900' }}>تراجع</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onConfirm} disabled={loading} style={[styles.modalBtn, { backgroundColor: confirmColor, flex: 1.5 }]} activeOpacity={0.85}>
              {loading ? <ActivityIndicator color={'#fff'} /> : <Text style={{ color: '#fff', fontWeight: '900' }}>{confirmTxt}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  typeIconWrap: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  typeLabel: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  summary: { color: Theme.text, fontSize: 14, fontWeight: '900', marginTop: 2 },
  statusPill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  statusPillTxt: { fontSize: 11, fontWeight: '900' },
  divider: { height: 1, backgroundColor: Theme.borderSoft, marginVertical: 12 },
  dividerSoft: { height: 1, backgroundColor: Theme.borderSoft, marginVertical: 8 },
  metaLbl: { color: Theme.textMuted, fontSize: 12 },
  metaVal: { color: Theme.text, fontSize: 13, fontWeight: '800' },
  urgentBanner: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8, borderRadius: 10, backgroundColor: Theme.dangerSoft, borderWidth: 1, borderColor: Theme.danger + '30' },
  urgentTxt: { color: Theme.danger, fontWeight: '900', fontSize: 11 },
  section: { color: Theme.textMuted, fontSize: 11, fontWeight: '900', marginTop: 18, marginBottom: 6 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  infoLbl: { color: Theme.textMuted, fontSize: 12, minWidth: 80 },
  infoVal: { color: Theme.text, fontSize: 12, fontWeight: '700', flex: 1, textAlign: 'right' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  itemName: { color: Theme.text, fontSize: 13, fontWeight: '700', flex: 1 },
  itemQty: { color: Theme.primary, fontSize: 13, fontWeight: '900' },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: Theme.primarySoft },
  tagTxt: { color: Theme.primary, fontSize: 11, fontWeight: '800' },
  tlRow: { flexDirection: 'row', gap: 10, paddingVertical: 8, alignItems: 'flex-start' },
  tlDot: { width: 10, height: 10, borderRadius: 999, marginTop: 4 },
  tlStatus: { color: Theme.text, fontSize: 12, fontWeight: '900' },
  tlNote: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  tlTime: { color: Theme.textSubtle, fontSize: 10, marginTop: 2 },
  actionBar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft, padding: 12, flexDirection: 'row', gap: 10, ...(Platform.OS === 'web' ? { boxShadow: '0 -4px 12px rgba(15,23,42,0.06)' } as any : { elevation: 8 }) },
  actionBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  actionTxt: { fontWeight: '900', fontSize: 13 },
  terminalBox: { flex: 1, padding: 14, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  terminalTxt: { fontWeight: '900', fontSize: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 28 },
  modalTitle: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 12 },
  modalInput: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, minHeight: 80, textAlignVertical: 'top', borderWidth: 1, borderColor: Theme.borderSoft },
  modalBtn: { flex: 1, padding: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
// silence unused
// eslint-disable-next-line
const _u = ArrowLeft;
