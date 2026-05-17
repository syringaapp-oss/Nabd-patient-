import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, RefreshControl, ActivityIndicator, Image, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search as SearchIcon, ShoppingCart, FileText, Camera, Upload, Pill, X, Truck, ChevronRight, ChevronLeft, Wifi, Sparkles } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme, STATE_COLOR } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';
import { useSocket, useSocketEvent } from '@/src/hooks/useSocket';

/**
 * PHARMACY tab — production-ready home.
 * Sections in order:
 *  1) Header (brand + cart)
 *  2) Live search bar with dropdown autocomplete + image-search shortcut
 *  3) Promo banner
 *  4) Quick actions row (Upload Rx, Image Search, Reorder)
 *  5) Categories strip (dynamic from backend)
 *  6) Active orders strip (with live state pulse)
 *  7) Popular medicines horizontal
 *  8) Prescriptions section
 */

const Chevron = () => (isRTL() ? <ChevronLeft color={Theme.textMuted} size={16} /> : <ChevronRight color={Theme.textMuted} size={16} />);

const CATEGORY_ICONS: Record<string, string> = { medications: '💊', vitamins: '🌿', skincare: '🧴', baby: '🍼', personal_care: '🧴', medical_devices: '🩺' };

export default function PharmacyTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { cart, user } = useApp();
  const { connected } = useSocket();

  const [q, setQ] = useState('');
  const [suggestions, setSuggestions] = useState<any[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [rx, setRx] = useState<any[]>([]);
  const [meds, setMeds] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const debounce = useRef<any>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [cats, popular, o, r] = await Promise.all([
        api.medicines.categories().catch(() => []),
        api.medicines.list('', '').catch(() => []),
        api.orders.mine().catch(() => []),
        api.prescriptions.mine().catch(() => []),
      ]);
      setCategories(cats || []);
      setMeds((popular || []).slice(0, 12));
      setOrders(o || []);
      setRx(r || []);
    } finally { setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Live realtime refresh on order/Rx events
  useSocketEvent('order_event', () => { load(); });
  useSocketEvent('prescription_event', () => { load(); });

  // Debounced autocomplete
  useEffect(() => {
    if (!q.trim()) { setSuggestions(null); return; }
    if (debounce.current) clearTimeout(debounce.current);
    setSearching(true);
    debounce.current = setTimeout(async () => {
      try { const list = await api.medicines.autocomplete(q.trim()); setSuggestions(list || []); }
      catch { setSuggestions([]); }
      finally { setSearching(false); }
    }, 250);
    return () => debounce.current && clearTimeout(debounce.current);
  }, [q]);

  const activeOrders = useMemo(() => orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.state)), [orders]);
  const cartCount = cart.items.reduce((s, i) => s + i.qty, 0);

  return (
    <ScreenGradient>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 16 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
        {/* HEADER */}
        <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 2 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t('pharmacy.tab.title')}</Text>
            <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <Text style={styles.sub}>{t('pharmacy.tab.subtitle')}</Text>
              <View style={[styles.liveDot, { backgroundColor: connected ? Theme.success : Theme.warning }]} />
            </View>
          </View>
          <TouchableOpacity onPress={() => router.push('/pharmacy/cart' as any)} style={styles.cartBtn} accessibilityLabel={t('cart.title')}>
            <ShoppingCart color={Theme.primary} size={20} />
            {cartCount > 0 && <View style={styles.cartBadge}><Text style={styles.cartBadgeTxt}>{cartCount}</Text></View>}
          </TouchableOpacity>
        </View>

        {/* SEARCH */}
        <GlassCard style={{ padding: 4, marginTop: 14 }}>
          <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 10 }}>
            <SearchIcon color={Theme.textMuted} size={18} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t('pharmacy.search_hint')}
              placeholderTextColor={Theme.textSubtle}
              style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
              returnKeyType="search"
            />
            {searching && <ActivityIndicator size="small" color={Theme.primary} />}
            {!searching && q.length > 0 && (
              <TouchableOpacity onPress={() => { setQ(''); setSuggestions(null); }} hitSlop={8}><X color={Theme.textMuted} size={16} /></TouchableOpacity>
            )}
            <View style={{ width: 8 }} />
            <TouchableOpacity onPress={() => router.push('/pharmacy/image-search' as any)} style={styles.iconCircle} accessibilityLabel={t('pharmacy.action.image_search')}>
              <Camera color={Theme.primary} size={18} />
            </TouchableOpacity>
          </View>
        </GlassCard>

        {/* SUGGESTIONS */}
        {suggestions !== null && (
          <GlassCard style={{ padding: 6, marginTop: 8 }}>
            {suggestions.length === 0 ? (
              <View style={{ padding: 12 }}>
                <Text style={{ color: Theme.textMuted, fontSize: 13 }}>{t('pharmacy.no_results')}</Text>
                <TouchableOpacity onPress={() => router.push(`/pharmacy/upload?prefill=${encodeURIComponent(q)}` as any)} style={{ marginTop: 8 }}>
                  <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 13 }}>+ {t('pharmacy.add_manual')}</Text>
                </TouchableOpacity>
              </View>
            ) : suggestions.map((s) => (
              <TouchableOpacity key={s.id} onPress={() => { setQ(''); setSuggestions(null); router.push(`/product/${s.id}` as any); }} style={styles.suggestRow}>
                <View style={styles.suggestIcon}><Text style={{ fontSize: 18 }}>💊</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>{s.name_ar}</Text>
                  {!!s.active_ingredient && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }} numberOfLines={1}>{s.active_ingredient}</Text>}
                </View>
                <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{s.price} {t('common.currency')}</Text>
              </TouchableOpacity>
            ))}
          </GlassCard>
        )}

        {/* BANNER */}
        <View style={styles.banner}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Truck color="#fff" size={16} />
              <Text style={styles.bannerTitle}>{t('pharmacy.banner.title')}</Text>
            </View>
            <Text style={styles.bannerSub}>{t('pharmacy.banner.subtitle')}</Text>
          </View>
          <Text style={{ fontSize: 40 }}>🚚</Text>
        </View>

        {/* QUICK ACTIONS */}
        <View style={styles.quickRow}>
          <QuickAction icon={<Upload color={Theme.primary} size={18} />} label={t('pharmacy.action.upload_rx')} onPress={() => router.push('/pharmacy/upload' as any)} />
          <QuickAction icon={<Camera color={Theme.accent} size={18} />} label={t('pharmacy.action.image_search')} onPress={() => router.push('/pharmacy/image-search' as any)} />
          <QuickAction icon={<Sparkles color={'#F59E0B'} size={18} />} label={t('pharmacy.action.reorder')} onPress={() => router.push('/care/appointments?tab=orders' as any)} />
        </View>

        {/* ACTIVE ORDERS */}
        {activeOrders.length > 0 && (
          <>
            <SectionHeader title={t('pharmacy.section.active_orders')} />
            <View style={{ gap: 10 }}>
              {activeOrders.slice(0, 3).map((o) => (
                <TouchableOpacity key={o.id} onPress={() => router.push(`/order/${o.id}` as any)} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 14 }}>
                    <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[styles.pulse, { backgroundColor: STATE_COLOR[o.state] || Theme.primary }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{t('orders.order_number', { n: String(o.id).substring(0, 6) })}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 3 }}>{t(`order.state.${o.state}`)} • {o.items.length}</Text>
                      </View>
                      <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{o.total} {t('common.currency')}</Text>
                      <Chevron />
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* CATEGORIES */}
        <SectionHeader title={t('pharmacy.section.categories')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
          {(categories.length ? categories : [{ slug: 'medications', count: 0 }]).map((c) => (
            <TouchableOpacity key={c.slug} onPress={() => router.push(`/pharmacy/category/${c.slug}` as any)} style={styles.catCard}>
              <Text style={{ fontSize: 28 }}>{CATEGORY_ICONS[c.slug] || '💊'}</Text>
              <Text numberOfLines={1} style={styles.catName}>{t(`cat.${c.slug}`)}</Text>
              <Text style={styles.catCount}>{c.count}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* POPULAR MEDICINES */}
        <SectionHeader title={t('pharmacy.section.popular')} onSeeAll={() => router.push('/pharmacy/category/medications' as any)} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
          {meds.map((m) => (
            <TouchableOpacity key={m.id} onPress={() => router.push(`/product/${m.id}` as any)} style={styles.medCard}>
              <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 36 }}>💊</Text></View>
              <Text numberOfLines={2} style={styles.medName}>{m.name_ar}</Text>
              {!!m.active_ingredient && <Text numberOfLines={1} style={styles.medIng}>{m.active_ingredient}</Text>}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                <Text style={styles.medPrice}>{m.price} {t('common.currency')}</Text>
                {m.requires_prescription && <View style={styles.rxPill}><Text style={styles.rxPillTxt}>Rx</Text></View>}
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* PRESCRIPTIONS */}
        <SectionHeader title={t('pharmacy.section.prescriptions')} onSeeAll={rx.length > 0 ? () => router.push('/pharmacy/upload' as any) : undefined} />
        {rx.length === 0 ? (
          <TouchableOpacity onPress={() => router.push('/pharmacy/upload' as any)} activeOpacity={0.85}>
            <GlassCard style={{ padding: 18 }}>
              <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
                <View style={styles.rxIconBox}><FileText color={Theme.accent} size={20} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{t('rx.upload.title')}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 3 }}>{t('rx.upload.subtitle')}</Text>
                </View>
                <Chevron />
              </View>
            </GlassCard>
          </TouchableOpacity>
        ) : (
          <View style={{ gap: 8 }}>
            {rx.slice(0, 3).map((r) => (
              <TouchableOpacity key={r.id} onPress={() => router.push(`/pharmacy/upload?rxId=${r.id}` as any)} activeOpacity={0.85}>
                <GlassCard style={{ padding: 14 }}>
                  <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.rxIconBox}><FileText color={Theme.accent} size={18} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{r.items?.length || 0} {t('common.qty')}</Text>
                      <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{t(`order.state.${r.state}`) || r.state}</Text>
                    </View>
                    <Chevron />
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function QuickAction({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.qa, pressed && { opacity: 0.7 }]}>
      <View style={styles.qaIcon}>{icon}</View>
      <Text style={styles.qaLabel} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  return (
    <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onSeeAll && (
        <TouchableOpacity onPress={onSeeAll} hitSlop={6}>
          <Text style={{ color: Theme.primary, fontSize: 12, fontWeight: '800' }}>{t('common.continue')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 26 },
  sub: { color: Theme.textMuted, fontSize: 13 },
  liveDot: { width: 8, height: 8, borderRadius: 999 },
  cartBtn: { width: 46, height: 46, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  cartBadge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 999, backgroundColor: Theme.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  cartBadgeTxt: { color: '#fff', fontSize: 10, fontWeight: '900' },
  input: { flex: 1, color: Theme.text, fontSize: 14, paddingVertical: 12, paddingHorizontal: 8 },
  iconCircle: { width: 36, height: 36, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: Theme.borderSoft },
  suggestIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  banner: { marginTop: 14, padding: 16, borderRadius: 18, backgroundColor: Theme.primary, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bannerTitle: { color: '#fff', fontWeight: '900', fontSize: 14 },
  bannerSub: { color: 'rgba(255,255,255,0.85)', fontSize: 11, marginTop: 4 },
  quickRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  qa: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, alignItems: 'center', gap: 6 },
  qaIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  qaLabel: { color: Theme.text, fontWeight: '700', fontSize: 11, textAlign: 'center' },
  sectionTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  pulse: { width: 12, height: 12, borderRadius: 999 },
  catCard: { width: 96, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, alignItems: 'center' },
  catName: { color: Theme.text, fontWeight: '800', fontSize: 12, marginTop: 6 },
  catCount: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  medCard: { width: 150, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: '#fff' },
  medName: { color: Theme.text, fontSize: 12, fontWeight: '800', marginTop: 8, minHeight: 32 },
  medIng: { color: Theme.textMuted, fontSize: 10, marginTop: 3 },
  medPrice: { color: Theme.primary, fontWeight: '900', fontSize: 13 },
  rxPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: Theme.dangerSoft },
  rxPillTxt: { color: Theme.danger, fontSize: 10, fontWeight: '800' },
  rxIconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
