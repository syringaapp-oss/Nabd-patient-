import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';

/** /radiology/providers → unified labs/providers with kind=radiology */
export default function RadiologyProvidersRedirect() {
  const params = useLocalSearchParams<{ ids?: string; loc?: string; pay?: string }>();
  const router = useRouter();
  useEffect(() => {
    const q = new URLSearchParams();
    q.set('kind', 'radiology');
    if (params.ids) q.set('ids', String(params.ids));
    if (params.loc) q.set('loc', String(params.loc));
    if (params.pay) q.set('pay', String(params.pay));
    router.replace(`/labs/providers?${q.toString()}` as any);
  }, []);
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator /></View>;
}
