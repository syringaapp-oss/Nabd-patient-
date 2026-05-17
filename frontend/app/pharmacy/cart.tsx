import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Minus, Plus, Trash2, MapPin, CreditCard, Wallet } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { EmptyState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

export default function Cart() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { cart, updateQty, removeFromCart, clearCart } = useApp();

  const [address, setAddress] = useState({ lat: 24.7136, lng: 46.6753, address: 'الرياض، حي الورود', district: 'الورود', city: 'الرياض' });
  const [payment, setPayment] = useState<'cash' | 'card'>('cash');
  const [placing, setPlacing] = useState(false);

  const subtotal = cart.items.reduce((s, i) => s + i.price * i.qty, 0);
  const delivery_fee = cart.items.length ? 15 : 0;
  const total = subtotal + delivery_fee;

  const place = async () => {
    if (!cart.items.length) return;
    if (!address.lat || !address.lng) { Alert.alert(t('cart.needs_location')); return; }
    setPlacing(true);
    try {
      const order: any = await api.orders.create({
        items: cart.items.map((i) => ({ medicine_id: i.medicine_id, qty: i.qty, name_ar: i.name_ar, name_en: i.name_en, price: i.price })),
        delivery_address: address,
        payment_method: payment,
      });
      clearCart();
      router.replace(`/order/${order.id}` as any);
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || '');
    } finally { setPlacing(false); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('cart.title')}</Text>
        <View style={{ width: 40 }} />
      </View>
      {cart.items.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState icon="🛍️" title={t('cart.empty_title')} subtitle={t('cart.empty_subtitle')} ctaText={t('cart.start_shopping')} onCta={() => router.replace('/(tabs)/pharmacy' as any)} />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 200 }}>
            <Text style={styles.section}>{t('cart.section.items')}</Text>
            <GlassCard style={{ padding: 6 }}>
              {cart.items.map((it) => (
                <View key={it.medicine_id} style={styles.row}>
                  <View style={styles.icon}><Text style={{ fontSize: 22 }}>💊</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={2} style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{it.name_ar}</Text>
                    <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13, marginTop: 4 }}>{it.price} {t('common.currency')}</Text>
                  </View>
                  <View style={styles.qtyBox}>
                    <TouchableOpacity onPress={() => updateQty(it.medicine_id, it.qty - 1)} hitSlop={8}><Minus color={Theme.text} size={14} /></TouchableOpacity>
                    <Text style={{ color: Theme.text, fontWeight: '900', minWidth: 18, textAlign: 'center' }}>{it.qty}</Text>
                    <TouchableOpacity onPress={() => updateQty(it.medicine_id, it.qty + 1)} hitSlop={8}><Plus color={Theme.text} size={14} /></TouchableOpacity>
                  </View>
                  <TouchableOpacity onPress={() => removeFromCart(it.medicine_id)} hitSlop={8} style={{ marginHorizontal: 6 }}><Trash2 color={Theme.danger} size={16} /></TouchableOpacity>
                </View>
              ))}
            </GlassCard>

            <Text style={styles.section}>{t('cart.section.delivery')}</Text>
            <GlassCard style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MapPin color={Theme.primary} size={18} />
                <TextInput
                  value={address.address}
                  onChangeText={(v) => setAddress((a) => ({ ...a, address: v }))}
                  placeholder={t('cart.section.delivery')}
                  placeholderTextColor={Theme.textSubtle}
                  style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TextInput value={address.district} onChangeText={(v) => setAddress((a) => ({ ...a, district: v }))} placeholder="حي" placeholderTextColor={Theme.textSubtle} style={[styles.input2, { textAlign: isRTL() ? 'right' : 'left' }]} />
                <TextInput value={address.city} onChangeText={(v) => setAddress((a) => ({ ...a, city: v }))} placeholder="مدينة" placeholderTextColor={Theme.textSubtle} style={[styles.input2, { textAlign: isRTL() ? 'right' : 'left' }]} />
              </View>
            </GlassCard>

            <Text style={styles.section}>{t('cart.section.payment')}</Text>
            <GlassCard style={{ padding: 6 }}>
              <TouchableOpacity onPress={() => setPayment('cash')} style={[styles.payRow, payment === 'cash' && styles.payRowActive]}>
                <Wallet color={payment === 'cash' ? Theme.primary : Theme.textMuted} size={18} />
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13, flex: 1, marginHorizontal: 10 }}>{t('cart.payment.cash')}</Text>
                <View style={[styles.radio, payment === 'cash' && styles.radioActive]} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setPayment('card')} style={[styles.payRow, payment === 'card' && styles.payRowActive]}>
                <CreditCard color={payment === 'card' ? Theme.primary : Theme.textMuted} size={18} />
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13, flex: 1, marginHorizontal: 10 }}>{t('cart.payment.card')}</Text>
                <View style={[styles.radio, payment === 'card' && styles.radioActive]} />
              </TouchableOpacity>
            </GlassCard>
          </ScrollView>

          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
            <View style={{ marginBottom: 10 }}>
              <Row label={t('common.subtotal')} value={`${subtotal} ${t('common.currency')}`} />
              <Row label={t('common.delivery_fee')} value={`${delivery_fee} ${t('common.currency')}`} />
              <View style={{ height: 1, backgroundColor: Theme.borderSoft, marginVertical: 6 }} />
              <Row label={t('common.total')} value={`${total} ${t('common.currency')}`} bold />
            </View>
            <PrimaryButton title={placing ? t('cart.placing') : t('cart.checkout_button')} disabled={placing} onPress={place} />
          </View>
        </>
      )}
    </ScreenGradient>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
      <Text style={{ color: bold ? Theme.text : Theme.textMuted, fontWeight: bold ? '900' : '500', fontSize: bold ? 16 : 12 }}>{label}</Text>
      <Text style={{ color: bold ? Theme.primary : Theme.text, fontWeight: bold ? '900' : '700', fontSize: bold ? 18 : 12 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: Theme.borderSoft },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  qtyBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: Theme.bgSoft },
  input: { flex: 1, color: Theme.text, fontSize: 13, paddingVertical: 8 },
  input2: { flex: 1, color: Theme.text, fontSize: 13, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 10, backgroundColor: Theme.bgSoft },
  payRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 10 },
  payRowActive: { backgroundColor: Theme.primarySoft },
  radio: { width: 20, height: 20, borderRadius: 999, borderWidth: 2, borderColor: Theme.border },
  radioActive: { borderColor: Theme.primary, backgroundColor: Theme.primary },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
});
