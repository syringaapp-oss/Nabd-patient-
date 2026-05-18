import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, CheckCircle2, XCircle, Edit3, Package, MapPin, FileText, X as XIcon, Send } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';

export default function BroadcastDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [partialMode, setPartialMode] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, { have: 'yes' | 'no' | 'alternative'; qty_available?: number; unit_price?: number; alternative?: any }>>({});
  const [altModalFor, setAltModalFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orderId) return;
    try {
      const list = await pharmacyApi.broadcasts.list();
      const found = (list || []).find((x: any) => x?.broadcast?.order_id === orderId);
      setData(found || null);
      if (found) {
        const initial: any = {};
        (found.order?.items || []).forEach((it: any) => { initial[it.id] = { have: 'yes', qty_available: it.qty }; });
        setDecisions(initial);
      }
    } finally { setLoading(false); }
  }, [orderId]);
  useEffect(() => { load(); }, [load]);

  if (loading) return (
    <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>
  );
  if (!data) return (
    <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 }}><Text style={{ color: Theme.textMuted }}>البث غير متاح</Text><TouchableOpacity onPress={() => router.back()} style={{ marginTop: 14, padding: 10 }}><Text style={{ color: Theme.primary, fontWeight: '900' }}>رجوع</Text></TouchableOpacity></View></ScreenGradient>
  );

  const { broadcast: bc, order } = data;
  const items = order?.items || [];
  const attachments = order?.prescription_attachments || [];

  const claimAll = async () => {
    Alert.alert('تأكيد', 'هل لديك كل الأصناف? (الفائز باللحظة يأخذ الطلب بالكامل)', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'موافق', style: 'default', onPress: async () => {
        setBusy(true);
        try {
          await pharmacyApi.broadcasts.claimAll(orderId!);
          Alert.alert('فوز!', 'تم تخصيص الطلب لصيدليتك');
          router.replace('/(provider)/control/pharmacy');
        } catch (e: any) {
          Alert.alert('تعذر', String(e?.message || 'failed').includes('locked') ? 'صيدلية أخرى سبقتك' : (e?.message || 'فشل'));
        } finally { setBusy(false); }
      } },
    ]);
  };

  const submitPartial = async () => {
    const itemsArr = Object.entries(decisions).map(([order_item_id, d]) => ({ order_item_id, ...d }));
    if (!itemsArr.length) return;
    setBusy(true);
    try {
      await pharmacyApi.broadcasts.respondPartial(orderId!, itemsArr);
      Alert.alert('تم الإرسال', 'تم تسجيل توفر الأصناف لديك. ستصلك إشعارات عند التخصيص النهائي.');
      router.replace('/(provider)/control/pharmacy');
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
    finally { setBusy(false); }
  };

  const setDecision = (itemId: string, d: any) => setDecisions(s => ({ ...s, [itemId]: { ...s[itemId], ...d } }));

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>تفاصيل الطلب</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 140 }}>
        <GlassCard style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.iconBig, { backgroundColor: Theme.warningSoft }]}><Package color={Theme.warning} size={22} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.h2}>{items.length} صنف</Text>
              <Text style={styles.sub}>جولة {bc.current_round} · نطاق {bc.current_radius_km}كم</Text>
            </View>
          </View>
          {order?.delivery_address && (
            <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MapPin color={Theme.textMuted} size={12} />
              <Text style={styles.metaTxt}>{order.delivery_address.district || ''} · {order.delivery_address.city || ''}</Text>
            </View>
          )}
        </GlassCard>

        {attachments.length > 0 && (
          <GlassCard style={{ padding: 14, marginTop: 10 } as any}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <FileText color={Theme.primary} size={14} />
              <Text style={styles.section}>مرفقات الروشتة ({attachments.length})</Text>
            </View>
          </GlassCard>
        )}

        <Text style={styles.section}>الأصناف المطلوبة</Text>
        {items.map((it: any) => (
          <GlassCard key={it.id} style={{ padding: 12, marginTop: 8 } as any}>
            <Text style={styles.itemName}>{it.name_ar || it.raw_name}</Text>
            <Text style={styles.itemMeta}>{it.dosage ? `${it.dosage} · ` : ''}{it.matched_sku || ''} · الكمية: {it.qty}</Text>
            {partialMode && (
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
                {(['yes', 'no', 'alternative'] as const).map(opt => (
                  <TouchableOpacity key={opt} onPress={() => { setDecision(it.id, { have: opt }); if (opt === 'alternative') setAltModalFor(it.id); }} style={[styles.decBtn, decisions[it.id]?.have === opt && styles.decActive[opt]]}>
                    <Text style={[styles.decTxt, decisions[it.id]?.have === opt && { color: '#fff' }]}>
                      {opt === 'yes' ? 'متوفر' : opt === 'no' ? 'غير متوفر' : 'بديل'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {partialMode && decisions[it.id]?.have === 'alternative' && decisions[it.id]?.alternative && (
              <View style={styles.altBox}>
                <Text style={styles.altTxt}>بديل مقترح: {decisions[it.id]!.alternative.name}</Text>
                {decisions[it.id]!.alternative.active_ingredient && <Text style={styles.altSub}>المادة الفعالة: {decisions[it.id]!.alternative.active_ingredient}</Text>}
                <TouchableOpacity onPress={() => setAltModalFor(it.id)}><Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 11, marginTop: 4 }}>تعديل البديل</Text></TouchableOpacity>
              </View>
            )}
          </GlassCard>
        ))}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        {!partialMode ? (
          <>
            <TouchableOpacity onPress={claimAll} disabled={busy} style={[styles.ctaBtn, { backgroundColor: Theme.success }]}>
              {busy ? <ActivityIndicator color="#fff" /> : <><CheckCircle2 color="#fff" size={18} /><Text style={styles.ctaTxt}>I Have All</Text></>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setPartialMode(true)} style={[styles.ctaBtn, { backgroundColor: Theme.primary }]}>
              <Edit3 color="#fff" size={18} /><Text style={styles.ctaTxt}>I Have Only This</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity onPress={() => setPartialMode(false)} style={[styles.ctaBtn, { backgroundColor: Theme.bgSoft }]}>
              <XIcon color={Theme.text} size={18} /><Text style={[styles.ctaTxt, { color: Theme.text }]}>إلغاء</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={submitPartial} disabled={busy} style={[styles.ctaBtn, { backgroundColor: Theme.primary }]}>
              {busy ? <ActivityIndicator color="#fff" /> : <><Send color="#fff" size={18} /><Text style={styles.ctaTxt}>إرسال التوفر</Text></>}
            </TouchableOpacity>
          </>
        )}
      </View>

      <AlternativeModal
        open={!!altModalFor}
        onClose={() => setAltModalFor(null)}
        onSave={(alt: any) => { if (altModalFor) setDecision(altModalFor, { have: 'alternative', alternative: alt }); setAltModalFor(null); }}
      />
    </ScreenGradient>
  );
}

function AlternativeModal({ open, onClose, onSave }: any) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [ai, setAI] = useState('');
  const [dosage, setDosage] = useState('');
  const [form, setForm] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  useEffect(() => { if (!open) { setName(''); setBrand(''); setAI(''); setDosage(''); setForm(''); setPrice(''); setNotes(''); } }, [open]);
  if (!open) return null;
  return (
    <Modal visible={open} animationType="slide" transparent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }}>
        <View style={styles.modalSheet}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <Text style={styles.title}>بديل مقترح</Text>
            <TouchableOpacity onPress={onClose}><XIcon color={Theme.text} size={22} /></TouchableOpacity>
          </View>
          <ScrollView>
            <Text style={styles.label}>اسم البديل *</Text>
            <TextInput value={name} onChangeText={setName} placeholder="مثل: أوجمنتين" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" />
            <Text style={styles.label}>الشركة</Text>
            <TextInput value={brand} onChangeText={setBrand} style={styles.input} textAlign="right" />
            <Text style={styles.label}>المادة الفعالة</Text>
            <TextInput value={ai} onChangeText={setAI} style={styles.input} textAlign="right" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Text style={styles.label}>التركيز</Text><TextInput value={dosage} onChangeText={setDosage} placeholder="625mg" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="center" /></View>
              <View style={{ flex: 1 }}><Text style={styles.label}>الشكل</Text><TextInput value={form} onChangeText={setForm} placeholder="tablet" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="center" /></View>
              <View style={{ flex: 1 }}><Text style={styles.label}>السعر</Text><TextInput value={price} onChangeText={setPrice} keyboardType="numeric" style={styles.input} textAlign="center" /></View>
            </View>
            <Text style={styles.label}>ملاحظات</Text>
            <TextInput value={notes} onChangeText={setNotes} style={[styles.input, { height: 60 }]} textAlign="right" multiline />
          </ScrollView>
          <TouchableOpacity onPress={() => { if (!name.trim()) { Alert.alert('تنبيه', 'اسم البديل مطلوب'); return; } onSave({ name: name.trim(), brand: brand.trim(), active_ingredient: ai.trim(), dosage: dosage.trim(), form: form.trim(), price: Number(price) || undefined, notes: notes.trim() }); }} style={[styles.ctaBtn, { backgroundColor: Theme.primary, marginTop: 12 }]}>
            <Text style={styles.ctaTxt}>حفظ البديل</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  iconBig: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  h2: { color: Theme.text, fontSize: 14, fontWeight: '900' },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 16, marginBottom: 4 },
  itemName: { color: Theme.text, fontSize: 13, fontWeight: '900' },
  itemMeta: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  metaTxt: { color: Theme.textMuted, fontSize: 11 },
  decBtn: { flex: 1, padding: 8, borderRadius: 10, backgroundColor: Theme.bgSoft, alignItems: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  decActive: { yes: { backgroundColor: Theme.success, borderColor: Theme.success } as any, no: { backgroundColor: Theme.danger, borderColor: Theme.danger } as any, alternative: { backgroundColor: Theme.primary, borderColor: Theme.primary } as any },
  decTxt: { color: Theme.text, fontWeight: '900', fontSize: 11 },
  altBox: { marginTop: 10, padding: 10, backgroundColor: Theme.primarySoft, borderRadius: 10 },
  altTxt: { color: Theme.primary, fontWeight: '900', fontSize: 12 },
  altSub: { color: Theme.text, fontSize: 11, marginTop: 4 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', gap: 8, padding: 12, backgroundColor: Theme.surface, borderTopWidth: 1, borderColor: Theme.borderSoft },
  ctaBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 12 },
  ctaTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  modalSheet: { marginTop: 'auto', backgroundColor: Theme.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 30, maxHeight: '80%' },
  label: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, padding: 10, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
});
