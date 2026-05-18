import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShoppingCart, Trash2, Minus, Plus, ChevronLeft, Pill, FlaskConical, Scan, Stethoscope, HomeIcon } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';

const KIND_ICON: any = { pharmacy: Pill, lab: FlaskConical, radiology: Scan, doctor: Stethoscope, home_care: HomeIcon };
const KIND_LABEL: any = { pharmacy: 'صيدلية', lab: 'تحاليل', radiology: 'أشعة', doctor: 'استشارات', home_care: 'منزلية' };
const KIND_COLOR: any = { pharmacy: Theme.primary, lab: Theme.accent, radiology: '#8B5CF6', doctor: Theme.success, home_care: '#F59E0B' };

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [cart, setCart] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { const c = await api.cart.get(); setCart(c); } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const [busy, setBusy] = useState(false);

  const updateQty = async (line_id: string, delta: number, curQty: number) => {
    if (busy) return;
    setBusy(true);
    const next = Math.max(0, curQty + delta);
    try { const c = await api.cart.update(line_id, { qty: next }); setCart(c); } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setBusy(false); }
  };
  const removeLine = async (line_id: string) => {
    if (busy) return; setBusy(true);
    try { const c = await api.cart.remove(line_id); setCart(c); } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setBusy(false); }
  };
  const clearAll = async () => {
    Alert.alert(t('mcart.clear.title'), t('mcart.clear.body'), [{ text: t('common.cancel'), style: 'cancel' }, { text: t('mcart.clear.title'), style: 'destructive', onPress: async () => {
      if (busy) return; setBusy(true);
      try { const c = await api.cart.clear(); setCart(c); } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
      finally { setBusy(false); }
    } }]);
  };
  const checkoutAll = () => {
    if (!cart?.groups?.length) return;
    // Smart route: prefer lab/radiology/nursing → unified match flow; pharmacy → existing flow
    const first = cart.groups[0];
    if (first.kind === 'lab' || first.kind === 'radiology' || first.kind === 'home_care') {
      const kind = first.kind === 'home_care' ? 'nursing' : first.kind;
      router.push(`/booking-flow/match?kind=${kind}` as any);
    } else if (first.kind === 'pharmacy') {
      router.push('/pharmacy/cart' as any);
    } else {
      router.push(`/booking-flow/match?kind=lab` as any);
    }
  };

  if (loading) return <ScreenGradient><View style={styles.center}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1}>سلة الخدمات</Text>
          <Text style={styles.sub}>{cart?.lines?.length || 0} عنصر</Text>
        </View>
        {cart?.lines?.length > 0 && <TouchableOpacity onPress={clearAll} style={[styles.iconBtn, { backgroundColor: Theme.dangerSoft }]}><Trash2 color={Theme.danger} size={18} /></TouchableOpacity>}
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 140 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        {!cart?.groups?.length ? (
          <GlassCard style={{ padding: 32, alignItems: 'center', marginTop: 60 }}>
            <ShoppingCart color={Theme.textMuted} size={48} />
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16, marginTop: 12 }}>السلة فارغة</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 6, textAlign: 'center' }}>أضف خدمات من الصيدلية أو التحاليل أو الأشعة</Text>
          </GlassCard>
        ) : (
          <>
            {cart.groups.map((g: any) => {
              const Icon = KIND_ICON[g.kind] || ShoppingCart;
              const color = KIND_COLOR[g.kind] || Theme.primary;
              return (
                <View key={g.kind} style={{ marginBottom: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <View style={[styles.icBox, { backgroundColor: color + '22' }]}><Icon color={color} size={16} /></View>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }}>{KIND_LABEL[g.kind]}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>· {g.count} عنصر</Text>
                    <View style={{ flex: 1 }} />
                    <Text style={{ color, fontWeight: '900', fontSize: 13 }}>{g.subtotal} ر.س</Text>
                  </View>
                  {g.items.map((l: any) => (
                    <GlassCard key={l.line_id} style={{ padding: 12, marginBottom: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>{l.name_ar}</Text>
                          <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{l.price} ر.س × {l.qty} = {l.price * l.qty} ر.س</Text>
                          {l.home_visit && <Text style={{ color: Theme.success, fontSize: 10, marginTop: 2 }}>زيارة منزلية</Text>}
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <TouchableOpacity onPress={() => updateQty(l.line_id, -1, l.qty)} style={styles.qtyBtn}><Minus color={Theme.text} size={14} /></TouchableOpacity>
                          <Text style={{ color: Theme.text, fontWeight: '900', minWidth: 22, textAlign: 'center' }}>{l.qty}</Text>
                          <TouchableOpacity onPress={() => updateQty(l.line_id, +1, l.qty)} style={styles.qtyBtn}><Plus color={Theme.text} size={14} /></TouchableOpacity>
                          <TouchableOpacity onPress={() => removeLine(l.line_id)} style={[styles.qtyBtn, { backgroundColor: Theme.dangerSoft }]}><Trash2 color={Theme.danger} size={14} /></TouchableOpacity>
                        </View>
                      </View>
                    </GlassCard>
                  ))}
                </View>
              );
            })}
            <GlassCard style={{ padding: 14, marginTop: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}><Text style={styles.totalLbl}>المجموع الفرعي</Text><Text style={styles.totalVal}>{cart.subtotal} ر.س</Text></View>
              {cart.home_visit_fee > 0 && <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}><Text style={styles.totalLbl}>زيارة منزلية</Text><Text style={styles.totalVal}>{cart.home_visit_fee} ر.س</Text></View>}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderColor: Theme.borderSoft, marginTop: 4 }}><Text style={[styles.totalLbl, { fontSize: 15, fontWeight: '900' }]}>الإجمالي</Text><Text style={[styles.totalVal, { fontSize: 16, color: Theme.primary }]}>{cart.total} ر.س</Text></View>
            </GlassCard>
          </>
        )}
      </ScrollView>

      {cart?.lines?.length > 0 && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
          <TouchableOpacity onPress={checkoutAll} style={styles.payBtn}>
            <ShoppingCart color="#fff" size={18} />
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>متابعة الدفع · {cart.total} ر.س</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { color: Theme.text, fontWeight: '900', fontSize: 22 },
  sub: { color: Theme.textMuted, fontSize: 12, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  icBox: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  qtyBtn: { width: 30, height: 30, borderRadius: 9, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  totalLbl: { color: Theme.textMuted, fontSize: 12 },
  totalVal: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 14, paddingTop: 10, backgroundColor: '#fff', borderTopWidth: 1, borderColor: Theme.borderSoft },
  payBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Theme.primary, paddingVertical: 14, borderRadius: 14 },
});
