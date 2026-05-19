import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CheckCircle2, Clock, Circle, X, Loader, Award } from 'lucide-react-native';
import { Theme } from '@/src/theme';

export type UniversalState = 'REQUESTED' | 'MATCHING' | 'ASSIGNED' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

const ORDER: UniversalState[] = ['REQUESTED', 'MATCHING', 'ASSIGNED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED'];
const LABELS: Record<UniversalState, string> = {
  REQUESTED: 'تم الطلب',
  MATCHING: 'جاري الإسناد',
  ASSIGNED: 'تم الإسناد',
  CONFIRMED: 'تم التأكيد',
  IN_PROGRESS: 'قيد التنفيذ',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغي',
};

export function mapDomainToUniversal(kind: string, domainState: string): UniversalState {
  const s = String(domainState || '').toUpperCase();
  if (s.includes('CANCEL')) return 'CANCELLED';
  if (['DELIVERED', 'REPORTED', 'REPORT_PUBLISHED', 'COMPLETED'].includes(s)) return 'COMPLETED';
  if (['OUT_FOR_DELIVERY', 'IN_TRANSIT', 'SAMPLE_COLLECTED', 'PROCESSING', 'PHARMACY_PROCESSING', 'IMAGING_DONE', 'ON_THE_WAY', 'IN_PROGRESS', 'ONGOING'].includes(s)) return 'IN_PROGRESS';
  if (['CONFIRMED', 'SCHEDULED', 'PHARMACY_ACCEPTED', 'NURSE_CONFIRMED'].includes(s)) return 'CONFIRMED';
  if (['PHARMACY_RECEIVED', 'ASSIGNED', 'ALLOCATED'].includes(s)) return 'ASSIGNED';
  if (['BROADCAST', 'PHARMACY_BROADCAST', 'BROADCASTING', 'OFFERED', 'MATCHING'].includes(s)) return 'MATCHING';
  return 'REQUESTED';
}

export function LifecycleStepper({ current, cancelled = false, compact = false }: { current: UniversalState; cancelled?: boolean; compact?: boolean }) {
  if (cancelled || current === 'CANCELLED') {
    return (
      <View style={[styles.cancelled, compact && { padding: 8 }]}>
        <X color={Theme.danger} size={compact ? 14 : 18} />
        <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: compact ? 12 : 14 }}>{LABELS.CANCELLED}</Text>
      </View>
    );
  }
  const idx = ORDER.indexOf(current);
  return (
    <View style={[styles.row, compact && { paddingVertical: 6 }]}>
      {ORDER.map((s, i) => {
        const done = i < idx;
        const active = i === idx;
        const color = done ? Theme.success : active ? Theme.primary : Theme.borderSoft;
        return (
          <React.Fragment key={s}>
            <View style={{ alignItems: 'center', flex: 0 }}>
              <View style={[styles.dot, { backgroundColor: color, width: compact ? 18 : 26, height: compact ? 18 : 26, borderRadius: compact ? 9 : 13 }]}>
                {done ? <CheckCircle2 color="#fff" size={compact ? 12 : 16} /> : active ? <Loader color="#fff" size={compact ? 12 : 16} /> : <Circle color="#fff" size={compact ? 10 : 12} />}
              </View>
              {!compact && (
                <Text numberOfLines={1} style={{ color: done || active ? Theme.text : Theme.textMuted, fontSize: 9, fontWeight: '900', marginTop: 4, width: 56, textAlign: 'center' }}>{LABELS[s]}</Text>
              )}
            </View>
            {i < ORDER.length - 1 && <View style={[styles.line, { backgroundColor: i < idx ? Theme.success : Theme.borderSoft, height: compact ? 2 : 3 }]} />}
          </React.Fragment>
        );
      })}
    </View>
  );
}

export function StateLabel({ state, cancelled }: { state: UniversalState; cancelled?: boolean }) {
  if (cancelled || state === 'CANCELLED') return <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 11 }}>{LABELS.CANCELLED}</Text>;
  if (state === 'COMPLETED') return <Text style={{ color: Theme.success, fontWeight: '900', fontSize: 11 }}>{LABELS[state]}</Text>;
  return <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 11 }}>{LABELS[state]}</Text>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingVertical: 10 },
  dot: { alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, marginTop: 12, marginHorizontal: 1 },
  cancelled: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, backgroundColor: Theme.dangerSoft, borderRadius: 12 },
});
