import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useProvider } from '@/src/contexts/ProviderContext';
import { Theme } from '@/src/theme';
import { ScreenGradient } from '@/src/components/ScreenGradient';

/**
 * Entry point /(provider) — routes user based on current auth + status.
 */
export default function ProviderEntry() {
  const { booting, account } = useProvider();
  const router = useRouter();
  useEffect(() => {
    if (booting) return;
    if (!account) { router.replace('/(provider)/portal/select-type' as any); return; }
    const s = account.status;
    if (s === 'email_unverified') router.replace('/(provider)/portal/verify-otp' as any);
    else if (s === 'email_verified' || s === 'onboarding' || s === 'needs_changes') router.replace('/(provider)/onboarding/kyc' as any);
    else if (s === 'approved') router.replace('/(provider)/(tabs)/dashboard' as any);
    else router.replace('/(provider)/pending' as any);
  }, [booting, account]);
  return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;
}
