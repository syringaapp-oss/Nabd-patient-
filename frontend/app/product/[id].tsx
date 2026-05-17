import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, ShoppingCart, AlertTriangle, Pill, Activity, Shield, Info } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { LoadingState, ErrorState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL, getLang } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addToCart, cart } = useApp();
  const [m, setM] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const inCart = cart.items.some((c) => c.medicine_id === (m?.id || ''));

  const load = async () => {
    setErr(null);
    try { setM(await api.medicines.details(String(id))); }
    catch (e: any) { setErr(e?.message); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const isAr = getLang() === 'ar';
  const dosage = m && (isAr ? m.dosage_ar : m.dosage_en);
  const warnings = m && (isAr ? m.warnings_ar : m.warnings_en);
  const sideEffects = m && (isAr ? m.side_effects_ar : m.side_effects_en);
  const contraindications = m && (isAr ? m.contraindications_ar : m.contraindications_en);

  if (!m && !err) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><LoadingState /></View></ScreenGradient>;
  if (err && !m) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ErrorState message={err} onRetry={load} /></View></ScreenGradient>;

  const stock = m.stock_status || {};

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 120 }}>
        <View style={{ alignItems: 'center', marginVertical: 10 }}>
          <View style={styles.heroIcon}><Text style={{ fontSize: 80 }}>💊</Text></View>
        </View>
        <Text style={styles.name}>{m.name_ar}</Text>
        {!!m.name_en && <Text style={styles.nameEn}>{m.name_en}</Text>}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 12 }}>
          {m.requires_prescription && <Pill_chip color={Theme.danger} bg={Theme.dangerSoft} label={t('med.prescription_required')} />}
          {!m.verified && <Pill_chip color={Theme.warning} bg={Theme.warningSoft} label={t('med.unverified')} />}
          {m.cold_chain && <Pill_chip color={'#3B82F6'} bg={'rgba(59,130,246,0.15)'} label={t('med.cold_chain')} />}
          {m.controlled && <Pill_chip color={Theme.danger} bg={Theme.dangerSoft} label={t('med.controlled')} />}
        </View>

        {/* Admin-set unavailability — soft notice ONLY. Inventory is NOT a blocker. */}
        {m.unavailable === true && (
          <GlassCard style={{ padding: 12, marginTop: 12, backgroundColor: Theme.warningSoft }}>
            <Text style={{ color: Theme.warning, fontWeight: '800', fontSize: 12 }}>{t('pharmacy.maybe_unavailable')}</Text>
          </GlassCard>
        )}

        <GlassCard style={{ padding: 14, marginTop: 18 }}>
          {!!m.active_ingredient && <Row label={t('med.active_ingredient')} value={m.active_ingredient} />}
          {!!m.manufacturer && <Row label={t('med.manufacturer')} value={m.manufacturer} />}
          {!!m.form && <Row label={t('med.form')} value={m.form} />}
          {!!m.strength && <Row label={t('med.strength')} value={m.strength} />}
          <Row label={t('cat.medications')} value={t(`cat.${m.category}`) || m.category} />
          <View style={styles.divider} />
          <Row label={t('common.total')} value={`${m.price} ${t('common.currency')}`} bold />
        </GlassCard>

        {!!dosage && (
          <InfoSection icon={<Pill color={Theme.primary} size={16} />} title={t('med.dosage')}>
            <Text style={styles.infoText}>{dosage}</Text>
          </InfoSection>
        )}
        {!!(warnings && warnings.length) && (
          <InfoSection icon={<AlertTriangle color={Theme.warning} size={16} />} title={t('med.warnings')} accentBg={Theme.warningSoft}>
            {warnings.map((w: string, i: number) => <Text key={i} style={styles.infoText}>• {w}</Text>)}
          </InfoSection>
        )}
        {!!(sideEffects && sideEffects.length) && (
          <InfoSection icon={<Activity color={Theme.accent} size={16} />} title={t('med.side_effects')}>
            {sideEffects.map((w: string, i: number) => <Text key={i} style={styles.infoText}>• {w}</Text>)}
          </InfoSection>
        )}
        {!!(contraindications && contraindications.length) && (
          <InfoSection icon={<Shield color={Theme.danger} size={16} />} title={t('med.contraindications')} accentBg={Theme.dangerSoft}>
            {contraindications.map((w: string, i: number) => <Text key={i} style={styles.infoText}>• {w}</Text>)}
          </InfoSection>
        )}
        {!!(m.interactions && m.interactions.length) && (
          <InfoSection icon={<Info color={Theme.purple} size={16} />} title={t('med.interactions')}>
            {m.interactions.map((w: string, i: number) => <Text key={i} style={styles.infoText}>• {w}</Text>)}
          </InfoSection>
        )}

        {!!(m.alternatives && m.alternatives.length) && (
          <>
            <Text style={styles.sectionTitle}>{t('med.alternatives')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {m.alternatives.map((a: any) => (
                <TouchableOpacity key={a.id} onPress={() => router.replace(`/product/${a.id}` as any)} style={styles.altCard}>
                  <Text style={{ fontSize: 30, textAlign: 'center', marginBottom: 6 }}>💊</Text>
                  <Text numberOfLines={2} style={{ color: Theme.text, fontWeight: '800', fontSize: 12 }}>{a.name_ar}</Text>
                  <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13, marginTop: 6 }}>{a.price} {t('common.currency')}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}
      </ScrollView>
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
        <PrimaryButton
          title={inCart ? t('med.added_to_cart') : t('med.add_to_cart')}
          onPress={() => {
            addToCart({ medicine_id: m.id, name_ar: m.name_ar, name_en: m.name_en, price: m.price, qty: 1, image: m.image, requires_prescription: !!m.requires_prescription, category: m.category, active_ingredient: m.active_ingredient });
            Alert.alert(t('med.added_to_cart'));
          }}
          disabled={m.unavailable === true}
        />
      </View>
    </ScreenGradient>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text style={{ color: bold ? Theme.text : Theme.textMuted, fontWeight: bold ? '900' : '500', fontSize: bold ? 16 : 12 }}>{label}</Text>
      <Text style={{ color: bold ? Theme.primary : Theme.text, fontWeight: bold ? '900' : '700', fontSize: bold ? 18 : 12 }}>{value}</Text>
    </View>
  );
}

function Pill_chip({ color, bg, label }: { color: string; bg: string; label: string }) {
  return <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: bg }}><Text style={{ color, fontSize: 11, fontWeight: '800' }}>{label}</Text></View>;
}

function InfoSection({ icon, title, children, accentBg }: { icon: React.ReactNode; title: string; children: React.ReactNode; accentBg?: string }) {
  return (
    <GlassCard style={{ padding: 14, marginTop: 12, backgroundColor: accentBg || '#fff' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        {icon}
        <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{title}</Text>
      </View>
      {children}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  heroIcon: { width: 140, height: 140, borderRadius: 32, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 22, textAlign: 'center', marginTop: 8 },
  nameEn: { color: Theme.textMuted, fontSize: 14, textAlign: 'center', marginTop: 4 },
  divider: { height: 1, backgroundColor: Theme.borderSoft, marginVertical: 8 },
  sectionTitle: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  infoText: { color: Theme.text, fontSize: 12, paddingVertical: 2, lineHeight: 18 },
  altCard: { width: 130, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: '#fff' },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
});
