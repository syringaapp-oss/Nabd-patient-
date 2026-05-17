import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal, Share, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, AlertTriangle, Pill, Activity, Shield, Info, Share2, Layers, Plus, Minus, FileText, Video } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { LoadingState, ErrorState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL, getLang } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

/**
 * Product detail \u2014 production-grade.
 * - Hero image area (icon for now; can swap to real Image when admin uploads).
 * - Quantity stepper (replaces Add-to-Cart once in cart) so the user can adjust qty
 *   without leaving the page.
 * - Universal Share via React Native Share API (deep link to /product/:id).
 * - Always-visible "Alternatives" button (Modal) showing same active_ingredient meds.
 * - Rx-on-add modal: when adding a Rx-required med, the user MUST pick one of
 *   3 paths: Upload Rx | Video Consultation | Continue Anyway.
 * - Rich sections (rendered conditionally if backend has data; otherwise hidden).
 */
export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addToCart, updateQty, cartQtyOf } = useApp();
  const [m, setM] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showAlts, setShowAlts] = useState(false);
  const [showRxModal, setShowRxModal] = useState(false);
  const qty = m ? cartQtyOf(m.id) : 0;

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

  const performAdd = () => {
    addToCart({ medicine_id: m.id, name_ar: m.name_ar, name_en: m.name_en, price: m.price, qty: 1, image: m.image, requires_prescription: !!m.requires_prescription, category: m.category, active_ingredient: m.active_ingredient });
  };

  const handleAdd = () => {
    if (m.requires_prescription) { setShowRxModal(true); return; }
    performAdd();
  };

  const doShare = async () => {
    try {
      const url = `https://nabd.app/product/${m.id}`;
      const msg = `${m.name_ar}${m.name_en ? ' (' + m.name_en + ')' : ''}\n${m.price} ${t('common.currency')}\n${url}`;
      if (Platform.OS === 'web') {
        if ((navigator as any).share) { await (navigator as any).share({ title: m.name_ar, text: msg, url }); }
        else { try { await (navigator as any).clipboard?.writeText(url); Alert.alert('\u062a\u0645 \u0646\u0633\u062e \u0627\u0644\u0631\u0627\u0628\u0637'); } catch {} }
      } else {
        await Share.share({ title: m.name_ar, message: msg, url });
      }
    } catch {}
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <TouchableOpacity onPress={doShare} style={styles.iconBtn} accessibilityLabel={'Share'}><Share2 color={Theme.text} size={18} /></TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 130 }}>
        {/* HERO */}
        <View style={{ alignItems: 'center', marginVertical: 10 }}>
          <View style={styles.heroIcon}><Text style={{ fontSize: 80 }}>💊</Text></View>
        </View>
        <Text style={styles.name}>{m.name_ar}</Text>
        {!!m.name_en && <Text style={styles.nameEn}>{m.name_en}</Text>}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 12 }}>
          {m.requires_prescription && <PillChip color={Theme.danger} bg={Theme.dangerSoft} label={t('med.prescription_required')} />}
          {!m.verified && <PillChip color={Theme.warning} bg={Theme.warningSoft} label={t('med.unverified')} />}
          {m.cold_chain && <PillChip color={'#3B82F6'} bg={'rgba(59,130,246,0.15)'} label={t('med.cold_chain')} />}
          {m.controlled && <PillChip color={Theme.danger} bg={Theme.dangerSoft} label={t('med.controlled')} />}
        </View>

        {m.unavailable === true && (
          <GlassCard style={{ padding: 12, marginTop: 12, backgroundColor: Theme.warningSoft }}>
            <Text style={{ color: Theme.warning, fontWeight: '800', fontSize: 12 }}>{t('pharmacy.maybe_unavailable')}</Text>
          </GlassCard>
        )}

        {/* CORE INFO */}
        <GlassCard style={{ padding: 14, marginTop: 18 }}>
          {!!m.active_ingredient && <Row label={t('med.active_ingredient')} value={m.active_ingredient} />}
          {!!m.manufacturer && <Row label={t('med.manufacturer')} value={m.manufacturer} />}
          {!!m.form && <Row label={t('med.form')} value={m.form} />}
          {!!m.strength && <Row label={t('med.strength')} value={m.strength} />}
          <Row label={t('cat.medications.title')} value={t(`cat.${m.category}.title`) || m.category} />
          <View style={styles.divider} />
          <Row label={t('common.total')} value={`${m.price} ${t('common.currency')}`} bold />
        </GlassCard>

        {/* ALWAYS-VISIBLE ALTERNATIVES BUTTON */}
        <TouchableOpacity onPress={() => setShowAlts(true)} activeOpacity={0.85} style={styles.altBtn}>
          <Layers color={Theme.primary} size={18} />
          <Text style={styles.altBtnTxt}>{t('med.alternatives')} {!!m.alternatives?.length && `(${m.alternatives.length})`}</Text>
        </TouchableOpacity>

        {!!dosage && <InfoSection icon={<Pill color={Theme.primary} size={16} />} title={t('med.dosage')}><Text style={styles.infoText}>{dosage}</Text></InfoSection>}
        {!!(warnings && warnings.length) && <InfoSection icon={<AlertTriangle color={Theme.warning} size={16} />} title={t('med.warnings')} accentBg={Theme.warningSoft}>{warnings.map((w: string, i: number) => <Text key={i} style={styles.infoText}>• {w}</Text>)}</InfoSection>}
        {!!(sideEffects && sideEffects.length) && <InfoSection icon={<Activity color={Theme.accent} size={16} />} title={t('med.side_effects')}>{sideEffects.map((w: string, i: number) => <Text key={i} style={styles.infoText}>• {w}</Text>)}</InfoSection>}
        {!!(contraindications && contraindications.length) && <InfoSection icon={<Shield color={Theme.danger} size={16} />} title={t('med.contraindications')} accentBg={Theme.dangerSoft}>{contraindications.map((w: string, i: number) => <Text key={i} style={styles.infoText}>• {w}</Text>)}</InfoSection>}
        {!!(m.interactions && m.interactions.length) && <InfoSection icon={<Info color={'#A855F7'} size={16} />} title={t('med.interactions')}>{m.interactions.map((w: string, i: number) => <Text key={i} style={styles.infoText}>• {w}</Text>)}</InfoSection>}

        {/* If no medical info is set, show a graceful pharmacist CTA */}
        {!dosage && !(warnings && warnings.length) && !(sideEffects && sideEffects.length) && (
          <GlassCard style={{ padding: 14, marginTop: 12 }}>
            <Text style={{ color: Theme.textMuted, fontSize: 12 }}>{'لمعلومات مفصّلة حول الجرعة والتحذيرات والتداخلات الدوائية، تواصل مع الصيدلي عند استلام الطلب أو احجز استشارة.'}</Text>
          </GlassCard>
        )}
      </ScrollView>

      {/* STICKY BOTTOM: stepper if in cart, else Add to Cart */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
        {qty === 0 ? (
          <TouchableOpacity onPress={handleAdd} disabled={m.unavailable === true} style={[styles.addBtn, m.unavailable === true && { backgroundColor: Theme.border }]} activeOpacity={0.85}>
            <Plus color="#fff" size={18} />
            <Text style={styles.addBtnTxt}>{t('med.add_to_cart')}</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={styles.stepper}>
              <TouchableOpacity onPress={() => updateQty(m.id, qty - 1)} hitSlop={8} style={styles.stepBtn}><Minus color={Theme.primary} size={18} /></TouchableOpacity>
              <Text style={styles.stepQty}>{qty}</Text>
              <TouchableOpacity onPress={() => updateQty(m.id, qty + 1)} hitSlop={8} style={styles.stepBtn}><Plus color={Theme.primary} size={18} /></TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => router.push('/pharmacy/cart' as any)} style={[styles.addBtn, { flex: 1 }]} activeOpacity={0.85}>
              <Text style={styles.addBtnTxt}>{t('cart.checkout_button')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Alternatives modal */}
      <Modal visible={showAlts} transparent animationType="slide" onRequestClose={() => setShowAlts(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16 }}>{t('med.alternatives')}</Text>
              <TouchableOpacity onPress={() => setShowAlts(false)}><X color={Theme.text} size={20} /></TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }}>
              {(m.alternatives || []).length === 0 ? (
                <Text style={{ color: Theme.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 30 }}>{'لا توجد بدائل مسجّلة لنفس المادة الفعالة.'}</Text>
              ) : (m.alternatives || []).map((a: any) => (
                <TouchableOpacity key={a.id} onPress={() => { setShowAlts(false); router.replace(`/product/${a.id}` as any); }} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={styles.altIc}><Text style={{ fontSize: 22 }}>💊</Text></View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{a.name_ar}</Text>
                        {!!a.manufacturer && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{a.manufacturer}</Text>}
                        {a.requires_prescription && <View style={[styles.rxMini]}><Text style={styles.rxMiniTxt}>Rx</Text></View>}
                      </View>
                      <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 14 }}>{a.price} {t('common.currency')}</Text>
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Rx-required modal */}
      <Modal visible={showRxModal} transparent animationType="fade" onRequestClose={() => setShowRxModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.rxCard}>
            <View style={styles.rxIcon}><AlertTriangle color={Theme.warning} size={28} /></View>
            <Text style={styles.rxTitle}>{t('rx.guard.title')}</Text>
            <Text style={styles.rxBody}>{t('rx.guard.body')}</Text>
            <TouchableOpacity onPress={() => { setShowRxModal(false); router.push('/pharmacy/upload' as any); }} style={[styles.rxBtn, { backgroundColor: Theme.primary }]}>
              <FileText color="#fff" size={16} /><Text style={styles.rxBtnTxt}>{t('rx.guard.upload')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setShowRxModal(false); router.push('/(tabs)?service_type=video&available_now=1' as any); }} style={[styles.rxBtn, { backgroundColor: Theme.accent }]}>
              <Video color="#fff" size={16} /><Text style={styles.rxBtnTxt}>{t('rx.guard.consult')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setShowRxModal(false); performAdd(); }} style={[styles.rxBtn, { backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft }]}>
              <Text style={[styles.rxBtnTxt, { color: Theme.text }]}>{t('rx.guard.continue_without')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
function PillChip({ color, bg, label }: { color: string; bg: string; label: string }) { return <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: bg }}><Text style={{ color, fontSize: 11, fontWeight: '800' }}>{label}</Text></View>; }
function InfoSection({ icon, title, children, accentBg }: { icon: React.ReactNode; title: string; children: React.ReactNode; accentBg?: string }) {
  return (
    <GlassCard style={{ padding: 14, marginTop: 12, backgroundColor: accentBg || '#fff' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>{icon}<Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{title}</Text></View>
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
  infoText: { color: Theme.text, fontSize: 12, paddingVertical: 2, lineHeight: 18 },
  altBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, paddingVertical: 14, borderRadius: 14, backgroundColor: Theme.primarySoft, borderWidth: 1, borderColor: Theme.primary },
  altBtnTxt: { color: Theme.primary, fontWeight: '900', fontSize: 13 },
  altIc: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, backgroundColor: Theme.primary },
  addBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 14 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: Theme.primary, backgroundColor: Theme.primarySoft, paddingHorizontal: 6 },
  stepBtn: { padding: 10 },
  stepQty: { color: Theme.primary, fontWeight: '900', fontSize: 18, minWidth: 28, textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderBottomWidth: 1, borderColor: Theme.borderSoft },
  rxCard: { margin: 20, padding: 20, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center' },
  rxIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: Theme.warningSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  rxTitle: { color: Theme.text, fontSize: 17, fontWeight: '900', textAlign: 'center' },
  rxBody: { color: Theme.textMuted, fontSize: 13, textAlign: 'center', marginVertical: 12, lineHeight: 20 },
  rxBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, alignSelf: 'stretch', marginTop: 8 },
  rxBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  rxMini: { alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: Theme.dangerSoft, marginTop: 4 },
  rxMiniTxt: { color: Theme.danger, fontSize: 10, fontWeight: '800' },
});
