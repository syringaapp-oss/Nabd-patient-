import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Alert, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function AITriageScreen() {
  const { colors, rtl } = useApp();
  const router = useRouter();
  const [symptoms, setSymptoms] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);

  const analyze = async () => {
    if (!symptoms.trim()) {
      Alert.alert("تنبيه", "اكتب الأعراض أولاً");
      return;
    }
    setBusy(true);
    try {
      const r = await api.post("/ai/triage", {
        symptoms,
        age: age ? parseInt(age) : null,
        gender: gender || null,
      });
      setResult(r);
    } catch (e: any) {
      Alert.alert("خطأ", e.message);
    } finally {
      setBusy(false);
    }
  };

  const urgencyColor = (u: string) =>
    u === "emergency" ? "#E74C3C" : u === "urgent" ? "#F39C12" : "#27AE60";
  const urgencyLabel = (u: string) =>
    u === "emergency" ? "طوارئ - اذهب للمستشفى فوراً" : u === "urgent" ? "عاجل - احجز موعد اليوم" : "غير عاجل - روتيني";

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}>
          <View style={[styles.header, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <Pressable testID="back-btn" onPress={() => router.back()}>
              <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
                <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
              </GlassCard>
            </Pressable>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>المساعد الذكي</Text>
            <View style={{ width: 40 }} />
          </View>

          <GlassCard style={{ padding: SPACING.lg, alignItems: "center", gap: 8, marginBottom: SPACING.md }}>
            <LinearGradient colors={["#9B59B6", COLORS.secondary]} style={styles.hero}>
              <Ionicons name="sparkles" size={28} color="#FFF" />
            </LinearGradient>
            <Text style={{ color: colors.text, fontWeight: "900", fontSize: 18 }}>احكي لي بأعراضك</Text>
            <Text style={{ color: colors.textSub, fontSize: 12, textAlign: "center" }}>سأقترح عليك التخصص المناسب باستخدام الذكاء الاصطناعي</Text>
          </GlassCard>

          <GlassCard style={{ padding: SPACING.lg, gap: SPACING.md }}>
            <View>
              <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>الأعراض التي تشعر بها</Text>
              <View style={[styles.inputBox, { minHeight: 100 }]}>
                <TextInput
                  testID="triage-symptoms"
                  multiline
                  value={symptoms}
                  onChangeText={setSymptoms}
                  placeholder="مثال: عندي صداع شديد ودوار منذ يومين..."
                  placeholderTextColor={colors.textMuted}
                  style={{ color: colors.text, fontSize: 14, textAlign: rtl ? "right" : "left", outlineStyle: "none" as any, minHeight: 90, textAlignVertical: "top" }}
                />
              </View>
            </View>
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.lbl, { color: colors.textSub }]}>العمر</Text>
                <View style={styles.inputBox}>
                  <TextInput testID="triage-age" value={age} onChangeText={setAge} keyboardType="numeric" style={{ color: colors.text, fontSize: 14, outlineStyle: "none" as any }} />
                </View>
              </View>
              <View style={{ flex: 2 }}>
                <Text style={[styles.lbl, { color: colors.textSub }]}>الجنس</Text>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6 }}>
                  {(["male", "female"] as const).map((g) => (
                    <Pressable key={g} testID={`triage-gender-${g}`} onPress={() => setGender(g)} style={{ flex: 1 }}>
                      <View style={[styles.genderChip, gender === g && styles.genderChipActive]}>
                        <Ionicons name={g === "male" ? "man" : "woman"} size={16} color={gender === g ? "#0A0F1C" : colors.textSub} />
                        <Text style={{ color: gender === g ? "#0A0F1C" : colors.text, fontWeight: "700", fontSize: 11 }}>{g === "male" ? "ذكر" : "أنثى"}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
            <Button testID="triage-analyze" title="تحليل بالذكاء الاصطناعي" onPress={analyze} loading={busy} fullWidth icon={<Ionicons name="sparkles" size={16} color="#0A0F1C" />} />
          </GlassCard>

          {busy ? (
            <View style={{ alignItems: "center", marginTop: SPACING.lg, gap: 8 }}>
              <ActivityIndicator size="large" color={COLORS.secondary} />
              <Text style={{ color: colors.textSub }}>جاري التحليل...</Text>
            </View>
          ) : null}

          {result ? (
            <GlassCard style={{ padding: SPACING.lg, marginTop: SPACING.md, gap: SPACING.md, borderColor: urgencyColor(result.urgency), borderWidth: 2 }}>
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 8 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: urgencyColor(result.urgency) + "22", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={result.urgency === "emergency" ? "alert" : "checkmark-circle"} size={20} color={urgencyColor(result.urgency)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: urgencyColor(result.urgency), fontWeight: "900", fontSize: 14 }}>{urgencyLabel(result.urgency)}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>تحليل بـ {result.ai_source === "openai_gpt4o_mini" ? "GPT-4o" : "النظام الذكي"}</Text>
                </View>
              </View>
              <View>
                <Text style={{ color: colors.text, fontSize: 12, lineHeight: 18, textAlign: rtl ? "right" : "left" }}>{result.reasoning}</Text>
              </View>
              <View>
                <Text style={{ color: colors.text, fontWeight: "800", marginBottom: 6, textAlign: rtl ? "right" : "left" }}>التخصصات المقترحة</Text>
                <View style={{ gap: 6 }}>
                  {result.specialty_suggestions?.map((s: string, i: number) => (
                    <Pressable key={i} testID={`triage-spec-${i}`} onPress={() => router.push({ pathname: "/(patient)/doctors", params: { specialty: s } })}>
                      <View style={{ flexDirection: rtl ? "row-reverse" : "row", padding: 12, borderRadius: 14, backgroundColor: "rgba(170,240,209,0.25)", alignItems: "center", gap: 8 }}>
                        <Ionicons name="medical" size={16} color={COLORS.primaryDark} />
                        <Text style={{ flex: 1, color: colors.text, fontWeight: "700", textAlign: rtl ? "right" : "left" }}>{s}</Text>
                        <Text style={{ color: COLORS.primaryDark, fontWeight: "800", fontSize: 12 }}>اعرض الأطباء →</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
              <Text style={{ color: colors.textMuted, fontSize: 10, fontStyle: "italic", textAlign: "center" }}>
                ⚠️ هذا اقتراح إرشادي فقط ولا يعتبر تشخيصاً طبياً. استشر الطبيب دائماً.
              </Text>
            </GlassCard>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.md },
  hero: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" },
  lbl: { fontSize: 12, marginBottom: 4, fontWeight: "600" },
  inputBox: { borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "rgba(255,255,255,0.5)" },
  genderChip: { paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", backgroundColor: "rgba(255,255,255,0.5)", alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 4 },
  genderChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark },
});
