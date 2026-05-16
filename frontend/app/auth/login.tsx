import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { storage } from "@/src/utils/storage";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function LoginScreen() {
  const { t, colors, rtl, setUser } = useApp();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const performLogin = async (p: string, pw: string) => {
    setBusy(true);
    try {
      const res = await api.post("/auth/login", { phone: p, password: pw });
      await api.setToken(res.token);
      setUser(res.user);
      await storage.setItem("nabd_onboarded", true);
      if (res.user.role === "admin") router.replace("/admin");
      else if (res.user.role === "doctor") router.replace("/(provider)/dashboard");
      else router.replace("/(patient)/home");
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    } finally {
      setBusy(false);
    }
  };

  const doLogin = async () => {
    if (!phone || !password) {
      Alert.alert(t("error"), t("errors.fields_required"));
      return;
    }
    await performLogin(phone, password);
  };

  const quickLoginAdmin = async () => {
    setPhone("+966500000000"); setPassword("Admin@123");
    await performLogin("+966500000000", "Admin@123");
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <Pressable testID="back-btn" onPress={() => router.back()}>
            <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20, alignSelf: rtl ? "flex-end" : "flex-start" }}>
              <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
            </GlassCard>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 80, flexGrow: 1, justifyContent: "center" }}>
          <Text style={{ color: colors.text, fontSize: 28, fontWeight: "900", textAlign: "center", marginBottom: SPACING.lg }}>
            {t("onboarding.login")}
          </Text>
          <GlassCard style={{ padding: SPACING.lg, gap: SPACING.md }}>
            <View>
              <Text style={[styles.lbl, { color: colors.textSub }]}>{t("contact.phone")}</Text>
              <View style={styles.inputBox}>
                <TextInput testID="login-phone" value={phone} onChangeText={setPhone} placeholder="+966xxxxxxxxx" placeholderTextColor={colors.textMuted} keyboardType="phone-pad" style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left" }]} />
              </View>
            </View>
            <View>
              <Text style={[styles.lbl, { color: colors.textSub }]}>{t("doctor_signup.password")}</Text>
              <View style={styles.inputBox}>
                <TextInput testID="login-password" value={password} onChangeText={setPassword} secureTextEntry style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left" }]} />
              </View>
            </View>
            <Button testID="login-submit" title={t("onboarding.login")} fullWidth onPress={doLogin} loading={busy} />
            <Pressable testID="go-register" onPress={() => router.replace("/auth/register")}>
              <Text style={{ color: COLORS.secondary, textAlign: "center", fontWeight: "700" }}>{t("onboarding.create_account")} →</Text>
            </Pressable>
          </GlassCard>

          {/* Quick Test Access */}
          <View style={{ marginTop: SPACING.lg }}>
            <Text style={{ color: colors.textMuted, fontSize: 11, textAlign: "center", marginBottom: SPACING.sm, letterSpacing: 1 }}>
              ⚡ دخول تجريبي سريع (للاختبار)
            </Text>
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
              <Pressable testID="quick-admin" onPress={quickLoginAdmin} style={{ flex: 1 }}>
                <LinearGradient colors={["#9B59B6", COLORS.secondary]} style={styles.quickBtn}>
                  <Ionicons name="shield-checkmark" size={18} color="#FFF" />
                  <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 12 }}>دخول كأدمن</Text>
                </LinearGradient>
              </Pressable>
              <Pressable testID="quick-join-doctor" onPress={() => router.push("/join-network")} style={{ flex: 1 }}>
                <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} style={styles.quickBtn}>
                  <Ionicons name="medkit" size={18} color="#0A0F1C" />
                  <Text style={{ color: "#0A0F1C", fontWeight: "800", fontSize: 12 }}>تسجيل طبيب</Text>
                </LinearGradient>
              </Pressable>
            </View>
            <View style={{ marginTop: SPACING.sm, padding: SPACING.sm, backgroundColor: "rgba(46,91,255,0.08)", borderRadius: 12 }}>
              <Text style={{ color: colors.textMuted, fontSize: 10, textAlign: "center" }}>
                Admin: +966500000000 / Admin@123
              </Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  lbl: { fontSize: 12, marginBottom: 4, fontWeight: "600" },
  inputBox: { borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.5)" },
  input: { fontSize: 14, minHeight: 36, outlineStyle: "none" as any },
  quickBtn: { paddingVertical: 12, borderRadius: 16, alignItems: "center", justifyContent: "center", gap: 6, flexDirection: "row" },
});
