import React from 'react';
import { Tabs } from 'expo-router';
import { Home, HeartPulse, Pill, Activity, User } from 'lucide-react-native';
import { Platform, View, StyleSheet } from 'react-native';
import { Theme } from '@/src/theme';
import { t } from '@/src/i18n';

/** Healthcare-first 5-tab bottom navigation */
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
      <Tabs.Screen name="home" options={{ title: t('tab.home'), tabBarIcon: ({ color, size }) => <Home color={color} size={size - 2} /> }} />
      <Tabs.Screen name="care" options={{ title: t('tab.care'), tabBarIcon: ({ color, size }) => <HeartPulse color={color} size={size - 2} /> }} />
      <Tabs.Screen name="pharmacy" options={{ title: t('tab.pharmacy'), tabBarIcon: ({ color, size }) => <Pill color={color} size={size - 2} /> }} />
      <Tabs.Screen name="health" options={{ title: t('tab.health'), tabBarIcon: ({ color, size }) => <Activity color={color} size={size - 2} /> }} />
      <Tabs.Screen name="profile" options={{ title: t('tab.profile'), tabBarIcon: ({ color, size }) => <User color={color} size={size - 2} /> }} />
      {/* Hide legacy routes from tabs */}
      <Tabs.Screen name="search" options={{ href: null }} />
      <Tabs.Screen name="cart" options={{ href: null }} />
    </Tabs>
  );
}
