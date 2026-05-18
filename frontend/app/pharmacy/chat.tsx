import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Send, AlertCircle, Pill, CheckCircle2, XCircle, Repeat2, Trash2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';

/**
 * Patient-side pharmacy chat (Phase 2C.1).
 * - Lists threads for a given order_id (no thread_id), or
 * - Displays single thread with Accept/Reject/Replace buttons on substitute_offer bubbles.
 * Polling every 5s. Last-write-wins (always refresh after action).
 */
export default function PatientPharmacyChat() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { thread_id, order_id } = useLocalSearchParams<{ thread_id?: string; order_id?: string }>();
  const [thread, setThread] = useState<any>(null);
  const [threads, setThreads] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const listRef = useRef<any>(null);

  const load = useCallback(async () => {
    try {
      if (thread_id) {
        const r = await pharmacyApi.chat.messages(thread_id);
        setThread(r.thread);
        setMessages(r.messages || []);
      } else {
        const t = await pharmacyApi.chat.threads(order_id);
        setThreads(Array.isArray(t) ? t : []);
      }
    } finally { setLoading(false); }
  }, [thread_id, order_id]);
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);

  const send = async () => {
    if (!text.trim() || !thread_id) return;
    setBusy(true);
    try { await pharmacyApi.chat.post(thread_id, { text: text.trim() }); setText(''); await load(); }
    catch (e: any) {
      const msg = String(e?.message || '');
      if (msg.includes('content_blocked') || msg.includes('phone') || msg.includes('url') || msg.includes('external_app')) {
        Alert.alert('تم الحجب', 'الرسالة تحتوي محتوى محظور (أرقام / روابط / تطبيقات خارجية).');
      } else { Alert.alert('خطأ', msg); }
    } finally { setBusy(false); }
  };

  const accept = (msgId: string) => {
    Alert.alert('قبول البديل', 'سيتم تطبيق البديل المقترح على الطلب.', [
      { text: 'تراجع', style: 'cancel' },
      { text: 'قبول', onPress: async () => {
        setBusy(true);
        try { await pharmacyApi.chat.accept(thread_id!, msgId); await load(); }
        catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
        finally { setBusy(false); }
      } },
    ]);
  };

  const reject = () => {
    Alert.alert('رفض البديل', 'سيتم إغلاق المحادثة دون قبول البديل.', [
      { text: 'تراجع', style: 'cancel' },
      { text: 'رفض', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await pharmacyApi.chat.reject(thread_id!); await load(); }
        catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
        finally { setBusy(false); }
      } },
    ]);
  };

  const removeItem = () => {
    Alert.alert('حذف الصنف', 'سيتم حذف هذا الصنف من الطلب نهائياً.', [
      { text: 'تراجع', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await pharmacyApi.chat.removeItem(thread_id!); await load(); }
        catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
        finally { setBusy(false); }
      } },
    ]);
  };

  const requestDifferent = async () => {
    if (busy) return;
    setBusy(true);
    try { await pharmacyApi.chat.post(thread_id!, { text: 'هل يمكنكم اقتراح بديل آخر؟' }); await load(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
    finally { setBusy(false); }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  // List view (no thread_id) — list all threads for order
  if (!thread_id) {
    return (
      <ScreenGradient>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
          <Text style={styles.title}>محادثات البدائل</Text>
          <View style={{ width: 40 }} />
        </View>
        <FlatList
          data={threads}
          keyExtractor={(t: any) => t.id}
          contentContainerStyle={{ padding: 14 }}
          ListEmptyComponent={
            <GlassCard style={{ padding: 30, alignItems: 'center', marginTop: 30 } as any}>
              <Pill color={Theme.textSubtle} size={32} />
              <Text style={{ color: Theme.text, fontWeight: '900', marginTop: 12 }}>لا توجد محادثات</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6, textAlign: 'center' }}>عندما تقترح صيدلية بديلاً سيظهر هنا</Text>
            </GlassCard>
          }
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => router.push(`/pharmacy/chat?thread_id=${item.id}` as any)} style={styles.threadRow}>
              <View style={[styles.threadIcon, { backgroundColor: item.status === 'open' ? Theme.primarySoft : Theme.bgSoft }]}>
                <Pill color={item.status === 'open' ? Theme.primary : Theme.textSubtle} size={16} />
              </View>
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={styles.threadTitle}>بديل لصنف في طلب #{(item.order_id || '').slice(0, 6)}</Text>
                <Text style={styles.threadSub}>{item.status === 'open' ? 'مفتوحة · بانتظار قرارك' : `مغلقة · ${resoLabel(item.resolution)}`}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      </ScreenGradient>
    );
  }

  // Single-thread view
  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
          <Text style={styles.title}>محادثة البديل</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.banner}>
          <AlertCircle color={Theme.warning} size={12} />
          <Text style={styles.bannerTxt}>ممنوع أرقام الهاتف والروابط — راسل الصيدلية فقط بشأن البديل</Text>
        </View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m: any) => m.id}
          contentContainerStyle={{ padding: 14, paddingBottom: 20 }}
          renderItem={({ item }) => {
            const isSystem = item.sender_role === 'system';
            const mine = item.sender_role === 'patient';
            return (
              <View style={{ alignItems: isSystem ? 'center' : mine ? 'flex-end' : 'flex-start' }}>
                <View style={[styles.bubble, isSystem ? styles.bubbleSystem : (mine ? styles.bubbleMine : styles.bubbleTheirs)]}>
                  {item.substitute_offer ? (
                    <View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Pill color={mine ? '#fff' : Theme.primary} size={12} />
                        <Text style={[styles.subBadge, mine && { color: '#fff' }]}>اقتراح بديل</Text>
                      </View>
                      <Text style={[styles.subName, mine && { color: '#fff' }]}>{item.substitute_offer.name}</Text>
                      {item.substitute_offer.active_ingredient && <Text style={[styles.subSub, mine && { color: '#fff', opacity: 0.85 }]}>المادة الفعالة: {item.substitute_offer.active_ingredient}</Text>}
                      {item.substitute_offer.dosage && <Text style={[styles.subSub, mine && { color: '#fff', opacity: 0.85 }]}>التركيز: {item.substitute_offer.dosage}</Text>}
                      {item.substitute_offer.price != null && <Text style={[styles.subSub, mine && { color: '#fff', opacity: 0.85 }]}>السعر: {item.substitute_offer.price} ر.س</Text>}
                      {item.substitute_offer.notes && <Text style={[styles.subSub, mine && { color: '#fff', opacity: 0.85 }]}>ملاحظات: {item.substitute_offer.notes}</Text>}
                      {!mine && thread?.status === 'open' && (
                        <View style={styles.actionsRow}>
                          <TouchableOpacity disabled={busy} onPress={() => accept(item.id)} style={[styles.subBtn, { backgroundColor: Theme.success }]}>
                            <CheckCircle2 color="#fff" size={13} /><Text style={styles.subBtnTxt}>قبول</Text>
                          </TouchableOpacity>
                          <TouchableOpacity disabled={busy} onPress={requestDifferent} style={[styles.subBtn, { backgroundColor: Theme.primary }]}>
                            <Repeat2 color="#fff" size={13} /><Text style={styles.subBtnTxt}>بديل آخر</Text>
                          </TouchableOpacity>
                          <TouchableOpacity disabled={busy} onPress={reject} style={[styles.subBtn, { backgroundColor: Theme.danger }]}>
                            <XCircle color="#fff" size={13} /><Text style={styles.subBtnTxt}>رفض</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  ) : (
                    <Text style={[styles.bubbleTxt, mine && { color: '#fff' }]}>{item.text}</Text>
                  )}
                </View>
              </View>
            );
          }}
          onContentSizeChange={() => listRef.current?.scrollToEnd?.({ animated: true })}
        />

        {thread?.status === 'open' ? (
          <View>
            <View style={styles.secondaryRow}>
              <TouchableOpacity disabled={busy} onPress={removeItem} style={styles.removeBtn}>
                <Trash2 color={Theme.danger} size={12} />
                <Text style={styles.removeTxt}>حذف الصنف من الطلب</Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
              <TextInput value={text} onChangeText={setText} placeholder="اكتب رسالة..." placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" multiline />
              <TouchableOpacity onPress={send} disabled={busy || !text.trim()} style={[styles.sendBtn, { opacity: text.trim() ? 1 : 0.5 }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Send color="#fff" size={18} />}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={[styles.closedBar, { paddingBottom: insets.bottom + 8 }]}>
            <Text style={styles.closedTxt}>المحادثة مغلقة · {resoLabel(thread?.resolution)}</Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

function resoLabel(r?: string) {
  if (r === 'accepted') return 'تم قبول البديل';
  if (r === 'rejected') return 'تم رفض البديل';
  if (r === 'removed') return 'تم حذف الصنف';
  return 'منتهية';
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 14, marginVertical: 6, padding: 8, backgroundColor: Theme.warningSoft, borderRadius: 10 },
  bannerTxt: { color: Theme.warning, fontSize: 10, flex: 1 },
  bubble: { maxWidth: '85%', padding: 10, borderRadius: 14, marginVertical: 4 },
  bubbleMine: { backgroundColor: Theme.primary },
  bubbleTheirs: { backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  bubbleSystem: { backgroundColor: Theme.bgSoft, paddingHorizontal: 14 },
  bubbleTxt: { color: Theme.text, fontSize: 13 },
  subBadge: { color: Theme.primary, fontSize: 9, fontWeight: '900' },
  subName: { color: Theme.text, fontSize: 14, fontWeight: '900', marginTop: 4 },
  subSub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' },
  subBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  subBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 11 },
  secondaryRow: { paddingHorizontal: 14, paddingTop: 6 },
  removeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, alignSelf: 'flex-start' },
  removeTxt: { color: Theme.danger, fontSize: 11, fontWeight: '700' },
  inputBar: { flexDirection: 'row', gap: 8, padding: 12, backgroundColor: Theme.surface, borderTopWidth: 1, borderColor: Theme.borderSoft, alignItems: 'flex-end' },
  input: { flex: 1, backgroundColor: Theme.bgSoft, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, color: Theme.text, fontSize: 13, minHeight: 40, maxHeight: 100, borderWidth: 1, borderColor: Theme.borderSoft },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center' },
  closedBar: { padding: 14, backgroundColor: Theme.bgSoft, borderTopWidth: 1, borderColor: Theme.borderSoft },
  closedTxt: { color: Theme.textMuted, textAlign: 'center', fontSize: 12 },
  threadRow: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: Theme.surface, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: Theme.borderSoft },
  threadIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  threadTitle: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  threadSub: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
});
