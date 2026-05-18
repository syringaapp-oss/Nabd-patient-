/**
 * LEGACY ROUTE \u2014 redirects to the new unified results viewer at /health/results/[id].
 * Kept to preserve any existing notification deep-links / bookmarks.
 */
import React, { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { Theme } from '@/src/theme';
import { ScreenGradient } from '@/src/components/ScreenGradient';

export default function LegacyLabResultRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  useEffect(() => { if (id) router.replace(`/health/results/${id}` as any); }, [id]);
  return (
    <ScreenGradient>
      <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View>
    </ScreenGradient>
  );
}
