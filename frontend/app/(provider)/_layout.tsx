import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Platform } from "react-native";
import { BlurView } from "expo-blur";
import { useApp } from "@/src/contexts/AppContext";
import { COLORS } from "@/src/theme";

export default function ProviderLayout() {
  const { theme, colors, rtl } = useApp();
  const tint = theme === "dark" ? "dark" : "light";
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.secondary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          position: "absolute",
          bottom: 12, left: 16, right: 16,
          borderRadius: 28, height: 64, paddingBottom: 6, paddingTop: 6,
          backgroundColor: theme === "dark" ? "rgba(20,25,40,0.85)" : "rgba(255,255,255,0.85)",
          borderTopWidth: 0, borderWidth: 1, borderColor: "rgba(170,240,209,0.3)",
          shadowColor: COLORS.primary, shadowOpacity: 0.2, shadowRadius: 20,
          shadowOffset: { width: 0, height: 4 }, elevation: 10,
          direction: rtl ? "rtl" : "ltr",
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "700", marginTop: -2 },
        tabBarBackground: Platform.OS === "web" ? undefined : () => (
          <BlurView intensity={50} tint={tint} style={{ flex: 1, borderRadius: 28, overflow: "hidden" }} />
        ),
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "لوحة التحكم",
          tabBarIcon: ({ color, size }) => <Ionicons name="grid" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="appointments"
        options={{
          title: "المواعيد",
          tabBarIcon: ({ color, size }) => <Ionicons name="calendar" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          title: "المحادثات",
          tabBarIcon: ({ color, size }) => <Ionicons name="chatbubbles" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "حسابي",
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
