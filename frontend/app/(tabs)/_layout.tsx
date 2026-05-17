import React from 'react';
import { Tabs } from 'expo-router';
import { Home, Search, ShoppingCart, Activity, User } from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import { View, StyleSheet, Platform } from 'react-native';
import { Theme } from '@/src/theme';
import { t } from '@/src/i18n';
import { useApp } from '@/src/contexts/AppContext';

function TabBarBg() {
  return (
    <View style={StyleSheet.absoluteFill}>
      <BlurView intensity={45} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,15,30,0.8)', borderTopWidth: 1, borderColor: Theme.border }} />
    </View>
  );
}

export default function TabsLayout() {
  const { cart } = useApp();
  const cartCount = cart.items.reduce((s, i) => s + i.qty, 0);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Theme.accent,
        tabBarInactiveTintColor: Theme.textMuted,
        tabBarStyle: { backgroundColor: 'transparent', borderTopColor: 'transparent', position: 'absolute', height: Platform.OS === 'ios' ? 85 : 65, paddingTop: 8 },
        tabBarBackground: () => <TabBarBg />,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
      }}
    >
      <Tabs.Screen name="home" options={{ title: t('tab.home'), tabBarIcon: ({ color, size }) => <Home color={color} size={size - 2} /> }} />
      <Tabs.Screen name="search" options={{ title: t('tab.search'), tabBarIcon: ({ color, size }) => <Search color={color} size={size - 2} /> }} />
      <Tabs.Screen name="cart" options={{ title: t('tab.cart'), tabBarBadge: cartCount > 0 ? cartCount : undefined, tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size - 2} /> }} />
      <Tabs.Screen name="health" options={{ title: t('tab.health'), tabBarIcon: ({ color, size }) => <Activity color={color} size={size - 2} /> }} />
      <Tabs.Screen name="profile" options={{ title: t('tab.profile'), tabBarIcon: ({ color, size }) => <User color={color} size={size - 2} /> }} />
    </Tabs>
  );
}
