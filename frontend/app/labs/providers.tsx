import { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image, Alert } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, Star, MapPin, Shield, Home, Building2, Filter, CheckCircle2 } from 'lucide-react-native';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';

/**
 * Explicit Provider Selection screen for Labs & Radiology.
 * Routes:
 *   /labs/providers?ids=a,b,c&loc=home|facility&pay=cash|insurance
 *   /radiology/providers?...
 *
 * Replaces the previous broadcast behaviour for these two domains.
 */
export default function LabsProvidersScreen() {
  const params = useLocalSearchParams<{ ids?: string; loc?: string; pay?: string; kind?: string }>();
  const router = useRouter();
  const kind: 'lab' | 'radiology' = (params.kind === 'radiology' ? 'radiology' : 'lab');
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loc, setLoc] = useState<'home' | 'facility'>((params.loc as any) || 'facility');
  const [pay, setPay] = useState<'cash' | 'insurance'>((params.pay as any) || 'cash');
  const [insurance, setInsurance] = useState<string>('');

  useEffect(() => {
    (async () => {
      try {
        const list: any = await api.providers.list(kind === 'radiology' ? ('radiology' as any) : ('lab' as any));
        setProviders(Array.isArray(list) ? list : []);
      } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
      finally { setLoading(false); }
    })();
  }, [kind]);

  const filtered = useMemo(() => {
    return providers.filter((p: any) => {
      const homeOk = p.home_visit_supported === true || p.home_visit === true;
      if (loc === 'home' && !homeOk) return false;
      const ins = Array.isArray(p.accepted_insurance) ? p.accepted_insurance : [];
      if (pay === 'insurance' && ins.length === 0 && !p.accepts_insurance) return false;
      if (pay === 'insurance' && insurance && ins.length > 0 && !ins.includes(insurance)) return false;
      return true;
    });
  }, [providers, loc, pay, insurance]);

  const proceed = (p: any) => {
    const ids = params.ids || '';
    const firstId = String(ids).split(',')[0];
    if (!firstId) { Alert.alert('تنبيه', 'لم يتم تحديد أيّ تحليل أو أشعة'); return; }
    const base = kind === 'radiology' ? `/radiology/booking/${firstId}` : `/labs/booking/${firstId}`;
    router.push(`${base}?ids=${ids}&loc=${loc}&pay=${pay}&provider_account_id=${encodeURIComponent(p.id || p.user_id)}` as any);
  };

  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={s.headerRow}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.h1}>{kind === 'radiology' ? 'اختر مركز الأشعة' : 'اختر المختبر'}</Text>
          <Text style={s.sub}>{filtered.length} مزوّد متاح</Text>
        </View>
      </View>

      {/* FILTERS — service mode + payment */}
      <View style={s.filterRow}>
        <TouchableOpacity onPress={() => setLoc('facility')} style={[s.fchip, loc === 'facility' && s.fchipActive]}>
          <Building2 color={loc === 'facility' ? '#fff' : Theme.primary} size={14} />
          <Text style={[s.fchipTxt, loc === 'facility' && { color: '#fff' }]}>في المنشأة</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setLoc('home')} style={[s.fchip, loc === 'home' && s.fchipActive]}>
          <Home color={loc === 'home' ? '#fff' : Theme.primary} size={14} />
          <Text style={[s.fchipTxt, loc === 'home' && { color: '#fff' }]}>زيارة منزلية</Text>
        </TouchableOpacity>
      </View>
      <View style={s.filterRow}>
        <TouchableOpacity onPress={() => setPay('cash')} style={[s.fchip, pay === 'cash' && s.fchipActive]}>
          <Text style={[s.fchipTxt, pay === 'cash' && { color: '#fff' }]}>كاش / بطاقة</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setPay('insurance')} style={[s.fchip, pay === 'insurance' && s.fchipActive]}>
          <Shield color={pay === 'insurance' ? '#fff' : Theme.primary} size={14} />
          <Text style={[s.fchipTxt, pay === 'insurance' && { color: '#fff' }]}>تأمين</Text>
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }}>
          {filtered.length === 0 ? (
            <View style={s.empty}>
              <Filter color={Theme.textMuted} size={28} />
              <Text style={s.emptyTxt}>لا توجد مزوّدات مطابقة للفلتر</Text>
            </View>
          ) : filtered.map((p: any) => {
            const avatar = p.image_url || p.photo_url || p.logo_url;
            const initials = (p.name_ar || p.name_en || 'M')[0];
            return (
              <TouchableOpacity key={p.id || p.user_id} onPress={() => proceed(p)} style={s.card} activeOpacity={0.85}>
                {avatar ? (
                  <Image source={{ uri: avatar }} style={s.avatar} />
                ) : (
                  <View style={[s.avatar, { backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center' }]}>
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 22 }}>{initials}</Text>
                  </View>
                )}
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={s.name} numberOfLines={1}>{p.name_ar || p.name_en || 'مزوّد'}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {!!p.rating && (
                      <View style={s.miniBadge}><Star color="#f59e0b" size={11} fill="#f59e0b" /><Text style={s.miniBadgeTxt}>{Number(p.rating).toFixed(1)}</Text></View>
                    )}
                    {!!p.city && (
                      <View style={s.miniBadge}><MapPin color={Theme.textMuted} size={11} /><Text style={s.miniBadgeTxt}>{p.city}</Text></View>
                    )}
                    {(p.home_visit_supported || p.home_visit) && (
                      <View style={[s.miniBadge, { backgroundColor: Theme.successSoft }]}><Home color={Theme.success} size={11} /><Text style={[s.miniBadgeTxt, { color: Theme.success }]}>خدمة منزلية</Text></View>
                    )}
                    {!!p.accepted_insurance?.length && (
                      <View style={[s.miniBadge, { backgroundColor: Theme.primarySoft }]}><Shield color={Theme.primary} size={11} /><Text style={[s.miniBadgeTxt, { color: Theme.primary }]}>{p.accepted_insurance.length} شركة تأمين</Text></View>
                    )}
                    {!!p.reviews_count && (
                      <Text style={[s.muted, { fontSize: 10 }]}>({p.reviews_count} تقييم)</Text>
                    )}
                  </View>
                  {!!(p.address || p.district) && <Text style={s.muted} numberOfLines={1}>{p.district || p.address}</Text>}
                </View>
                <CheckCircle2 color={Theme.primary} size={22} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f9fafb' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 8 },
  fchip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: Theme.primary, backgroundColor: 'transparent' },
  fchipActive: { backgroundColor: Theme.primary },
  fchipTxt: { color: Theme.primary, fontWeight: '800', fontSize: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e5e7eb' },
  avatar: { width: 56, height: 56, borderRadius: 14 },
  name: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  miniBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: Theme.bgSoft },
  miniBadgeTxt: { color: Theme.text, fontSize: 10, fontWeight: '700' },
  muted: { color: Theme.textMuted, fontSize: 11 },
  empty: { padding: 30, alignItems: 'center', gap: 8 },
  emptyTxt: { color: Theme.textMuted, fontSize: 12, fontWeight: '700' },
});
