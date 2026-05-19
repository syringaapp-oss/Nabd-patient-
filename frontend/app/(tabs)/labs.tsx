import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, TextInput } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search as SearchIcon, X, Home, Building2, FlaskConical, Scan, Banknote, Shield, FileText, Star, HelpCircle, Plus, Check } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import CustomServiceRequestModal from '@/src/components/CustomServiceRequestModal';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

type LocMode = 'home' | 'facility';
type SvcKind = 'labs' | 'radiology';
type PayMode = 'cash' | 'insurance';

export default function LabsTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [services, setServices] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [bookingsCount, setBookingsCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const params = useLocalSearchParams<{ kind?: string }>();
  // STATE TOGGLES (the new structured selectors)
  const [locMode, setLocMode] = useState<LocMode>('facility');
  const [svcKind, setSvcKind] = useState<SvcKind>(params.kind === 'radiology' ? 'radiology' : 'labs');
  const [payMode, setPayMode] = useState<PayMode>('cash');
  const [showCustomRequest, setShowCustomRequest] = useState(false);

  // MULTI-SELECT BUILDER STATE
  const [selected, setSelected] = useState<Record<string, any>>({});
  const selectedList = Object.values(selected);
  const selectedTotal = selectedList.reduce((s: number, x: any) => s + (x.price || 0), 0);
  const toggleSelect = (s: any) => {
    setSelected(prev => {
      const next = { ...prev };
      if (next[s.id]) delete next[s.id]; else next[s.id] = s;
      return next;
    });
  };
  const continueWithSelection = () => {
    if (selectedList.length === 0) return;
    if (payMode === 'insurance') {
      const consultType = locMode === 'home' ? 'video' : 'clinic';
      const ids = selectedList.map((x: any) => x.id).join(',');
      const names = selectedList.map((x: any) => x.name_ar).join(' • ');
      router.push(`/(tabs)?service_type=${consultType}&specialty=general&insurance_flow=1&lab_service_ids=${ids}&lab_service_name=${encodeURIComponent(names)}` as any);
      return;
    }
    const ids = selectedList.map((x: any) => x.id).join(',');
    // Phase 6 unified flow: explicit provider selection (no broadcast for labs/radiology)
    const route = svcKind === 'radiology' ? '/radiology/providers' : '/labs/providers';
    router.push(`${route}?ids=${ids}&loc=${locMode}&pay=${payMode}` as any);
    setTimeout(() => setSelected({}), 600);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [labsList, radList, p, b] = await Promise.all([
        api.labs.services(undefined, q.trim() || undefined).catch(() => []),
        api.radiology.services({ search: q.trim() || undefined }).catch(() => []),
        api.labs.packages().catch(() => []),
        api.labs.myBookings().catch(() => []),
      ]);
      // Combine: labs (source labs) + radiology services tagged so client knows the source.
      const labs = (labsList || []).map((x: any) => ({ ...x, __source: 'labs' }));
      const rads = (radList || []).map((x: any) => ({ ...x, __source: 'radiology', category: 'imaging' }));
      setServices([...labs, ...rads]);
      setPackages(p || []);
      setBookingsCount((b || []).length);
    } finally { setLoading(false); setRefreshing(false); }
  }, [q]);
  useEffect(() => { load(); }, [load]);

  // STRICT data-level separation: radiology entries come from the Radiology module backend, labs from Labs.
  const filteredServices = useMemo(() => {
    return services.filter((s) => svcKind === 'radiology' ? s.__source === 'radiology' : s.__source === 'labs');
  }, [services, svcKind]);

  const onServiceTap = (s: any) => {
    // Persist user selections via query params so booking screen knows context.
    if (payMode === 'insurance') {
      // Insurance flow → must consult doctor first
      const consultType = locMode === 'home' ? 'video' : 'clinic';
      router.push(`/(tabs)?service_type=${consultType}&specialty=general&insurance_flow=1&lab_service_id=${s.id}&lab_service_name=${encodeURIComponent(s.name_ar)}` as any);
      return;
    }
    if (s.__source === 'radiology' || svcKind === 'radiology') {
      router.push(`/radiology/booking/${s.id}?loc=${locMode}&pay=${payMode}` as any);
      return;
    }
    router.push(`/labs/booking/${s.id}?loc=${locMode}&kind=${svcKind}&pay=${payMode}` as any);
  };

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 16 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>
        {/* HEADER */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t('labs.tab.title')}</Text>
            <Text style={styles.sub}>{t('labs.tab.subtitle')}</Text>
          </View>
          {/* "My Bookings" button — opens SEPARATE page (toggles labs / radiology bookings) */}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity onPress={() => router.push((svcKind === 'radiology' ? '/radiology/bookings' : '/labs/bookings') as any)} style={styles.bookingsBtn} activeOpacity={0.85}>
              <FileText color={Theme.primary} size={14} />
              <Text style={styles.bookingsBtnTxt}>{svcKind === 'radiology' ? 'حجوزات الأشعة' : 'حجوزاتي'}{bookingsCount > 0 && svcKind !== 'radiology' ? ` (${bookingsCount})` : ''}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 1) SEARCH */}
        <GlassCard style={{ padding: 4, marginTop: 12 }}>
          <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 10 }}>
            <SearchIcon color={Theme.textMuted} size={18} />
            <TextInput value={q} onChangeText={setQ} placeholder="ابحث باسم التحليل أو الأشعة" placeholderTextColor={Theme.textSubtle} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} returnKeyType="search" />
            {!!q && <TouchableOpacity onPress={() => setQ('')} hitSlop={8}><X color={Theme.textMuted} size={16} /></TouchableOpacity>}
          </View>
        </GlassCard>

        {/* 2) PACKAGES / BANNERS */}
        {packages.length > 0 && (
          <>
            <Text style={styles.section}>{t('labs.section.packages')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 4 }}>
              {packages.map((p) => (
                <TouchableOpacity key={p.id} onPress={() => router.push(`/labs/booking/${p.id}?package=1&pay=${payMode}` as any)} activeOpacity={0.85}>
                  <View style={styles.pkgCard}>
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }} numberOfLines={2}>{p.name_ar}</Text>
                    <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11, marginTop: 6 }} numberOfLines={2}>{(p.tests_included || []).length} تحاليل</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10 }}>
                      <Text style={{ color: '#fff', fontWeight: '900', fontSize: 20 }}>{p.price}</Text>
                      <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11 }}>{t('common.currency')}</Text>
                      {!!p.old_price && <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11, textDecorationLine: 'line-through', marginLeft: 6 }}>{p.old_price}</Text>}
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {/* 3) HOME / FACILITY SELECTOR */}
        <Text style={styles.section}>مكان الخدمة</Text>
        <View style={styles.dualRow}>
          <Selector active={locMode === 'home'} onPress={() => setLocMode('home')} icon={<Home color={locMode === 'home' ? '#fff' : Theme.primary} size={16} />} label="زيارة منزلية" />
          <Selector active={locMode === 'facility'} onPress={() => setLocMode('facility')} icon={<Building2 color={locMode === 'facility' ? '#fff' : Theme.primary} size={16} />} label="داخل المركز" />
        </View>

        {/* 4) LABS / RADIOLOGY SELECTOR */}
        <Text style={styles.section}>نوع الخدمة</Text>
        <View style={styles.dualRow}>
          <Selector active={svcKind === 'labs'} onPress={() => setSvcKind('labs')} icon={<FlaskConical color={svcKind === 'labs' ? '#fff' : Theme.primary} size={16} />} label="تحاليل" />
          <Selector active={svcKind === 'radiology'} onPress={() => setSvcKind('radiology')} icon={<Scan color={svcKind === 'radiology' ? '#fff' : Theme.primary} size={16} />} label="أشعة" />
        </View>

        {/* 5) CASH / INSURANCE SELECTOR */}
        <Text style={styles.section}>طريقة الدفع</Text>
        <View style={styles.dualRow}>
          <Selector active={payMode === 'cash'} onPress={() => setPayMode('cash')} icon={<Banknote color={payMode === 'cash' ? '#fff' : Theme.primary} size={16} />} label="كاش" />
          <Selector active={payMode === 'insurance'} onPress={() => setPayMode('insurance')} icon={<Shield color={payMode === 'insurance' ? '#fff' : Theme.primary} size={16} />} label="تأمين" />
        </View>

        {payMode === 'insurance' && (
          <View style={styles.insBanner}>
            <Shield color={Theme.accent} size={16} />
            <Text style={styles.insBannerTxt}>للحجز بالتأمين يلزم استشارة طبية أولاً لاعتماد الإجراء — اضغط على الخدمة لبدء الاستشارة</Text>
          </View>
        )}

        {/* 6) RESULTS */}
        <Text style={styles.section}>{svcKind === 'labs' ? 'التحاليل المتاحة' : 'الأشعة المتاحة'}</Text>
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 20 }} /> : filteredServices.length === 0 ? (
          <GlassCard style={{ padding: 18 }}><Text style={{ color: Theme.textMuted, textAlign: 'center' }}>{t('search.no_results')}</Text></GlassCard>
        ) : (
          <View style={{ gap: 10 }}>
            {filteredServices.map((s) => {
              const isSelected = !!selected[s.id];
              return (
              <GlassCard key={s.id} style={{ padding: 14, borderWidth: isSelected ? 2 : 0, borderColor: isSelected ? Theme.primary : 'transparent' }}>
                <TouchableOpacity onPress={() => onServiceTap(s)} activeOpacity={0.85}>
                  <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
                    <View style={styles.icBox}>{svcKind === 'radiology' ? <Scan color={Theme.primary} size={22} /> : <FlaskConical color={Theme.primary} size={22} />}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.svcName} numberOfLines={1}>{s.name_ar}</Text>
                      <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }} numberOfLines={1}>{s.description_ar || s.name_en}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                        {s.fasting_required && <View style={styles.tag}><Text style={styles.tagTxt}>صيام مطلوب</Text></View>}
                        {!!s.turnaround_hours && <View style={styles.tag}><Text style={styles.tagTxt}>النتيجة خلال {s.turnaround_hours} ساعة</Text></View>}
                        {locMode === 'home' && s.home_visit_available !== false && <View style={[styles.tag, { backgroundColor: Theme.successSoft }]}><Text style={[styles.tagTxt, { color: Theme.success }]}>متاح منزلياً</Text></View>}
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 17 }}>{s.price}</Text>
                      <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{t('common.currency')}</Text>
                    </View>
                    <TouchableOpacity onPress={(e) => { (e as any).stopPropagation?.(); toggleSelect(s); }} hitSlop={10} style={[styles.addBtn, isSelected && { backgroundColor: Theme.primary }]}>
                      {isSelected ? <Check color="#fff" size={18} /> : <Plus color={Theme.primary} size={18} />}
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              </GlassCard>
            );})}
          </View>
        )}
        {/* CUSTOM SERVICE REQUEST CTA — for services not in catalog */}
        <TouchableOpacity onPress={() => setShowCustomRequest(true)} activeOpacity={0.85}>
          <GlassCard style={styles.customCta}>
            <View style={styles.customCtaIcon}><HelpCircle color={Theme.primary} size={20} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{svcKind === 'radiology' ? 'لم تجد الأشعة المطلوبة؟' : 'لم تجد التحليل المطلوب؟'}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>اطلبها مباشرة بكتابة الاسم أو إرفاق صورة الوصفة</Text>
            </View>
            <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{isRTL() ? '‹' : '›'}</Text>
          </GlassCard>
        </TouchableOpacity>
      </ScrollView>

      <CustomServiceRequestModal visible={showCustomRequest} onClose={() => setShowCustomRequest(false)} kind={svcKind === 'radiology' ? 'RADIOLOGY' : 'LAB'} />

      {/* STICKY SELECTION BAR */}
      {selectedList.length > 0 && (
        <View style={[styles.stickyBar, { paddingBottom: insets.bottom + 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.stickyCount}>{selectedList.length} {svcKind === 'radiology' ? 'أشعة' : 'تحاليل'} مختارة</Text>
            <Text style={styles.stickyPrice}>الإجمالي التقديري: {selectedTotal} {t('common.currency')}</Text>
          </View>
          <TouchableOpacity onPress={() => setSelected({})} hitSlop={10} style={styles.stickyClear}>
            <X color="#fff" size={16} />
          </TouchableOpacity>
          <TouchableOpacity onPress={continueWithSelection} style={styles.stickyContinue} activeOpacity={0.85}>
            <Text style={styles.stickyContinueTxt}>متابعة ←</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScreenGradient>
  );
}

function Selector({ active, onPress, icon, label }: { active: boolean; onPress: () => void; icon: React.ReactNode; label: string }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={[styles.sel, active && styles.selActive]}>
      {icon}
      <Text style={[styles.selTxt, active && { color: '#fff' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 26, paddingHorizontal: 2 },
  sub: { color: Theme.textMuted, fontSize: 13, paddingHorizontal: 2, marginTop: 4 },
  bookingsBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: Theme.primarySoft },
  bookingsBtnTxt: { color: Theme.primary, fontWeight: '800', fontSize: 11 },
  input: { flex: 1, color: Theme.text, fontSize: 14, paddingVertical: 12, paddingHorizontal: 8 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  pkgCard: { width: 220, padding: 16, borderRadius: 18, backgroundColor: Theme.primary, minHeight: 130 },
  dualRow: { flexDirection: 'row', gap: 10 },
  sel: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1.5, borderColor: Theme.borderSoft },
  selActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  selTxt: { color: Theme.text, fontWeight: '800', fontSize: 13 },
  insBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, marginTop: 12, backgroundColor: Theme.accentSoft, borderRadius: 12, borderWidth: 1, borderColor: Theme.accent },
  insBannerTxt: { color: Theme.text, fontSize: 11, fontWeight: '700', flex: 1, lineHeight: 16 },
  icBox: { width: 48, height: 48, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  svcName: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  tag: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, backgroundColor: Theme.bgSoft },
  tagTxt: { color: Theme.textMuted, fontSize: 10, fontWeight: '700' },
  customCta: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, marginTop: 16, borderWidth: 1.5, borderColor: Theme.primary, borderStyle: 'dashed' },
  customCtaIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  addBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.primary },
  stickyBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: Theme.borderSoft, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 8 },
  stickyCount: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  stickyPrice: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  stickyClear: { width: 32, height: 32, borderRadius: 10, backgroundColor: Theme.danger, alignItems: 'center', justifyContent: 'center' },
  stickyContinue: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, backgroundColor: Theme.primary },
  stickyContinueTxt: { color: '#fff', fontWeight: '900', fontSize: 14 },
});
