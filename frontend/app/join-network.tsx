import React, { useEffect, useState } from "react";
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

const TITLES = ["general", "specialist", "consultant", "professor"];
const MODES = ["clinic", "online", "home"];

export default function JoinNetworkScreen() {
  const { t, colors, rtl } = useApp();
  const router = useRouter();
  const [specs, setSpecs] = useState<any[]>([]);
  const [cities, setCities] = useState<any[]>([]);
  const [form, setForm] = useState<any>({
    full_name_ar: "", phone: "", email: "", password: "",
    specialty: "", sub_specialties: [], credentials: "",
    title: "specialist", city: "", district: "", hospital: "",
    consultation_modes: ["clinic"],
    price_clinic: "100", price_online: "70", price_home: "300",
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/ref/specialties").then(setSpecs).catch(() => {});
    api.get("/ref/cities").then(setCities).catch(() => {});
  }, []);

  const toggleMode = (m: string) => {
    setForm((f: any) => ({
      ...f,
      consultation_modes: f.consultation_modes.includes(m)
        ? f.consultation_modes.filter((x: string) => x !== m)
        : [...f.consultation_modes, m]
    }));
  };

  const submit = async () => {
    if (!form.full_name_ar || !form.phone || !form.password || !form.specialty || !form.city) {
      Alert.alert(t("error"), t("errors.fields_required"));
      return;
    }
    setBusy(true);
    try {
      await api.post("/doctors/onboarding", {
        ...form,
        price_clinic: parseFloat(form.price_clinic) || 0,
        price_online: parseFloat(form.price_online) || 0,
        price_home: parseFloat(form.price_home) || 0,
      });
      Alert.alert("✓", t("doctor_signup.success"));
      router.back();
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
          <Pressable testID="back-btn" onPress={() => router.back()}>
            <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
              <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
            </GlassCard>
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>{t("doctor_signup.title")}</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 80 }}>
          <GlassCard style={{ padding: SPACING.lg, gap: SPACING.md }}>
            <Text style={{ color: colors.textSub, fontSize: 13, textAlign: rtl ? "right" : "left" }}>{t("doctor_signup.subtitle")}</Text>

            <Field testID="join-name" label={t("doctor_signup.full_name")} value={form.full_name_ar} onChange={(v: string) => set("full_name_ar", v)} rtl={rtl} colors={colors} />
            <Field testID="join-phone" label={t("doctor_signup.phone")} value={form.phone} onChange={(v: string) => set("phone", v)} rtl={rtl} colors={colors} keyboardType="phone-pad" />
            <Field testID="join-email" label={t("doctor_signup.email")} value={form.email} onChange={(v: string) => set("email", v)} rtl={rtl} colors={colors} keyboardType="email-address" />
            <Field testID="join-password" label={t("doctor_signup.password")} value={form.password} onChange={(v: string) => set("password", v)} rtl={rtl} colors={colors} secure />

            {/* Specialty picker */}
            <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{t("doctor_signup.specialty")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {specs.map((s) => (
                <Pressable key={s.id} testID={`join-spec-${s.ar}`} onPress={() => set("specialty", s.ar)}>
                  <View style={[styles.chip, form.specialty === s.ar && { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark }]}>
                    <Text style={{ color: form.specialty === s.ar ? "#0A0F1C" : colors.text, fontSize: 11, fontWeight: "700" }}>{s.ar}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>

            <Field testID="join-creds" label={t("doctor_signup.credentials")} value={form.credentials} onChange={(v: string) => set("credentials", v)} rtl={rtl} colors={colors} multi />

            {/* Title */}
            <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{t("doctor_signup.title_field")}</Text>
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6 }}>
              {TITLES.map((tit) => (
                <Pressable key={tit} testID={`join-title-${tit}`} onPress={() => set("title", tit)} style={{ flex: 1 }}>
                  <View style={[styles.chip, form.title === tit && { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark }, { alignItems: "center" }]}>
                    <Text style={{ color: form.title === tit ? "#0A0F1C" : colors.text, fontSize: 11, fontWeight: "700" }}>{t(`doctor_signup.titles.${tit}`)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>

            {/* City */}
            <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{t("doctor_signup.city")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {cities.map((c: any) => (
                <Pressable key={c.id} testID={`join-city-${c.name_ar}`} onPress={() => set("city", c.name_ar)}>
                  <View style={[styles.chip, form.city === c.name_ar && { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark }]}>
                    <Text style={{ color: form.city === c.name_ar ? "#0A0F1C" : colors.text, fontSize: 11, fontWeight: "700" }}>{c.name_ar}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>

            <Field testID="join-district" label={t("doctor_signup.district")} value={form.district} onChange={(v: string) => set("district", v)} rtl={rtl} colors={colors} />
            <Field testID="join-hospital" label={t("doctor_signup.hospital")} value={form.hospital} onChange={(v: string) => set("hospital", v)} rtl={rtl} colors={colors} />

            {/* Modes */}
            <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{t("doctor_signup.consultation_modes")}</Text>
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6 }}>
              {MODES.map((m) => (
                <Pressable key={m} testID={`join-mode-${m}`} onPress={() => toggleMode(m)} style={{ flex: 1 }}>
                  <View style={[styles.chip, form.consultation_modes.includes(m) && { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark }, { alignItems: "center" }]}>
                    <Text style={{ color: form.consultation_modes.includes(m) ? "#0A0F1C" : colors.text, fontSize: 11, fontWeight: "700" }}>
                      {t(`triple_gate.${m === "clinic" ? "clinic" : m === "online" ? "online" : "home_visit"}`)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>

            <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6 }}>
              <View style={{ flex: 1 }}><Field testID="price-clinic" label="سعر العيادة" value={form.price_clinic} onChange={(v: string) => set("price_clinic", v)} rtl={rtl} colors={colors} keyboardType="numeric" /></View>
              <View style={{ flex: 1 }}><Field testID="price-online" label="سعر أونلاين" value={form.price_online} onChange={(v: string) => set("price_online", v)} rtl={rtl} colors={colors} keyboardType="numeric" /></View>
              <View style={{ flex: 1 }}><Field testID="price-home" label="سعر منزلي" value={form.price_home} onChange={(v: string) => set("price_home", v)} rtl={rtl} colors={colors} keyboardType="numeric" /></View>
            </View>

            <Button testID="join-submit" title={t("doctor_signup.submit")} fullWidth onPress={submit} loading={busy} />
            <Text style={{ color: colors.textMuted, fontSize: 11, textAlign: "center" }}>{t("doctor_signup.pending_note")}</Text>
          </GlassCard>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Field({ label, value, onChange, keyboardType, rtl, colors, multi, secure, testID }: any) {
  return (
    <View>
      <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{label}</Text>
      <View style={styles.inputBox}>
        <TextInput
          testID={testID}
          value={value} onChangeText={onChange} keyboardType={keyboardType} multiline={multi} secureTextEntry={secure}
          style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left", minHeight: multi ? 60 : 36 }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lbl: { fontSize: 12, fontWeight: "600", marginBottom: 4 },
  inputBox: { borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.5)" },
  input: { fontSize: 14, outlineStyle: "none" as any },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", backgroundColor: "rgba(255,255,255,0.5)" },
});
