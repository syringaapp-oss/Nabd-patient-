import React from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Switch, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/src/contexts/AppContext";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Lang, LANG_NAMES } from "@/src/i18n";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function ProfileScreen() {
  const { t, colors, rtl, theme, setTheme, lang, setLang, user, signOut } = useApp();
  const router = useRouter();

  const Item = ({ icon, label, onPress, right, testID }: any) => (
    <Pressable testID={testID} onPress={onPress}>
      <View style={[styles.row, { flexDirection: rtl ? "row-reverse" : "row" }]}>
        <View style={[styles.iconBg, { backgroundColor: "rgba(46,91,255,0.12)" }]}>
          <Ionicons name={icon} size={18} color={COLORS.secondary} />
        </View>
        <Text style={{ flex: 1, color: colors.text, fontSize: 14, fontWeight: "600", textAlign: rtl ? "right" : "left" }}>{label}</Text>
        {right || <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={18} color={colors.textMuted} />}
      </View>
    </Pressable>
  );

  const handleLogout = () => {
    signOut();
    router.replace("/");
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }}>
          {/* User header */}
          <GlassCard style={{ padding: SPACING.lg, alignItems: "center", gap: SPACING.sm }}>
            <LinearGradient colors={[COLORS.primary, COLORS.secondary]} style={styles.userAvatar}>
              <Ionicons name="person" size={36} color="#FFF" />
            </LinearGradient>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>{user?.full_name || t("home.guest_name")}</Text>
            <Text style={{ color: colors.textSub, fontSize: 12 }}>{user?.phone || ""}</Text>
            {user?.is_guest ? (
              <Pressable testID="profile-register" onPress={() => router.push("/auth/register")}>
                <View style={{ paddingVertical: 6, paddingHorizontal: 14, borderRadius: 14, backgroundColor: COLORS.primary }}>
                  <Text style={{ color: "#0A0F1C", fontWeight: "800", fontSize: 12 }}>{t("onboarding.create_account")}</Text>
                </View>
              </Pressable>
            ) : null}
          </GlassCard>

          {/* Appearance */}
          <Text style={[styles.sectionTitle, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{t("settings.appearance")}</Text>
          <GlassCard style={{ padding: SPACING.md, gap: SPACING.xs }}>
            <View style={[styles.row, { flexDirection: rtl ? "row-reverse" : "row" }]}>
              <View style={[styles.iconBg, { backgroundColor: "rgba(255,179,71,0.2)" }]}><Ionicons name={theme === "dark" ? "moon" : "sunny"} size={18} color="#F39C12" /></View>
              <Text style={{ flex: 1, color: colors.text, fontWeight: "600", textAlign: rtl ? "right" : "left" }}>{t("settings.theme")}</Text>
              <Switch
                testID="theme-toggle"
                value={theme === "dark"}
                onValueChange={(v) => setTheme(v ? "dark" : "light")}
                trackColor={{ true: COLORS.primary, false: "rgba(0,0,0,0.1)" }}
                thumbColor={theme === "dark" ? COLORS.secondary : "#FFF"}
              />
            </View>
            <View style={[styles.row, { flexDirection: rtl ? "row-reverse" : "row" }]}>
              <View style={[styles.iconBg, { backgroundColor: "rgba(170,240,209,0.3)" }]}><Ionicons name="language" size={18} color={COLORS.primaryDark} /></View>
              <Text style={{ flex: 1, color: colors.text, fontWeight: "600", textAlign: rtl ? "right" : "left" }}>{t("settings.language")}</Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {(["ar", "en", "ur"] as Lang[]).map((l) => (
                  <Pressable key={l} testID={`lang-toggle-${l}`} onPress={() => setLang(l)}>
                    <View style={{
                      paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12,
                      backgroundColor: lang === l ? COLORS.secondary : "transparent",
                      borderWidth: 1, borderColor: lang === l ? COLORS.secondary : "rgba(0,0,0,0.1)",
                    }}>
                      <Text style={{ color: lang === l ? "#FFF" : colors.text, fontWeight: "700", fontSize: 11 }}>
                        {l.toUpperCase()}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          </GlassCard>

          {/* Menu */}
          <Text style={[styles.sectionTitle, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>القائمة</Text>
          <GlassCard style={{ padding: SPACING.sm }}>
            <Item testID="menu-about" icon="information-circle" label={t("settings.about")} onPress={() => router.push("/about")} />
            <Item testID="menu-contact" icon="mail" label={t("settings.contact")} onPress={() => router.push("/contact")} />
            <Item testID="menu-join" icon="medkit" label={t("onboarding.join_doctor")} onPress={() => router.push("/join-network")} />
            <Item testID="menu-orders" icon="receipt" label="طلباتي" onPress={() => router.push("/orders")} />
            <Item testID="menu-appointments" icon="calendar" label="مواعيدي" onPress={() => router.push("/appointments")} />
            <Item testID="menu-privacy" icon="shield-checkmark" label={t("settings.privacy")} onPress={() => router.push("/about")} />
            {user?.role === "admin" ? (
              <Item testID="menu-admin" icon="grid" label="🛡️ لوحة الإدارة" onPress={() => router.push("/admin")} />
            ) : null}
            {user?.role === "doctor" ? (
              <Item testID="menu-provider" icon="medkit" label="🩺 لوحة الطبيب" onPress={() => router.push("/(provider)/dashboard")} />
            ) : null}
            <Item testID="menu-login-admin" icon="log-in" label="تسجيل دخول طبيب / إدارة" onPress={() => router.push("/auth/login")} />
          </GlassCard>

          <Pressable testID="logout-btn" onPress={handleLogout} style={{ marginTop: SPACING.xl }}>
            <View style={{ paddingVertical: 14, alignItems: "center", borderRadius: 16, backgroundColor: "rgba(231,76,60,0.15)" }}>
              <Text style={{ color: "#E74C3C", fontWeight: "700" }}>{t("settings.logout")}</Text>
            </View>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  userAvatar: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: 11, fontWeight: "800", marginTop: SPACING.lg, marginBottom: SPACING.sm, letterSpacing: 1, textTransform: "uppercase" },
  row: { alignItems: "center", gap: SPACING.md, paddingVertical: 10, paddingHorizontal: 4 },
  iconBg: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
