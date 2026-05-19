import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';

/** Compatibility redirect: /radiology/select → main labs tab (kind=radiology). */
export default function RadiologySelectRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/(tabs)/labs?kind=radiology' as any); }, []);
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator /></View>;
}
