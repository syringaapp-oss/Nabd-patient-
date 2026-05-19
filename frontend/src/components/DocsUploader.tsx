import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, ActivityIndicator, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { api } from '../api/client';

export type AttachmentPurpose = 'insurance_card' | 'prescription' | 'referral' | 'report' | 'other';

/**
 * Reusable document/insurance uploader.
 * Wraps /booking/flow/attachments/:type/:id on the backend.
 */
export function DocsUploader({
  bookingType, bookingId, purpose = 'other', title = 'المستندات',
}: {
  bookingType: string;
  bookingId: string;
  purpose?: AttachmentPurpose;
  title?: string;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try { const list = await api.bookingOps.attachments(bookingType, bookingId); setItems(Array.isArray(list) ? list : []); }
    catch { /* swallow */ } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [bookingType, bookingId]);

  const fromCamera = async () => {
    const res = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.7 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    await upload(a.fileName || 'photo.jpg', 'image/jpeg', a.base64!);
  };
  const fromGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.7 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    await upload(a.fileName || 'image.jpg', a.mimeType || 'image/jpeg', a.base64!);
  };
  const fromDoc = async () => {
    const res = await DocumentPicker.getDocumentAsync({ multiple: false, type: ['application/pdf', 'image/*'] });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    const resp = await fetch(a.uri); const blob = await resp.blob();
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result).split(',')[1];
      await upload(a.name, a.mimeType || 'application/pdf', base64);
    };
    reader.readAsDataURL(blob);
  };

  const upload = async (name: string, mime: string, base64: string) => {
    setBusy(true);
    try {
      await api.bookingOps.addAttachment(bookingType, bookingId, { name, mime, base64, purpose });
      await load();
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل الرفع'); }
    finally { setBusy(false); }
  };

  return (
    <View style={s.wrap}>
      <Text style={s.title}>{title}</Text>
      <View style={s.row}>
        <TouchableOpacity style={s.btn} onPress={fromCamera}><Text style={s.btnText}>📷 كاميرا</Text></TouchableOpacity>
        <TouchableOpacity style={s.btn} onPress={fromGallery}><Text style={s.btnText}>🖼️ معرض</Text></TouchableOpacity>
        <TouchableOpacity style={s.btn} onPress={fromDoc}><Text style={s.btnText}>📄 ملف</Text></TouchableOpacity>
      </View>
      {busy && <ActivityIndicator style={{ marginVertical: 6 }} />}
      {loading ? <ActivityIndicator /> : items.length === 0 ? (
        <Text style={s.empty}>لا توجد مرفقات.</Text>
      ) : (
        <FlatList scrollEnabled={false} data={items} keyExtractor={(i: any) => String(i._id || i.name + i.createdAt)}
          renderItem={({ item }) => (
            <View style={s.item}>
              <Text style={s.itemName}>{item.name}</Text>
              <Text style={s.itemMeta}>{item.purpose} · {new Date(item.createdAt).toLocaleString('ar')}</Text>
            </View>
          )} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 8, backgroundColor: '#fff', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  title: { fontSize: 14, fontWeight: '700', color: '#111827' },
  row: { flexDirection: 'row', gap: 8 },
  btn: { flex: 1, padding: 10, borderRadius: 10, backgroundColor: '#f3f4f6', alignItems: 'center' },
  btnText: { fontSize: 13, fontWeight: '600', color: '#111827' },
  empty: { color: '#9ca3af', textAlign: 'center', paddingVertical: 8, fontSize: 12 },
  item: { paddingVertical: 8, borderBottomWidth: 1, borderColor: '#f3f4f6' },
  itemName: { fontSize: 13, fontWeight: '600', color: '#111827' },
  itemMeta: { fontSize: 11, color: '#6b7280' },
});
