import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, Plus, Minus } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { EmptyState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { useApp } from '@/src/contexts/AppContext';
import { api } from '@/src/api/client';

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { cart, updateQty, removeFromCart, setPharmacy, clearCart } = useApp();
  const [pharms, setPharms] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.providers.list('pharmacy').then(setPharms).catch(() => {}); }, []);

  const subtotal = cart.items.reduce((s, i) => s + i.price * i.qty, 0);
  const fee = cart.items.length > 0 ? 15 : 0;
  const total = subtotal + fee;

  const placeOrder = async () => {
    if (!cart.pharmacy_id) { Alert.alert(t('common.error'), t('cart.select_pharmacy')); return; }
    setBusy(true);
    try {
      const order = await api.orders.create({
        items: cart.items.map((i) => ({ medicine_id: i.medicine_id, qty: i.qty })),
        pharmacy_id: cart.pharmacy_id,
        delivery_address: { address: 'عنوان التوصيل', district: 'العليا', city: 'الرياض' },
      });
      clearCart();
      router.push(`/order/${order.id}` as any);
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || '');
    } finally { setBusy(false); }
  };

  if (cart.items.length === 0) {
    return (
      <ScreenGradient>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 20, paddingHorizontal: 18, paddingBottom: insets.bottom + 100 }}>
          <Text style={styles.title}>{t('cart.title')}</Text>
          <View style={{ flex: 1, justifyContent: 'center', marginTop: 40 }}>
            <EmptyState icon="🛒" title={t('cart.empty_title')} subtitle={t('cart.empty_subtitle')} action={{ label: t('cart.start_shopping'), onPress: () => router.push('/(tabs)/search') }} />
          </View>
        </ScrollView>
      </ScreenGradient>
    );
  }

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: 18, paddingBottom: insets.bottom + 100 }}>
        <Text style={styles.title}>{t('cart.title')}</Text>
        {/* Pharmacy picker */}
        <Text style={styles.section}>{t('cart.select_pharmacy')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 6 }} style={{ marginBottom: 6 }}>
          {pharms.map((p) => (
            <TouchableOpacity key={p.id} onPress={() => setPharmacy(p.user_id)} style={[styles.pharmChip, cart.pharmacy_id === p.user_id && styles.pharmActive]}>
              <Text style={{ fontSize: 22 }}>🏥</Text>
              <Text style={[styles.pharmName, cart.pharmacy_id === p.user_id && { color: Theme.bg }]} numberOfLines={1}>{p.name_ar}</Text>
              <Text style={[styles.pharmCity, cart.pharmacy_id === p.user_id && { color: Theme.bg }]}>{p.district}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        {/* Items */}
        <View style={{ gap: 10, marginTop: 16 }}>
          {cart.items.map((it) => (
            <GlassCard key={it.medicine_id} style={{ padding: 12, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center' }}>
              <Text style={{ fontSize: 30, marginHorizontal: 6 }}>💊</Text>
              <View style={{ flex: 1, marginHorizontal: 8 }}>
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>{it.name_ar}</Text>
                <Text style={{ color: Theme.accent, fontWeight: '900', fontSize: 14, marginTop: 4 }}>{it.price * it.qty} {t('common.currency')}</Text>
              </View>
              <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
                <TouchableOpacity onPress={() => updateQty(it.medicine_id, it.qty - 1)} style={styles.qBtn}><Minus color={Theme.text} size={14} /></TouchableOpacity>
                <Text style={{ color: Theme.text, fontWeight: '900', minWidth: 22, textAlign: 'center' }}>{it.qty}</Text>
                <TouchableOpacity onPress={() => updateQty(it.medicine_id, it.qty + 1)} style={styles.qBtn}><Plus color={Theme.text} size={14} /></TouchableOpacity>
                <TouchableOpacity onPress={() => removeFromCart(it.medicine_id)} style={[styles.qBtn, { backgroundColor: 'rgba(248,113,113,0.15)' }]}><Trash2 color={Theme.danger} size={14} /></TouchableOpacity>
              </View>
            </GlassCard>
          ))}
        </View>
        {/* Summary */}
        <GlassCard style={{ padding: 18, marginTop: 20 }}>
          <Row label={t('common.subtotal')} value={`${subtotal} ${t('common.currency')}`} />
          <Row label={t('common.delivery_fee')} value={`${fee} ${t('common.currency')}`} />
          <View style={styles.divider} />
          <Row label={t('common.total')} value={`${total} ${t('common.currency')}`} bold />
        </GlassCard>
        <View style={{ marginTop: 18 }}>
          <PrimaryButton title={t('cart.checkout_button')} onPress={placeOrder} loading={busy} disabled={!cart.pharmacy_id} />
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

function Row({ label, value, bold }: any) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ color: bold ? Theme.text : Theme.textMuted, fontWeight: bold ? '900' : '500', fontSize: bold ? 16 : 13 }}>{label}</Text>
      <Text style={{ color: bold ? Theme.accent : Theme.text, fontWeight: bold ? '900' : '700', fontSize: bold ? 18 : 13 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 24, marginBottom: 16 },
  section: { color: Theme.text, fontWeight: '800', fontSize: 14, marginBottom: 6 },
  pharmChip: { width: 130, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: Theme.border, backgroundColor: 'rgba(255,255,255,0.04)', alignItems: 'center' },
  pharmActive: { backgroundColor: Theme.accent, borderColor: Theme.accent },
  pharmName: { color: Theme.text, fontSize: 12, fontWeight: '800', marginTop: 4 },
  pharmCity: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  qBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: Theme.border, marginVertical: 10 },
});
