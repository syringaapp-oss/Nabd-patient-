import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function HealthPassportScreen() {
  const { t, colors, rtl, user } = useApp();
  const [passport, setPassport] = useState<any>(null);
  const [bpSys, setBpSys] = useState("");
  const [bpDia, setBpDia] = useState("");
  const [sugar, setSugar] = useState("");
  const [weight, setWeight] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [allergies, setAllergies] = useState("");
  const [chronic, setChronic] = useState("");

  useEffect(() => {
    if (user?.is_guest) return;
    api.get("/health-passport").then((p) => {
      setPassport(p);
      setAge(String(p.age || ""));
      setGender(p.gender || "");
      setAllergies((p.allergies || []).join(", "));
      setChronic((p.chronic_diseases || []).join(", "));
    }).catch(() => {});
  }, [user]);

  if (user?.is_guest) {
    return (
      <AppBackground>
        <SafeAreaView style={{ flex: 1, padding: SPACING.lg, alignItems: "center", justifyContent: "center" }}>
          <GlassCard style={{ padding: SPACING.xl, alignItems: "center" }}>
            <Ionicons name="lock-closed" size={48} color={COLORS.secondary} />
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 18, marginTop: SPACING.md, textAlign: "center" }}>
              {t("health_passport.guest_block")}
            </Text>
          </GlassCard>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const saveBasic = async () => {
    try {
      await api.post("/health-passport/update", {
        age: age ? parseInt(age) : null,
        gender,
        allergies: allergies.split(",").map(s => s.trim()).filter(Boolean),
        chronic_diseases: chronic.split(",").map(s => s.trim()).filter(Boolean),
      });
      Alert.alert("✓", t("save"));
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    }
  };

  const logVitals = async () => {
    try {
      await api.post("/health-passport/vitals", {
        blood_pressure_sys: bpSys ? parseInt(bpSys) : undefined,
        blood_pressure_dia: bpDia ? parseInt(bpDia) : undefined,
        sugar: sugar ? parseFloat(sugar) : undefined,
        weight: weight ? parseFloat(weight) : undefined,
      });
      Alert.alert("✓", t("save"));
      setBpSys(""); setBpDia(""); setSugar(""); setWeight("");
      const p = await api.get("/health-passport");
      setPassport(p);
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }}>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: "900", textAlign: rtl ? "right" : "left" }}>
            {t("health_passport.title")}
          </Text>

          {/* Basic Info */}
          <GlassCard style={{ padding: SPACING.lg, marginTop: SPACING.md, gap: SPACING.md }}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: rtl ? "right" : "left" }}>المعلومات الأساسية</Text>
            <Field label={t("health_passport.age")} value={age} onChange={setAge} keyboardType="numeric" rtl={rtl} colors={colors} />
            <Field label={t("health_passport.gender")} value={gender} onChange={setGender} rtl={rtl} colors={colors} />
            <Field label={t("health_passport.allergies")} value={allergies} onChange={setAllergies} rtl={rtl} colors={colors} multi />
            <Field label={t("health_passport.chronic")} value={chronic} onChange={setChronic} rtl={rtl} colors={colors} multi />
            <Button testID="hp-save-basic" title={t("save")} variant="secondary" onPress={saveBasic} fullWidth />
          </GlassCard>

          {/* Vitals */}
          <GlassCard style={{ padding: SPACING.lg, marginTop: SPACING.md, gap: SPACING.md }}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: rtl ? "right" : "left" }}>{t("health_passport.vitals")}</Text>
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
              <View style={{ flex: 1 }}><Field label={`${t("health_passport.blood_pressure")} (Sys)`} value={bpSys} onChange={setBpSys} keyboardType="numeric" rtl={rtl} colors={colors} /></View>
              <View style={{ flex: 1 }}><Field label={`(Dia)`} value={bpDia} onChange={setBpDia} keyboardType="numeric" rtl={rtl} colors={colors} /></View>
            </View>
            <Field label={t("health_passport.sugar")} value={sugar} onChange={setSugar} keyboardType="numeric" rtl={rtl} colors={colors} />
            <Field label={t("health_passport.weight")} value={weight} onChange={setWeight} keyboardType="numeric" rtl={rtl} colors={colors} />
            <Button testID="hp-log-vitals" title={t("health_passport.add_vital")} onPress={logVitals} fullWidth />
          </GlassCard>

          {/* Vitals log */}
          {passport?.vitals_log?.length ? (
            <GlassCard style={{ padding: SPACING.lg, marginTop: SPACING.md }}>
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: rtl ? "right" : "left" }}>سجل القراءات</Text>
              {passport.vitals_log.slice(-5).reverse().map((v: any) => (
                <View key={v.id} style={[styles.logRow, { flexDirection: rtl ? "row-reverse" : "row" }]}>
                  <Ionicons name="pulse" size={16} color={COLORS.secondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>
                      {v.blood_pressure_sys ? `ضغط: ${v.blood_pressure_sys}/${v.blood_pressure_dia} ` : ""}
                      {v.sugar ? `سكر: ${v.sugar} ` : ""}
                      {v.weight ? `وزن: ${v.weight}كجم` : ""}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 10 }}>{new Date(v.ts).toLocaleDateString("ar-SA")}</Text>
                  </View>
                </View>
              ))}
            </GlassCard>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Field({ label, value, onChange, keyboardType, rtl, colors, multi }: any) {
  return (
    <View>
      <Text style={{ color: colors.textSub, fontSize: 12, marginBottom: 4, textAlign: rtl ? "right" : "left" }}>{label}</Text>
      <View style={{ borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "rgba(255,255,255,0.5)" }}>
        <TextInput
          value={value}
          onChangeText={onChange}
          keyboardType={keyboardType}
          multiline={multi}
          style={{ color: colors.text, textAlign: rtl ? "right" : "left", minHeight: multi ? 50 : 28, outlineStyle: "none" as any, fontSize: 14 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  logRow: { paddingVertical: 8, alignItems: "center", gap: 8, borderBottomWidth: 1, borderColor: "rgba(0,0,0,0.05)" },
});
