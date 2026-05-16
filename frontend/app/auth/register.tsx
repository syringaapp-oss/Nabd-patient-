import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { storage } from "@/src/utils/storage";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function RegisterScreen() {
  const { t, colors, rtl, setUser } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const doRegister = async () => {
    if (!name || !phone || !password) {
      Alert.alert(t("error"), t("errors.fields_required"));
      return;
    }
    setBusy(true);
    try {
      const res = await api.post("/auth/register", { full_name: name, phone, password, role: "patient" });
      await api.setToken(res.token);
      setUser(res.user);
      await storage.setItem("nabd_onboarded", true);
      router.replace("/(patient)/home");
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    } finally {
      setBusy(false);
    }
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
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, flex: 1, justifyContent: "center" }}>
          <Text style={{ color: colors.text, fontSize: 28, fontWeight: "900", textAlign: "center", marginBottom: SPACING.lg }}>
            {t("onboarding.create_account")}
          </Text>
          <GlassCard style={{ padding: SPACING.lg, gap: SPACING.md }}>
            <Input testID="reg-name" label={t("contact.name")} value={name} onChange={setName} rtl={rtl} colors={colors} />
            <Input testID="reg-phone" label={t("contact.phone")} value={phone} onChange={setPhone} rtl={rtl} colors={colors} keyboardType="phone-pad" />
            <Input testID="reg-password" label={t("doctor_signup.password")} value={password} onChange={setPassword} rtl={rtl} colors={colors} secure />
            <Button testID="reg-submit" title={t("onboarding.create_account")} fullWidth onPress={doRegister} loading={busy} />
            <Pressable testID="go-login" onPress={() => router.replace("/auth/login")}>
              <Text style={{ color: COLORS.secondary, textAlign: "center", fontWeight: "700" }}>{t("onboarding.login")} →</Text>
            </Pressable>
          </GlassCard>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Input({ label, value, onChange, keyboardType, rtl, colors, secure, testID }: any) {
  return (
    <View>
      <Text style={[styles.lbl, { color: colors.textSub }]}>{label}</Text>
      <View style={styles.inputBox}>
        <TextInput testID={testID} value={value} onChangeText={onChange} keyboardType={keyboardType} secureTextEntry={secure} style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left" }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lbl: { fontSize: 12, marginBottom: 4, fontWeight: "600" },
  inputBox: { borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.5)" },
  input: { fontSize: 14, minHeight: 36, outlineStyle: "none" as any },
});
