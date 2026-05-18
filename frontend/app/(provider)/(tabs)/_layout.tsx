import React from 'react';
import { Tabs } from 'expo-router';
import { Platform, View, Text } from 'react-native';
import { LayoutDashboard, Inbox, CalendarDays, Bell, User, Settings2 } from 'lucide-react-native';
import { Theme } from '@/src/theme';

/**
 * Provider App — Phase 1B Operational Tabs.
 * 5 tabs: Dashboard, Requests, Schedule, Notifications, Profile.
 * Force I18nManager-agnostic RTL by using right-aligned Arabic labels.
 */
export default function ProviderTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Theme.primary,
        tabBarInactiveTintColor: Theme.textMuted,
        tabBarStyle: {
          backgroundColor: Theme.surface,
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
      <Tabs.Screen name="dashboard" options={{ title: 'اللوحة', tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size - 2} /> }} />
      <Tabs.Screen name="requests" options={{ title: 'الطلبات', tabBarIcon: ({ color, size }) => <Inbox color={color} size={size - 2} /> }} />
      <Tabs.Screen name="schedule" options={{ title: 'الجدول', tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size - 2} /> }} />
      <Tabs.Screen name="notifications" options={{ title: 'التنبيهات', tabBarIcon: ({ color, size }) => <Bell color={color} size={size - 2} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'حسابي', tabBarIcon: ({ color, size }) => <User color={color} size={size - 2} /> }} />
      <Tabs.Screen name="control" options={{ title: 'الإدارة', tabBarIcon: ({ color, size }) => <Settings2 color={color} size={size - 2} /> }} />
    </Tabs>
  );
}
