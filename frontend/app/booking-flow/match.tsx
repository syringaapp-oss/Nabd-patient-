import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Switch } from 'react-native';
import { useRouter, Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, MapPin, ShieldCheck, Star, Check, Home as HomeIcon, Building2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';

/**
 * Smart provider match screen — reads cart, finds providers that fulfill all
 * selected services for the chosen kind, allows insurance/home toggle, sorts
 * by best score. Tapping a provider initiates cart-driven checkout.
 */
export default function ProviderMatchScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { kind = 'lab' } = useLocalSearchParams<{ kind?: 'lab' | 'radiology' | 'nursing' }>();
  const [cart, setCart] = useState<any>(null);
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [homeVisit, setHomeVisit] = useState(false);
  const [insurance, setInsurance] = useState('');
  const [confirmingId, setConfirmingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const c: any = await api.cart.get();
      setCart(c);
      const group = c?.groups?.find((g: any) => g.kind === kind);
      const service_ids = group?.items?.map((i: any) => i.service_id) || [];
      const insVal = group?.items?.[0]?.insurance_provider || '';
      setInsurance(insVal);
      if (kind === 'nursing') {
        const r: any = await api.unifiedBookings.nursingBroadcast({ service_keys: service_ids, insurance: insVal });
        setProviders(r.providers || []);
        if (r.radius_used > 3) Alert.alert('توسيع البحث', `تم توسيع نطاق البحث إلى ${r.radius_used} كم لإيجاد مزودين`);
      } else {
        const r: any = await api.unifiedBookings.match({ kind: kind as any, service_ids, insurance: insVal, home_visit: homeVisit });
        setProviders(r || []);
      }
    } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setLoading(false); }
  }, [kind, homeVisit]);

  useEffect(() => { load(); }, [load]);

  const confirmBooking = async (provider: any) => {
    if (confirmingId) return;
    setConfirmingId(provider.id);
    try {
      const scheduled_at = new Date(Date.now() + 86400000).toISOString();
      const r: any = await api.unifiedBookings.checkoutCart({
        provider_account_id: provider.user_id,
        scheduled_at,
        location_type: homeVisit ? 'home' : 'facility',
      });
      const success = (r.results || []).filter((x: any) => x.ok);
      if (!success.length) {
        const err = r.results?.[0]?.error || 'failed';
        Alert.alert(t('common.error'), tError(err));
      } else {
        Alert.alert('تم حجزك', `تم إنشاء ${success.length} حجز(ات) بنجاح`, [
          { text: 'عرض حجوزاتي', onPress: () => router.replace('/bookings' as any) },
        ]);
      }
    } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setConfirmingId(''); }
  };

  const kindLabel = kind === 'lab' ? 'تحاليل' : kind === 'radiology' ? 'أشعة' : 'تمريض';

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.h1}>اختر المزوّد</Text><Text style={styles.sub}>{kindLabel} · {cart?.groups?.find((g: any) => g.kind === kind)?.items?.length || 0} خدمة · {providers.length} مزوّد</Text></View>
      </View>

      <View style={{ padding: 14 }}>
        <GlassCard style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity onPress={() => setHomeVisit(false)} style={[styles.locBtn, !homeVisit && styles.locBtnActive]}><Building2 color={!homeVisit ? '#fff' : Theme.text} size={14} /><Text style={[styles.locTxt, !homeVisit && { color: '#fff' }]}>في المركز</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setHomeVisit(true)} style={[styles.locBtn, homeVisit && styles.locBtnActive]}><HomeIcon color={homeVisit ? '#fff' : Theme.text} size={14} /><Text style={[styles.locTxt, homeVisit && { color: '#fff' }]}>منزلية</Text></TouchableOpacity>
        </GlassCard>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}>
        {loading ? <ActivityIndicator color={Theme.primary} /> : providers.length === 0 ? (
          <GlassCard style={{ padding: 30, alignItems: 'center' }}>
            <MapPin color={Theme.textMuted} size={40} />
            <Text style={{ color: Theme.text, fontWeight: '900', marginTop: 10 }}>لا يوجد مزوّدون متاحون</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6, textAlign: 'center' }}>جرّب تغيير نوع الموقع أو إزالة بعض الخدمات من السلة</Text>
          </GlassCard>
        ) : providers.map((p: any) => (
          <TouchableOpacity key={p.id} onPress={() => confirmBooking(p)} disabled={!!confirmingId} activeOpacity={0.85}>
            <GlassCard style={{ padding: 14, marginBottom: 8, borderWidth: 1, borderColor: confirmingId === p.id ? Theme.primary : Theme.borderSoft }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }}>{p.name_ar || p.name_en}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                    <MapPin color={Theme.textMuted} size={12} />
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{p.city || '—'} · {p.district || ''}</Text>
                  </View>
                  {p.rating > 0 && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <Star color="#F59E0B" size={12} />
                      <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{p.rating.toFixed(1)} ({p.reviews_count || 0} مراجعة)</Text>
                    </View>
                  )}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                    {p.home_visit_supported && <View style={styles.badge}><HomeIcon color={Theme.success} size={10} /><Text style={[styles.badgeTxt, { color: Theme.success }]}>منزلية</Text></View>}
                    {p.accepts_insurance && <View style={styles.badge}><ShieldCheck color={Theme.accent} size={10} /><Text style={[styles.badgeTxt, { color: Theme.accent }]}>تأمين</Text></View>}
                    {(p.matched_capabilities || []).slice(0, 2).map((c: string, i: number) => (
                      <View key={i} style={styles.badge}><Text style={[styles.badgeTxt, { color: Theme.primary }]}>{c.split(':')[1] || c}</Text></View>
                    ))}
                  </View>
                </View>
                {confirmingId === p.id ? <ActivityIndicator color={Theme.primary} /> : <Check color={Theme.primary} size={20} />}
              </View>
            </GlassCard>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  locBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  locBtnActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  locTxt: { color: Theme.text, fontWeight: '900', fontSize: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, backgroundColor: Theme.bgSoft },
  badgeTxt: { fontSize: 10, fontWeight: '900' },
});
