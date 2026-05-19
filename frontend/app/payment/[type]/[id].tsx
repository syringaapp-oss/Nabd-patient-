import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';

/**
 * /payment/[type]/[id] → alias of /payment/process/[bookingType]/[bookingId]
 * Keeps URL spec compliance without duplicating screens.
 */
export default function PaymentAlias() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  const router = useRouter();
  useEffect(() => { router.replace(`/payment/process/${type}/${id}` as any); }, [type, id]);
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator /></View>;
}
