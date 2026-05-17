import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Check } from 'lucide-react-native';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { PrimaryButton } from './PrimaryButton';

/**
 * Care Filters bottom sheet — full-screen modal on web, slide-up sheet on native.
 * Filters: degree, insurance (with accepts_insurance toggle), sort.
 */
export type CareFilterState = {
  degree?: string;
  insurance?: string;
  accepts_insurance?: boolean;
  sort?: string;
};

const SORTS = [
  { key: '', i18n: 'care.filters.all' },
  { key: 'rating', i18n: 'care.filters.top_rated' },
  { key: 'experience', i18n: 'care.filters.experience' },
  { key: 'price_asc', i18n: 'care.filters.price_low' },
  { key: 'distance_asc', i18n: 'care.filters.nearest' },
  { key: 'distance_desc', i18n: 'care.filters.farthest' },
];

const DEGREES = ['', 'professor', 'consultant', 'senior_specialist', 'specialist'];

export function CareFilterSheet({
  visible, initial, onClose, onApply,
}: {
  visible: boolean;
  initial: CareFilterState;
  onClose: () => void;
  onApply: (s: CareFilterState) => void;
}) {
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<CareFilterState>(initial);
  const [insurances, setInsurances] = useState<{ slug: string }[]>([]);

  useEffect(() => { if (visible) setState(initial); }, [visible, initial]);
  useEffect(() => { api.care.insurance().then((r: any) => setInsurances(r || [])).catch(() => {}); }, []);

  const reset = () => setState({});
  const apply = () => { onApply(state); onClose(); };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.iconBtn}><X color={Theme.text} size={18} /></TouchableOpacity>
            <Text style={styles.title}>{t('care.filters.title')}</Text>
            <TouchableOpacity onPress={reset}><Text style={styles.reset}>{t('care.filters.reset')}</Text></TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 20 }}>
            {/* Sort */}
            <Text style={styles.section}>{t('care.filters.title')}</Text>
            <View style={styles.pillsWrap}>
              {SORTS.map((s) => {
                const active = (state.sort || '') === s.key;
                return (
                  <TouchableOpacity key={s.key} onPress={() => setState((p) => ({ ...p, sort: s.key || undefined }))} activeOpacity={0.85}
                    style={[styles.pill, active && styles.pillActive]}>
                    {active && <Check color={Theme.primary} size={12} />}
                    <Text style={[styles.pillText, active && { color: Theme.primary }]}>{t(s.i18n)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Degree */}
            <Text style={styles.section}>{t('care.filters.degree')}</Text>
            <View style={styles.pillsWrap}>
              {DEGREES.map((d) => {
                const active = (state.degree || '') === d;
                const label = d ? t(`degree.${d}`) : t('care.filters.all_degrees');
                return (
                  <TouchableOpacity key={d || 'all'} onPress={() => setState((p) => ({ ...p, degree: d || undefined }))} activeOpacity={0.85}
                    style={[styles.pill, active && styles.pillActive]}>
                    {active && <Check color={Theme.primary} size={12} />}
                    <Text style={[styles.pillText, active && { color: Theme.primary }]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Accepts insurance toggle */}
            <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', marginTop: 18, gap: 10 }}>
              <TouchableOpacity onPress={() => setState((p) => ({ ...p, accepts_insurance: !p.accepts_insurance }))}
                style={[styles.checkbox, state.accepts_insurance && styles.checkboxOn]} activeOpacity={0.85}>
                {state.accepts_insurance && <Check color="#fff" size={14} />}
              </TouchableOpacity>
              <Text style={{ color: Theme.text, fontSize: 14, fontWeight: '700' }}>{t('care.filters.accepts_insurance')}</Text>
            </View>

            {/* Insurance companies */}
            <Text style={styles.section}>{t('care.filters.insurance')}</Text>
            <View style={styles.pillsWrap}>
              <TouchableOpacity onPress={() => setState((p) => ({ ...p, insurance: undefined }))} activeOpacity={0.85}
                style={[styles.pill, !state.insurance && styles.pillActive]}>
                <Text style={[styles.pillText, !state.insurance && { color: Theme.primary }]}>{t('care.filters.all_insurance')}</Text>
              </TouchableOpacity>
              {insurances.map((i) => {
                const active = state.insurance === i.slug;
                const label = t(`ins.${i.slug}` as any) || i.slug;
                return (
                  <TouchableOpacity key={i.slug} onPress={() => setState((p) => ({ ...p, insurance: i.slug }))} activeOpacity={0.85}
                    style={[styles.pill, active && styles.pillActive]}>
                    {active && <Check color={Theme.primary} size={12} />}
                    <Text style={[styles.pillText, active && { color: Theme.primary }]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={{ paddingHorizontal: 18, paddingTop: 8 }}>
            <PrimaryButton title={t('care.filters.apply')} onPress={apply} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%', minHeight: 420 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  reset: { color: Theme.primary, fontWeight: '800', fontSize: 13 },
  section: { color: Theme.text, fontWeight: '800', fontSize: 13, marginTop: 18, marginBottom: 8 },
  pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  pillActive: { backgroundColor: Theme.primarySoft, borderColor: Theme.primary },
  pillText: { color: Theme.text, fontSize: 12, fontWeight: '700' },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: Theme.borderSoft, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  checkboxOn: { backgroundColor: Theme.primary, borderColor: Theme.primary },
});
