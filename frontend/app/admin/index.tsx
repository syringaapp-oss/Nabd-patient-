import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, FlatList, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, SPACING, RADIUS } from "@/src/theme";

type Tab = "overview" | "doctors" | "users" | "orders" | "appointments" | "tickets" | "reviews";

export default function AdminScreen() {
  const { user, colors, rtl, signOut } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<any>({});
  const [doctors, setDoctors] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [appts, setAppts] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [pendingReviews, setPendingReviews] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    if (user.role !== "admin") {
      const t = setTimeout(() => router.replace("/auth/login"), 0);
      return () => clearTimeout(t);
    }
  }, [user]);

  const load = async () => {
    try {
      if (tab === "overview") setStats(await api.get("/admin/stats"));
      else if (tab === "doctors") setDoctors(await api.get("/admin/doctors"));
      else if (tab === "users") setUsers(await api.get("/admin/users"));
      else if (tab === "orders") setOrders(await api.get("/admin/orders"));
      else if (tab === "appointments") setAppts(await api.get("/admin/appointments"));
      else if (tab === "tickets") setTickets(await api.get("/tickets"));
      else if (tab === "reviews") setPendingReviews(await api.get("/reviews/pending"));
    } catch (e: any) {
      console.error(e);
    }
  };
  useEffect(() => { load(); }, [tab]);

  const verifyDoctor = async (id: string) => {
    await api.post(`/admin/doctors/${id}/verify`);
    Alert.alert("✓", "تم اعتماد الطبيب");
    load();
  };
  const rejectDoctor = async (id: string) => {
    await api.post(`/admin/doctors/${id}/reject`);
    load();
  };
  const approveReview = async (id: string) => { await api.post(`/reviews/${id}/approve`); load(); };
  const deleteReview = async (id: string) => { await api.del(`/reviews/${id}`); load(); };
  const toggleUser = async (id: string) => {
    await api.post(`/admin/users/${id}/toggle`, {});
    load();
  };
  const deleteUser = async (id: string) => {
    Alert.alert("تأكيد", "هل تريد حذف هذا المستخدم؟", [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف", style: "destructive", onPress: async () => {
        await api.del(`/admin/users/${id}`);
        load();
      }}
    ]);
  };
  const updateOrderStatus = async (id: string, status: string) => {
    await api.post(`/admin/orders/${id}/status`, { status });
    load();
  };

  const TABS: { key: Tab; label: string; icon: any }[] = [
    { key: "overview", label: "نظرة عامة", icon: "stats-chart" },
    { key: "doctors", label: "الأطباء", icon: "medkit" },
    { key: "users", label: "المستخدمين", icon: "people" },
    { key: "orders", label: "الطلبات", icon: "basket" },
    { key: "appointments", label: "المواعيد", icon: "calendar" },
    { key: "tickets", label: "التذاكر", icon: "mail-open" },
    { key: "reviews", label: "التقييمات", icon: "star" },
  ];

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={[styles.header, { flexDirection: rtl ? "row-reverse" : "row" }]}>
          <View>
            <Text style={{ color: colors.text, fontSize: 24, fontWeight: "900" }}>لوحة التحكم</Text>
            <Text style={{ color: colors.textSub, fontSize: 12 }}>Nabd Admin</Text>
          </View>
          <Pressable testID="admin-logout" onPress={() => { signOut(); router.replace("/auth/login"); }}>
            <GlassCard style={{ paddingHorizontal: 14, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 20 }}>
              <Ionicons name="log-out" size={16} color="#E74C3C" />
              <Text style={{ color: "#E74C3C", fontWeight: "700", fontSize: 12 }}>خروج</Text>
            </GlassCard>
          </Pressable>
        </View>

        {/* Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: 6, marginVertical: SPACING.sm }}>
          {TABS.map((tt) => (
            <Pressable key={tt.key} testID={`admin-tab-${tt.key}`} onPress={() => setTab(tt.key)}>
              <View style={[styles.tabPill, tab === tt.key && { backgroundColor: COLORS.secondary }]}>
                <Ionicons name={tt.icon} size={14} color={tab === tt.key ? "#FFF" : colors.text} />
                <Text style={{ color: tab === tt.key ? "#FFF" : colors.text, fontWeight: "700", fontSize: 12 }}>{tt.label}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}>
          {tab === "overview" && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACING.md }}>
              <StatCard label="مرضى" value={stats.total_patients} icon="people" color={COLORS.secondary} />
              <StatCard label="زوار" value={stats.total_guests} icon="walk" color="#9B59B6" />
              <StatCard label="أطباء" value={stats.total_doctors} icon="medkit" color={COLORS.primaryDark} />
              <StatCard label="أطباء معلقين" value={stats.pending_doctors} icon="hourglass" color="#F39C12" />
              <StatCard label="صيدليات" value={stats.total_pharmacies} icon="storefront" color="#3498DB" />
              <StatCard label="مواعيد" value={stats.total_appointments} icon="calendar" color="#1ABC9C" />
              <StatCard label="طلبات" value={stats.total_orders} icon="basket" color="#E67E22" />
              <StatCard label="الأرباح" value={`${stats.total_revenue || 0} ر.س`} icon="cash" color="#27AE60" />
              <StatCard label="تذاكر مفتوحة" value={stats.open_tickets} icon="mail" color="#E74C3C" />
              <StatCard label="تقييمات معلقة" value={stats.pending_reviews} icon="star" color="#F1C40F" />
            </View>
          )}

          {tab === "doctors" && (
            <View style={{ gap: SPACING.sm }}>
              {doctors.map((d) => (
                <GlassCard key={d.id} style={{ padding: SPACING.md }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center" }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "800" }}>{d.title} {d.full_name_ar}</Text>
                      <Text style={{ color: colors.textSub, fontSize: 11 }}>{d.specialty} • {d.city}</Text>
                      <Text style={{ color: d.status === "pending_approval" ? "#F39C12" : "#27AE60", fontSize: 10, fontWeight: "700", marginTop: 4 }}>
                        {d.status === "pending_approval" ? "⏳ بانتظار الاعتماد" : "✓ نشط"}
                      </Text>
                    </View>
                    {d.status === "pending_approval" && (
                      <View style={{ flexDirection: "row", gap: 6 }}>
                        <Pressable testID={`verify-${d.id}`} onPress={() => verifyDoctor(d.id)}>
                          <View style={{ padding: 8, backgroundColor: COLORS.primary, borderRadius: 12 }}>
                            <Ionicons name="checkmark" size={16} color="#0A0F1C" />
                          </View>
                        </Pressable>
                        <Pressable testID={`reject-${d.id}`} onPress={() => rejectDoctor(d.id)}>
                          <View style={{ padding: 8, backgroundColor: "#E74C3C", borderRadius: 12 }}>
                            <Ionicons name="close" size={16} color="#FFF" />
                          </View>
                        </Pressable>
                      </View>
                    )}
                  </View>
                </GlassCard>
              ))}
            </View>
          )}

          {tab === "users" && (
            <View style={{ gap: 6 }}>
              {users.map((u) => (
                <GlassCard key={u.id} style={{ padding: SPACING.md }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "700" }}>{u.full_name}</Text>
                      <Text style={{ color: colors.textSub, fontSize: 11 }}>{u.phone}</Text>
                      <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
                        <Text style={{ color: COLORS.secondary, fontWeight: "800", fontSize: 10, backgroundColor: "rgba(46,91,255,0.12)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>{u.role}</Text>
                        <Text style={{ color: u.active === false ? "#E74C3C" : "#27AE60", fontWeight: "800", fontSize: 10, backgroundColor: u.active === false ? "rgba(231,76,60,0.12)" : "rgba(39,174,96,0.12)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                          {u.active === false ? "معطل" : "نشط"}
                        </Text>
                      </View>
                    </View>
                    {u.role !== "admin" ? (
                      <View style={{ flexDirection: "row", gap: 6 }}>
                        <Pressable testID={`toggle-${u.id}`} onPress={() => toggleUser(u.id)}>
                          <View style={{ padding: 8, backgroundColor: u.active === false ? COLORS.primary : "#F39C12", borderRadius: 12 }}>
                            <Ionicons name={u.active === false ? "play" : "pause"} size={14} color={u.active === false ? "#0A0F1C" : "#FFF"} />
                          </View>
                        </Pressable>
                        <Pressable testID={`del-user-${u.id}`} onPress={() => deleteUser(u.id)}>
                          <View style={{ padding: 8, backgroundColor: "#E74C3C", borderRadius: 12 }}>
                            <Ionicons name="trash" size={14} color="#FFF" />
                          </View>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                </GlassCard>
              ))}
            </View>
          )}

          {tab === "orders" && (
            <View style={{ gap: 6 }}>
              {orders.map((o) => (
                <GlassCard key={o.id} style={{ padding: SPACING.md }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                    <Text style={{ color: colors.text, fontWeight: "700" }}>#{o.id.substring(0, 8)}</Text>
                    <Text style={{ color: COLORS.primaryDark, fontWeight: "800" }}>{o.total} ر.س</Text>
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 4 }}>{o.items?.length || 0} عناصر • {o.user_phone}</Text>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                    {(["pending", "confirmed", "delivered", "cancelled"] as const).map((s) => (
                      <Pressable key={s} testID={`order-status-${o.id}-${s}`} onPress={() => updateOrderStatus(o.id, s)}>
                        <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: o.status === s ? COLORS.secondary : "rgba(46,91,255,0.12)" }}>
                          <Text style={{ color: o.status === s ? "#FFF" : COLORS.secondary, fontSize: 10, fontWeight: "700" }}>{s}</Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                </GlassCard>
              ))}
            </View>
          )}

          {tab === "appointments" && (
            <View style={{ gap: 6 }}>
              {appts.map((a) => (
                <GlassCard key={a.id} style={{ padding: SPACING.md }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                    <Text style={{ color: colors.text, fontWeight: "700" }}>{a.doctor_name}</Text>
                    <Text style={{ color: COLORS.secondary, fontSize: 11 }}>{a.status}</Text>
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>{a.date} {a.time} • {a.mode} • {a.price} ر.س</Text>
                </GlassCard>
              ))}
            </View>
          )}

          {tab === "tickets" && (
            <View style={{ gap: 6 }}>
              {tickets.map((t) => (
                <GlassCard key={t.id} style={{ padding: SPACING.md, borderColor: t.priority === "high" ? "#E74C3C" : "rgba(170,240,209,0.5)", borderWidth: 1 }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                    <Text style={{ color: colors.text, fontWeight: "800" }}>{t.name}</Text>
                    <Text style={{ color: t.priority === "high" ? "#E74C3C" : t.priority === "medium" ? "#F39C12" : COLORS.secondary, fontSize: 10, fontWeight: "800" }}>{t.priority}</Text>
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>{t.phone} • {t.category}</Text>
                  <Text style={{ color: colors.text, fontSize: 12, marginTop: 4 }}>{t.message}</Text>
                </GlassCard>
              ))}
            </View>
          )}

          {tab === "reviews" && (
            <View style={{ gap: 6 }}>
              {pendingReviews.map((r) => (
                <GlassCard key={r.id} style={{ padding: SPACING.md }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "800" }}>{r.user_name} ({r.rating}★)</Text>
                      <Text style={{ color: colors.textSub, fontSize: 12, marginTop: 4 }}>{r.comment}</Text>
                    </View>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      <Pressable testID={`approve-rev-${r.id}`} onPress={() => approveReview(r.id)}>
                        <View style={{ padding: 6, backgroundColor: COLORS.primary, borderRadius: 10 }}>
                          <Ionicons name="checkmark" size={14} color="#0A0F1C" />
                        </View>
                      </Pressable>
                      <Pressable testID={`delete-rev-${r.id}`} onPress={() => deleteReview(r.id)}>
                        <View style={{ padding: 6, backgroundColor: "#E74C3C", borderRadius: 10 }}>
                          <Ionicons name="trash" size={14} color="#FFF" />
                        </View>
                      </Pressable>
                    </View>
                  </View>
                </GlassCard>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function StatCard({ label, value, icon, color }: any) {
  const { colors } = useApp();
  return (
    <GlassCard style={{ padding: SPACING.md, flex: 1, minWidth: 150, gap: 6 }}>
      <LinearGradient colors={[color, COLORS.secondary]} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={18} color="#FFF" />
      </LinearGradient>
      <Text style={{ color: colors.textSub, fontSize: 11 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>{value || 0}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, justifyContent: "space-between", alignItems: "center" },
  tabPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(255,255,255,0.6)", borderWidth: 1, borderColor: "rgba(170,240,209,0.4)" },
});
