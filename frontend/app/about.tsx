import React from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, SPACING } from "@/src/theme";

export default function AboutScreen() {
  const { t, colors, rtl } = useApp();
  const router = useRouter();
  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
          <Pressable testID="back-btn" onPress={() => router.back()}>
            <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
              <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
            </GlassCard>
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{t("about.title")}</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 80, gap: SPACING.md }}>
          <GlassCard style={{ padding: SPACING.lg, gap: SPACING.sm }}>
            <Text style={{ color: COLORS.secondary, fontSize: 28, fontWeight: "900", textAlign: rtl ? "right" : "left" }}>نبض | Nabd</Text>
            <Text style={{ color: colors.textSub, fontSize: 14, lineHeight: 24, textAlign: rtl ? "right" : "left" }}>
              {t("about.description")}
            </Text>
          </GlassCard>

          <GlassCard style={{ padding: SPACING.lg, gap: SPACING.sm, borderColor: "#E74C3C", borderWidth: 1.5 }}>
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="warning" size={22} color="#E74C3C" />
              <Text style={{ color: "#E74C3C", fontWeight: "900", fontSize: 16 }}>{t("about.disclaimer_title")}</Text>
            </View>
            <Text style={{ color: colors.text, fontSize: 13, lineHeight: 22, fontWeight: "700", textAlign: rtl ? "right" : "left" }}>
              {t("about.disclaimer")}
            </Text>
          </GlassCard>

          <GlassCard style={{ padding: SPACING.lg, gap: SPACING.sm }}>
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="shield-checkmark" size={22} color={COLORS.primaryDark} />
              <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16 }}>{t("about.privacy_title")}</Text>
            </View>
            <Text style={{ color: colors.textSub, fontSize: 13, lineHeight: 22, textAlign: rtl ? "right" : "left" }}>
              {t("about.privacy_text")}
            </Text>
          </GlassCard>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}
