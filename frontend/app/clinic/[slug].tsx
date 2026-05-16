import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { DoctorCard } from "@/src/components/DoctorCard";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function ClinicScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { colors, rtl, t } = useApp();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"doctors" | "services">("doctors");

  useEffect(() => {
    if (!slug) return;
    api.get(`/clinics/${slug}`).then(setData).catch(() => {});
  }, [slug]);

  if (!data) {
    return (
      <AppBackground>
        <SafeAreaView style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.text }}>{t("loading")}</Text>
        </SafeAreaView>
      </AppBackground>
    );
  }

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 80 }}>
          {/* Header */}
          <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
            <View style={[styles.headerRow, { flexDirection: rtl ? "row-reverse" : "row" }]}>
              <Pressable testID="back-btn" onPress={() => router.back()}>
                <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
                  <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
                </GlassCard>
              </Pressable>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900" }} numberOfLines={1}>{data.name}</Text>
              <View style={{ width: 40 }} />
            </View>

            <GlassCard style={{ padding: SPACING.lg, alignItems: "center", gap: 6, marginTop: SPACING.md }}>
              <LinearGradient colors={[COLORS.primary, COLORS.secondary]} style={styles.hero}>
                <Ionicons name="business" size={36} color="#FFF" />
              </LinearGradient>
              <Text style={{ color: colors.text, fontWeight: "900", fontSize: 20, textAlign: "center" }}>{data.name}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="location" size={13} color={colors.textMuted} />
                <Text style={{ color: colors.textSub, fontSize: 12 }}>{data.city} - {data.district}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Ionicons name="star" size={14} color={COLORS.star} />
                <Text style={{ color: colors.text, fontWeight: "800" }}>{data.rating}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>• {data.doctors_count} أطباء</Text>
              </View>
            </GlassCard>

            {/* Tabs */}
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6, marginTop: SPACING.md }}>
              {([
                { k: "doctors", label: "الأطباء", icon: "people" },
                { k: "services", label: "الخدمات", icon: "medkit" },
              ] as const).map((tt) => (
                <Pressable key={tt.k} testID={`tab-${tt.k}`} onPress={() => setTab(tt.k)} style={{ flex: 1 }}>
                  <View style={[styles.tab, tab === tt.k && styles.tabActive]}>
                    <Ionicons name={tt.icon as any} size={14} color={tab === tt.k ? "#0A0F1C" : colors.textSub} />
                    <Text style={{ color: tab === tt.k ? "#0A0F1C" : colors.text, fontWeight: "700", fontSize: 12 }}>{tt.label}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>

          {tab === "doctors" && (
            <View style={{ padding: SPACING.lg }}>
              {data.doctors.map((d: any) => <DoctorCard key={d.id} doctor={d} />)}
            </View>
          )}

          {tab === "services" && (
            <View style={{ padding: SPACING.lg, gap: SPACING.sm }}>
              <Text style={{ color: colors.textSub, fontSize: 12, textAlign: rtl ? "right" : "left" }}>التخصصات المتاحة في هذا المركز</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                {data.specialties.map((s: string) => (
                  <View key={s} style={styles.specChip}>
                    <Ionicons name="medical" size={12} color={COLORS.secondary} />
                    <Text style={{ color: COLORS.secondary, fontWeight: "700", fontSize: 12 }}>{s}</Text>
                  </View>
                ))}
              </View>
              <View style={{ marginTop: SPACING.md, gap: SPACING.sm }}>
                <Pressable testID="clinic-labs" onPress={() => router.push("/labs")}>
                  <GlassCard style={[styles.serviceCard, { flexDirection: rtl ? "row-reverse" : "row" }]}>
                    <View style={[styles.serviceIcon, { backgroundColor: "rgba(46,91,255,0.15)" }]}>
                      <Ionicons name="flask" size={22} color={COLORS.secondary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>تحاليل مخبرية</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }}>اطلب تحليلاتك بمواعيد ميسرة</Text>
                    </View>
                    <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={20} color={colors.textMuted} />
                  </GlassCard>
                </Pressable>
                <Pressable testID="clinic-radio" onPress={() => router.push("/radiology")}>
                  <GlassCard style={[styles.serviceCard, { flexDirection: rtl ? "row-reverse" : "row" }]}>
                    <View style={[styles.serviceIcon, { backgroundColor: "rgba(243,156,18,0.15)" }]}>
                      <Ionicons name="scan" size={22} color="#F39C12" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>الأشعة والتصوير</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }}>X-Ray, MRI, CT, Ultrasound</Text>
                    </View>
                    <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={20} color={colors.textMuted} />
                  </GlassCard>
                </Pressable>
                <Pressable testID="clinic-pharm" onPress={() => router.push("/(patient)/pharmacy")}>
                  <GlassCard style={[styles.serviceCard, { flexDirection: rtl ? "row-reverse" : "row" }]}>
                    <View style={[styles.serviceIcon, { backgroundColor: "rgba(39,174,96,0.15)" }]}>
                      <Ionicons name="medical" size={22} color="#27AE60" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>صيدلية داخلية</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }}>اطلب الأدوية والمستلزمات</Text>
                    </View>
                    <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={20} color={colors.textMuted} />
                  </GlassCard>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  headerRow: { justifyContent: "space-between", alignItems: "center" },
  hero: { width: 72, height: 72, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  tab: { paddingVertical: 10, paddingHorizontal: 8, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.5)", borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 },
  tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark },
  specChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: "rgba(46,91,255,0.12)", borderWidth: 1, borderColor: "rgba(46,91,255,0.25)" },
  serviceCard: { padding: SPACING.md, alignItems: "center", gap: SPACING.md },
  serviceIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
