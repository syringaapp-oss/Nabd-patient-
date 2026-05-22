import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator, Image, Alert } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Send, Image as ImageIcon } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';
import { useSocketEvent } from '@/src/hooks/useSocket';

export default function ChatThreadScreen() {
  const { kind, bookingId } = useLocalSearchParams<{ kind: string; bookingId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useApp();
  const [messages, setMessages] = useState<any[]>([]);
  const [thread, setThread] = useState<any>(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    if (!kind || !bookingId) return;
    try {
      const res: any = await api.chat.messages(String(kind), String(bookingId));
      setThread(res.thread); setMessages(res.messages || []);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 80);
    } catch (e: any) { /* silent */ }
    finally { setLoading(false); }
  }, [kind, bookingId]);

  useEffect(() => { load(); }, [load]);
  // Realtime: socket events for chat + 30s fallback poll (was 5s polling)
  useSocketEvent('chat_event', (payload: any) => {
    if (payload?.meta?.booking_kind === String(kind) && payload?.meta?.booking_id === String(bookingId)) load();
  });
  useEffect(() => {
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);

  const send = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    const body = text.trim(); setText('');
    try {
      await api.chat.send(String(kind), String(bookingId), { body });
      await load();
    } catch (e: any) { setText(body); }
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
      const asset = res.assets[0];
      const dataUri = `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
      await api.chat.send(String(kind), String(bookingId), { attachment_url: dataUri, attachment_mime: asset.mimeType || 'image/jpeg', kind: 'image' });
      await load();
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر إرسال الصورة'); }
    finally { setSending(false); }
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={s.top}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>محادثة الطلب</Text>
          <Text style={s.sub}>{String(kind)} · {String(bookingId).slice(0,8)}</Text>
        </View>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={insets.bottom}>
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 14, gap: 8 }}
            renderItem={({ item }) => {
              const mine = item.sender_id === user?.id;
              return (
                <View style={[s.bubbleWrap, { justifyContent: mine ? 'flex-end' : 'flex-start' }]}>
                  <View style={[s.bubble, mine ? s.bubMine : s.bubOther]}>
                    {item.attachment_url ? (
                      <Image source={{ uri: item.attachment_url }} style={{ width: 200, height: 200, borderRadius: 10, marginBottom: item.body ? 6 : 0 }} resizeMode="cover" />
                    ) : null}
                    {!!item.body && <Text style={[s.bubTxt, mine && { color: '#fff' }]}>{item.body}</Text>}
                    <Text style={[s.bubTime, mine && { color: 'rgba(255,255,255,0.7)' }]}>{new Date(item.createdAt).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}</Text>
                  </View>
                </View>
              );
            }}
            ListEmptyComponent={<Text style={{ color: Theme.textMuted, textAlign: 'center', marginTop: 30 }}>لا توجد رسائل بعد — ابدأ المحادثة</Text>}
          />
        )}
        <View style={[s.inputRow, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <TouchableOpacity onPress={sendImage} disabled={sending} style={s.attachBtn}>
            <ImageIcon color={Theme.primary} size={20} />
          </TouchableOpacity>
          <TextInput value={text} onChangeText={setText} placeholder="اكتب رسالة…" placeholderTextColor={Theme.textSubtle} style={s.input} multiline />
          <TouchableOpacity onPress={send} disabled={sending || !text.trim()} style={[s.sendBtn, (sending || !text.trim()) && { opacity: 0.5 }]}>
            {sending ? <ActivityIndicator color="#fff" /> : <Send color="#fff" size={18} />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Theme.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: Theme.borderSoft, backgroundColor: Theme.surface },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  title: { color: Theme.text, fontWeight: '900', fontSize: 15 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  bubbleWrap: { flexDirection: 'row' },
  bubble: { maxWidth: '78%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14 },
  bubMine: { backgroundColor: Theme.primary, borderBottomRightRadius: 4 },
  bubOther: { backgroundColor: Theme.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: Theme.borderSoft },
  bubTxt: { color: Theme.text, fontSize: 13, lineHeight: 18 },
  bubTime: { color: Theme.textSubtle, fontSize: 9, marginTop: 4, textAlign: 'right' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: Theme.borderSoft, backgroundColor: Theme.surface },
  input: { flex: 1, backgroundColor: Theme.bgSoft, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, color: Theme.text, fontSize: 14, maxHeight: 90, borderWidth: 1, borderColor: Theme.borderSoft },
  attachBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center' },
});
