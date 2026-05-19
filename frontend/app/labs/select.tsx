import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';

/** Compatibility redirect: /labs/select → main labs tab (unified selection screen). */
export default function LabsSelectRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/(tabs)/labs' as any); }, []);
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator /></View>;
}
