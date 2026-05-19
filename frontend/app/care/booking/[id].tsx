import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';

/**
 * Compatibility redirect — old links to /care/booking/:id now go to the unified
 * doctor profile screen which handles slot selection + payment + booking in one place.
 * Eliminates a duplicate route that previously broke navigation.
 */
export default function CareBookingRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  useEffect(() => { router.replace(`/care/doctor/${id}` as any); }, [id]);
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator /></View>;
}
