import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { DoctorCard } from "@/src/components/DoctorCard";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

const GATES = [
  { key: "home", labelKey: "triple_gate.home_visit", icon: "home" as const, mode: "home" },
  { key: "online", labelKey: "triple_gate.online", icon: "videocam" as const, mode: "online" },
  { key: "clinic", labelKey: "triple_gate.clinic", icon: "business" as const, mode: "clinic" },
];

export default function DoctorsScreen() {
  const { t, colors, rtl, lang } = useApp();
  const params = useLocalSearchParams<{ specialty?: string; search?: string }>();
  const [doctors, setDoctors] = useState<any[]>([]);
  const [specialties, setSpecialties] = useState<any[]>([]);
  const [insurance, setInsurance] = useState<any[]>([]);
  const [activeGate, setActiveGate] = useState<string | null>(null);
  const [activeSpec, setActiveSpec] = useState<string | null>(params.specialty || null);
  const [activeInsurance, setActiveInsurance] = useState<string | null>(null);
  const [search, setSearch] = useState(params.search || "");
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    api.get("/ref/specialties").then(setSpecialties).catch(() => {});
    api.get("/ref/insurance").then(setInsurance).catch(() => {});
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const qp: string[] = [];
      if (activeGate) qp.push(`mode=${activeGate}`);
      if (activeSpec) qp.push(`specialty=${encodeURIComponent(activeSpec)}`);
      if (search) qp.push(`search=${encodeURIComponent(search)}`);
      const qs = qp.length ? `?${qp.join("&")}` : "";
      try {
        let d = await api.get(`/doctors${qs}`);
        if (activeInsurance) {
          d = d.filter((doc: any) => (doc.insurance_companies || []).includes(activeInsurance) || (doc.accepted_insurance || []).includes(activeInsurance));
        }
        setDoctors(d);
      } catch {}
      setLoading(false);
    };
    load();
  }, [activeGate, activeSpec, search, activeInsurance]);

  const activeFiltersCount =
    (activeGate ? 1 : 0) + (activeSpec ? 1 : 0) + (activeInsurance ? 1 : 0);

  const clearFilters = () => {
    setActiveGate(null);
    setActiveSpec(null);
    setActiveInsurance(null);
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <View style={[styles.header, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <Text style={[styles.title, { color: colors.text }]}>{t("home.doctors")}</Text>
            <Pressable testID="filter-toggle" onPress={() => setShowFilters((s) => !s)}>
              <GlassCard style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 }}>
                <Ionicons name="options" size={20} color={colors.text} />
                {activeFiltersCount > 0 ? (
                  <View style={styles.filterBadge}>
                    <Text style={{ color: "#FFF", fontSize: 9, fontWeight: "800" }}>{activeFiltersCount}</Text>
                  </View>
                ) : null}
              </GlassCard>
            </Pressable>
          </View>

          {/* Search */}
          <GlassCard style={[styles.searchBar, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              testID="doctors-search"
              placeholder={t("search")}
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
              style={{ flex: 1, color: colors.text, fontSize: 14, textAlign: rtl ? "right" : "left", outlineStyle: "none" as any }}
            />
          </GlassCard>

          {/* Triple-Gate */}
          <View style={[styles.gates, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            {GATES.map((g) => {
              const active = activeGate === g.mode;
              return (
                <Pressable
                  key={g.key}
                  testID={`triple-gate-${g.key}`}
                  onPress={() => setActiveGate(active ? null : g.mode)}
                  style={{ flex: 1 }}
                >
                  <GlassCard style={[styles.gateCard, active && { borderColor: COLORS.primary, borderWidth: 2 }]}>
                    <LinearGradient
                      colors={active ? [COLORS.primary, COLORS.primaryDark] : ["rgba(46,91,255,0.1)", "rgba(46,91,255,0.05)"]}
                      style={styles.gateIcon}
                    >
                      <Ionicons name={g.icon} size={26} color={active ? "#0A0F1C" : COLORS.secondary} />
                    </LinearGradient>
                    <Text style={{ color: active ? COLORS.secondary : colors.text, fontWeight: "800", fontSize: 11, marginTop: 6, textAlign: "center" }}>
                      {t(g.labelKey)}
                    </Text>
                  </GlassCard>
                </Pressable>
              );
            })}
          </View>

          {/* Specialty chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: SPACING.md }} contentContainerStyle={{ gap: SPACING.sm }}>
            <Pressable testID="spec-all" onPress={() => setActiveSpec(null)}>
              <View style={[styles.chip, !activeSpec && styles.chipActive]}>
                <Text style={{ color: !activeSpec ? "#0A0F1C" : colors.text, fontWeight: "700", fontSize: 12 }}>كل التخصصات</Text>
              </View>
            </Pressable>
            {specialties.map((s) => (
              <Pressable key={s.id} testID={`spec-chip-${s.ar}`} onPress={() => setActiveSpec(s.ar)}>
                <View style={[styles.chip, activeSpec === s.ar && styles.chipActive]}>
                  <Text style={{ color: activeSpec === s.ar ? "#0A0F1C" : colors.text, fontWeight: "700", fontSize: 12 }}>
                    {lang === "ar" ? s.ar : s.en}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>

          {/* Insurance filter */}
          {showFilters ? (
            <GlassCard style={{ padding: SPACING.md, marginTop: SPACING.md, gap: 8 }}>
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name="shield-checkmark" size={16} color={COLORS.secondary} />
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13 }}>شبكة التأمين</Text>
                </View>
                {activeFiltersCount > 0 ? (
                  <Pressable testID="clear-filters" onPress={clearFilters}>
                    <Text style={{ color: "#E74C3C", fontSize: 11, fontWeight: "700" }}>مسح الفلاتر</Text>
                  </Pressable>
                ) : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Pressable testID="ins-all" onPress={() => setActiveInsurance(null)}>
                  <View style={[styles.insChip, !activeInsurance && styles.insChipActive]}>
                    <Text style={{ color: !activeInsurance ? "#FFF" : colors.text, fontWeight: "700", fontSize: 11 }}>الكل</Text>
                  </View>
                </Pressable>
                {insurance.map((i: any) => (
                  <Pressable key={i.id} testID={`ins-${i.name_en || i.name_ar}`} onPress={() => setActiveInsurance(activeInsurance === i.name_ar ? null : i.name_ar)}>
                    <View style={[styles.insChip, activeInsurance === i.name_ar && styles.insChipActive]}>
                      <Text style={{ color: activeInsurance === i.name_ar ? "#FFF" : colors.text, fontWeight: "700", fontSize: 11 }}>{lang === "ar" ? i.name_ar : (i.name_en || i.name_ar)}</Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </GlassCard>
          ) : null}
        </View>

        {/* Doctor list */}
        <FlatList
          data={doctors}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }}
          renderItem={({ item }) => <DoctorCard doctor={item} />}
          ListHeaderComponent={() => (
            <Text style={{ color: colors.textSub, fontSize: 11, marginBottom: SPACING.sm, textAlign: rtl ? "right" : "left" }}>
              {doctors.length} طبيب{activeFiltersCount > 0 ? " (مفلتر)" : ""}
            </Text>
          )}
          ListEmptyComponent={() => (
            <View style={{ alignItems: "center", paddingVertical: 40 }}>
              <Ionicons name="search-circle" size={56} color={colors.textMuted} />
              <Text style={{ color: colors.textSub, marginTop: 12 }}>{loading ? t("loading") : "لا توجد نتائج"}</Text>
              {!loading && activeFiltersCount > 0 ? (
                <Pressable onPress={clearFilters} style={{ marginTop: SPACING.md }}>
                  <View style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: COLORS.primary }}>
                    <Text style={{ color: "#0A0F1C", fontWeight: "800", fontSize: 12 }}>مسح الفلاتر</Text>
                  </View>
                </Pressable>
              ) : null}
            </View>
          )}
        />
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.md },
  title: { fontSize: 24, fontWeight: "900" },
  searchBar: { padding: 6, paddingHorizontal: 14, alignItems: "center", gap: 10, borderRadius: 30 },
  gates: { gap: SPACING.sm, marginTop: SPACING.md },
  gateCard: { padding: SPACING.md, alignItems: "center", justifyContent: "center", minHeight: 100 },
  gateIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.5)", borderWidth: 1, borderColor: "rgba(170,240,209,0.5)" },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark },
  insChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.6)", borderWidth: 1, borderColor: "rgba(46,91,255,0.3)" },
  insChipActive: { backgroundColor: COLORS.secondary, borderColor: "#1E3FCF" },
  filterBadge: { position: "absolute", top: 4, right: 4, backgroundColor: "#E74C3C", width: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center" },
});
