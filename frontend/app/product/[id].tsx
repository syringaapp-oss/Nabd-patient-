import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { LoadingState, ErrorState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addToCart } = useApp();
  const [m, setM] = useState<any>(null);
  const [alts, setAlts] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setErr(null);
    try {
      const med = await api.medicines.one(String(id));
      setM(med);
      api.medicines.alternatives(String(id)).then((a) => setAlts(a || [])).catch(() => {});
    } catch (e: any) { setErr(e?.message); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  if (!m && !err) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><LoadingState /></View></ScreenGradient>;
  if (err && !m) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ErrorState message={err} onRetry={load} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 100 }}>
        <View style={{ alignItems: 'center', marginVertical: 10 }}>
          <View style={styles.heroIcon}><Text style={{ fontSize: 90 }}>💊</Text></View>
        </View>
        <Text style={styles.name}>{m.name_ar}</Text>
        {!!m.name_en && <Text style={styles.nameEn}>{m.name_en}</Text>}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 12 }}>
          {m.requires_prescription && <View style={[styles.pill, { backgroundColor: 'rgba(248,113,113,0.15)' }]}><Text style={[styles.pillText, { color: Theme.danger }]}>{t('med.prescription_required')}</Text></View>}
          {!m.verified && <View style={[styles.pill, { backgroundColor: 'rgba(251,191,36,0.15)' }]}><Text style={[styles.pillText, { color: Theme.warning }]}>{t('med.unverified')}</Text></View>}
        </View>
        <GlassCard style={{ padding: 18, marginTop: 20 }}>
          {!!m.active_ingredient && <Row label="المادة الفعالة" value={m.active_ingredient} />}
          {!!m.manufacturer && <Row label="الشركة" value={m.manufacturer} />}
          <Row label="الفئة" value={t(`cat.${m.category}`)} />
          <View style={styles.divider} />
          <Row label="السعر" value={`${m.price} ${t('common.currency')}`} bold />
        </GlassCard>
        {alts.length > 0 && (
          <>
            <Text style={styles.section}>{t('med.alternatives') || 'البدائل'}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {alts.map((a) => (
                <TouchableOpacity key={a.id} onPress={() => router.replace(`/product/${a.id}` as any)} style={styles.altCard}>
                  <Text style={{ fontSize: 30, textAlign: 'center', marginBottom: 6 }}>💊</Text>
                  <Text numberOfLines={2} style={{ color: Theme.text, fontWeight: '700', fontSize: 12 }}>{a.name_ar}</Text>
                  <Text style={{ color: Theme.accent, fontWeight: '900', marginTop: 6 }}>{a.price}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}
        <View style={{ marginTop: 22 }}>
          <PrimaryButton title={t('med.add_to_cart')} onPress={() => { addToCart({ medicine_id: m.id, name_ar: m.name_ar, name_en: m.name_en, price: m.price, qty: 1, image: m.image }); router.back(); }} />
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

function Row({ label, value, bold }: any) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ color: bold ? Theme.text : Theme.textMuted, fontWeight: bold ? '900' : '500', fontSize: bold ? 16 : 13 }}>{label}</Text>
      <Text style={{ color: bold ? Theme.accent : Theme.text, fontWeight: bold ? '900' : '700', fontSize: bold ? 18 : 13 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  heroIcon: { width: 160, height: 160, borderRadius: 36, backgroundColor: 'rgba(34,211,238,0.1)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(34,211,238,0.3)' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 22, textAlign: 'center', marginTop: 8 },
  nameEn: { color: Theme.textMuted, fontSize: 14, textAlign: 'center', marginTop: 4 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 11, fontWeight: '800' },
  divider: { height: 1, backgroundColor: Theme.border, marginVertical: 8 },
  section: { color: Theme.textMuted, fontWeight: '800', fontSize: 12, marginTop: 22, marginBottom: 8, letterSpacing: 1 },
  altCard: { width: 110, padding: 12, borderRadius: Theme.r, borderWidth: 1, borderColor: Theme.border, backgroundColor: 'rgba(255,255,255,0.05)' },
});
