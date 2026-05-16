import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/src/contexts/AppContext";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, SPACING } from "@/src/theme";

export default function ProviderProfile() {
  const { user, colors, rtl, signOut, setLang, lang, theme, setTheme } = useApp();
  const router = useRouter();

  const Item = ({ icon, label, onPress, color = COLORS.secondary }: any) => (
    <Pressable onPress={onPress}>
      <View style={[styles.row, { flexDirection: rtl ? "row-reverse" : "row" }]}>
        <View style={[styles.iconBg, { backgroundColor: "rgba(46,91,255,0.12)" }]}>
          <Ionicons name={icon} size={18} color={color} />
        </View>
        <Text style={{ flex: 1, color: colors.text, fontSize: 14, fontWeight: "600", textAlign: rtl ? "right" : "left" }}>{label}</Text>
        <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={18} color={colors.textMuted} />
      </View>
    </Pressable>
  );

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }}>
          <GlassCard style={{ padding: SPACING.lg, alignItems: "center", gap: 8 }}>
            <LinearGradient colors={[COLORS.primary, COLORS.secondary]} style={styles.avatar}>
              <Ionicons name="medkit" size={36} color="#FFF" />
            </LinearGradient>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>{user?.full_name}</Text>
            <Text style={{ color: colors.textSub, fontSize: 12 }}>{user?.phone}</Text>
            <View style={{ paddingVertical: 4, paddingHorizontal: 12, borderRadius: 12, backgroundColor: COLORS.primary }}>
              <Text style={{ color: "#0A0F1C", fontWeight: "800", fontSize: 11 }}>🩺 طبيب معتمد</Text>
            </View>
          </GlassCard>

          <Text style={{ color: colors.textSub, fontSize: 11, fontWeight: "800", marginTop: SPACING.lg, marginBottom: SPACING.sm, textAlign: rtl ? "right" : "left", letterSpacing: 1 }}>الإعدادات</Text>
          <GlassCard style={{ padding: SPACING.sm }}>
            <Item icon="globe" label={lang === "ar" ? "العربية" : "English"} onPress={() => setLang(lang === "ar" ? "en" : "ar")} />
            <Item icon={theme === "dark" ? "moon" : "sunny"} label={theme === "dark" ? "الوضع الليلي" : "الوضع الفاتح"} onPress={() => setTheme(theme === "dark" ? "light" : "dark")} />
            <Item icon="swap-horizontal" label="التبديل لواجهة المريض" onPress={() => router.push("/(patient)/home")} />
          </GlassCard>

          <Pressable testID="prov-logout" onPress={async () => { await signOut(); router.replace("/auth/login"); }} style={{ marginTop: SPACING.xl }}>
            <View style={{ paddingVertical: 14, alignItems: "center", borderRadius: 16, backgroundColor: "rgba(231,76,60,0.15)" }}>
              <Text style={{ color: "#E74C3C", fontWeight: "700" }}>تسجيل الخروج</Text>
            </View>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center" },
  row: { alignItems: "center", gap: SPACING.md, paddingVertical: 10, paddingHorizontal: 4 },
  iconBg: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
