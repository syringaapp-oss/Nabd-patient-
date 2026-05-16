import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

const CATEGORIES = ["provider_signup", "feature_suggestion", "technical_support"] as const;

export default function ContactScreen() {
  const { t, colors, rtl } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [cat, setCat] = useState<typeof CATEGORIES[number]>("technical_support");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name || !phone || !message) {
      Alert.alert(t("error"), t("errors.fields_required"));
      return;
    }
    setBusy(true);
    try {
      await api.post("/tickets", { name, phone, category: cat, subject, message });
      Alert.alert("✓", t("contact.success"));
      router.back();
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
          <Pressable testID="back-btn" onPress={() => router.back()}>
            <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
              <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
            </GlassCard>
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{t("contact.title")}</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 80 }}>
          <GlassCard style={{ padding: SPACING.lg, gap: SPACING.md }}>
            <Field testID="contact-name" label={t("contact.name")} value={name} onChange={setName} rtl={rtl} colors={colors} />
            <Field testID="contact-phone" label={t("contact.phone")} value={phone} onChange={setPhone} rtl={rtl} colors={colors} keyboardType="phone-pad" />

            <View>
              <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{t("contact.category")}</Text>
              <View style={{ gap: SPACING.xs }}>
                {CATEGORIES.map((c) => (
                  <Pressable key={c} testID={`contact-cat-${c}`} onPress={() => setCat(c)}>
                    <View style={[styles.catOpt, cat === c && { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark }, { flexDirection: rtl ? "row-reverse" : "row" }]}>
                      <Ionicons
                        name={cat === c ? "radio-button-on" : "radio-button-off"}
                        size={20} color={cat === c ? COLORS.secondary : colors.textMuted}
                      />
                      <Text style={{ color: cat === c ? "#0A0F1C" : colors.text, fontWeight: "700", fontSize: 13 }}>
                        {t(`contact.categories.${c}`)}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>

            <Field testID="contact-subject" label={t("contact.subject")} value={subject} onChange={setSubject} rtl={rtl} colors={colors} />
            <Field testID="contact-message" label={t("contact.message")} value={message} onChange={setMessage} rtl={rtl} colors={colors} multi />

            <Button testID="contact-submit" title={t("contact.submit")} fullWidth onPress={submit} loading={busy} />
          </GlassCard>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Field({ label, value, onChange, keyboardType, rtl, colors, multi, testID }: any) {
  return (
    <View>
      <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{label}</Text>
      <View style={styles.inputBox}>
        <TextInput
          testID={testID}
          value={value} onChangeText={onChange} keyboardType={keyboardType} multiline={multi}
          style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left", minHeight: multi ? 80 : 36 }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lbl: { fontSize: 12, marginBottom: 4, fontWeight: "600" },
  inputBox: { borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.5)" },
  input: { fontSize: 14, outlineStyle: "none" as any },
  catOpt: { padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", backgroundColor: "rgba(255,255,255,0.5)", flexDirection: "row", alignItems: "center", gap: 10 },
});
