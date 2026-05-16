import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, SPACING } from "@/src/theme";

export default function AppointmentsScreen() {
  const { t, colors, rtl } = useApp();
  const router = useRouter();
  const [appts, setAppts] = useState<any[]>([]);
  useEffect(() => { api.get("/appointments/mine").then(setAppts).catch(() => {}); }, []);
  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
          <Pressable testID="back-btn" onPress={() => router.back()}>
            <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
              <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
            </GlassCard>
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>مواعيدي</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {appts.length === 0 ? (
            <View style={{ alignItems: "center", padding: 40 }}>
              <Ionicons name="calendar-outline" size={48} color={colors.textMuted} />
              <Text style={{ color: colors.textSub, marginTop: 12 }}>لا توجد مواعيد</Text>
            </View>
          ) : appts.map((a) => (
            <Pressable key={a.id} testID={`appt-${a.id}`} onPress={() => router.push(`/chat/${a.id}`)}>
              <GlassCard style={{ padding: SPACING.md }}>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                  <Text style={{ color: COLORS.secondary, fontWeight: "800", fontSize: 14 }}>{a.doctor_name}</Text>
                  <Text style={{ color: COLORS.primaryDark, fontWeight: "800" }}>{a.price} ر.س</Text>
                </View>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.md, marginTop: 6 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>📅 {a.date}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>🕐 {a.time}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>{a.mode === "clinic" ? "🏥 العيادة" : a.mode === "online" ? "💻 أونلاين" : "🏠 منزلي"}</Text>
                </View>
                <Text style={{ color: a.status === "scheduled" ? COLORS.secondary : COLORS.primaryDark, fontSize: 11, marginTop: 4, fontWeight: "700" }}>{a.status}</Text>
              </GlassCard>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}
