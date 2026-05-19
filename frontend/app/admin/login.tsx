import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { ShieldCheck, ChevronLeft } from 'lucide-react-native';
import { useApp } from '@/src/contexts/AppContext';
import { showGlobalToast } from '@/src/components/Toast';

/** Dedicated admin login screen. Same backend, hard-routes to /admin/command-center on success. */
export default function AdminLogin() {
  const router = useRouter();
  const { login } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const onSubmit = async () => {
    if (!identifier.trim() || !password.trim()) { setErr('الرجاء إدخال بيانات الدخول'); return; }
    setErr(''); setBusy(true);
    try {
      // eslint-disable-next-line no-console
      console.log('[admin-login] submitting', { id: identifier.trim() });
      const user: any = await login(identifier.trim(), password);
      if (user?.role !== 'admin') {
        setErr('هذا الحساب ليس حساب إداري');
        try { showGlobalToast('ليس حساب إداري', 'error'); } catch {}
        return;
      }
      try { showGlobalToast('تم تسجيل دخول المسؤول', 'success'); } catch {}
      router.replace('/admin/command-center' as any);
    } catch (e: any) {
      const msg = e?.status === 401 ? 'بيانات غير صحيحة' : (e?.message || 'خطأ');
      setErr(msg);
      try { showGlobalToast(msg, 'error'); } catch {}
    } finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <TouchableOpacity onPress={() => router.replace('/role-select' as any)} style={s.back}><ChevronLeft color="#0f172a" size={22} /></TouchableOpacity>
        <View style={s.center}>
          <View style={s.iconBox}><ShieldCheck color="#fff" size={36} /></View>
          <Text style={s.h1}>دخول الإدارة</Text>
          <Text style={s.h2}>Admin Console</Text>
          <View style={{ width: '100%', gap: 10, marginTop: 24 }}>
            <TextInput value={identifier} onChangeText={setIdentifier} placeholder="البريد الإلكتروني أو رقم الجوّال" placeholderTextColor="#94a3b8" style={s.input} autoCapitalize="none" textContentType="username" />
            <TextInput value={password} onChangeText={setPassword} placeholder="كلمة المرور" placeholderTextColor="#94a3b8" style={s.input} secureTextEntry textContentType="password" />
            {!!err && <Text style={s.err}>{err}</Text>}
            <TouchableOpacity onPress={onSubmit} style={s.btn} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>دخول</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  back: { padding: 12, alignSelf: 'flex-start' },
  center: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center' },
  iconBox: { width: 76, height: 76, borderRadius: 22, backgroundColor: '#8b5cf6', alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 22, fontWeight: '900', color: '#0f172a', marginTop: 12 },
  h2: { fontSize: 13, color: '#64748b', marginTop: 4 },
  input: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e2e8f0', fontSize: 14, color: '#0f172a', textAlign: 'right' },
  btn: { backgroundColor: '#8b5cf6', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  err: { color: '#ef4444', fontSize: 12, textAlign: 'right' },
});
