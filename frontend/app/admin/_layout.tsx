import React from 'react';
import { Stack, Redirect, usePathname } from 'expo-router';
import { useApp } from '@/src/contexts/AppContext';

export default function AdminLayout() {
  const { user, booting } = useApp();
  const pathname = usePathname();
  // Always allow the admin login screen through, even when no user is present.
  const isLoginRoute = pathname === '/admin/login';
  if (booting) return null;
  if (!isLoginRoute) {
    if (!user) return <Redirect href="/admin/login" />;
    if (user.role !== 'admin') return <Redirect href="/" />;
  }
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}
