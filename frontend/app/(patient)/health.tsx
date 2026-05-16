import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { Sparkline } from "@/src/components/Sparkline";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

const COMMON_ALLERGIES = ["البنسلين", "الأسبرين", "المكسرات", "السمك", "البيض", "الفول السوداني", "اللاكتوز"];
const COMMON_CHRONIC = ["السكري", "ضغط الدم", "الربو", "القلب", "الكوليسترول", "الغدة الدرقية", "الصرع", "التهاب المفاصل"];
const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

export default function HealthPassportScreen() {
  const { t, colors, rtl, user } = useApp();
  const [passport, setPassport] = useState<any>(null);
  const [bpSys, setBpSys] = useState("");
  const [bpDia, setBpDia] = useState("");
  const [sugar, setSugar] = useState("");
  const [weight, setWeight] = useState("");
  const [hr, setHr] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [bloodType, setBloodType] = useState("");
  const [allergies, setAllergies] = useState<string[]>([]);
  const [chronic, setChronic] = useState<string[]>([]);
  const [newAllergy, setNewAllergy] = useState("");
  const [newChronic, setNewChronic] = useState("");
  const [tab, setTab] = useState<"basic" | "vitals" | "history">("basic");

  const reload = async () => {
    try {
      const p = await api.get("/health-passport");
      setPassport(p);
      setAge(String(p.age || ""));
      setGender(p.gender || "");
      setBloodType(p.blood_type || "");
      setAllergies(p.allergies || []);
      setChronic(p.chronic_diseases || []);
    } catch {}
  };

  useEffect(() => {
    if (user?.is_guest) return;
    reload();
  }, [user]);

  if (user?.is_guest) {
    return (
      <AppBackground>
        <SafeAreaView style={{ flex: 1, padding: SPACING.lg, alignItems: "center", justifyContent: "center" }}>
          <GlassCard style={{ padding: SPACING.xl, alignItems: "center", gap: 12 }}>
            <Ionicons name="lock-closed" size={48} color={COLORS.secondary} />
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 18, textAlign: "center" }}>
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
        blood_type: bloodType,
        allergies,
        chronic_diseases: chronic,
      });
      Alert.alert("✓", "تم حفظ معلوماتك الأساسية");
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    }
  };

  const logVitals = async () => {
    if (!bpSys && !sugar && !weight && !hr) {
      Alert.alert(t("error"), "أدخل قيمة واحدة على الأقل");
      return;
    }
    try {
      await api.post("/health-passport/vitals", {
        blood_pressure_sys: bpSys ? parseInt(bpSys) : undefined,
        blood_pressure_dia: bpDia ? parseInt(bpDia) : undefined,
        sugar: sugar ? parseFloat(sugar) : undefined,
        weight: weight ? parseFloat(weight) : undefined,
        heart_rate: hr ? parseInt(hr) : undefined,
      });
      Alert.alert("✓", "تم تسجيل القراءة");
      setBpSys(""); setBpDia(""); setSugar(""); setWeight(""); setHr("");
      reload();
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    }
  };

  const addAllergy = (a: string) => {
    const v = a.trim();
    if (v && !allergies.includes(v)) setAllergies([...allergies, v]);
    setNewAllergy("");
  };
  const removeAllergy = (a: string) => setAllergies(allergies.filter((x) => x !== a));

  const addChronic = (c: string) => {
    const v = c.trim();
    if (v && !chronic.includes(v)) setChronic([...chronic, v]);
    setNewChronic("");
  };
  const removeChronic = (c: string) => setChronic(chronic.filter((x) => x !== c));

  const vitalsLog: any[] = (passport?.vitals_log || []).slice().reverse();

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }}>
          {/* Hero header */}
          <GlassCard style={{ padding: SPACING.lg, gap: 8, alignItems: "center" }}>
            <LinearGradient colors={[COLORS.primary, COLORS.secondary]} style={styles.hero}>
              <Ionicons name="heart-circle" size={42} color="#FFF" />
            </LinearGradient>
            <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{t("health_passport.title")}</Text>
            <Text style={{ color: colors.textSub, fontSize: 12, textAlign: "center" }}>سجلك الصحي الشخصي - مشفر وآمن</Text>
          </GlassCard>

          {/* Sub-tabs */}
          <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6, marginTop: SPACING.md }}>
            {([
              { k: "basic", label: "المعلومات", icon: "person" },
              { k: "vitals", label: "العلامات الحيوية", icon: "pulse" },
              { k: "history", label: "السجل الزمني", icon: "time" },
            ] as const).map((tt) => (
              <Pressable key={tt.k} testID={`hp-tab-${tt.k}`} onPress={() => setTab(tt.k)} style={{ flex: 1 }}>
                <View style={[styles.tab, tab === tt.k && styles.tabActive]}>
                  <Ionicons name={tt.icon as any} size={14} color={tab === tt.k ? "#0A0F1C" : colors.textSub} />
                  <Text style={{ color: tab === tt.k ? "#0A0F1C" : colors.text, fontWeight: "700", fontSize: 11 }}>{tt.label}</Text>
                </View>
              </Pressable>
            ))}
          </View>

          {tab === "basic" && (
            <GlassCard style={{ padding: SPACING.lg, marginTop: SPACING.md, gap: SPACING.md }}>
              <Field label="العمر" value={age} onChange={setAge} keyboardType="numeric" rtl={rtl} colors={colors} testID="hp-age" />

              {/* Gender chips */}
              <View>
                <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>الجنس</Text>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 8 }}>
                  {(["male", "female"] as const).map((g) => (
                    <Pressable key={g} testID={`hp-gender-${g}`} onPress={() => setGender(g)} style={{ flex: 1 }}>
                      <View style={[styles.genderChip, gender === g && styles.genderChipActive]}>
                        <Ionicons name={g === "male" ? "man" : "woman"} size={20} color={gender === g ? "#0A0F1C" : colors.textSub} />
                        <Text style={{ color: gender === g ? "#0A0F1C" : colors.text, fontWeight: "700" }}>{g === "male" ? "ذكر" : "أنثى"}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Blood type */}
              <View>
                <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>فصيلة الدم</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {BLOOD_TYPES.map((b) => (
                    <Pressable key={b} testID={`hp-blood-${b}`} onPress={() => setBloodType(b)}>
                      <View style={[styles.bloodChip, bloodType === b && styles.bloodChipActive]}>
                        <Text style={{ color: bloodType === b ? "#FFF" : colors.text, fontWeight: "800", fontSize: 13 }}>{b}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Allergies */}
              <View>
                <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>الحساسية</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                  {allergies.map((a) => (
                    <Pressable key={a} testID={`hp-rm-allergy-${a}`} onPress={() => removeAllergy(a)}>
                      <View style={styles.tag}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "700" }}>{a}</Text>
                        <Ionicons name="close" size={12} color="#FFF" />
                      </View>
                    </Pressable>
                  ))}
                </View>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6 }}>
                  <View style={[styles.inputBox, { flex: 1 }]}>
                    <TextInput
                      testID="hp-add-allergy-input"
                      value={newAllergy}
                      onChangeText={setNewAllergy}
                      placeholder="أضف حساسية..."
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left" }]}
                      onSubmitEditing={() => addAllergy(newAllergy)}
                    />
                  </View>
                  <Pressable testID="hp-add-allergy-btn" onPress={() => addAllergy(newAllergy)}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name="add" size={22} color="#0A0F1C" />
                    </View>
                  </Pressable>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 6 }}>
                  {COMMON_ALLERGIES.filter((c) => !allergies.includes(c)).map((c) => (
                    <Pressable key={c} testID={`hp-quick-allergy-${c}`} onPress={() => addAllergy(c)}>
                      <View style={styles.suggest}>
                        <Ionicons name="add-circle-outline" size={12} color={COLORS.secondary} />
                        <Text style={{ color: colors.textSub, fontSize: 11 }}>{c}</Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              {/* Chronic diseases */}
              <View>
                <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>الأمراض المزمنة</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                  {chronic.map((c) => (
                    <Pressable key={c} testID={`hp-rm-chronic-${c}`} onPress={() => removeChronic(c)}>
                      <View style={[styles.tag, { backgroundColor: "#9B59B6" }]}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "700" }}>{c}</Text>
                        <Ionicons name="close" size={12} color="#FFF" />
                      </View>
                    </Pressable>
                  ))}
                </View>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6 }}>
                  <View style={[styles.inputBox, { flex: 1 }]}>
                    <TextInput
                      testID="hp-add-chronic-input"
                      value={newChronic}
                      onChangeText={setNewChronic}
                      placeholder="أضف مرض مزمن..."
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left" }]}
                      onSubmitEditing={() => addChronic(newChronic)}
                    />
                  </View>
                  <Pressable testID="hp-add-chronic-btn" onPress={() => addChronic(newChronic)}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name="add" size={22} color="#0A0F1C" />
                    </View>
                  </Pressable>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 6 }}>
                  {COMMON_CHRONIC.filter((c) => !chronic.includes(c)).map((c) => (
                    <Pressable key={c} testID={`hp-quick-chronic-${c}`} onPress={() => addChronic(c)}>
                      <View style={styles.suggest}>
                        <Ionicons name="add-circle-outline" size={12} color={COLORS.secondary} />
                        <Text style={{ color: colors.textSub, fontSize: 11 }}>{c}</Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              <Button testID="hp-save-basic" title="حفظ المعلومات الأساسية" variant="primary" onPress={saveBasic} fullWidth icon={<Ionicons name="save" size={16} color="#0A0F1C" />} />
            </GlassCard>
          )}

          {tab === "vitals" && (
            <>
              <GlassCard style={{ padding: SPACING.lg, marginTop: SPACING.md, gap: SPACING.md }}>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: rtl ? "right" : "left" }}>تسجيل قراءة جديدة</Text>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
                  <View style={{ flex: 1 }}><Field label="ضغط (Sys)" value={bpSys} onChange={setBpSys} keyboardType="numeric" rtl={rtl} colors={colors} testID="hp-bp-sys" /></View>
                  <View style={{ flex: 1 }}><Field label="ضغط (Dia)" value={bpDia} onChange={setBpDia} keyboardType="numeric" rtl={rtl} colors={colors} testID="hp-bp-dia" /></View>
                </View>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
                  <View style={{ flex: 1 }}><Field label="السكر (mg/dL)" value={sugar} onChange={setSugar} keyboardType="numeric" rtl={rtl} colors={colors} testID="hp-sugar" /></View>
                  <View style={{ flex: 1 }}><Field label="نبضات القلب" value={hr} onChange={setHr} keyboardType="numeric" rtl={rtl} colors={colors} testID="hp-hr" /></View>
                </View>
                <Field label="الوزن (كجم)" value={weight} onChange={setWeight} keyboardType="numeric" rtl={rtl} colors={colors} testID="hp-weight" />
                <Button testID="hp-log-vitals" title="تسجيل القراءة" onPress={logVitals} fullWidth icon={<Ionicons name="add-circle" size={16} color="#0A0F1C" />} />
              </GlassCard>

              {/* Latest summary */}
              {vitalsLog[0] ? (
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", flexWrap: "wrap", gap: SPACING.sm, marginTop: SPACING.md }}>
                  {vitalsLog[0].blood_pressure_sys ? <VitalCard icon="heart" label="ضغط الدم" value={`${vitalsLog[0].blood_pressure_sys}/${vitalsLog[0].blood_pressure_dia}`} unit="mmHg" color="#E74C3C" /> : null}
                  {vitalsLog[0].sugar ? <VitalCard icon="water" label="السكر" value={vitalsLog[0].sugar} unit="mg/dL" color="#F39C12" /> : null}
                  {vitalsLog[0].heart_rate ? <VitalCard icon="pulse" label="النبض" value={vitalsLog[0].heart_rate} unit="bpm" color="#9B59B6" /> : null}
                  {vitalsLog[0].weight ? <VitalCard icon="fitness" label="الوزن" value={vitalsLog[0].weight} unit="kg" color={COLORS.primaryDark} /> : null}
                </View>
              ) : null}
            </>
          )}

          {tab === "history" && (
            <GlassCard style={{ padding: SPACING.lg, marginTop: SPACING.md }}>
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: rtl ? "right" : "left" }}>السجل الزمني للقراءات</Text>
              {vitalsLog.length === 0 ? (
                <View style={{ alignItems: "center", padding: 30, gap: 8 }}>
                  <Ionicons name="time-outline" size={48} color={colors.textMuted} />
                  <Text style={{ color: colors.textSub }}>لا توجد قراءات مسجلة بعد</Text>
                </View>
              ) : (
                <View style={{ marginTop: SPACING.md, gap: SPACING.md }}>
                  {/* Sparkline charts */}
                  {(() => {
                    const orderedAsc = vitalsLog.slice().reverse(); // oldest -> newest for trend
                    const bpData = orderedAsc.filter((v) => v.blood_pressure_sys).map((v) => v.blood_pressure_sys);
                    const sugarData = orderedAsc.filter((v) => v.sugar).map((v) => v.sugar);
                    const hrData = orderedAsc.filter((v) => v.heart_rate).map((v) => v.heart_rate);
                    const wtData = orderedAsc.filter((v) => v.weight).map((v) => v.weight);
                    return (
                      <View style={{ gap: 10 }}>
                        {bpData.length > 1 ? <ChartRow title="ضغط الدم (مللي زئبق)" data={bpData} color="#E74C3C" /> : null}
                        {sugarData.length > 1 ? <ChartRow title="سكر الدم (mg/dL)" data={sugarData} color="#F39C12" /> : null}
                        {hrData.length > 1 ? <ChartRow title="نبضات القلب" data={hrData} color="#9B59B6" /> : null}
                        {wtData.length > 1 ? <ChartRow title="الوزن (كجم)" data={wtData} color={COLORS.primaryDark} /> : null}
                      </View>
                    );
                  })()}

                  {/* Timeline */}
                  <Text style={{ color: colors.text, fontWeight: "800", marginTop: 10, textAlign: rtl ? "right" : "left" }}>التفاصيل الزمنية</Text>
                  {vitalsLog.map((v, i) => (
                    <View key={v.id || i} style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
                      <View style={{ alignItems: "center", width: 24 }}>
                        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.primary, borderWidth: 2, borderColor: COLORS.secondary }} />
                        {i < vitalsLog.length - 1 ? <View style={{ width: 2, flex: 1, backgroundColor: "rgba(170,240,209,0.5)", marginTop: 4 }} /> : null}
                      </View>
                      <View style={{ flex: 1, padding: SPACING.sm, borderRadius: RADIUS.md, backgroundColor: "rgba(170,240,209,0.12)", borderWidth: 1, borderColor: "rgba(170,240,209,0.3)" }}>
                        <Text style={{ color: COLORS.secondary, fontSize: 11, fontWeight: "700" }}>{new Date(v.ts).toLocaleString("ar-SA")}</Text>
                        <View style={{ flexDirection: rtl ? "row-reverse" : "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                          {v.blood_pressure_sys ? <Tag icon="heart" color="#E74C3C" text={`${v.blood_pressure_sys}/${v.blood_pressure_dia}`} /> : null}
                          {v.sugar ? <Tag icon="water" color="#F39C12" text={`${v.sugar} mg/dL`} /> : null}
                          {v.heart_rate ? <Tag icon="pulse" color="#9B59B6" text={`${v.heart_rate} bpm`} /> : null}
                          {v.weight ? <Tag icon="fitness" color={COLORS.primaryDark} text={`${v.weight} kg`} /> : null}
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </GlassCard>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Field({ label, value, onChange, keyboardType, rtl, colors, testID }: any) {
  return (
    <View>
      <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{label}</Text>
      <View style={styles.inputBox}>
        <TextInput
          testID={testID}
          value={value}
          onChangeText={onChange}
          keyboardType={keyboardType}
          style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left" }]}
        />
      </View>
    </View>
  );
}

function VitalCard({ icon, label, value, unit, color }: any) {
  const { colors } = useApp();
  return (
    <GlassCard style={{ flex: 1, padding: SPACING.md, minWidth: 140, gap: 4 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text style={{ color: colors.textSub, fontSize: 11 }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900" }}>{value}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 10 }}>{unit}</Text>
      </View>
    </GlassCard>
  );
}

function Tag({ icon, color, text }: any) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: color + "22", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
      <Ionicons name={icon} size={11} color={color} />
      <Text style={{ color, fontSize: 11, fontWeight: "700" }}>{text}</Text>
    </View>
  );
}

function ChartRow({ title, data, color }: { title: string; data: number[]; color: string }) {
  const { colors } = useApp();
  const latest = data[data.length - 1];
  const previous = data[data.length - 2];
  const delta = previous != null ? latest - previous : 0;
  const pct = previous ? (delta / previous) * 100 : 0;
  return (
    <View style={{ padding: SPACING.sm, borderRadius: RADIUS.md, backgroundColor: color + "0E", borderWidth: 1, borderColor: color + "30" }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <Text style={{ color: colors.text, fontWeight: "800", fontSize: 12 }}>{title}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Text style={{ color, fontWeight: "900", fontSize: 14 }}>{latest}</Text>
          {previous != null ? (
            <Text style={{ color: delta >= 0 ? "#E74C3C" : "#27AE60", fontSize: 10, fontWeight: "700" }}>
              {delta >= 0 ? "↑" : "↓"} {Math.abs(pct).toFixed(0)}%
            </Text>
          ) : null}
        </View>
      </View>
      <Sparkline data={data} color={color} fill={color + "22"} width={280} height={60} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center" },
  tab: { paddingVertical: 10, paddingHorizontal: 8, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.5)", borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 4 },
  tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark },
  lbl: { fontSize: 12, marginBottom: 6, fontWeight: "600" },
  inputBox: { borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.5)" },
  input: { fontSize: 14, minHeight: 36, outlineStyle: "none" as any },
  genderChip: { padding: 14, borderRadius: 16, borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", backgroundColor: "rgba(255,255,255,0.5)", alignItems: "center", gap: 6 },
  genderChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark },
  bloodChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", backgroundColor: "rgba(255,255,255,0.5)", minWidth: 50, alignItems: "center" },
  bloodChipActive: { backgroundColor: "#E74C3C", borderColor: "#C0392B" },
  tag: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#F39C12", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  suggest: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: "rgba(46,91,255,0.08)" },
});
