import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Share } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Share2, Download } from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { useApp } from '@/src/contexts/AppContext';

export default function QrViewer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useApp();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);

  const url = `nabd://patient/${user?.id || 'unknown'}`;
  const shareIt = async () => {
    try {
      if (Platform.OS === 'web') {
        // @ts-ignore
        if (navigator.share) await navigator.share({ title: 'هوية المريض - نبض', text: `هوية المريض ${user?.full_name}`, url });
        else {
          // @ts-ignore
          await navigator.clipboard.writeText(url);
        }
      } else {
        await Share.share({ title: 'هوية المريض - نبض', message: `هوية المريض ${user?.full_name} - ${url}`, url });
      }
    } catch {}
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>الهوية الرقمية</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity onPress={() => router.push('/health/qr-scan' as any)} style={styles.iconBtn} hitSlop={8}>
            <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 14 }}>مسح</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={shareIt} style={styles.iconBtn} hitSlop={8}><Share2 color={Theme.primary} size={18} /></TouchableOpacity>
        </View>
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
        <GlassCard style={{ padding: 32, alignItems: 'center' }}>
          <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 22, marginBottom: 6 }}>{user?.full_name || 'مريض نبض'}</Text>
          <Text style={{ color: Theme.textMuted, fontSize: 13, marginBottom: 4 }}>{user?.phone}</Text>
          <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 16, marginBottom: 18, letterSpacing: 1 }}>ID: {user?.id?.slice(0, 8).toUpperCase()}</Text>
          <View style={{ padding: 14, backgroundColor: '#fff', borderRadius: 20 }}>
            <QRCode value={url} size={240} backgroundColor="#fff" color={Theme.text} />
          </View>
          <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 18, textAlign: 'center', lineHeight: 18 }}>اعرض هذا الرمز في أي مركز طبي{'\n'}للتعرف عليك فوراً وسحب ملفك</Text>
          <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 10 }}>محدّث: {now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}</Text>
        </GlassCard>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <TouchableOpacity onPress={shareIt} style={styles.btn}><Share2 color={Theme.primary} size={16} /><Text style={styles.btnTxt}>مشاركة</Text></TouchableOpacity>
        </View>
      </View>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12, backgroundColor: Theme.primarySoft },
  btnTxt: { color: Theme.primary, fontWeight: '900', fontSize: 13 },
});
