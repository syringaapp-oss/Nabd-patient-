import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Send, AlertCircle, Pill } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';

export default function PharmacyChatScreen() {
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
        setThread(r.thread); setMessages(r.messages || []);
      } else {
        const t = await pharmacyApi.chat.threads(order_id);
        setThreads(Array.isArray(t) ? t : []);
      }
    } finally { setLoading(false); }
  }, [thread_id, order_id]);
  useEffect(() => { load(); const t = setInterval(load, 5_000); return () => clearInterval(t); }, [load]);

  const send = async () => {
    if (!text.trim() || !thread_id) return;
    setBusy(true);
    try { await pharmacyApi.chat.post(thread_id, { text: text.trim() }); setText(''); await load(); }
    catch (e: any) {
      const msg = e?.message || '';
      if (msg.includes('content_blocked') || msg.includes('phone') || msg.includes('url') || msg.includes('external_app')) {
        Alert.alert('تم الحجب', 'الرسالة تحتوي محتوى محظور (أرقام هاتف / روابط / تطبيقات خارجية).');
      } else { Alert.alert('خطأ', msg); }
    } finally { setBusy(false); }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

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
          ListEmptyComponent={<Text style={{ color: Theme.textMuted, textAlign: 'center', marginTop: 40 }}>لا توجد محادثات</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => router.push(`/(provider)/control/pharmacy/chat?thread_id=${item.id}` as any)} style={styles.threadRow}>
              <Pill color={Theme.primary} size={16} />
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={styles.threadTitle}>بديل لصنف في #{(item.order_id || '').slice(0, 6)}</Text>
                <Text style={styles.threadSub}>الحالة: {item.status === 'open' ? 'مفتوح' : 'مغلق'}{item.resolution ? ` · ${item.resolution}` : ''}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      </ScreenGradient>
    );
  }

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
          <Text style={styles.title}>محادثة البديل</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.banner}><AlertCircle color={Theme.warning} size={12} /><Text style={styles.bannerTxt}>ممنوع أرقام الهاتف والروابط وأسماء التطبيقات الخارجية</Text></View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m: any) => m.id}
          contentContainerStyle={{ padding: 14, paddingBottom: 80 }}
          renderItem={({ item }) => {
            const mine = item.sender_role !== 'patient' && item.sender_role !== 'system';
            const isSystem = item.sender_role === 'system';
            return (
              <View style={[styles.bubble, isSystem ? styles.bubbleSystem : (mine ? styles.bubbleMine : styles.bubbleTheirs)]}>
                {item.substitute_offer ? (
                  <View>
                    <Text style={styles.subBadge}>اقتراح بديل</Text>
                    <Text style={styles.bubbleTxt}>{item.substitute_offer.name}</Text>
                    {item.substitute_offer.active_ingredient && <Text style={styles.bubbleSub}>{item.substitute_offer.active_ingredient}</Text>}
                    {item.substitute_offer.price && <Text style={styles.bubbleSub}>{item.substitute_offer.price} ر.س</Text>}
                  </View>
                ) : (
                  <Text style={styles.bubbleTxt}>{item.text}</Text>
                )}
              </View>
            );
          }}
          onContentSizeChange={() => listRef.current?.scrollToEnd?.({ animated: true })}
        />

        {thread?.status === 'open' ? (
          <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
            <TextInput value={text} onChangeText={setText} placeholder="اكتب رسالة..." placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" multiline />
            <TouchableOpacity onPress={send} disabled={busy || !text.trim()} style={[styles.sendBtn, { opacity: text.trim() ? 1 : 0.5 }]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Send color="#fff" size={18} />}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.closedBar, { paddingBottom: insets.bottom + 8 }]}><Text style={styles.closedTxt}>المحادثة مغلقة · للعرض فقط</Text></View>
        )}
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 14, marginVertical: 6, padding: 8, backgroundColor: Theme.warningSoft, borderRadius: 10 },
  bannerTxt: { color: Theme.warning, fontSize: 10, flex: 1 },
  bubble: { maxWidth: '80%', padding: 10, borderRadius: 14, marginVertical: 4 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: Theme.primary },
  bubbleTheirs: { alignSelf: 'flex-start', backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  bubbleSystem: { alignSelf: 'center', backgroundColor: Theme.bgSoft, paddingHorizontal: 14 },
  bubbleTxt: { color: '#fff', fontSize: 13 },
  bubbleSub: { color: '#fff', fontSize: 11, opacity: 0.85, marginTop: 4 },
  subBadge: { color: '#fff', fontSize: 9, fontWeight: '900', marginBottom: 4 },
  inputBar: { flexDirection: 'row', gap: 8, padding: 12, backgroundColor: Theme.surface, borderTopWidth: 1, borderColor: Theme.borderSoft, alignItems: 'flex-end' },
  input: { flex: 1, backgroundColor: Theme.bgSoft, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, color: Theme.text, fontSize: 13, minHeight: 40, maxHeight: 100, borderWidth: 1, borderColor: Theme.borderSoft },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center' },
  closedBar: { padding: 14, backgroundColor: Theme.bgSoft, borderTopWidth: 1, borderColor: Theme.borderSoft },
  closedTxt: { color: Theme.textMuted, textAlign: 'center', fontSize: 12 },
  threadRow: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: Theme.surface, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: Theme.borderSoft },
  threadTitle: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  threadSub: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
});
