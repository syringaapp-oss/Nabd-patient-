import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, RefreshControl, ActivityIndicator, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search as SearchIcon, ShoppingCart, X, Truck, Upload, Camera, RotateCcw, Plus, Minus, ScanLine, Package } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';
import { useSocket, useSocketEvent } from '@/src/hooks/useSocket';

/**
 * PHARMACY tab — production layout.
 * Vertical order (per user request):
 *  1) Title + cart badge + live indicator
 *  2) Live autocomplete search bar
 *  3) Promo banner "30-min delivery"
 *  4) 3 quick actions: Reorder | Image Search | Upload Rx
 *  5) Categories strip
 *  6) FULL medicines grid (all categories mixed, scrolls down forever)
 *  -- Active Orders are NOT on this page (per user feedback). They live in /pharmacy/reorder.
 */

const CAT_ICONS: Record<string, string> = { medications: '💊', vitamins: '🌿', skincare: '🧴', baby: '🍼', personal_care: '🧴', medical_devices: '🩺' };

export default function PharmacyTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { cart, addToCart, updateQty, cartQtyOf } = useApp();
  const { connected } = useSocket();

  const [q, setQ] = useState('');
  const [suggestions, setSuggestions] = useState<any[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [allMeds, setAllMeds] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const debounce = useRef<any>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [cats, meds] = await Promise.all([
        api.medicines.categories().catch(() => []),
        api.medicines.list('', activeCat || '').catch(() => []),
      ]);
      setCategories(cats || []);
      setAllMeds(meds || []);
    } finally { setRefreshing(false); }
  }, [activeCat]);

  useEffect(() => { load(); }, [load]);

  // Realtime: on order/Rx events, refresh quietly
  useSocketEvent('order_event', () => { /* could refresh active list elsewhere */ });
  useSocketEvent('prescription_event', () => {});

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

  const cartCount = cart.items.reduce((s, i) => s + i.qty, 0);

  return (
    <ScreenGradient>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 16 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
        {/* 1) HEADER */}
        <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 2 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t('pharmacy.tab.title')}</Text>
            <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <Text style={styles.sub}>{t('pharmacy.tab.subtitle')}</Text>
              <View style={[styles.liveDot, { backgroundColor: connected ? Theme.success : Theme.warning }]} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={() => router.push('/pharmacy/my-orders' as any)} style={styles.cartBtn} accessibilityLabel="طلباتي">
              <Package color={Theme.primary} size={20} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/pharmacy/cart' as any)} style={styles.cartBtn} accessibilityLabel={t('cart.title')}>
              <ShoppingCart color={Theme.primary} size={20} />
              {cartCount > 0 && <View style={styles.cartBadge}><Text style={styles.cartBadgeTxt}>{cartCount}</Text></View>}
            </TouchableOpacity>
          </View>
        </View>

        {/* 2) SEARCH */}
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
            <View style={{ width: 6 }} />
            <TouchableOpacity onPress={() => router.push('/pharmacy/scan' as any)} style={styles.iconCircle} accessibilityLabel="مسح الباركود">
              <ScanLine color={Theme.primary} size={18} />
            </TouchableOpacity>
            <View style={{ width: 4 }} />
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

        {/* 3) BANNER */}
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

        {/* 4) QUICK ACTIONS */}
        <View style={styles.quickRow}>
          <QuickAction icon={<RotateCcw color={'#F59E0B'} size={18} />} label={t('pharmacy.action.reorder')} onPress={() => router.push('/pharmacy/reorder' as any)} />
          <QuickAction icon={<Camera color={Theme.accent} size={18} />} label={t('pharmacy.action.image_search')} onPress={() => router.push('/pharmacy/image-search' as any)} />
          <QuickAction icon={<Upload color={Theme.primary} size={18} />} label={t('pharmacy.action.upload_rx')} onPress={() => router.push('/pharmacy/upload' as any)} />
        </View>

        {/* 5) CATEGORIES */}
        <SectionHeader title={t('pharmacy.section.categories')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
          <TouchableOpacity onPress={() => setActiveCat(null)} style={[styles.catCard, !activeCat && styles.catCardActive]}>
            <Text style={{ fontSize: 28 }}>✨</Text>
            <Text numberOfLines={1} style={styles.catName}>{t('common.continue') === 'متابعة' ? 'الكل' : 'All'}</Text>
          </TouchableOpacity>
          {categories.map((c) => (
            <TouchableOpacity key={c.slug} onPress={() => setActiveCat(c.slug)} style={[styles.catCard, activeCat === c.slug && styles.catCardActive]}>
              <Text style={{ fontSize: 28 }}>{CAT_ICONS[c.slug] || '💊'}</Text>
              <Text numberOfLines={1} style={styles.catName}>{t(`cat.${c.slug}`)}</Text>
              <Text style={styles.catCount}>{c.count}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* 6) FULL MEDICINES GRID */}
        <SectionHeader title={t('pharmacy.section.all_meds')} />
        {allMeds.length === 0 ? (
          <GlassCard style={{ padding: 18 }}>
            <Text style={{ color: Theme.textMuted, fontSize: 13, textAlign: 'center' }}>{t('search.no_results')}</Text>
          </GlassCard>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {allMeds.map((m) => {
              const qty = cartQtyOf(m.id);
              return (
              <View key={m.id} style={styles.medCard}>
                <TouchableOpacity onPress={() => router.push(`/product/${m.id}` as any)} activeOpacity={0.85}>
                  <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 36 }}>💊</Text></View>
                  <Text numberOfLines={2} style={styles.medName}>{m.name_ar}</Text>
                  {!!m.active_ingredient && <Text numberOfLines={1} style={styles.medIng}>{m.active_ingredient}</Text>}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <Text style={styles.medPrice}>{m.price} {t('common.currency')}</Text>
                    {m.requires_prescription && <View style={styles.rxPill}><Text style={styles.rxPillTxt}>Rx</Text></View>}
                  </View>
                </TouchableOpacity>
                {qty === 0 ? (
                  <TouchableOpacity
                    onPress={() => addToCart({ medicine_id: m.id, name_ar: m.name_ar, name_en: m.name_en, price: m.price, qty: 1, requires_prescription: !!m.requires_prescription, category: m.category, active_ingredient: m.active_ingredient })}
                    style={styles.quickAdd}
                    accessibilityLabel={t('pharmacy.quick_add')}
                    hitSlop={8}
                  >
                    <Plus color="#fff" size={18} />
                  </TouchableOpacity>
                ) : (
                  <View style={styles.stepper}>
                    <TouchableOpacity onPress={() => updateQty(m.id, qty - 1)} hitSlop={6}><Minus color={Theme.primary} size={14} /></TouchableOpacity>
                    <Text style={styles.stepperQty}>{qty}</Text>
                    <TouchableOpacity onPress={() => updateQty(m.id, qty + 1)} hitSlop={6}><Plus color={Theme.primary} size={14} /></TouchableOpacity>
                  </View>
                )}
              </View>
              );
            })}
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
      {onSeeAll && <TouchableOpacity onPress={onSeeAll} hitSlop={6}><Text style={{ color: Theme.primary, fontSize: 12, fontWeight: '800' }}>{t('common.continue')}</Text></TouchableOpacity>}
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
  catCard: { width: 88, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, alignItems: 'center' },
  catCardActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  catName: { color: Theme.text, fontWeight: '800', fontSize: 11, marginTop: 6 },
  catCount: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  medCard: { width: '48%', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: '#fff' },
  medName: { color: Theme.text, fontSize: 12, fontWeight: '800', marginTop: 8, minHeight: 32 },
  medIng: { color: Theme.textMuted, fontSize: 10, marginTop: 3 },
  medPrice: { color: Theme.primary, fontWeight: '900', fontSize: 13 },
  rxPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: Theme.dangerSoft },
  rxPillTxt: { color: Theme.danger, fontSize: 10, fontWeight: '800' },
  quickAdd: { position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 999, backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center' },
  stepper: { position: 'absolute', top: 6, right: 6, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999, backgroundColor: Theme.primarySoft, borderWidth: 1, borderColor: Theme.primary },
  stepperQty: { color: Theme.primary, fontWeight: '900', fontSize: 12, minWidth: 14, textAlign: 'center' },
});
