import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, ActivityIndicator, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Expo Role Preview Deep-link.
 * /preview/patient   → → /auth/login
 * /preview/provider  → → /(provider)/portal/login?role=provider
 * /preview/admin     → → /admin/login
 *
 * Sets a `preview_role` flag in AsyncStorage to be consumed by route guards.
 */
export default function PreviewRoleRouter() {
  const { role } = useLocalSearchParams<{ role: string }>();
  const router = useRouter();
  useEffect(() => {
    (async () => {
      const r = String(role || 'patient').toLowerCase();
      await AsyncStorage.setItem('preview_role', r);
      if (r === 'provider') router.replace('/(provider)/portal/login?role=provider' as any);
      else if (r === 'admin') router.replace('/admin/login' as any);
      else router.replace('/auth/login' as any);
    })();
  }, [role]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color="#0ea5e9" />
      <Text style={{ marginTop: 8, color: '#64748b' }}>جاري فتح وضع المعاينة…</Text>
    </View>
  );
}
