import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert, Modal, Pressable, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Globe, Moon, Sun, Lock, FileText, MessageCircle, UserPlus, LifeBuoy, ChevronLeft, ChevronRight, Calendar } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL, setLang } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

const Chevron = () => (isRTL() ? <ChevronLeft color={Theme.textMuted} size={16} /> : <ChevronRight color={Theme.textMuted} size={16} />);

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { logout } = useApp() as any;
  const [s, setS] = useState<any>({ language: 'ar', theme: 'light', calendar: 'gregorian', notifications_enabled: true });
  const [langOpen, setLangOpen] = useState(false);

  useEffect(() => { (async () => { try { setS(await api.support.getSettings()); } catch {} })(); }, []);

  const upd = async (patch: any) => {
    const next = { ...s, ...patch }; setS(next);
    try { await api.support.updateSettings(patch); } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
    if (patch.language) setLang(patch.language);
  };

  const Row = ({ icon, label, sub, onPress, right }: any) => (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} disabled={!onPress}>
      <View style={styles.row}>
        <View style={styles.icBox}>{icon}</View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowLbl}>{label}</Text>
          {!!sub && <Text style={styles.rowSub}>{sub}</Text>}
        </View>
        {right || (onPress && <Chevron />)}
      </View>
    </TouchableOpacity>
  );

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>الإعدادات</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
        <SectionTitle title="التفضيلات" />
        <GlassCard style={{ padding: 4 }}>
          <Row icon={<Globe color={Theme.primary} size={18} />} label="اللغة" sub={s.language === 'ar' ? 'العربية' : s.language === 'en' ? 'English' : 'اردو'} onPress={() => setLangOpen(true)} />
          <Row icon={s.theme === 'dark' ? <Moon color={Theme.primary} size={18} /> : <Sun color={Theme.primary} size={18} />} label="المظهر" sub={s.theme === 'dark' ? 'ليلي' : 'فاتح'} right={<Switch value={s.theme === 'dark'} onValueChange={(v) => upd({ theme: v ? 'dark' : 'light' })} />} />
          <Row icon={<Calendar color={Theme.primary} size={18} />} label="التقويم" sub={s.calendar === 'hijri' ? 'هجري' : 'ميلادي'} right={<Switch value={s.calendar === 'hijri'} onValueChange={(v) => upd({ calendar: v ? 'hijri' : 'gregorian' })} />} />
        </GlassCard>

        <SectionTitle title="الإشعارات" />
        <GlassCard style={{ padding: 4 }}>
          <Row icon={<Sun color={Theme.primary} size={18} />} label="تفعيل الإشعارات" right={<Switch value={s.notifications_enabled} onValueChange={(v) => upd({ notifications_enabled: v })} />} />
          <Row icon={<Sun color={Theme.primary} size={18} />} label="تذكير الأدوية" right={<Switch value={s.notif_reminders !== false} onValueChange={(v) => upd({ notif_reminders: v })} />} />
          <Row icon={<Sun color={Theme.primary} size={18} />} label="حالة الطلبات" right={<Switch value={s.notif_orders !== false} onValueChange={(v) => upd({ notif_orders: v })} />} />
          <Row icon={<Sun color={Theme.primary} size={18} />} label="المواعيد" right={<Switch value={s.notif_appointments !== false} onValueChange={(v) => upd({ notif_appointments: v })} />} />
          <Row icon={<Sun color={Theme.primary} size={18} />} label="نتائج التحاليل" right={<Switch value={s.notif_lab_results !== false} onValueChange={(v) => upd({ notif_lab_results: v })} />} />
        </GlassCard>

        <SectionTitle title="الدعم والمعلومات" />
        <GlassCard style={{ padding: 4 }}>
          <Row icon={<LifeBuoy color={Theme.primary} size={18} />} label="طلب دعم" sub="تواصل معنا لأي مشكلة" onPress={() => router.push('/health/support' as any)} />
          <Row icon={<MessageCircle color={Theme.primary} size={18} />} label="تواصل معنا" onPress={() => router.push('/health/support?new=1' as any)} />
          <Row icon={<UserPlus color={Theme.primary} size={18} />} label="انضم إلينا" sub="للأطباء والمراكز والصيدليات" onPress={() => router.push('/health/support?new=1&category=SUGGESTION' as any)} />
          <Row icon={<Lock color={Theme.primary} size={18} />} label="سياسة الخصوصية" onPress={() => Linking.openURL('https://nabd.app/privacy').catch(() => {})} />
          <Row icon={<FileText color={Theme.primary} size={18} />} label="شروط الاستخدام" onPress={() => Linking.openURL('https://nabd.app/terms').catch(() => {})} />
        </GlassCard>

        <SectionTitle title="الحساب" />
        <GlassCard style={{ padding: 4 }}>
          <Row icon={<X color={Theme.danger} size={18} />} label="تسجيل الخروج" onPress={() => { Alert.alert('تسجيل خروج', 'هل أنت متأكد؟', [{ text: 'إلغاء', style: 'cancel' }, { text: 'خروج', style: 'destructive', onPress: async () => { try { await logout?.(); } catch {} router.replace('/login' as any); } }]); }} />
        </GlassCard>
      </ScrollView>

      <Modal visible={langOpen} animationType="fade" transparent onRequestClose={() => setLangOpen(false)}>
        <Pressable onPress={() => setLangOpen(false)} style={styles.backdrop} />
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>اختر اللغة</Text>
          {[{ k: 'ar', v: 'العربية' }, { k: 'en', v: 'English' }, { k: 'ur', v: 'اردو' }].map((o) => (
            <TouchableOpacity key={o.k} onPress={() => { upd({ language: o.k }); setLangOpen(false); }} style={[styles.optBtn, s.language === o.k && { backgroundColor: Theme.primarySoft }]}>
              <Text style={[styles.optTxt, s.language === o.k && { color: Theme.primary }]}>{o.v}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Modal>
    </ScreenGradient>
  );
}

function SectionTitle({ title }: { title: string }) { return <Text style={styles.section}>{title}</Text>; }

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.textMuted, fontWeight: '800', fontSize: 12, marginTop: 20, marginBottom: 8, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12 },
  icBox: { width: 36, height: 36, borderRadius: 11, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  rowLbl: { color: Theme.text, fontWeight: '800', fontSize: 13 },
  rowSub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  modal: { position: 'absolute', left: 24, right: 24, top: '30%', backgroundColor: '#fff', borderRadius: 18, padding: 20 },
  modalTitle: { color: Theme.text, fontWeight: '900', fontSize: 16, marginBottom: 14, textAlign: 'center' },
  optBtn: { padding: 14, borderRadius: 12, backgroundColor: Theme.bgSoft, marginBottom: 8 },
  optTxt: { color: Theme.text, fontWeight: '800', fontSize: 14, textAlign: 'center' },
});
