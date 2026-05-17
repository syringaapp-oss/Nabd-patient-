import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Languages, Info, LogOut } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL, SUPPORTED_LANGS, Lang } from '@/src/i18n';
import { useApp } from '@/src/contexts/AppContext';

export default function Profile() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout, lang, changeLang } = useApp();

  const onLogout = async () => {
    await logout();
    router.replace('/auth/login');
  };

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 20, paddingHorizontal: 18, paddingBottom: insets.bottom + 100 }}>
        <Text style={styles.title}>{t('profile.title')}</Text>

        <GlassCard style={{ padding: 22, marginTop: 16, alignItems: 'center' }}>
          <View style={styles.avatar}><Text style={{ fontSize: 42 }}>👤</Text></View>
          <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 18, marginTop: 10 }}>{user?.full_name || '—'}</Text>
          <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 4 }}>{user?.phone}</Text>
          {user?.is_guest && <View style={styles.pillTop}><Text style={styles.pillTopText}>ضيف</Text></View>}
        </GlassCard>

        {/* Language picker */}
        <Text style={styles.section}>{t('profile.language')}</Text>
        <GlassCard style={{ padding: 8 }}>
          {SUPPORTED_LANGS.map((l, i) => (
            <TouchableOpacity key={l} onPress={() => changeLang(l)} style={[styles.langRow, lang === l && { backgroundColor: 'rgba(170,240,209,0.12)' }, i < SUPPORTED_LANGS.length - 1 && { borderBottomWidth: 1, borderColor: Theme.border }]}>
              <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
                <Languages color={lang === l ? Theme.accent : Theme.textMuted} size={18} />
                <Text style={{ color: lang === l ? Theme.accent : Theme.text, fontWeight: '800', fontSize: 14 }}>{t(`profile.lang_${l}`) || l}</Text>
              </View>
              {lang === l && <Text style={{ color: Theme.accent, fontSize: 18 }}>✓</Text>}
            </TouchableOpacity>
          ))}
        </GlassCard>

        {/* About */}
        <Text style={styles.section}>{t('profile.about')}</Text>
        <GlassCard style={{ padding: 16 }}>
          <Row icon={<Info color={Theme.primary} size={18} />} label="نبض | Nabd Healthcare" />
          <Row icon={<Info color={Theme.textMuted} size={18} />} label="v2.0 — NestJS Backend" />
        </GlassCard>

        <View style={{ marginTop: 22 }}>
          <PrimaryButton title={t('auth.logout')} variant="danger" onPress={onLogout} icon={<LogOut color="#fff" size={16} />} />
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

function Row({ icon, label }: any) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
      {icon}
      <Text style={{ color: Theme.text, fontSize: 13 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 24 },
  section: { color: Theme.textMuted, fontWeight: '800', fontSize: 12, marginTop: 22, marginBottom: 8, letterSpacing: 1 },
  avatar: { width: 90, height: 90, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(170,240,209,0.12)', borderWidth: 1, borderColor: 'rgba(170,240,209,0.3)' },
  pillTop: { marginTop: 10, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(251,191,36,0.15)' },
  pillTopText: { color: Theme.warning, fontSize: 10, fontWeight: '800' },
  langRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: Theme.r },
});
