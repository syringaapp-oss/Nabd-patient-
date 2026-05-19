import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, TextInput, Modal, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Plus, Package, AlertTriangle, Search, X, Save } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

export default function ProviderInventory() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data: any = await api.pharmacyOps.inventory();
      setItems(Array.isArray(data) ? data : []);
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'تعذر تحميل المخزون');
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = items.filter((i) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (i.medicine?.name_ar || '').toLowerCase().includes(q) || (i.medicine?.name_en || '').toLowerCase().includes(q);
  });
  const lowStock = items.filter((i) => i.stock_qty <= 5).length;
  const outOfStock = items.filter((i) => i.stock_qty === 0).length;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>مخزون الصيدلية</Text>
        <TouchableOpacity onPress={() => setAddOpen(true)} style={[s.iconBtn, { backgroundColor: Theme.primary }]}><Plus color="#fff" size={20} /></TouchableOpacity>
      </View>

      {/* Summary cards */}
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, marginTop: 4 }}>
        <GlassCard style={s.summary}><Text style={s.sumNum}>{items.length}</Text><Text style={s.sumLbl}>إجمالي</Text></GlassCard>
        <GlassCard style={[s.summary, { borderColor: Theme.warning + '40' }]}><Text style={[s.sumNum, { color: Theme.warning }]}>{lowStock}</Text><Text style={s.sumLbl}>مخزون منخفض</Text></GlassCard>
        <GlassCard style={[s.summary, { borderColor: Theme.danger + '40' }]}><Text style={[s.sumNum, { color: Theme.danger }]}>{outOfStock}</Text><Text style={s.sumLbl}>نافد</Text></GlassCard>
      </View>

      <View style={s.searchBox}>
        <Search color={Theme.textMuted} size={16} />
        <TextInput value={search} onChangeText={setSearch} placeholder="ابحث بالاسم" placeholderTextColor={Theme.textSubtle} style={s.searchInput} />
        {!!search && <TouchableOpacity onPress={() => setSearch('')}><X color={Theme.textMuted} size={14} /></TouchableOpacity>}
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />} contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 80 }}>
          {filtered.length === 0 ? (
            <GlassCard style={{ padding: 32, alignItems: 'center', gap: 8 }}>
              <Package color={Theme.textMuted} size={32} />
              <Text style={{ color: Theme.textMuted }}>لا توجد أصناف في المخزون</Text>
              <TouchableOpacity onPress={() => setAddOpen(true)} style={s.addBtn}><Text style={s.addBtnTxt}>+ إضافة دواء</Text></TouchableOpacity>
            </GlassCard>
          ) : filtered.map((it) => {
            const low = it.stock_qty <= 5;
            const out = it.stock_qty === 0;
            return (
              <TouchableOpacity key={it.medicine_id} onPress={() => setEditing(it)} activeOpacity={0.85}>
                <GlassCard style={s.row}>
                  <View style={s.icon}><Package color={Theme.primary} size={20} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name} numberOfLines={1}>{it.medicine?.name_ar || 'دواء'}</Text>
                    <Text style={s.sub} numberOfLines={1}>{it.medicine?.active_ingredient || it.medicine?.name_en || ''}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                      <Text style={s.price}>{it.price || it.medicine?.price || 0} SAR</Text>
                      <View style={[s.stockBadge, { backgroundColor: out ? Theme.dangerSoft : low ? Theme.warningSoft : Theme.successSoft }]}>
                        {(low || out) && <AlertTriangle color={out ? Theme.danger : Theme.warning} size={11} />}
                        <Text style={[s.stockTxt, { color: out ? Theme.danger : low ? Theme.warning : Theme.success }]}>{out ? 'نافد' : low ? `تبقّى ${it.stock_qty}` : `${it.stock_qty} متوفر`}</Text>
                      </View>
                    </View>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <EditStockModal item={editing} onClose={() => setEditing(null)} onSaved={load} />
      <AddMedicineModal open={addOpen} onClose={() => setAddOpen(false)} onSaved={load} />
    </ScreenGradient>
  );
}

function EditStockModal({ item, onClose, onSaved }: { item: any; onClose: () => void; onSaved: () => void }) {
  const [qty, setQty] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (item) setQty(String(item.stock_qty || 0)); }, [item]);
  if (!item) return null;
  const save = async () => {
    const n = parseInt(qty, 10);
    if (isNaN(n) || n < 0) { Alert.alert('خطأ', 'الرجاء إدخال رقم صحيح'); return; }
    setBusy(true);
    try { await api.pharmacyOps.setStock(item.medicine_id, n, n > 0); onSaved(); onClose(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر الحفظ'); }
    finally { setBusy(false); }
  };
  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={mStyles.overlay}>
        <View style={mStyles.card}>
          <Text style={mStyles.title}>تحديث المخزون</Text>
          <Text style={mStyles.sub}>{item.medicine?.name_ar}</Text>
          <Text style={mStyles.label}>الكمية</Text>
          <TextInput value={qty} onChangeText={setQty} keyboardType="number-pad" style={mStyles.input} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <TouchableOpacity onPress={onClose} style={[mStyles.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} disabled={busy} style={[mStyles.btn, { backgroundColor: Theme.primary, flex: 1.5 }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>حفظ</Text>}</TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AddMedicineModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [name_ar, setNameAr] = useState('');
  const [name_en, setNameEn] = useState('');
  const [active, setActive] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('');
  const [expiry, setExpiry] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name_ar.trim() || !price || !qty) { Alert.alert('خطأ', 'الاسم والسعر والكمية إجبارية'); return; }
    if (expiry && !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) { Alert.alert('خطأ', 'صيغة تاريخ الانتهاء: YYYY-MM-DD'); return; }
    setBusy(true);
    try {
      await api.pharmacyOps.addMedicine({ name_ar: name_ar.trim(), name_en: name_en.trim() || undefined, active_ingredient: active.trim() || undefined, price: parseFloat(price), stock_qty: parseInt(qty, 10), expiry_date: expiry || undefined } as any);
      setNameAr(''); setNameEn(''); setActive(''); setPrice(''); setQty(''); setExpiry('');
      onSaved(); onClose();
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر الحفظ'); }
    finally { setBusy(false); }
  };
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={mStyles.overlay}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
          <View style={mStyles.card}>
            <Text style={mStyles.title}>إضافة دواء جديد</Text>
            <Text style={mStyles.label}>الاسم بالعربية *</Text>
            <TextInput value={name_ar} onChangeText={setNameAr} placeholder="باراسيتامول 500مغ" placeholderTextColor={Theme.textSubtle} style={mStyles.input} />
            <Text style={mStyles.label}>الاسم بالإنجليزية</Text>
            <TextInput value={name_en} onChangeText={setNameEn} placeholder="Paracetamol" placeholderTextColor={Theme.textSubtle} style={mStyles.input} />
            <Text style={mStyles.label}>المادة الفعّالة</Text>
            <TextInput value={active} onChangeText={setActive} placeholder="Acetaminophen" placeholderTextColor={Theme.textSubtle} style={mStyles.input} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={mStyles.label}>السعر *</Text>
                <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="15" placeholderTextColor={Theme.textSubtle} style={mStyles.input} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={mStyles.label}>الكمية *</Text>
                <TextInput value={qty} onChangeText={setQty} keyboardType="number-pad" placeholder="50" placeholderTextColor={Theme.textSubtle} style={mStyles.input} />
              </View>
            </View>
            <Text style={mStyles.label}>تاريخ الانتهاء (YYYY-MM-DD)</Text>
            <TextInput value={expiry} onChangeText={setExpiry} placeholder="2026-12-31" placeholderTextColor={Theme.textSubtle} style={mStyles.input} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity onPress={onClose} style={[mStyles.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
              <TouchableOpacity onPress={save} disabled={busy} style={[mStyles.btn, { backgroundColor: Theme.primary, flex: 1.5 }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>حفظ</Text>}</TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  summary: { flex: 1, padding: 12, alignItems: 'center' } as any,
  sumNum: { color: Theme.text, fontWeight: '900', fontSize: 20 },
  sumLbl: { color: Theme.textMuted, fontSize: 10, marginTop: 4 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Theme.surface, marginHorizontal: 14, marginTop: 10, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: Theme.borderSoft },
  searchInput: { flex: 1, color: Theme.text, fontSize: 13 },
  row: { padding: 12, marginBottom: 8, flexDirection: 'row', gap: 12, alignItems: 'center' } as any,
  icon: { width: 42, height: 42, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  price: { color: Theme.primary, fontWeight: '900', fontSize: 13 },
  stockBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  stockTxt: { fontSize: 10, fontWeight: '900' },
  addBtn: { marginTop: 10, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: Theme.primary },
  addBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
});
const mStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  card: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  title: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 6 },
  sub: { color: Theme.textMuted, fontSize: 12, marginBottom: 12 },
  label: { color: Theme.textMuted, fontSize: 11, marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 14, borderWidth: 1, borderColor: Theme.borderSoft },
  btn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
