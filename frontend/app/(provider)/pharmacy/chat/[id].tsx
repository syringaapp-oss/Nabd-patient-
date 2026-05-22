/**
 * Pharmacy Provider — Assigned Order Chat (Stitch design).
 * Full chat between pharmacy and patient WITH contextual order header,
 * action panel (substitute / price / add item), and "Send Payment Request" button.
 *
 * Real backend:
 *  - api.chat.messages('pharmacy', id) / api.chat.send(...)
 *  - api.pharmacyOps.orderDetail(id) for header context
 *  - quick action triggers route to partial[id] (substitutes/qty) and back
 *  - "Send Payment Request" triggers api.pharmacyOps.submitBasket(id) — opens patient approval gate
 *
 * Business rule: chat is allowed ONLY after assignment (state is one of ACCEPTED/PREPARING/...)
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Image,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronLeft, ChevronRight, Send, Paperclip, Repeat, DollarSign, PlusCircle,
  Package, User, Banknote,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';
import { useApp } from '@/src/contexts/AppContext';
import { useSocketEvent } from '@/src/hooks/useSocket';

const TEAL = '#00685f';
const TEAL_SOFT = '#E0F2F0';
const ORANGE = '#924628';

export default function PharmacyOrderChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useApp();
  const [order, setOrder] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async (silent = false) => {
    try {
      const [o, msgsRes] = await Promise.all([
        api.pharmacyOps.orderDetail(String(id)).catch(() => null),
        api.chat.messages('pharmacy', String(id)).catch(() => ({ messages: [] })),
      ]);
      setOrder(o);
      setMessages((msgsRes as any).messages || []);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: !silent }), 80);
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  // Real-time chat & order updates via Socket.IO (replaces aggressive polling)
  useSocketEvent('chat_event', (payload: any) => {
    if (payload?.meta?.booking_kind === 'pharmacy' && payload?.meta?.booking_id === String(id)) {
      load(true);
    }
  });
  useSocketEvent('order_event', (payload: any) => {
    if (payload?.order_id === String(id) || payload?.id === String(id)) {
      load(true);
    }
  });
  // Light fallback poll every 30s (in case socket dropped) — much less aggressive than before
  useEffect(() => {
    const t = setInterval(() => load(true), 30000);
    return () => clearInterval(t);
  }, [load]);

  const send = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    const body = text.trim(); setText('');
    try {
      await api.chat.send('pharmacy', String(id), { body });
      await load(true);
    } catch (e: any) { setText(body); Alert.alert('خطأ', e?.message || 'تعذر الإرسال'); }
    finally { setSending(false); }
  };

  const sendImage = async () => {
    if (sending) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert('صلاحية', 'يجب السماح بالوصول للصور'); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, base64: true, quality: 0.6 });
      if (res.canceled || !res.assets?.[0]) return;
      setSending(true);
      const a = res.assets[0];
      const dataUri = `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}`;
      await api.chat.send('pharmacy', String(id), { attachment_url: dataUri, attachment_mime: a.mimeType || 'image/jpeg', kind: 'image' });
      await load(true);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setSending(false); }
  };

  const sendPaymentRequest = async () => {
    if (submitting) return;
    Alert.alert(
      'تأكيد الإرسال',
      'سيتم إرسال السلة الحالية للمريض للموافقة قبل الدفع. هل تريد المتابعة؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'تأكيد', onPress: async () => {
          setSubmitting(true);
          try {
            await api.pharmacyOps.submitBasket(String(id));
            await api.chat.send('pharmacy', String(id), { body: '📤 تم إرسال طلب الدفع. يرجى مراجعة السلة والموافقة.', kind: 'system' });
            await load(true);
            Alert.alert('تم', 'تم إرسال طلب الدفع للمريض');
          } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
          finally { setSubmitting(false); }
        }},
      ],
    );
  };

  if (loading) {
    return (
      <View style={[s.root, { paddingTop: insets.top + 20 }]}>
        <ActivityIndicator color={TEAL} />
      </View>
    );
  }

  // Business rule: chat ONLY if order is assigned to this pharmacy
  const isAssigned = order && ['ACCEPTED', 'PREPARING', 'READY_FOR_DISPATCH', 'ASSIGNED_TO_DELIVERY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'PARTIALLY_FULFILLED', 'AWAITING_PATIENT_APPROVAL'].includes(order.state);

  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const canSubmitBasket = order && ['ACCEPTED', 'PREPARING', 'PARTIALLY_FULFILLED', 'AWAITING_PATIENT_APPROVAL'].includes(order.state) && order.basket_review_status !== 'patient_approved';

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Header */}
      <View style={s.top}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <View style={s.avatar}><User color={TEAL} size={20} /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{order?.patient_name || 'المريض'}</Text>
          <Text style={s.sub}>طلب #{String(id).slice(0, 8).toUpperCase()}  ·  {order?.state || ''}</Text>
        </View>
        <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/fulfillment/${id}` as any)} style={s.iconBtn}>
          <Package color={TEAL} size={18} />
        </TouchableOpacity>
      </View>

      {!isAssigned ? (
        <View style={s.lockBox}>
          <Text style={s.lockTitle}>المحادثة غير متاحة بعد</Text>
          <Text style={s.lockSub}>يتم فتح المحادثة فقط بعد تعيين الطلب لصيدليتك. الحالة الحالية: {order?.state || '—'}</Text>
        </View>
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={insets.bottom}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m, i) => m.id || String(i)}
            contentContainerStyle={{ padding: 14, paddingBottom: 12, gap: 10 }}
            ListHeaderComponent={
              <View style={s.systemMsg}>
                <Text style={s.systemMsgTxt}>المحادثة مفتوحة منذ تأكيد التعيين</Text>
              </View>
            }
            ListEmptyComponent={
              <View style={{ alignItems: 'center', marginTop: 40 }}>
                <Text style={{ color: Theme.textMuted, fontSize: 12 }}>لا توجد رسائل بعد — ابدأ بالترحيب 👋</Text>
              </View>
            }
            renderItem={({ item }) => {
              const isSystem = item.kind === 'system';
              const mine = item.sender_id === user?.id || item.sender_role === 'pharmacy';
              if (isSystem) return (
                <View style={s.systemMsg}><Text style={s.systemMsgTxt}>{item.body}</Text></View>
              );
              return (
                <View style={[s.bubbleRow, { justifyContent: mine ? 'flex-end' : 'flex-start' }]}>
                  <View style={[s.bubble, mine ? s.bubbleMine : s.bubbleTheirs]}>
                    {!!item.attachment_url && (
                      <Image source={{ uri: item.attachment_url }} style={s.attach} resizeMode="cover" />
                    )}
                    {!!item.body && <Text style={[s.bubbleTxt, { color: mine ? '#fff' : Theme.text }]}>{item.body}</Text>}
                    <Text style={[s.bubbleTime, { color: mine ? 'rgba(255,255,255,0.7)' : Theme.textMuted }]}>
                      {item.createdAt ? new Date(item.createdAt).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }) : ''}
                    </Text>
                  </View>
                </View>
              );
            }}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          />

          {/* Bottom: Action panel + Payment + Composer */}
          <View style={[s.bottomBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
            {/* Pharmacy Action Panel */}
            <View style={s.actionPanel}>
              <Text style={s.actionTitle}>إجراءات سريعة</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/partial/${id}` as any)} style={s.actBtn}>
                  <Repeat color={TEAL} size={14} />
                  <Text style={s.actTxt}>بديل</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/partial/${id}` as any)} style={s.actBtn}>
                  <DollarSign color={TEAL} size={14} />
                  <Text style={s.actTxt}>سعر</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/partial/${id}` as any)} style={s.actBtn}>
                  <PlusCircle color={TEAL} size={14} />
                  <Text style={s.actTxt}>إضافة</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Send payment request */}
            {canSubmitBasket && (
              <TouchableOpacity disabled={submitting} onPress={sendPaymentRequest} style={s.payBtn}>
                {submitting ? <ActivityIndicator color="#fff" /> : (
                  <>
                    <Banknote color="#fff" size={16} />
                    <Text style={s.payTxt}>إرسال طلب الدفع</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            {/* Composer */}
            <View style={s.composer}>
              <TouchableOpacity onPress={sendImage} style={s.attachBtn}>
                <Paperclip color={TEAL} size={20} />
              </TouchableOpacity>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="اكتب رسالة..."
                placeholderTextColor={Theme.textSubtle}
                style={s.input}
                multiline
              />
              <TouchableOpacity disabled={sending || !text.trim()} onPress={send} style={[s.sendBtn, { opacity: (sending || !text.trim()) ? 0.5 : 1 }]}>
                {sending ? <ActivityIndicator color="#fff" /> : <Send color="#fff" size={18} />}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Theme.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: Theme.borderSoft, backgroundColor: Theme.surface },
  iconBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: TEAL_SOFT, alignItems: 'center', justifyContent: 'center' },
  title: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  sub: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  systemMsg: { alignSelf: 'center', backgroundColor: Theme.bgSoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginVertical: 4 },
  systemMsgTxt: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  bubbleRow: { flexDirection: 'row', width: '100%' },
  bubble: { maxWidth: '78%', padding: 10, borderRadius: 14 },
  bubbleMine: { backgroundColor: TEAL, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: Theme.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: Theme.borderSoft },
  bubbleTxt: { fontSize: 13, lineHeight: 19 },
  bubbleTime: { fontSize: 9, marginTop: 4, textAlign: 'right' },
  attach: { width: 200, height: 150, borderRadius: 10, marginBottom: 6 },
  bottomBar: { backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft, paddingHorizontal: 10, paddingTop: 8, gap: 8 },
  actionPanel: { padding: 8, backgroundColor: Theme.bgSoft, borderRadius: 12 },
  actionTitle: { color: Theme.textMuted, fontSize: 10, fontWeight: '900', marginBottom: 6 },
  actBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8, borderRadius: 8, backgroundColor: TEAL_SOFT },
  actTxt: { color: TEAL, fontSize: 11, fontWeight: '900' },
  payBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 10, backgroundColor: ORANGE },
  payTxt: { color: '#fff', fontSize: 13, fontWeight: '900' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingTop: 4 },
  attachBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, backgroundColor: Theme.bgSoft, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, color: Theme.text, fontSize: 13, maxHeight: 100, minHeight: 44, textAlignVertical: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: TEAL, alignItems: 'center', justifyContent: 'center' },
  lockBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  lockTitle: { color: Theme.text, fontSize: 16, fontWeight: '900' },
  lockSub: { color: Theme.textMuted, fontSize: 12, marginTop: 8, textAlign: 'center', lineHeight: 18 },
});
