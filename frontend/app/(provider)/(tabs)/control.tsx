import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Package, MapPin, CalendarClock, Brain, BarChart3, ChevronLeft, Settings2, Pill, AlertTriangle, MessageSquare, FlaskConical, Shield, Stethoscope } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';

/**
 * Provider Operating Control Center — Phase 1C Frontend Hub.
 * 5 entry points to the deep configuration & intelligence screens.
 */
export default function ControlTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const items = [
    {
      href: '/(provider)/control/pharmacy',
      icon: Pill,
      color: Theme.warning,
      bg: Theme.warningSoft,
      title: 'صندوق طلبات الصيدلية',
      sub: 'بثوث مباشرة · I Have All / Partial · بدائل · نواقص',
      badge: 'LIVE',
    },
    {
      href: '/(provider)/control/clinical',
      icon: FlaskConical,
      color: Theme.purple,
      bg: Theme.purpleSoft || (Theme.purple + '20'),
      title: 'حجوزات التحاليل والأشعة',
      sub: 'إدارة الحجوزات · التأمين · حالات التقدم',
      badge: 'LIVE',
    },
    {
      href: '/(provider)/control/capabilities',
      icon: Package,
      color: Theme.accent,
      bg: Theme.accentSoft,
      title: 'الخدمات والكتالوجات',
      sub: 'مخزون · تحاليل · أشعة · استشارات · رعاية منزلية',
      badge: 'CRUD',
    },
    {
      href: '/(provider)/control/zones',
      icon: MapPin,
      color: Theme.success,
      bg: Theme.successSoft,
      title: 'مناطق التوصيل',
      sub: 'دائرة / مضلع · رسم على الخريطة · حدود الخدمة',
      badge: 'Maps',
    },
    {
      href: '/(provider)/control/schedule-slots',
      icon: CalendarClock,
      color: Theme.primary,
      bg: Theme.primarySoft,
      title: 'جدول الدوام الأسبوعي',
      sub: 'فتحات زمنية · سعة · كشف التعارض',
      badge: '7 أيام',
    },
    {
      href: '/(provider)/control/matching-preview',
      icon: Brain,
      color: Theme.purple,
      bg: 'rgba(139,92,246,0.12)',
      title: 'ذكاء المطابقة',
      sub: 'لماذا تم اختيارك؟ تفسير قرار المحرّك',
      badge: 'AI',
    },
    {
      href: '/(provider)/control/analytics',
      icon: BarChart3,
      color: Theme.pink,
      bg: 'rgba(236,72,153,0.12)',
      title: 'لوحة التحليلات',
      sub: 'الموثوقية · معدل القبول · زمن الاستجابة · الحمل',
      badge: 'KPIs',
    },
    {
      href: '/(provider)/control/insurance',
      icon: Shield,
      color: Theme.primary,
      bg: Theme.primarySoft,
      title: 'إعدادات التأمين',
      sub: 'تحديد شركات التأمين المقبولة',
      badge: 'Real',
    },
    {
      href: '/(provider)/care/dashboard',
      icon: Stethoscope,
      color: Theme.accent,
      bg: Theme.accentSoft,
      title: 'لوحة الطبيب',
      sub: 'الاستشارات الواردة · اليوم · السجل',
      badge: 'Doctor',
    },
  ];

  return (
    <ScreenGradient>
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <Settings2 color={Theme.primary} size={26} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.h1}>مركز الإدارة</Text>
            <Text style={styles.sub}>
              تحكم في خدماتك ومناطقك ودوامك ومراقبة أدائك
            </Text>
          </View>
        </View>

        {/* HERO INFO */}
        <GlassCard style={styles.hero}>
          <Text style={styles.heroTitle}>Provider Operating Control Center</Text>
          <Text style={styles.heroSub}>
            5 شاشات تشغيل احترافية مرتبطة مباشرة بمحرّكات المطابقة والإسناد الذكية في الخلفية.
          </Text>
          <View style={styles.pillRow}>
            <View style={[styles.miniPill, { backgroundColor: Theme.successSoft }]}>
              <Text style={[styles.miniPillTxt, { color: Theme.success }]}>● مباشر</Text>
            </View>
            <View style={[styles.miniPill, { backgroundColor: Theme.primarySoft }]}>
              <Text style={[styles.miniPillTxt, { color: Theme.primary }]}>Phase 1C</Text>
            </View>
            <View style={[styles.miniPill, { backgroundColor: 'rgba(139,92,246,0.12)' }]}>
              <Text style={[styles.miniPillTxt, { color: Theme.purple }]}>Read + Write</Text>
            </View>
          </View>
        </GlassCard>

        {/* CARDS */}
        <View style={{ marginTop: 16 }}>
          {items.map((it, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => router.push(it.href as any)}
              activeOpacity={0.85}
            >
              <GlassCard style={styles.card}>
                <View style={[styles.icon, { backgroundColor: it.bg }]}>
                  <it.icon color={it.color} size={22} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.cardTitle}>{it.title}</Text>
                    <View style={[styles.badge, { backgroundColor: it.color + '15', borderColor: it.color + '40' }]}>
                      <Text style={[styles.badgeTxt, { color: it.color }]}>{it.badge}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardSub} numberOfLines={2}>
                    {it.sub}
                  </Text>
                </View>
                <ChevronLeft color={Theme.textSubtle} size={18} />
              </GlassCard>
            </TouchableOpacity>
          ))}
        </View>

        {/* FOOTER NOTE */}
        <Text style={styles.footer}>
          🛡️ جميع التعديلات يتم حفظها مباشرة في قاعدة البيانات (Real DB state)
        </Text>
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  headerIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: Theme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  h1: { color: Theme.text, fontSize: 22, fontWeight: '900' },
  sub: { color: Theme.textMuted, fontSize: 12, marginTop: 4, lineHeight: 18 },
  hero: { padding: 16 },
  heroTitle: { color: Theme.text, fontSize: 14, fontWeight: '900' },
  heroSub: { color: Theme.textMuted, fontSize: 11, marginTop: 6, lineHeight: 18 },
  pillRow: { flexDirection: 'row', gap: 6, marginTop: 12, flexWrap: 'wrap' },
  miniPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  miniPillTxt: { fontSize: 10, fontWeight: '900' },
  card: {
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  } as any,
  icon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { color: Theme.text, fontSize: 14, fontWeight: '900', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, borderWidth: 1 },
  badgeTxt: { fontSize: 9, fontWeight: '900' },
  cardSub: { color: Theme.textMuted, fontSize: 11, marginTop: 6, lineHeight: 16 },
  footer: {
    color: Theme.textSubtle,
    fontSize: 10,
    textAlign: 'center',
    marginTop: 20,
    lineHeight: 16,
  },
});
