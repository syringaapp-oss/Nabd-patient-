import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, Plus, Minus, MapPin, Truck, Zap } from 'lucide-react-native';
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
  const { cart, updateQty, removeFromCart, clearCart } = useApp();
  const [address, setAddress] = useState('عنوان التوصيل');
  const [district, setDistrict] = useState('العليا');
  const [city, setCity] = useState('الرياض');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const subtotal = cart.items.reduce((s, i) => s + i.price * i.qty, 0);
  const fee = cart.items.length > 0 ? 15 : 0;
  const total = subtotal + fee;

  const placeOrder = async () => {
    if (!address.trim()) { Alert.alert(t('common.error'), t('cart.address_required')); return; }
    setBusy(true);
    try {
      const order = await api.orders.create({
        items: cart.items.map((i) => ({ medicine_id: i.medicine_id, qty: i.qty })),
        delivery_address: { address, district, city, lat: 24.7136, lng: 46.6753 }, // TODO: real geolocation
        notes,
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

        {/* Smart dispatch info banner */}
        <GlassCard style={[styles.dispatchBanner, { backgroundColor: Theme.primarySoft, borderColor: 'rgba(14,165,233,0.3)' }]}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <Zap color={Theme.primary} size={20} />
          </View>
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={{ color: Theme.primaryDark, fontWeight: '900', fontSize: 13 }}>{t('cart.smart_dispatch_title')}</Text>
            <Text style={{ color: Theme.text, fontSize: 11, marginTop: 2, lineHeight: 16 }}>{t('cart.smart_dispatch_desc')}</Text>
          </View>
        </GlassCard>

        {/* Items */}
        <Text style={styles.section}>{t('cart.your_items')}</Text>
        <View style={{ gap: 10 }}>
          {cart.items.map((it) => (
            <GlassCard key={it.medicine_id} style={{ padding: 12, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center' }}>
              <View style={{ width: 50, height: 50, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 26 }}>💊</Text>
              </View>
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>{it.name_ar}</Text>
                <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 14, marginTop: 4 }}>{it.price * it.qty} {t('common.currency')}</Text>
              </View>
              <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
                <TouchableOpacity onPress={() => updateQty(it.medicine_id, it.qty - 1)} style={styles.qBtn}><Minus color={Theme.text} size={14} /></TouchableOpacity>
                <Text style={{ color: Theme.text, fontWeight: '900', minWidth: 22, textAlign: 'center' }}>{it.qty}</Text>
                <TouchableOpacity onPress={() => updateQty(it.medicine_id, it.qty + 1)} style={styles.qBtn}><Plus color={Theme.text} size={14} /></TouchableOpacity>
                <TouchableOpacity onPress={() => removeFromCart(it.medicine_id)} style={[styles.qBtn, { backgroundColor: Theme.dangerSoft }]}><Trash2 color={Theme.danger} size={14} /></TouchableOpacity>
              </View>
            </GlassCard>
          ))}
        </View>

        {/* Address */}
        <Text style={styles.section}>{t('cart.delivery_address')}</Text>
        <GlassCard style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <MapPin color={Theme.primary} size={16} />
            <Text style={{ color: Theme.textMuted, fontSize: 12 }}>{t('cart.address_hint')}</Text>
          </View>
          <TextInput value={address} onChangeText={setAddress} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} placeholder={t('cart.street_placeholder')} placeholderTextColor={Theme.textSubtle} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <TextInput value={district} onChangeText={setDistrict} style={[styles.input, { flex: 1, textAlign: isRTL() ? 'right' : 'left' }]} placeholder="الحي" placeholderTextColor={Theme.textSubtle} />
            <TextInput value={city} onChangeText={setCity} style={[styles.input, { flex: 1, textAlign: isRTL() ? 'right' : 'left' }]} placeholder="المدينة" placeholderTextColor={Theme.textSubtle} />
          </View>
          <TextInput value={notes} onChangeText={setNotes} style={[styles.input, { marginTop: 8, textAlign: isRTL() ? 'right' : 'left' }]} placeholder={t('cart.notes_placeholder')} placeholderTextColor={Theme.textSubtle} />
        </GlassCard>

        {/* Summary */}
        <GlassCard style={{ padding: 18, marginTop: 16 }}>
          <Row label={t('common.subtotal')} value={`${subtotal} ${t('common.currency')}`} />
          <Row label={t('common.delivery_fee')} value={`${fee} ${t('common.currency')}`} />
          <View style={styles.divider} />
          <Row label={t('common.total')} value={`${total} ${t('common.currency')}`} bold />
        </GlassCard>
        <View style={{ marginTop: 18 }}>
          <PrimaryButton title={t('cart.checkout_button')} onPress={placeOrder} loading={busy} icon={<Truck color="#fff" size={16} />} />
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

function Row({ label, value, bold }: any) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ color: bold ? Theme.text : Theme.textMuted, fontWeight: bold ? '900' : '500', fontSize: bold ? 16 : 13 }}>{label}</Text>
      <Text style={{ color: bold ? Theme.primary : Theme.text, fontWeight: bold ? '900' : '700', fontSize: bold ? 18 : 13 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 24, marginBottom: 16 },
  section: { color: Theme.text, fontWeight: '800', fontSize: 14, marginBottom: 10, marginTop: 18 },
  dispatchBanner: { padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  qBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: Theme.borderSoft, marginVertical: 10 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: Theme.r, paddingHorizontal: 14, paddingVertical: 12, color: Theme.text, fontSize: 14, borderWidth: 1, borderColor: Theme.borderSoft },
});
