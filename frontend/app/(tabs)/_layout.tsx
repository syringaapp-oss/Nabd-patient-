import React from 'react';
import { Tabs } from 'expo-router';
import { Stethoscope, Pill, FlaskConical, HomeIcon, Heart } from 'lucide-react-native';
import { Platform } from 'react-native';
import { Theme } from '@/src/theme';
import { t } from '@/src/i18n';

/**
 * NABD Healthcare OS — LOCKED 5-tab bottom navigation.
 * 1. Consultations (DEFAULT HOME, file: index.tsx)
 * 2. Pharmacy
 * 3. Labs & Imaging
 * 4. Home Care
 * 5. My Health
 * All other legacy tab files are hidden via href:null.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Theme.primary,
        tabBarInactiveTintColor: Theme.textMuted,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: Theme.borderSoft,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 84 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 28 : 8,
          ...(Platform.OS === 'web' ? { boxShadow: '0 -2px 12px rgba(15,23,42,0.04)' } as any : { elevation: 6 }),
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 2 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tab.consultations'), tabBarIcon: ({ color, size }) => <Stethoscope color={color} size={size - 2} /> }} />
      <Tabs.Screen name="pharmacy" options={{ title: t('tab.pharmacy'), tabBarIcon: ({ color, size }) => <Pill color={color} size={size - 2} /> }} />
      <Tabs.Screen name="labs" options={{ title: t('tab.labs'), tabBarIcon: ({ color, size }) => <FlaskConical color={color} size={size - 2} /> }} />
      <Tabs.Screen name="home-care" options={{ title: t('tab.home_care'), tabBarIcon: ({ color, size }) => <HomeIcon color={color} size={size - 2} /> }} />
      <Tabs.Screen name="my-health" options={{ title: t('tab.my_health'), tabBarIcon: ({ color, size }) => <Heart color={color} size={size - 2} /> }} />
    </Tabs>
  );
}
