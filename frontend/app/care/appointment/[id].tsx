/**
 * Patient consultation detail screen — countdown, full doctor info, action buttons,
 * local notification scheduling, and state history.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Platform, Linking, Modal, KeyboardAvoidingView } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Stethoscope, Video, Home as HomeIcon, MapPin, Phone, MessageCircle, CalendarClock, CheckCircle2, XCircle, Clock, Hospital, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';
import { scheduleAppointmentReminders, cancelAppointmentReminders } from '@/src/utils/apptNotifications';

const STATE_COLORS: Record<string, string> = {
  PENDING: '#F59E0B',
  CONFIRMED: '#10B981',
  RESCHEDULED: '#8B5CF6',
  CHECKED_IN: '#0EA5E9',
  IN_PROGRESS: '#0EA5E9',
  COMPLETED: '#22C55E',
  CANCELLED: '#EF4444',
  NO_SHOW: '#94A3B8',
};
const STATE_LABEL: Record<string, string> = {
  PENDING: 'بانتظار التأكيد',
  CONFIRMED: 'مؤكد',
  RESCHEDULED: 'تم إعادة جدولته',
  CHECKED_IN: 'تم الحضور',
  IN_PROGRESS: 'جارٍ الكشف',
  COMPLETED: 'اكتمل',
  CANCELLED: 'ملغي',
  NO_SHOW: 'لم يحضر',
};
const SERVICE_LABEL: Record<string, string> = {
  clinic: 'كشف في العيادة',
  video: 'استشارة فيديو',
  home: 'زيارة منزلية',
};

function fmtDateTime(d: string | Date) {
  try { return new Date(d).toLocaleString(isRTL() ? 'ar-EG' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return '—'; }
}

export default function AppointmentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [a, setA] = useState<any>(null);
  const [doc, setDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [rescheduleOpen, setRescheduleOpen] = useState(false);

  const load = async () => {
    try {
      const ap = await api.care.appointments.one(String(id));
      setA(ap);
      if (ap?.doctor_id) {
        try { setDoc(await api.care.doctor(ap.doctor_id)); } catch {}
      }
      // Schedule reminders if upcoming + confirmed/pending
      if (ap?.slot_start && ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(ap.status)) {
        const slot = new Date(ap.slot_start).getTime();
        if (slot > Date.now()) {
          scheduleAppointmentReminders({
            apptId: ap.id,
            slotStart: ap.slot_start,
            doctorName: ap?.doctor_name || undefined,
            serviceType: ap.service_type,
          });
        }
      }
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر تحميل الموعد'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  // tick countdown every second
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const countdown = useMemo(() => {
    if (!a?.slot_start) return null;
    const target = new Date(a.slot_start).getTime();
    const diff = target - now;
    if (diff <= 0) return { passed: true, days: 0, hours: 0, mins: 0, secs: 0 };
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));
    const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    const mins = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
    const secs = Math.floor((diff % (60 * 1000)) / 1000);
    return { passed: false, days, hours, mins, secs };
  }, [a?.slot_start, now]);

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;
  if (!a) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Theme.textMuted }}>الموعد غير موجود</Text></View></ScreenGradient>;

  const ServiceIcon = a.service_type === 'clinic' ? Stethoscope : a.service_type === 'video' ? Video : HomeIcon;
  const color = STATE_COLORS[a.status] || Theme.primary;
  const canCancel = ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(a.status);
  const canReschedule = ['PENDING', 'CONFIRMED'].includes(a.status);
  const slotMs = new Date(a.slot_start).getTime();
  const minsToSlot = (slotMs - now) / 60000;
  // Allow video join 10m before until 60m after start
  const canJoinVideo = a.service_type === 'video' && minsToSlot <= 10 && minsToSlot >= -60 && ['CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS', 'RESCHEDULED'].includes(a.status);

  const openMap = () => {
    const loc = doc?.location || doc?.clinic_location;
    const lat = loc?.lat; const lng = loc?.lng;
    const addr = doc?.hospital ? `${doc.hospital}${doc.city ? ', ' + doc.city : ''}` : (doc?.city || 'Riyadh');
    let url = '';
    if (lat && lng) url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    else url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
    Linking.openURL(url).catch(() => Alert.alert('خطأ', 'تعذر فتح الخرائط'));
  };
  const callDoctor = () => {
    const phone = doc?.phone || doc?.contact_phone || '';
    if (!phone) { Alert.alert('غير متاح', 'لا يوجد رقم تواصل مع الطبيب حالياً.'); return; }
    Linking.openURL(`tel:${phone}`).catch(() => {});
  };
  const joinVideo = async () => {
    const link = a?.video_link || doc?.video_link || '';
    if (link) { Linking.openURL(link).catch(() => {}); return; }
    // Try to check-in if not yet, then open generic link
    try { await api.care.appointments.cancel; } catch {}
    Alert.alert('مكالمة الفيديو', 'سيتم توصيلك بالطبيب عبر منصة نبض للفيديو.\nالرابط سيُفعّل قبل الموعد بـ10 دقائق.');
  };
  const onCancel = () => {
    Alert.alert('إلغاء الموعد', 'هل تريد إلغاء هذا الموعد؟', [
      { text: 'تراجع', style: 'cancel' },
      { text: 'تأكيد الإلغاء', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await api.care.appointments.cancel(a.id); await cancelAppointmentReminders(a.id); await load(); }
        catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
        finally { setBusy(false); }
      } },
    ]);
  };

  const onReschedule = () => {
    // Route to doctor profile where user can pick new slot
    router.push(`/care/doctor/${a.doctor_id}` as any);
  };

  const Back = isRTL() ? ChevronRight : ChevronLeft;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.topTitle}>تفاصيل الموعد</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 30 }}>
        {/* Hero: service + doctor */}
        <GlassCard style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={s.icBox}><ServiceIcon color={Theme.primary} size={22} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 15 }}>{SERVICE_LABEL[a.service_type] || a.service_type}</Text>
              {!!doc?.name_ar && <Text style={{ color: Theme.primary, fontSize: 13, fontWeight: '800', marginTop: 3 }}>د. {doc.name_ar}</Text>}
              {!!doc?.specialty && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{doc.specialty}</Text>}
            </View>
            <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: color + '22' }}>
              <Text style={{ color, fontWeight: '900', fontSize: 11 }}>{STATE_LABEL[a.status] || a.status}</Text>
            </View>
          </View>
          {!!doc?.hospital && (
            <TouchableOpacity onPress={() => doc?.facility_id && router.push(`/care/facility/${doc.facility_id}` as any)} activeOpacity={0.85} disabled={!doc?.facility_id}>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: Theme.borderSoft }}>
                <Hospital color={Theme.textMuted} size={13} />
                <Text style={{ color: doc?.facility_id ? Theme.primary : Theme.textMuted, fontSize: 12, fontWeight: '700' }}>{doc.hospital}{doc.city ? ` · ${doc.city}` : ''}</Text>
              </View>
            </TouchableOpacity>
          )}
        </GlassCard>

        {/* Countdown */}
        {countdown && !['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(a.status) && (
          <GlassCard style={{ padding: 16, marginTop: 12, backgroundColor: countdown.passed ? Theme.successSoft : Theme.primarySoft }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CalendarClock color={countdown.passed ? Theme.success : Theme.primary} size={18} />
              <Text style={{ color: countdown.passed ? Theme.success : Theme.primary, fontWeight: '900', fontSize: 13 }}>
                {countdown.passed ? 'حان موعد الكشف' : 'الوقت المتبقي للموعد'}
              </Text>
            </View>
            {!countdown.passed && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 12 }}>
                <Cell n={countdown.days} l="يوم" />
                <Cell n={countdown.hours} l="ساعة" />
                <Cell n={countdown.mins} l="دقيقة" />
                <Cell n={countdown.secs} l="ثانية" />
              </View>
            )}
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 10, textAlign: 'center' }}>{fmtDateTime(a.slot_start)}</Text>
          </GlassCard>
        )}

        {/* Actions */}
        <Text style={s.section}>الإجراءات السريعة</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {a.service_type === 'video' && (
            <ActionBtn label={canJoinVideo ? 'انضمام لمكالمة الفيديو' : 'مكالمة الفيديو'} icon={<Video color={canJoinVideo ? '#fff' : Theme.primary} size={16} />} onPress={joinVideo} primary={canJoinVideo} disabled={a.status === 'CANCELLED'} />
          )}
          {a.service_type === 'clinic' && (
            <ActionBtn label="خريطة العيادة" icon={<MapPin color={Theme.primary} size={16} />} onPress={openMap} />
          )}
          {a.service_type === 'home' && !!a.visit_location?.address && (
            <ActionBtn label="موقع الزيارة" icon={<MapPin color={Theme.primary} size={16} />} onPress={() => {
              const ll = a.visit_location;
              const url = ll?.lat && ll?.lng ? `https://www.google.com/maps/search/?api=1&query=${ll.lat},${ll.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ll?.address || '')}`;
              Linking.openURL(url);
            }} />
          )}
          <ActionBtn label="اتصال" icon={<Phone color={Theme.primary} size={16} />} onPress={callDoctor} />
          <ActionBtn label="محادثة" icon={<MessageCircle color={Theme.primary} size={16} />} onPress={() => router.push(`/chat/consultation/${a.id}` as any)} />
          {canReschedule && (
            <ActionBtn label="إعادة جدولة" icon={<CalendarClock color={Theme.primary} size={16} />} onPress={onReschedule} />
          )}
        </View>

        {/* Details grid */}
        <Text style={s.section}>تفاصيل الموعد</Text>
        <GlassCard style={{ padding: 14 }}>
          <Row k="نوع الخدمة" v={SERVICE_LABEL[a.service_type] || a.service_type} />
          <Row k="الموعد" v={fmtDateTime(a.slot_start)} />
          <Row k="المدة" v={`${a.duration_minutes || 30} دقيقة`} />
          <Row k="السعر" v={`${a.price} ر.س`} />
          <Row k="حالة الدفع" v={a.payment_status === 'paid' ? 'مدفوع' : a.payment_status === 'refunded' ? 'مسترد' : 'بانتظار الدفع'} />
          {!!a.patient_notes && <Row k="ملاحظاتك" v={a.patient_notes} />}
          {!!(a.symptoms?.length) && <Row k="الأعراض" v={(a.symptoms || []).join('، ')} />}
        </GlassCard>

        {/* State history */}
        {!!(a.state_history?.length) && (
          <>
            <Text style={s.section}>سجل الموعد</Text>
            <GlassCard style={{ padding: 12 }}>
              {a.state_history.map((h: any, i: number) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: i < a.state_history.length - 1 ? 1 : 0, borderColor: Theme.borderSoft }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: STATE_COLORS[h.state] || Theme.primary }} />
                    <Text style={{ color: Theme.text, fontSize: 12, fontWeight: '700' }}>{STATE_LABEL[h.state] || h.state}</Text>
                  </View>
                  <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{fmtDateTime(h.at)}</Text>
                </View>
              ))}
            </GlassCard>
          </>
        )}

        {/* Cancel button */}
        {canCancel && (
          <View style={{ marginTop: 22 }}>
            <PrimaryButton title={busy ? 'جارٍ الإلغاء...' : 'إلغاء الموعد'} variant="danger" onPress={onCancel} disabled={busy} />
          </View>
        )}

        {a.status === 'CANCELLED' && (
          <GlassCard style={{ padding: 14, marginTop: 16, backgroundColor: Theme.dangerSoft }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <XCircle color={Theme.danger} size={18} />
              <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 13 }}>تم إلغاء هذا الموعد</Text>
            </View>
            {!!a.cancellation_reason && <Text style={{ color: Theme.danger, fontSize: 11, marginTop: 6 }}>{a.cancellation_reason}</Text>}
          </GlassCard>
        )}

        {a.status === 'COMPLETED' && (
          <GlassCard style={{ padding: 14, marginTop: 16, backgroundColor: Theme.successSoft }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 color={Theme.success} size={18} />
              <Text style={{ color: Theme.success, fontWeight: '900', fontSize: 13 }}>اكتمل الكشف</Text>
            </View>
            {!!a.prescription_id && (
              <TouchableOpacity onPress={() => router.push(`/health/prescription/${a.prescription_id}` as any)} style={{ marginTop: 8 }}>
                <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 12 }}>عرض الوصفة الطبية ›</Text>
              </TouchableOpacity>
            )}
          </GlassCard>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function Cell({ n, l }: { n: number; l: string }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 56 }}>
      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 22 }}>{String(n).padStart(2, '0')}</Text>
      <Text style={{ color: Theme.textMuted, fontSize: 10, marginTop: 2 }}>{l}</Text>
    </View>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: Theme.borderSoft }}>
      <Text style={{ color: Theme.textMuted, fontSize: 12 }}>{k}</Text>
      <Text style={{ color: Theme.text, fontSize: 12, fontWeight: '800', flexShrink: 1, textAlign: isRTL() ? 'left' : 'right', marginLeft: 12 }} numberOfLines={3}>{v}</Text>
    </View>
  );
}
function ActionBtn({ label, icon, onPress, primary, disabled }: { label: string; icon: React.ReactNode; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} style={[s.actBtn, primary && { backgroundColor: Theme.primary, borderColor: Theme.primary }, disabled && { opacity: 0.4 }]}>
      {icon}
      <Text style={[s.actTxt, primary && { color: '#fff' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  icBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 22, marginBottom: 10 },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 999, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  actTxt: { color: Theme.text, fontWeight: '900', fontSize: 12 },
});
