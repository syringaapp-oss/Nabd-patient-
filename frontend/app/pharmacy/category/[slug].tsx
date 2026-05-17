import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState, LoadingState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t } from '@/src/i18n';
import { api } from '@/src/api/client';

export default function CategoryBrowse() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [meds, setMeds] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try { const res = await api.medicines.list('', String(slug || '')); setMeds(res || []); }
    catch { setMeds([]); }
    finally { setRefreshing(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [slug]);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t(`cat.${slug}`) || slug}</Text>
        <View style={{ width: 40 }} />
      </View>
      {meds === null ? <LoadingState /> :
        meds.length === 0 ? <EmptyState icon="💊" title={t('search.no_results')} subtitle="" /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {meds.map((m) => (
              <TouchableOpacity key={m.id} onPress={() => router.push(`/product/${m.id}` as any)} style={styles.card}>
                <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 36 }}>💊</Text></View>
                <Text numberOfLines={2} style={styles.name}>{m.name_ar}</Text>
                {!!m.active_ingredient && <Text numberOfLines={1} style={styles.ing}>{m.active_ingredient}</Text>}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <Text style={styles.price}>{m.price} {t('common.currency')}</Text>
                  {m.requires_prescription && <View style={styles.rxPill}><Text style={styles.rxPillTxt}>Rx</Text></View>}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  card: { width: '48%', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: '#fff' },
  name: { color: Theme.text, fontWeight: '800', fontSize: 12, marginTop: 8, minHeight: 32 },
  ing: { color: Theme.textMuted, fontSize: 10, marginTop: 3 },
  price: { color: Theme.primary, fontWeight: '900', fontSize: 13 },
  rxPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: Theme.dangerSoft },
  rxPillTxt: { color: Theme.danger, fontSize: 10, fontWeight: '800' },
});
