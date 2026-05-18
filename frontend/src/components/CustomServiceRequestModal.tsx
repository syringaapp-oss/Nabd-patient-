import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Modal, Pressable, Alert, Platform, Image, ScrollView, KeyboardAvoidingView, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { X, Send, Camera, FileText, Trash2 } from 'lucide-react-native';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { PrimaryButton } from '@/src/components/PrimaryButton';

type Props = {
  visible: boolean;
  onClose: () => void;
  kind: 'LAB' | 'RADIOLOGY' | 'HOME_CARE' | 'PHARMACY';
  title?: string;
  hint?: string;
  onSuccess?: (id: string) => void;
};

const TITLE_BY_KIND: Record<string, string> = {
  LAB: 'لم أجد التحليل المطلوب',
  RADIOLOGY: 'لم أجد الأشعة المطلوبة',
  HOME_CARE: 'لم أجد الخدمة المنزلية المطلوبة',
  PHARMACY: 'لم أجد الدواء المطلوب',
};

const HINT_BY_KIND: Record<string, string> = {
  LAB: 'مثال: نسبة الصفائح في الدم — اكتب اسم التحليل كما هو في وصفة الطبيب أو ارفع صورة الوصفة',
  RADIOLOGY: 'مثال: أشعة بالصبغة على الكلى — اكتب نوع الأشعة كما هو في وصفة الطبيب',
  HOME_CARE: 'مثال: تغيير قسطرة بولية — اكتب الخدمة المطلوبة أو ارفع وصفة الطبيب',
  PHARMACY: 'مثال: دواء غير موجود — اكتب اسم الدواء أو ارفع صورة الوصفة',
};

export default function CustomServiceRequestModal({ visible, onClose, kind, title, hint, onSuccess }: Props) {
  const [name, setName] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [image, setImage] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const pickImage = () => {
    Alert.alert('إرفاق صورة الوصفة', undefined, [
      { text: 'الكاميرا', onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) { Alert.alert('لم يتم منح صلاحية الكاميرا'); return; }
          const r = await ImagePicker.launchCameraAsync({ quality: 0.7, base64: true });
          if (!r.canceled && r.assets[0]?.base64) setImage(r.assets[0].base64);
      } },
      { text: 'من المعرض', onPress: async () => {
          const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.7, base64: true });
          if (!r.canceled && r.assets[0]?.base64) setImage(r.assets[0].base64);
      } },
      { text: 'إلغاء', style: 'cancel' },
    ]);
  };

  const reset = () => { setName(''); setDoctorNotes(''); setDoctorName(''); setImage(undefined); };

  const submit = async () => {
    if (!name.trim() && !image) { Alert.alert('يلزم إدخال اسم الخدمة أو إرفاق صورة الوصفة'); return; }
    setSaving(true);
    try {
      const r: any = await api.customServices.create({
        kind,
        name_ar: name.trim() || `[طلب من وصفة - ${kind}]`,
        doctor_notes: doctorNotes.trim() || undefined,
        doctor_name: doctorName.trim() || undefined,
        prescription_image: image,
      });
      Alert.alert('تم إرسال طلبك بنجاح', `رقم المتابعة: ${r.tracking_id}\nسيتواصل معك الفريق قريباً لتأكيد توفير الخدمة.`);
      reset();
      onClose();
      onSuccess?.(r.id);
    } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
    finally { setSaving(false); }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable onPress={onClose} style={styles.backdrop} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{title || TITLE_BY_KIND[kind]}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8} style={styles.closeBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          </View>
          <Text style={styles.hint}>{hint || HINT_BY_KIND[kind]}</Text>

          <ScrollView contentContainerStyle={{ paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
            <Text style={styles.lbl}>اسم الخدمة المطلوبة</Text>
            <TextInput value={name} onChangeText={setName} placeholder="اكتب اسم الخدمة كما هو في وصفة الطبيب" placeholderTextColor={Theme.textSubtle} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} />

            <Text style={styles.lbl}>اسم الطبيب (اختياري)</Text>
            <TextInput value={doctorName} onChangeText={setDoctorName} placeholder="اسم الطبيب الذي طلب الخدمة" placeholderTextColor={Theme.textSubtle} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} />

            <Text style={styles.lbl}>ملاحظات إضافية (اختياري)</Text>
            <TextInput value={doctorNotes} onChangeText={setDoctorNotes} placeholder="أي معلومات إضافية ستساعد المركز" placeholderTextColor={Theme.textSubtle} multiline style={[styles.input, { textAlign: isRTL() ? 'right' : 'left', minHeight: 60 }]} />

            <Text style={styles.lbl}>صورة الوصفة (اختياري لكن مفيد)</Text>
            {image ? (
              <View style={styles.imgRow}>
                <Image source={{ uri: `data:image/jpeg;base64,${image}` }} style={styles.imgPreview} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.success, fontWeight: '900', fontSize: 12 }}>✓ تم إرفاق الصورة</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>سيراجعها الفريق الطبي</Text>
                </View>
                <TouchableOpacity onPress={() => setImage(undefined)} hitSlop={6}><Trash2 color={Theme.danger} size={18} /></TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={pickImage} style={styles.uploadBtn} activeOpacity={0.85}>
                <Camera color={Theme.primary} size={18} />
                <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 13 }}>التقاط أو اختيار صورة</Text>
              </TouchableOpacity>
            )}

            <View style={styles.note}>
              <FileText color={Theme.warning} size={14} />
              <Text style={{ color: Theme.text, fontSize: 11, flex: 1, lineHeight: 16 }}>سيتم إشعار الإدارة ومقدمي الخدمة لمراجعة الطلب وتوفيره لك بأسرع وقت.</Text>
            </View>

            <PrimaryButton title={saving ? 'جاري الإرسال...' : 'إرسال الطلب'} onPress={submit} disabled={saving} icon={<Send color="#fff" size={16} />} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, maxHeight: '92%' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  title: { color: Theme.text, fontWeight: '900', fontSize: 16, flex: 1 },
  closeBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  hint: { color: Theme.textMuted, fontSize: 12, marginBottom: 12, lineHeight: 18 },
  lbl: { color: Theme.text, fontSize: 12, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  input: { color: Theme.text, fontSize: 13, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: Theme.bgSoft },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16, borderRadius: 12, backgroundColor: Theme.primarySoft, borderWidth: 2, borderColor: Theme.primary, borderStyle: 'dashed' },
  imgRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: Theme.successSoft, borderWidth: 1, borderColor: Theme.success },
  imgPreview: { width: 56, height: 56, borderRadius: 8 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, marginVertical: 14, backgroundColor: Theme.warningSoft, borderRadius: 10 },
});
