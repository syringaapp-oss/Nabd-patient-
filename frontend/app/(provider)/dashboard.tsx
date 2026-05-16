import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function ProviderDashboard() {
  const { user, colors, rtl } = useApp();
  const router = useRouter();
  const [appts, setAppts] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const a = await api.get("/appointments/mine");
      setAppts(a);
    } catch {}
  }, []);

  useEffect(() => {
    if (!user || (user.role !== "doctor" && user.role !== "admin")) {
      router.replace("/auth/login");
      return;
    }
    load();
  }, [user]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const todayAppts = appts.filter((a) => {
    const today = new Date().toISOString().split("T")[0];
    return a.date === today;
  });
  const upcoming = appts.filter((a) => a.status === "scheduled");
  const completed = appts.filter((a) => a.status === "completed");
  const revenue = completed.reduce((s, a) => s + (a.price || 0), 0);

  const completeAppt = async (id: string) => {
    try {
      await api.post(`/appointments/${id}/complete`);
      load();
    } catch {}
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.secondary} />}
        >
          {/* Header */}
          <View style={[styles.header, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <View>
              <Text style={{ color: colors.textSub, fontSize: 13 }}>مرحباً الدكتور 👋</Text>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{user?.full_name || ""}</Text>
            </View>
            <Pressable testID="prov-notif" onPress={() => {}}>
              <GlassCard style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 }}>
                <Ionicons name="notifications" size={20} color={colors.text} />
              </GlassCard>
            </Pressable>
          </View>

          {/* Stats grid */}
          <View style={[styles.statsRow, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <StatCard icon="calendar" label="اليوم" value={todayAppts.length} color={COLORS.secondary} />
            <StatCard icon="time" label="قادمة" value={upcoming.length} color={"#F39C12"} />
          </View>
          <View style={[styles.statsRow, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <StatCard icon="checkmark-circle" label="مكتملة" value={completed.length} color={"#27AE60"} />
            <StatCard icon="cash" label="إجمالي الأرباح" value={`${revenue} ر.س`} color={COLORS.primaryDark} />
          </View>

          {/* Today's appointments */}
          <Text style={[styles.section, { color: colors.text, textAlign: rtl ? "right" : "left" }]}>مواعيد اليوم</Text>
          <View style={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm }}>
            {todayAppts.length === 0 ? (
              <GlassCard style={{ padding: SPACING.lg, alignItems: "center", gap: 8 }}>
                <Ionicons name="sunny" size={32} color={"#F39C12"} />
                <Text style={{ color: colors.textSub, fontSize: 13 }}>لا توجد مواعيد اليوم</Text>
              </GlassCard>
            ) : todayAppts.map((a) => (
              <Pressable key={a.id} testID={`prov-appt-${a.id}`} onPress={() => router.push(`/chat/${a.id}`)}>
                <GlassCard style={{ padding: SPACING.md, gap: 6 }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center" }}>
                    <View>
                      <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>{a.patient_name || "مريض"}</Text>
                      <Text style={{ color: colors.textSub, fontSize: 11 }}>{a.patient_phone}</Text>
                    </View>
                    <View style={{ alignItems: "center" }}>
                      <Text style={{ color: COLORS.secondary, fontWeight: "800", fontSize: 14 }}>{a.time}</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 10 }}>{a.mode === "clinic" ? "🏥 عيادة" : a.mode === "online" ? "💻 أونلاين" : "🏠 منزلي"}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6, marginTop: 6 }}>
                    <Pressable testID={`prov-chat-${a.id}`} onPress={() => router.push(`/chat/${a.id}`)} style={{ flex: 1 }}>
                      <View style={[styles.action, { backgroundColor: "rgba(46,91,255,0.15)" }]}>
                        <Ionicons name="chatbubble" size={14} color={COLORS.secondary} />
                        <Text style={{ color: COLORS.secondary, fontSize: 11, fontWeight: "800" }}>محادثة</Text>
                      </View>
                    </Pressable>
                    <Pressable testID={`prov-complete-${a.id}`} onPress={() => completeAppt(a.id)} style={{ flex: 1 }}>
                      <View style={[styles.action, { backgroundColor: COLORS.primary }]}>
                        <Ionicons name="checkmark-circle" size={14} color={"#0A0F1C"} />
                        <Text style={{ color: "#0A0F1C", fontSize: 11, fontWeight: "800" }}>إنهاء</Text>
                      </View>
                    </Pressable>
                  </View>
                </GlassCard>
              </Pressable>
            ))}
          </View>

          {/* Upcoming */}
          <Text style={[styles.section, { color: colors.text, textAlign: rtl ? "right" : "left", marginTop: SPACING.lg }]}>المواعيد القادمة</Text>
          <View style={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm }}>
            {upcoming.slice(0, 5).map((a) => (
              <GlassCard key={a.id} style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                <View>
                  <Text style={{ color: colors.text, fontWeight: "700" }}>{a.patient_name || "مريض"}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>{a.date} • {a.time}</Text>
                </View>
                <Text style={{ color: COLORS.primaryDark, fontWeight: "800" }}>{a.price} ر.س</Text>
              </GlassCard>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function StatCard({ icon, label, value, color }: any) {
  const { colors } = useApp();
  return (
    <GlassCard style={{ flex: 1, padding: SPACING.md, gap: 6, minHeight: 90 }}>
      <LinearGradient colors={[color, COLORS.secondary]} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={18} color="#FFF" />
      </LinearGradient>
      <Text style={{ color: colors.textSub, fontSize: 11 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900" }}>{value}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.md },
  statsRow: { paddingHorizontal: SPACING.lg, gap: SPACING.sm, marginTop: SPACING.sm },
  section: { fontSize: 17, fontWeight: "800", paddingHorizontal: SPACING.lg, marginTop: SPACING.lg, marginBottom: SPACING.sm },
  action: { paddingVertical: 8, alignItems: "center", borderRadius: 14, flexDirection: "row", justifyContent: "center", gap: 4 },
});
