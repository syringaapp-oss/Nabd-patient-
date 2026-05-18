import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Package, MapPin, CalendarClock, Brain, BarChart3, ArrowRight, ChevronLeft, ListPlus, Clock } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';

export default function ControlCenterHub() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const items = [
    { href: '/(provider)/control/catalog', icon: ListPlus, color: Theme.primary, bg: Theme.primarySoft, title: 'كتالوج الخدمات (لاب/أشعة)', sub: 'إضافة/تعديل/تفعيل خدماتك' },
    { href: '/(provider)/control/availability', icon: Clock, color: Theme.success, bg: Theme.successSoft, title: 'الجدولة والتوافر', sub: 'أيام العمل · الفترات · الإجازات · مدة المواعيد' },
    { href: '/(provider)/control/capabilities', icon: Package, color: Theme.accent, bg: Theme.accentSoft, title: 'خدماتي (المخزون/الكتالوج)', sub: 'pharmacy · lab · radiology · doctor · home_care' },
    { href: '/(provider)/control/zones', icon: MapPin, color: Theme.success, bg: Theme.successSoft, title: 'مناطق خدمتي', sub: 'Delivery zones — دائرة / مضلع' },
    { href: '/(provider)/control/schedule-slots', icon: CalendarClock, color: Theme.primary, bg: Theme.primarySoft, title: 'ساعات الدوام الأسبوعية', sub: 'slots · capacity · on/off duty' },
    { href: '/(provider)/control/matching-preview', icon: Brain, color: Theme.purple, bg: 'rgba(139,92,246,0.12)', title: 'ذكاء المطابقة', sub: 'لماذا تم اختيارك؟ تفسير قرار المحرّك' },
    { href: '/(provider)/control/analytics', icon: BarChart3, color: Theme.pink, bg: 'rgba(236,72,153,0.12)', title: 'لوحة التحليلات', sub: 'الموثوقية · معدل القبول · الحمل · الاستجابة' },
  ];

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>مركز التحكم</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 60 }}>
        <Text style={styles.lead}>إدارة خدماتك ونطاقك الجغرافي وجدولك الأسبوعي وأدوات المطابقة الذكية</Text>
        {items.map((it, i) => (
          <TouchableOpacity key={i} onPress={() => router.push(it.href as any)} activeOpacity={0.85}>
            <GlassCard style={styles.card}>
              <View style={[styles.icon, { backgroundColor: it.bg }]}><it.icon color={it.color} size={22} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{it.title}</Text>
                <Text style={styles.cardSub}>{it.sub}</Text>
              </View>
              <ChevronLeft color={Theme.textSubtle} size={18} />
            </GlassCard>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  lead: { color: Theme.textMuted, fontSize: 12, marginBottom: 14, lineHeight: 18 },
  card: { padding: 16, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 } as any,
  icon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: Theme.text, fontSize: 14, fontWeight: '900' },
  cardSub: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
});
