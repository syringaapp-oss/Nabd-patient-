import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Activity, Droplet, Heart, Weight, FileText, Pill, FlaskConical, ChevronLeft, ChevronRight, Bell, Thermometer, Wind, Plus, Settings, QrCode } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';
import QRCode from 'react-native-qrcode-svg';

const Chevron = () => (isRTL() ? <ChevronLeft color={Theme.textMuted} size={16} /> : <ChevronRight color={Theme.textMuted} size={16} />);

export default function MyHealthTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useApp();
  const [orders, setOrders] = useState<any[]>([]);
  const [rxList, setRxList] = useState<any[]>([]);
  const [labBookings, setLabBookings] = useState<any[]>([]);
  const [vitals, setVitals] = useState<Record<string, any>>({});
  const [reminders, setReminders] = useState<any[]>([]);
  const [homeBookings, setHomeBookings] = useState<any[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [o, r, l, v, rem, hc, tl] = await Promise.all([
        api.orders.mine().catch(() => []),
        api.prescriptions.mine().catch(() => []),
        api.labs.myBookings().catch(() => []),
        api.health.vitalsLatest().catch(() => ({})),
        api.health.reminders(true).catch(() => []),
        api.homeCare.myBookings().catch(() => []),
        api.timeline.feed({ limit: 12 }).catch(() => ({ events: [] })),
      ]);
      setOrders(o || []); setRxList(r || []); setLabBookings(l || []);
      setVitals(v || {}); setReminders(rem || []); setHomeBookings(hc || []);
      setTimelineEvents(tl?.events || []);
    } finally { setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Use server-built unified timeline (with proper status mapping)
  const timeline = timelineEvents.length > 0 ? timelineEvents.slice(0, 8) : [];

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 16 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
        {/* PROFILE HEADER with QR + Patient ID + Settings entry */}
        <GlassCard style={{ padding: 16, marginBottom: 10 }}>
          <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 14 }}>
            <View style={styles.avatar}>
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 22 }}>{(user?.full_name || 'م').charAt(0)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 17 }} numberOfLines={1}>{user?.full_name || 'مريض نبض'}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>ID: <Text style={{ color: Theme.primary, fontWeight: '800' }}>{user?.id?.slice(0, 8).toUpperCase() || 'N/A'}</Text></Text>
              <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 2 }}>{user?.phone}</Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/health/settings' as any)} style={styles.settingsBtn} hitSlop={8}>
              <Settings color={Theme.primary} size={20} />
            </TouchableOpacity>
          </View>
          {/* QR Code patient ID — tap to fullscreen */}
          {user?.id && (
            <TouchableOpacity onPress={() => router.push('/health/qr' as any)} activeOpacity={0.85}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderColor: Theme.borderSoft }}>
                <View style={{ padding: 8, backgroundColor: '#fff', borderRadius: 12 }}>
                  <QRCode value={`nabd://patient/${user.id}`} size={68} backgroundColor="#fff" color={Theme.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}><QrCode color={Theme.primary} size={12} /> هوية المريض الرقمية</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>اضغط لعرض QR بحجم أكبر للمسح في المركز الطبي</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
          {/* Quick links: Medical Profile */}
          <TouchableOpacity onPress={() => router.push('/health/medical-profile' as any)} activeOpacity={0.85} style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: Theme.borderSoft, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.icBox, { backgroundColor: Theme.dangerSoft || '#FEE2E2' }]}><Heart color={Theme.danger} size={18} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>الملف الطبي</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>الأمراض المزمنة • الحساسية • الجراحات • الأدوية المزمنة</Text>
            </View>
            <Text style={{ color: Theme.primary, fontWeight: '900' }}>{isRTL() ? '‹' : '›'}</Text>
          </TouchableOpacity>
        </GlassCard>

        <Text style={styles.title}>صحتي</Text>
        <Text style={styles.sub}>{user?.full_name || ''}</Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 }}>
          <Text style={styles.section}>{t('health.vitals.title')}</Text>
          <TouchableOpacity onPress={() => router.push('/health/add-reading' as any)} style={styles.addBtn}>
            <Plus color={Theme.primary} size={14} />
            <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 11 }}>{t('health.vitals.add')}</Text>
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <VitalCard onPress={() => router.push('/health/history?type=bp' as any)} color={Theme.danger} icon={<Heart color={Theme.danger} size={20} />} label={t('health.vitals.bp')} value={vitals.bp?.value || '—'} unit={vitals.bp?.unit || 'mmHg'} hasData={!!vitals.bp} />
          <VitalCard onPress={() => router.push('/health/history?type=glucose' as any)} color={'#F59E0B'} icon={<Droplet color={'#F59E0B'} size={20} />} label={t('health.vitals.glucose')} value={vitals.glucose?.value || '—'} unit={vitals.glucose?.unit || 'mg/dL'} hasData={!!vitals.glucose} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <VitalCard onPress={() => router.push('/health/history?type=heart_rate' as any)} color={Theme.primary} icon={<Activity color={Theme.primary} size={20} />} label={t('health.vitals.hr')} value={vitals.heart_rate?.value || '—'} unit={vitals.heart_rate?.unit || 'bpm'} hasData={!!vitals.heart_rate} />
          <VitalCard onPress={() => router.push('/health/history?type=weight' as any)} color={Theme.accent} icon={<Weight color={Theme.accent} size={20} />} label={t('health.vitals.weight')} value={vitals.weight?.value || '—'} unit={vitals.weight?.unit || 'kg'} hasData={!!vitals.weight} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <VitalCard onPress={() => router.push('/health/history?type=temperature' as any)} color={'#EF4444'} icon={<Thermometer color={'#EF4444'} size={20} />} label={t('health.vitals.temperature.label')} value={vitals.temperature?.value || '—'} unit={vitals.temperature?.unit || '°C'} hasData={!!vitals.temperature} />
          <VitalCard onPress={() => router.push('/health/history?type=spo2' as any)} color={'#06B6D4'} icon={<Wind color={'#06B6D4'} size={20} />} label={t('health.vitals.spo2.label')} value={vitals.spo2?.value || '—'} unit={vitals.spo2?.unit || '%'} hasData={!!vitals.spo2} />
        </View>

        {/* MEDICATION REMINDERS */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22 }}>
          <Text style={styles.section}>{t('health.rem.section')}</Text>
          <TouchableOpacity onPress={() => router.push('/health/reminders' as any)} style={styles.addBtn}>
            <Bell color={Theme.primary} size={14} />
            <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 11 }}>{t('health.rem.add')}</Text>
          </TouchableOpacity>
        </View>
        {reminders.length === 0 ? (
          <TouchableOpacity onPress={() => router.push('/health/reminders' as any)}>
            <GlassCard style={{ padding: 16 }}>
              <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.icBox, { backgroundColor: Theme.successSoft }]}><Bell color={Theme.success} size={20} /></View>
                <Text style={{ color: Theme.text, fontSize: 13, flex: 1 }}>{t('health.rem.no_active')}</Text>
                <Chevron />
              </View>
            </GlassCard>
          </TouchableOpacity>
        ) : (
          <View style={{ gap: 8 }}>
            {reminders.slice(0, 3).map((r) => (
              <TouchableOpacity key={r.id} onPress={() => router.push('/health/reminders' as any)} activeOpacity={0.85}>
                <GlassCard style={{ padding: 14 }}>
                  <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.icBox, { backgroundColor: Theme.successSoft }]}><Pill color={Theme.success} size={18} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{r.medicine_name_ar}</Text>
                      <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{r.dose} • {(r.times || []).join(' / ')}</Text>
                    </View>
                    <Chevron />
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* TIMELINE - unified from backend */}
        <Text style={styles.section}>{t('health.timeline_unified') || 'الخط الزمني الموحد'}</Text>
        {timeline.length === 0 ? (
          <GlassCard style={{ padding: 16 }}><Text style={{ color: Theme.textMuted, fontSize: 12, textAlign: 'center' }}>{t('health.start_journey') || 'ابدأ رحلتك الصحية من الصيدلية أو التحاليل'}</Text></GlassCard>
        ) : (
          <View style={{ gap: 8 }}>
            {timeline.map((tl: any) => {
              const kind = tl.kind;
              const Icon = kind === 'order' ? Pill : kind === 'lab' || kind === 'lab_result' ? FlaskConical : kind === 'rx' ? FileText : kind === 'home_care' ? Activity : kind === 'consultation' ? Activity : kind === 'reminder' ? Bell : Activity;
              const color = tl.color || Theme.primary;
              const onPress = () => {
                if (tl.links?.prescription_id) router.push(`/health/prescription/${tl.links.prescription_id}` as any);
                else if (tl.links?.order_id) router.push(`/order/${tl.links.order_id}` as any);
                else if (tl.links?.lab_result_id) router.push(`/health/lab-result/${tl.links.lab_result_id}` as any);
                else if (tl.links?.lab_booking_id) router.push(`/labs/bookings` as any);
                else if (tl.links?.home_care_booking_id) router.push(`/home-care/bookings` as any);
                else if (tl.links?.appointment_id) router.push(`/care/booking/${tl.links.appointment_id}` as any);
              };
              return (
                <TouchableOpacity key={`${tl.kind}-${tl.id}`} onPress={onPress} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 12 }}>
                    <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[styles.icBox, { backgroundColor: color + '22', width: 38, height: 38, borderRadius: 12 }]}><Icon color={color} size={16} /></View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 12 }} numberOfLines={1}>{tl.title}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 10, marginTop: 2 }} numberOfLines={1}>{new Date(tl.at).toLocaleDateString('ar-SA')} • {tl.subtitle || tl.status_raw}</Text>
                      </View>
                      <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: color + '15' }}>
                        <Text style={{ color, fontSize: 9, fontWeight: '900' }}>{t(`timeline.status.${tl.unified_status}`) || tl.unified_status?.toUpperCase()}</Text>
                      </View>
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* PRESCRIPTIONS ARCHIVE */}
        {rxList.length > 0 && (
          <>
            <Text style={styles.section}>{t('health.section.rx_archive')}</Text>
            <View style={{ gap: 8 }}>
              {rxList.slice(0, 3).map((r) => (
                <TouchableOpacity key={r.id} onPress={() => router.push(`/health/prescription/${r.id}` as any)} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 14 }}>
                    <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[styles.icBox, { backgroundColor: Theme.accentSoft }]}><FileText color={Theme.accent} size={18} /></View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>وصفة #{String(r.id).slice(0, 6)} • {r.items?.length || 0} عنصر</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{r.state}</Text>
                      </View>
                      <Chevron />
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* LAB REPORTS */}
        {labBookings.length > 0 && (
          <>
            <Text style={styles.section}>{t('health.section.reports')}</Text>
            <View style={{ gap: 8 }}>
              {labBookings.slice(0, 3).map((b) => (
                <TouchableOpacity key={b.id} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 14 }}>
                    <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[styles.icBox, { backgroundColor: Theme.primarySoft }]}><FlaskConical color={Theme.primary} size={18} /></View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>{b.items?.[0]?.name_ar} {(b.items?.length || 0) > 1 ? `+${b.items.length - 1}` : ''}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{new Date(b.scheduled_at).toLocaleDateString('ar-SA')} • {b.state}</Text>
                      </View>
                      <Chevron />
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function VitalCard({ color, icon, label, value, unit, onPress, hasData }: { color: string; icon: React.ReactNode; label: string; value: string; unit: string; onPress?: () => void; hasData?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={[styles.vital, { borderTopColor: color, opacity: hasData ? 1 : 0.65 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{icon}<Text style={styles.vitalLabel} numberOfLines={1}>{label}</Text></View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 8 }}>
        <Text style={[styles.vitalValue, { color: hasData ? color : Theme.textMuted }]} numberOfLines={1}>{value}</Text>
        <Text style={styles.vitalUnit}>{unit}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 26, paddingHorizontal: 2 },
  sub: { color: Theme.textMuted, fontSize: 13, paddingHorizontal: 2, marginTop: 4 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 16, marginBottom: 10 },
  vital: { flex: 1, padding: 14, borderRadius: 16, backgroundColor: '#fff', borderTopWidth: 3, borderColor: Theme.borderSoft },
  vitalLabel: { color: Theme.textMuted, fontSize: 11, fontWeight: '600', flex: 1 },
  vitalValue: { fontWeight: '900', fontSize: 22, flexShrink: 1 },
  vitalUnit: { color: Theme.textMuted, fontSize: 11 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: Theme.primarySoft },
  icBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.accentSoft, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center' },
  settingsBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
