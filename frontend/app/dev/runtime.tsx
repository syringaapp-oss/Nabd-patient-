import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Platform, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, usePathname, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '@/src/contexts/AppContext';

/**
 * /dev/runtime — Live runtime debug panel. Shows REAL values from the running app,
 * not what config files claim. Use this to verify route correctness, role state,
 * auth state, and platform from inside Expo runtime.
 */
export default function RuntimeDebug() {
  const path = usePathname();
  const router = useRouter();
  const { user, token } = useApp();
  const [previewRole, setPreviewRole] = useState<string | null>(null);
  const [storedToken, setStoredToken] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem('preview_role').then(setPreviewRole);
    AsyncStorage.getItem('auth_token').then(setStoredToken);
  }, []);

  const Row = ({ k, v }: { k: string; v: any }) => (
    <View style={s.row}>
      <Text style={s.k}>{k}</Text>
      <Text style={s.v} selectable>{typeof v === 'string' ? v : JSON.stringify(v)}</Text>
    </View>
  );

  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ title: 'Runtime Debug' }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
        <Text style={s.h1}>🛠 Runtime Debug</Text>
        <View style={s.box}>
          <Row k="usePathname()" v={path || '(none)'} />
          <Row k="Platform.OS" v={Platform.OS} />
          <Row k="__DEV__" v={String(__DEV__)} />
          <Row k="EXPO_PUBLIC_API_URL" v={process.env.EXPO_PUBLIC_API_URL || '(unset)'} />
          <Row k="EXPO_BACKEND_URL" v={process.env.EXPO_BACKEND_URL || '(unset)'} />
        </View>
        <Text style={s.section}>Auth</Text>
        <View style={s.box}>
          <Row k="user.id" v={user?.id || '(no user)'} />
          <Row k="user.role" v={user?.role || '(no role)'} />
          <Row k="user.phone" v={user?.phone || '-'} />
          <Row k="user.email" v={(user as any)?.email || '-'} />
          <Row k="context.token" v={token ? `${token.slice(0, 16)}…` : '(none)'} />
          <Row k="AsyncStorage.auth_token" v={storedToken ? `${storedToken.slice(0, 16)}…` : '(none)'} />
        </View>
        <Text style={s.section}>Preview Mode</Text>
        <View style={s.box}>
          <Row k="AsyncStorage.preview_role" v={previewRole || '(none)'} />
        </View>
        <Text style={s.section}>Jump To</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[
            '/role-select', '/preview/patient', '/preview/provider', '/preview/admin',
            '/auth/login', '/admin/login', '/(provider)/portal/login', '/dev/test-accounts',
            '/(tabs)', '/(provider)/jobs', '/admin/command-center', '/bookings'
          ].map(r => (
            <TouchableOpacity key={r} onPress={() => router.push(r as any)} style={s.btn}>
              <Text style={s.btnText}>{r}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={s.section}>Clear State</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={async () => { await AsyncStorage.removeItem('preview_role'); setPreviewRole(null); }} style={[s.btn, { backgroundColor: '#f59e0b' }]}>
            <Text style={s.btnText}>Clear preview_role</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={async () => { await AsyncStorage.removeItem('auth_token'); await AsyncStorage.removeItem('user'); setStoredToken(null); router.replace('/role-select' as any); }} style={[s.btn, { backgroundColor: '#ef4444' }]}>
            <Text style={s.btnText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f172a' },
  h1: { fontSize: 20, fontWeight: '900', color: '#fff' },
  section: { fontSize: 13, fontWeight: '800', color: '#94a3b8', marginTop: 12 },
  box: { backgroundColor: '#1e293b', padding: 12, borderRadius: 10, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, gap: 12, flexWrap: 'wrap' },
  k: { color: '#64748b', fontSize: 12, fontWeight: '700' },
  v: { color: '#22d3ee', fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', flexShrink: 1 },
  btn: { backgroundColor: '#0ea5e9', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  btnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
});
