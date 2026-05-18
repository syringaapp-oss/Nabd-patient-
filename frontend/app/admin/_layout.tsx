import React from 'react';
import { Stack, Redirect } from 'expo-router';
import { useApp } from '@/src/contexts/AppContext';

export default function AdminLayout() {
  const { user, booting } = useApp();
  if (booting) return null;
  if (!user) return <Redirect href="/auth/login" />;
  if (user.role !== 'admin') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}
