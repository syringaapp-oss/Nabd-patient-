import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, SPACING } from "@/src/theme";

export default function ProviderAppts() {
  const { colors, rtl } = useApp();
  const router = useRouter();
  const [appts, setAppts] = useState<any[]>([]);
  const [filter, setFilter] = useState<"all" | "scheduled" | "completed">("all");

  const load = () => api.get("/appointments/mine").then(setAppts).catch(() => {});
  useEffect(() => { load(); }, []);

  const filtered = appts.filter((a) => filter === "all" || a.status === filter);

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>كل المواعيد</Text>
          <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6, marginTop: SPACING.md }}>
            {(["all", "scheduled", "completed"] as const).map((f) => (
              <Pressable key={f} onPress={() => setFilter(f)}>
                <View style={[styles.chip, filter === f && styles.chipActive]}>
                  <Text style={{ color: filter === f ? "#0A0F1C" : colors.text, fontWeight: "700", fontSize: 12 }}>
                    {f === "all" ? "الكل" : f === "scheduled" ? "مجدولة" : "مكتملة"}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100, gap: SPACING.sm }}>
          {filtered.length === 0 ? (
            <View style={{ alignItems: "center", padding: 40 }}>
              <Ionicons name="calendar-outline" size={48} color={colors.textMuted} />
              <Text style={{ color: colors.textSub, marginTop: 12 }}>لا توجد مواعيد</Text>
            </View>
          ) : filtered.map((a) => (
            <Pressable key={a.id} onPress={() => router.push(`/chat/${a.id}`)}>
              <GlassCard style={{ padding: SPACING.md }}>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                  <Text style={{ color: COLORS.secondary, fontWeight: "800" }}>{a.patient_name || "مريض"}</Text>
                  <Text style={{ color: COLORS.primaryDark, fontWeight: "800" }}>{a.price} ر.س</Text>
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 4 }}>{a.date} • {a.time} • {a.mode}</Text>
                <Text style={{ color: a.status === "completed" ? "#27AE60" : COLORS.secondary, fontSize: 11, marginTop: 4, fontWeight: "700" }}>{a.status}</Text>
              </GlassCard>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.5)", borderWidth: 1, borderColor: "rgba(170,240,209,0.5)" },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark },
});
