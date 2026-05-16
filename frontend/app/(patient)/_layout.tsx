import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Platform, View } from "react-native";
import { BlurView } from "expo-blur";
import { useApp } from "@/src/contexts/AppContext";
import { COLORS } from "@/src/theme";

export default function PatientLayout() {
  const { theme, colors, t, rtl } = useApp();
  const tint = theme === "dark" ? "dark" : "light";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: COLORS.secondary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          position: "absolute",
          bottom: 12,
          left: 16,
          right: 16,
          borderRadius: 28,
          height: 64,
          paddingBottom: 6,
          paddingTop: 6,
          backgroundColor: theme === "dark" ? "rgba(20,25,40,0.85)" : "rgba(255,255,255,0.85)",
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: "rgba(170,240,209,0.3)",
          shadowColor: COLORS.primary,
          shadowOpacity: 0.2,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 4 },
          elevation: 10,
          direction: rtl ? "rtl" : "ltr",
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "700", marginTop: -2 },
        tabBarBackground: Platform.OS === "web" ? undefined : () => (
          <BlurView intensity={50} tint={tint} style={{ flex: 1, borderRadius: 28, overflow: "hidden" }} />
        ),
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t("home.services"),
          tabBarIcon: ({ color, size }) => <Ionicons name="grid" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="doctors"
        options={{
          title: t("home.doctors"),
          tabBarIcon: ({ color, size }) => <Ionicons name="medkit" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="pharmacy"
        options={{
          title: t("home.pharmacy"),
          tabBarIcon: ({ color, size }) => <Ionicons name="basket" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="health"
        options={{
          title: t("health_passport.title"),
          tabBarIcon: ({ color, size }) => <Ionicons name="heart-circle" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("settings.title"),
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
