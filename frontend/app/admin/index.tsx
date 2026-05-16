import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Alert, Modal, RefreshControl, Image } from "react-native";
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

type Tab = "overview" | "doctors" | "users" | "products" | "orders" | "appointments" | "tickets" | "reviews" | "settings";

const TABS: { k: Tab; label: string; icon: any }[] = [
  { k: "overview", label: "نظرة عامة", icon: "grid" },
  { k: "doctors", label: "الأطباء", icon: "medkit" },
  { k: "users", label: "المستخدمون", icon: "people" },
  { k: "products", label: "المنتجات", icon: "cube" },
  { k: "orders", label: "الطلبات", icon: "basket" },
  { k: "appointments", label: "المواعيد", icon: "calendar" },
  { k: "tickets", label: "الدعم", icon: "headset" },
  { k: "reviews", label: "التقييمات", icon: "star" },
  { k: "settings", label: "الإعدادات", icon: "settings" },
];

const ORDER_STATUSES = ["pending", "confirmed", "preparing", "out_for_delivery", "delivered", "cancelled"];
const APPT_STATUSES = ["scheduled", "in_progress", "completed", "cancelled", "no_show"];

export default function AdminDashboard() {
  const { user, colors, rtl, signOut } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<any>({});
  const [doctors, setDoctors] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [appts, setAppts] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({});
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<{ kind: string; data: any } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (user.role !== "admin") {
      const t = setTimeout(() => router.replace("/auth/login"), 0);
      return () => clearTimeout(t);
    }
  }, [user]);

  const load = useCallback(async () => {
    if (!user || user.role !== "admin") return;
    try {
      const [s, d, u, p, o, a, t, r, st] = await Promise.all([
        api.get("/admin/stats").catch(() => ({})),
        api.get("/admin/doctors").catch(() => []),
        api.get("/admin/users").catch(() => []),
        api.get("/admin/products").catch(() => []),
        api.get("/admin/orders").catch(() => []),
        api.get("/admin/appointments").catch(() => []),
        api.get("/tickets").catch(() => []),
        api.get("/reviews/pending").catch(() => []),
        api.get("/admin/settings").catch(() => ({})),
      ]);
      setStats(s); setDoctors(d); setUsers(u); setProducts(p); setOrders(o); setAppts(a); setTickets(t); setReviews(r); setSettings(st);
    } catch {}
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
    setSearch("");
  };

  // Actions
  const verifyDoctor = async (id: string) => { await api.post(`/admin/doctors/${id}/verify`); load(); setDetail(null); };
  const rejectDoctor = async (id: string) => { await api.post(`/admin/doctors/${id}/reject`); load(); setDetail(null); };
  const toggleUser = async (id: string) => { await api.post(`/admin/users/${id}/toggle`, {}); load(); };
  const deleteUser = async (id: string) => {
    Alert.alert("تأكيد", "هل تريد حذف هذا المستخدم؟", [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف", style: "destructive", onPress: async () => { await api.del(`/admin/users/${id}`); load(); setDetail(null); } }
    ]);
  };
  const updateOrderStatus = async (id: string, status: string) => { await api.post(`/admin/orders/${id}/status`, { status }); load(); };
  const approveReview = async (id: string) => { await api.post(`/reviews/${id}/approve`); load(); };
  const deleteReview = async (id: string) => { await api.del(`/reviews/${id}`); load(); };

  // Product CRUD
  const createProduct = async () => {
    setDetail({ kind: "product-create", data: { name_ar: "", name_en: "", category: "medications", active_ingredient: "", price: 0, in_stock: true, manufacturer: "" } });
  };
  const saveProduct = async (data: any) => {
    if (data.id) {
      await api.patch(`/admin/products/${data.id}`, data);
    } else {
      await api.post("/admin/products", data);
    }
    load();
    setDetail(null);
  };
  const deleteProduct = async (id: string) => {
    Alert.alert("تأكيد", "حذف هذا المنتج؟", [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف", style: "destructive", onPress: async () => { await api.del(`/admin/products/${id}`); load(); setDetail(null); } }
    ]);
  };

  const saveSettings = async () => {
    await api.post("/admin/settings", settings);
    Alert.alert("✓", "تم حفظ الإعدادات");
  };

  // Search filters
  const fDoctors = doctors.filter((d) => !search || (d.full_name_ar || "").includes(search) || (d.phone || "").includes(search) || (d.specialty || "").includes(search));
  const fUsers = users.filter((u) => !search || (u.full_name || "").includes(search) || (u.phone || "").includes(search));
  const fProducts = products.filter((p) => !search || (p.name_ar || "").includes(search) || (p.active_ingredient || "").includes(search));
  const fOrders = orders.filter((o) => !search || (o.id || "").includes(search) || (o.user_phone || "").includes(search) || (o.status || "").includes(search));

  if (!user || user.role !== "admin") return null;

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <View style={[styles.header, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <View>
              <Text style={{ color: colors.textSub, fontSize: 12 }}>لوحة التحكم</Text>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>الإدارة 🛡️</Text>
            </View>
            <Pressable testID="admin-logout" onPress={async () => { await signOut(); router.replace("/auth/login"); }}>
              <GlassCard style={{ paddingHorizontal: 12, paddingVertical: 8, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 6, borderRadius: 18 }}>
                <Ionicons name="log-out" size={16} color="#E74C3C" />
                <Text style={{ color: "#E74C3C", fontWeight: "700", fontSize: 12 }}>خروج</Text>
              </GlassCard>
            </Pressable>
          </View>

          {/* Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: SPACING.sm }}>
            {TABS.map((tt) => (
              <Pressable key={tt.k} testID={`admin-tab-${tt.k}`} onPress={() => { setTab(tt.k); setSearch(""); }}>
                <View style={[styles.tab, tab === tt.k && styles.tabActive]}>
                  <Ionicons name={tt.icon} size={14} color={tab === tt.k ? "#0A0F1C" : colors.textSub} />
                  <Text style={{ color: tab === tt.k ? "#0A0F1C" : colors.text, fontWeight: "700", fontSize: 12 }}>{tt.label}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>

          {/* Search */}
          {["doctors", "users", "products", "orders"].includes(tab) ? (
            <GlassCard style={[styles.searchBar, { flexDirection: rtl ? "row-reverse" : "row" }]}>
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                testID="admin-search"
                placeholder={`ابحث في ${TABS.find((x) => x.k === tab)?.label}...`}
                placeholderTextColor={colors.textMuted}
                value={search}
                onChangeText={setSearch}
                style={{ flex: 1, color: colors.text, fontSize: 13, textAlign: rtl ? "right" : "left", outlineStyle: "none" as any }}
              />
              {tab === "products" ? (
                <Pressable testID="admin-add-product" onPress={createProduct}>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="add" size={20} color="#0A0F1C" />
                  </View>
                </Pressable>
              ) : null}
            </GlassCard>
          ) : null}
        </View>

        <ScrollView
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 80 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.secondary} />}
        >
          {/* ============================ OVERVIEW ============================ */}
          {tab === "overview" && (
            <View style={{ gap: SPACING.sm }}>
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
                <StatCard icon="people" label="مستخدمون" value={stats.users || 0} color={COLORS.secondary} onPress={() => setTab("users")} />
                <StatCard icon="medkit" label="أطباء" value={stats.doctors || 0} color="#27AE60" onPress={() => setTab("doctors")} />
              </View>
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
                <StatCard icon="basket" label="طلبات" value={stats.orders || 0} color="#F39C12" onPress={() => setTab("orders")} />
                <StatCard icon="calendar" label="مواعيد" value={stats.appointments || 0} color="#9B59B6" onPress={() => setTab("appointments")} />
              </View>
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
                <StatCard icon="cash" label="إجمالي الإيرادات" value={`${stats.revenue || 0} ر.س`} color={COLORS.primaryDark} small />
                <StatCard icon="trending-up" label="عمولة" value={`${((stats.revenue || 0) * (settings.commission_doctor || 15) / 100).toFixed(0)} ر.س`} color="#E91E63" small />
              </View>

              {/* Pending alerts */}
              {(stats.pending_doctors || 0) > 0 ? (
                <Pressable onPress={() => setTab("doctors")}>
                  <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 8, borderColor: "#F39C12", borderWidth: 1 }}>
                    <Ionicons name="warning" size={20} color="#F39C12" />
                    <Text style={{ flex: 1, color: colors.text, fontWeight: "700" }}>{stats.pending_doctors} طبيب بانتظار الاعتماد</Text>
                    <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={18} color="#F39C12" />
                  </GlassCard>
                </Pressable>
              ) : null}
              {tickets.filter((tk) => tk.status === "open").length > 0 ? (
                <Pressable onPress={() => setTab("tickets")}>
                  <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 8, borderColor: "#E74C3C", borderWidth: 1 }}>
                    <Ionicons name="alert-circle" size={20} color="#E74C3C" />
                    <Text style={{ flex: 1, color: colors.text, fontWeight: "700" }}>{tickets.filter((tk) => tk.status === "open").length} تذكرة دعم مفتوحة</Text>
                    <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={18} color="#E74C3C" />
                  </GlassCard>
                </Pressable>
              ) : null}
            </View>
          )}

          {/* ============================ DOCTORS ============================ */}
          {tab === "doctors" && (
            <View style={{ gap: 8 }}>
              {fDoctors.map((d) => (
                <Pressable key={d.id} testID={`adm-doctor-${d.id}`} onPress={() => setDetail({ kind: "doctor", data: d })}>
                  <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
                    {d.avatar ? <Image source={{ uri: d.avatar }} style={{ width: 50, height: 50, borderRadius: 12 }} /> : (
                      <View style={{ width: 50, height: 50, borderRadius: 12, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}><Ionicons name="medkit" size={24} color="#0A0F1C" /></View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "800" }}>{d.title} {d.full_name_ar}</Text>
                      <Text style={{ color: colors.textSub, fontSize: 11 }}>{d.specialty} • {d.city}</Text>
                      <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
                        <StatusPill status={d.status || "pending"} />
                        {d.license_verified ? <View style={styles.badge}><Ionicons name="checkmark" size={9} color="#FFF" /><Text style={{ color: "#FFF", fontSize: 9, fontWeight: "800" }}>موثق</Text></View> : null}
                      </View>
                    </View>
                    <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={18} color={colors.textMuted} />
                  </GlassCard>
                </Pressable>
              ))}
              {fDoctors.length === 0 && <Empty text="لا توجد نتائج" />}
            </View>
          )}

          {/* ============================ USERS ============================ */}
          {tab === "users" && (
            <View style={{ gap: 8 }}>
              {fUsers.map((u) => (
                <Pressable key={u.id} testID={`adm-user-${u.id}`} onPress={() => setDetail({ kind: "user", data: u })}>
                  <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
                    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name="person" size={20} color="#0A0F1C" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "800" }}>{u.full_name}</Text>
                      <Text style={{ color: colors.textSub, fontSize: 11 }}>{u.phone}</Text>
                      <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
                        <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: "rgba(46,91,255,0.12)" }}>
                          <Text style={{ color: COLORS.secondary, fontWeight: "800", fontSize: 10 }}>{u.role}</Text>
                        </View>
                        <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: u.active === false ? "rgba(231,76,60,0.12)" : "rgba(39,174,96,0.12)" }}>
                          <Text style={{ color: u.active === false ? "#E74C3C" : "#27AE60", fontWeight: "800", fontSize: 10 }}>{u.active === false ? "معطل" : "نشط"}</Text>
                        </View>
                      </View>
                    </View>
                    <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={18} color={colors.textMuted} />
                  </GlassCard>
                </Pressable>
              ))}
              {fUsers.length === 0 && <Empty text="لا يوجد مستخدمون" />}
            </View>
          )}

          {/* ============================ PRODUCTS ============================ */}
          {tab === "products" && (
            <View style={{ gap: 8 }}>
              {fProducts.map((p) => (
                <Pressable key={p.id} testID={`adm-product-${p.id}`} onPress={() => setDetail({ kind: "product", data: p })}>
                  <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
                    {p.image ? <Image source={{ uri: p.image }} style={{ width: 44, height: 44, borderRadius: 10 }} /> : (
                      <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}><Ionicons name="medical" size={20} color="#0A0F1C" /></View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "800" }} numberOfLines={1}>{p.name_ar}</Text>
                      <Text style={{ color: COLORS.secondary, fontSize: 11 }} numberOfLines={1}>🧪 {p.active_ingredient || "-"}</Text>
                      <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
                        <Text style={{ color: COLORS.primaryDark, fontWeight: "800", fontSize: 12 }}>{p.price} ر.س</Text>
                        {p.in_stock === false ? <Text style={{ color: "#F39C12", fontSize: 10, fontWeight: "700" }}>⚠ نفذ</Text> : <Text style={{ color: "#27AE60", fontSize: 10, fontWeight: "700" }}>✓ متوفر</Text>}
                      </View>
                    </View>
                    <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={18} color={colors.textMuted} />
                  </GlassCard>
                </Pressable>
              ))}
              {fProducts.length === 0 && <Empty text="لا توجد منتجات" />}
            </View>
          )}

          {/* ============================ ORDERS ============================ */}
          {tab === "orders" && (
            <View style={{ gap: 8 }}>
              {fOrders.map((o) => (
                <Pressable key={o.id} testID={`adm-order-${o.id}`} onPress={() => setDetail({ kind: "order", data: o })}>
                  <GlassCard style={{ padding: SPACING.md, gap: 6 }}>
                    <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ color: colors.text, fontWeight: "800" }}>#{o.id.substring(0, 8)}</Text>
                      <Text style={{ color: COLORS.primaryDark, fontWeight: "800" }}>{o.total} ر.س</Text>
                    </View>
                    <Text style={{ color: colors.textMuted, fontSize: 11 }}>{o.items?.length || 0} عناصر • {o.user_phone}</Text>
                    <StatusPill status={o.status || "pending"} />
                  </GlassCard>
                </Pressable>
              ))}
              {fOrders.length === 0 && <Empty text="لا توجد طلبات" />}
            </View>
          )}

          {/* ============================ APPOINTMENTS ============================ */}
          {tab === "appointments" && (
            <View style={{ gap: 8 }}>
              {appts.map((a) => (
                <Pressable key={a.id} onPress={() => setDetail({ kind: "appointment", data: a })}>
                  <GlassCard style={{ padding: SPACING.md, gap: 6 }}>
                    <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                      <Text style={{ color: colors.text, fontWeight: "800" }}>{a.patient_name || "مريض"}</Text>
                      <Text style={{ color: COLORS.primaryDark, fontWeight: "800" }}>{a.price} ر.س</Text>
                    </View>
                    <Text style={{ color: colors.textMuted, fontSize: 11 }}>{a.date} • {a.time} • {a.mode}</Text>
                    <StatusPill status={a.status || "scheduled"} />
                  </GlassCard>
                </Pressable>
              ))}
              {appts.length === 0 && <Empty text="لا توجد مواعيد" />}
            </View>
          )}

          {/* ============================ TICKETS ============================ */}
          {tab === "tickets" && (
            <View style={{ gap: 8 }}>
              {tickets.map((t) => (
                <GlassCard key={t.id} style={{ padding: SPACING.md, gap: 6 }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                    <Text style={{ color: colors.text, fontWeight: "800" }}>{t.subject}</Text>
                    <StatusPill status={t.status} />
                  </View>
                  <Text style={{ color: colors.textSub, fontSize: 12 }}>{t.message}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>{t.user_phone}</Text>
                </GlassCard>
              ))}
              {tickets.length === 0 && <Empty text="لا توجد تذاكر" />}
            </View>
          )}

          {/* ============================ REVIEWS ============================ */}
          {tab === "reviews" && (
            <View style={{ gap: 8 }}>
              {reviews.map((r) => (
                <GlassCard key={r.id} style={{ padding: SPACING.md, gap: 6 }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={{ color: colors.text, fontWeight: "800" }}>{r.user_name || "مستخدم"}</Text>
                    <View style={{ flexDirection: "row" }}>
                      {[1, 2, 3, 4, 5].map((i) => <Ionicons key={i} name="star" size={12} color={i <= r.rating ? COLORS.star : "rgba(0,0,0,0.15)"} />)}
                    </View>
                  </View>
                  <Text style={{ color: colors.textSub, fontSize: 12 }}>{r.comment}</Text>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6 }}>
                    <Pressable testID={`approve-${r.id}`} onPress={() => approveReview(r.id)} style={{ flex: 1 }}>
                      <View style={[styles.actBtn, { backgroundColor: COLORS.primary }]}>
                        <Ionicons name="checkmark" size={14} color="#0A0F1C" />
                        <Text style={{ color: "#0A0F1C", fontWeight: "800", fontSize: 11 }}>اعتماد</Text>
                      </View>
                    </Pressable>
                    <Pressable testID={`del-rev-${r.id}`} onPress={() => deleteReview(r.id)} style={{ flex: 1 }}>
                      <View style={[styles.actBtn, { backgroundColor: "#E74C3C" }]}>
                        <Ionicons name="trash" size={14} color="#FFF" />
                        <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 11 }}>حذف</Text>
                      </View>
                    </Pressable>
                  </View>
                </GlassCard>
              ))}
              {reviews.length === 0 && <Empty text="لا توجد تقييمات معلقة" />}
            </View>
          )}

          {/* ============================ SETTINGS ============================ */}
          {tab === "settings" && (
            <GlassCard style={{ padding: SPACING.lg, gap: SPACING.md }}>
              <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16, textAlign: rtl ? "right" : "left" }}>💰 العمولات</Text>
              <NumField label="عمولة الأطباء (%)" value={settings.commission_doctor} onChange={(v) => setSettings({ ...settings, commission_doctor: v })} testID="set-comm-doc" />
              <NumField label="عمولة الصيدليات (%)" value={settings.commission_pharmacy} onChange={(v) => setSettings({ ...settings, commission_pharmacy: v })} testID="set-comm-ph" />
              <NumField label="عمولة المختبرات (%)" value={settings.commission_lab} onChange={(v) => setSettings({ ...settings, commission_lab: v })} testID="set-comm-lab" />

              <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16, marginTop: 8, textAlign: rtl ? "right" : "left" }}>🚚 التوصيل</Text>
              <NumField label="رسوم التوصيل (ر.س)" value={settings.delivery_fee} onChange={(v) => setSettings({ ...settings, delivery_fee: v })} testID="set-fee" />
              <NumField label="نطاق التوصيل (كم)" value={settings.delivery_radius_km} onChange={(v) => setSettings({ ...settings, delivery_radius_km: v })} testID="set-radius" />

              <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16, marginTop: 8, textAlign: rtl ? "right" : "left" }}>💬 المحادثة</Text>
              <NumField label="إغلاق المحادثة بعد (دقيقة)" value={settings.chat_auto_close_minutes} onChange={(v) => setSettings({ ...settings, chat_auto_close_minutes: v })} testID="set-chat-mins" />

              <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16, marginTop: 8, textAlign: rtl ? "right" : "left" }}>📞 الدعم</Text>
              <TextField label="هاتف الدعم" value={settings.support_phone || ""} onChange={(v) => setSettings({ ...settings, support_phone: v })} testID="set-supp-phone" />
              <TextField label="بريد الدعم" value={settings.support_email || ""} onChange={(v) => setSettings({ ...settings, support_email: v })} testID="set-supp-email" />

              <Button testID="set-save" title="حفظ الإعدادات" onPress={saveSettings} fullWidth icon={<Ionicons name="save" size={16} color="#0A0F1C" />} />
            </GlassCard>
          )}
        </ScrollView>

        {/* DETAIL MODAL */}
        <Modal visible={!!detail} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
          <Pressable style={styles.modalBg} onPress={() => setDetail(null)}>
            <Pressable onPress={() => {}}>
              <View style={[styles.modal, { backgroundColor: colors.bg }]}>
                <View style={styles.modalHandle} />
                <ScrollView style={{ maxHeight: 600 }}>
                  {detail?.kind === "doctor" && <DoctorDetail d={detail.data} onVerify={() => verifyDoctor(detail.data.id)} onReject={() => rejectDoctor(detail.data.id)} onClose={() => setDetail(null)} />}
                  {detail?.kind === "user" && <UserDetail u={detail.data} onToggle={() => toggleUser(detail.data.id)} onDelete={() => deleteUser(detail.data.id)} />}
                  {detail?.kind === "order" && <OrderDetail o={detail.data} onUpdate={(s: string) => updateOrderStatus(detail.data.id, s)} />}
                  {detail?.kind === "appointment" && <AppointmentDetail a={detail.data} />}
                  {(detail?.kind === "product" || detail?.kind === "product-create") && <ProductDetail initial={detail.data} onSave={saveProduct} onDelete={() => detail?.data?.id && deleteProduct(detail.data.id)} />}
                </ScrollView>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

// ============================ COMPONENTS ============================
function StatCard({ icon, label, value, color, onPress, small }: any) {
  const { colors } = useApp();
  return (
    <Pressable onPress={onPress} style={{ flex: 1 }}>
      <GlassCard style={{ padding: SPACING.md, gap: 6, minHeight: small ? 78 : 100 }}>
        <LinearGradient colors={[color, COLORS.secondary]} style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={16} color="#FFF" />
        </LinearGradient>
        <Text style={{ color: colors.textSub, fontSize: 11 }}>{label}</Text>
        <Text style={{ color: colors.text, fontSize: small ? 15 : 20, fontWeight: "900" }}>{value}</Text>
      </GlassCard>
    </Pressable>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { bg: string; color: string; label: string }> = {
    pending: { bg: "rgba(243,156,18,0.18)", color: "#F39C12", label: "بانتظار" },
    confirmed: { bg: "rgba(46,91,255,0.18)", color: COLORS.secondary, label: "مؤكد" },
    preparing: { bg: "rgba(155,89,182,0.18)", color: "#9B59B6", label: "تحضير" },
    out_for_delivery: { bg: "rgba(46,91,255,0.18)", color: COLORS.secondary, label: "بالتوصيل" },
    delivered: { bg: "rgba(39,174,96,0.18)", color: "#27AE60", label: "تم التسليم" },
    cancelled: { bg: "rgba(231,76,60,0.18)", color: "#E74C3C", label: "ملغي" },
    scheduled: { bg: "rgba(46,91,255,0.18)", color: COLORS.secondary, label: "مجدول" },
    in_progress: { bg: "rgba(243,156,18,0.18)", color: "#F39C12", label: "جاري" },
    completed: { bg: "rgba(39,174,96,0.18)", color: "#27AE60", label: "مكتمل" },
    no_show: { bg: "rgba(231,76,60,0.18)", color: "#E74C3C", label: "لم يحضر" },
    active: { bg: "rgba(39,174,96,0.18)", color: "#27AE60", label: "نشط" },
    rejected: { bg: "rgba(231,76,60,0.18)", color: "#E74C3C", label: "مرفوض" },
    open: { bg: "rgba(243,156,18,0.18)", color: "#F39C12", label: "مفتوحة" },
    closed: { bg: "rgba(39,174,96,0.18)", color: "#27AE60", label: "مغلقة" },
  };
  const s = map[status] || { bg: "rgba(0,0,0,0.08)", color: "#666", label: status };
  return (
    <View style={{ alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: s.bg }}>
      <Text style={{ color: s.color, fontSize: 10, fontWeight: "800" }}>{s.label}</Text>
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <View style={{ alignItems: "center", padding: 40 }}>
      <Ionicons name="archive-outline" size={48} color="rgba(0,0,0,0.2)" />
      <Text style={{ color: "rgba(0,0,0,0.4)", marginTop: 8 }}>{text}</Text>
    </View>
  );
}

function NumField({ label, value, onChange, testID }: any) {
  const { colors } = useApp();
  return (
    <View>
      <Text style={{ color: colors.textSub, fontSize: 12, marginBottom: 4 }}>{label}</Text>
      <View style={{ borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.5)" }}>
        <TextInput testID={testID} value={String(value || 0)} onChangeText={(t) => onChange(parseFloat(t) || 0)} keyboardType="numeric" style={{ color: colors.text, fontSize: 14, outlineStyle: "none" as any }} />
      </View>
    </View>
  );
}
function TextField({ label, value, onChange, testID }: any) {
  const { colors } = useApp();
  return (
    <View>
      <Text style={{ color: colors.textSub, fontSize: 12, marginBottom: 4 }}>{label}</Text>
      <View style={{ borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.5)" }}>
        <TextInput testID={testID} value={value} onChangeText={onChange} style={{ color: colors.text, fontSize: 14, outlineStyle: "none" as any }} />
      </View>
    </View>
  );
}

// ============================ DETAIL MODALS ============================
function DoctorDetail({ d, onVerify, onReject, onClose }: any) {
  const { colors, rtl } = useApp();
  return (
    <View style={{ padding: SPACING.lg, gap: 10 }}>
      <View style={{ alignItems: "center", gap: 6 }}>
        {d.avatar ? <Image source={{ uri: d.avatar }} style={{ width: 90, height: 90, borderRadius: 18 }} /> : (
          <View style={{ width: 90, height: 90, borderRadius: 18, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}><Ionicons name="medkit" size={42} color="#0A0F1C" /></View>
        )}
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900" }}>{d.title} {d.full_name_ar}</Text>
        <Text style={{ color: colors.textSub }}>{d.specialty}</Text>
        <StatusPill status={d.status || "pending"} />
      </View>
      <Section title="معلومات الاتصال">
        <Info label="الهاتف" value={d.phone} />
        <Info label="البريد" value={d.email || "-"} />
      </Section>
      <Section title="الموقع والعمل">
        <Info label="المدينة" value={`${d.city} - ${d.district}`} />
        <Info label="المركز/المستشفى" value={d.hospital || "-"} />
        <Info label="الاعتمادات" value={d.credentials || "-"} />
      </Section>
      <Section title="الأسعار">
        <Info label="عيادة" value={d.price_clinic ? `${d.price_clinic} ر.س` : "-"} />
        <Info label="أونلاين" value={d.price_online ? `${d.price_online} ر.س` : "-"} />
        <Info label="منزلي" value={d.price_home ? `${d.price_home} ر.س` : "-"} />
      </Section>
      <Section title="الإحصائيات">
        <Info label="التقييم" value={`${d.rating || 0} (${d.reviews_count || 0} تقييم)`} />
        <Info label="ترخيص موثّق" value={d.license_verified ? "✓ نعم" : "✗ لا"} />
      </Section>
      <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 8, marginTop: 10 }}>
        {d.status !== "active" ? <Pressable testID="dtl-verify" onPress={onVerify} style={{ flex: 1 }}><View style={[styles.actBtn, { backgroundColor: COLORS.primary }]}><Ionicons name="checkmark-circle" size={16} color="#0A0F1C" /><Text style={{ color: "#0A0F1C", fontWeight: "800" }}>اعتماد</Text></View></Pressable> : null}
        {d.status !== "rejected" ? <Pressable testID="dtl-reject" onPress={onReject} style={{ flex: 1 }}><View style={[styles.actBtn, { backgroundColor: "#E74C3C" }]}><Ionicons name="close-circle" size={16} color="#FFF" /><Text style={{ color: "#FFF", fontWeight: "800" }}>رفض</Text></View></Pressable> : null}
      </View>
    </View>
  );
}

function UserDetail({ u, onToggle, onDelete }: any) {
  const { colors, rtl } = useApp();
  return (
    <View style={{ padding: SPACING.lg, gap: 10 }}>
      <View style={{ alignItems: "center", gap: 6 }}>
        <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}><Ionicons name="person" size={36} color="#0A0F1C" /></View>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900" }}>{u.full_name}</Text>
        <Text style={{ color: colors.textSub }}>{u.phone}</Text>
        <View style={{ flexDirection: "row", gap: 6 }}><StatusPill status={u.active === false ? "rejected" : "active"} /><View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: "rgba(46,91,255,0.18)" }}><Text style={{ color: COLORS.secondary, fontSize: 10, fontWeight: "800" }}>{u.role}</Text></View></View>
      </View>
      <Section title="المعلومات">
        <Info label="البريد" value={u.email || "-"} />
        <Info label="ضيف؟" value={u.is_guest ? "نعم" : "لا"} />
        <Info label="المدينة" value={u.city || "-"} />
      </Section>
      {u.role !== "admin" ? (
        <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 8, marginTop: 10 }}>
          <Pressable testID="dtl-toggle" onPress={onToggle} style={{ flex: 1 }}>
            <View style={[styles.actBtn, { backgroundColor: u.active === false ? COLORS.primary : "#F39C12" }]}>
              <Ionicons name={u.active === false ? "play" : "pause"} size={16} color={u.active === false ? "#0A0F1C" : "#FFF"} />
              <Text style={{ color: u.active === false ? "#0A0F1C" : "#FFF", fontWeight: "800" }}>{u.active === false ? "تفعيل" : "تعطيل"}</Text>
            </View>
          </Pressable>
          <Pressable testID="dtl-del" onPress={onDelete} style={{ flex: 1 }}>
            <View style={[styles.actBtn, { backgroundColor: "#E74C3C" }]}><Ionicons name="trash" size={16} color="#FFF" /><Text style={{ color: "#FFF", fontWeight: "800" }}>حذف</Text></View>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function OrderDetail({ o, onUpdate }: any) {
  const { colors, rtl } = useApp();
  return (
    <View style={{ padding: SPACING.lg, gap: 10 }}>
      <View style={{ alignItems: "center", gap: 6 }}>
        <Ionicons name="basket" size={48} color={COLORS.secondary} />
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900" }}>طلب #{o.id?.substring(0, 8)}</Text>
        <StatusPill status={o.status} />
      </View>
      <Section title="المعلومات">
        <Info label="العميل" value={o.user_phone || "-"} />
        <Info label="التاريخ" value={new Date(o.created_at).toLocaleString("ar-SA")} />
        <Info label="المجموع" value={`${o.total} ر.س`} />
        <Info label="عدد العناصر" value={`${o.items?.length || 0}`} />
      </Section>
      {o.items?.length ? (
        <Section title="العناصر">
          {o.items.map((it: any, i: number) => (
            <View key={i} style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", paddingVertical: 4 }}>
              <Text style={{ color: colors.text, flex: 1 }}>{it.name_ar || it.name} x{it.qty || 1}</Text>
              <Text style={{ color: COLORS.primaryDark, fontWeight: "800" }}>{(it.price || 0) * (it.qty || 1)} ر.س</Text>
            </View>
          ))}
        </Section>
      ) : null}
      <View>
        <Text style={{ color: colors.text, fontWeight: "800", marginBottom: 6 }}>تغيير الحالة:</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {ORDER_STATUSES.map((s) => (
            <Pressable key={s} testID={`update-${s}`} onPress={() => onUpdate(s)}>
              <View style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: o.status === s ? COLORS.primary : "rgba(46,91,255,0.12)" }}>
                <Text style={{ color: o.status === s ? "#0A0F1C" : COLORS.secondary, fontWeight: "700", fontSize: 11 }}>{s}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

function AppointmentDetail({ a }: any) {
  const { colors } = useApp();
  return (
    <View style={{ padding: SPACING.lg, gap: 10 }}>
      <View style={{ alignItems: "center", gap: 6 }}>
        <Ionicons name="calendar" size={48} color={COLORS.secondary} />
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900" }}>{a.patient_name}</Text>
        <StatusPill status={a.status} />
      </View>
      <Section title="المعلومات">
        <Info label="الطبيب" value={a.doctor_name || "-"} />
        <Info label="التاريخ" value={`${a.date} ${a.time}`} />
        <Info label="النوع" value={a.mode === "clinic" ? "🏥 عيادة" : a.mode === "online" ? "💻 أونلاين" : "🏠 منزلي"} />
        <Info label="الهاتف" value={a.patient_phone || "-"} />
        <Info label="السعر" value={`${a.price} ر.س`} />
      </Section>
    </View>
  );
}

function ProductDetail({ initial, onSave, onDelete }: any) {
  const { colors, rtl } = useApp();
  const [data, setData] = useState(initial);
  const isNew = !data.id;
  const set = (k: string, v: any) => setData({ ...data, [k]: v });
  return (
    <View style={{ padding: SPACING.lg, gap: 10 }}>
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900", textAlign: "center" }}>{isNew ? "إضافة منتج جديد" : "تعديل المنتج"}</Text>
      <TextField label="الاسم بالعربي" value={data.name_ar} onChange={(v: string) => set("name_ar", v)} testID="prd-name-ar" />
      <TextField label="الاسم بالإنجليزي" value={data.name_en} onChange={(v: string) => set("name_en", v)} testID="prd-name-en" />
      <TextField label="المادة الفعالة" value={data.active_ingredient} onChange={(v: string) => set("active_ingredient", v)} testID="prd-ai" />
      <TextField label="الشركة المصنعة" value={data.manufacturer} onChange={(v: string) => set("manufacturer", v)} testID="prd-manu" />
      <View>
        <Text style={{ color: colors.textSub, fontSize: 12, marginBottom: 4 }}>الفئة</Text>
        <View style={{ flexDirection: rtl ? "row-reverse" : "row", flexWrap: "wrap", gap: 6 }}>
          {["medications", "skincare", "haircare", "babycare"].map((c) => (
            <Pressable key={c} testID={`prd-cat-${c}`} onPress={() => set("category", c)}>
              <View style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: data.category === c ? COLORS.primary : "rgba(46,91,255,0.1)" }}>
                <Text style={{ color: data.category === c ? "#0A0F1C" : COLORS.secondary, fontWeight: "700", fontSize: 11 }}>{c}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
      <NumField label="السعر (ر.س)" value={data.price} onChange={(v: number) => set("price", v)} testID="prd-price" />
      <Pressable testID="prd-in-stock" onPress={() => set("in_stock", !data.in_stock)}>
        <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 12, backgroundColor: data.in_stock ? "rgba(39,174,96,0.15)" : "rgba(243,156,18,0.15)" }}>
          <Ionicons name={data.in_stock ? "checkmark-circle" : "warning"} size={20} color={data.in_stock ? "#27AE60" : "#F39C12"} />
          <Text style={{ color: colors.text, fontWeight: "800" }}>{data.in_stock ? "✓ متوفر" : "⚠ نفذ المخزون"}</Text>
        </View>
      </Pressable>
      <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 8 }}>
        <Pressable testID="prd-save" onPress={() => onSave(data)} style={{ flex: 1 }}>
          <View style={[styles.actBtn, { backgroundColor: COLORS.primary }]}><Ionicons name="save" size={16} color="#0A0F1C" /><Text style={{ color: "#0A0F1C", fontWeight: "800" }}>حفظ</Text></View>
        </Pressable>
        {!isNew ? (
          <Pressable testID="prd-del" onPress={onDelete} style={{ flex: 1 }}>
            <View style={[styles.actBtn, { backgroundColor: "#E74C3C" }]}><Ionicons name="trash" size={16} color="#FFF" /><Text style={{ color: "#FFF", fontWeight: "800" }}>حذف</Text></View>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function Section({ title, children }: any) {
  const { colors } = useApp();
  return (
    <View style={{ gap: 4, paddingVertical: 8, borderTopWidth: 1, borderTopColor: "rgba(0,0,0,0.08)" }}>
      <Text style={{ color: COLORS.secondary, fontWeight: "900", fontSize: 13, marginBottom: 4 }}>{title}</Text>
      {children}
    </View>
  );
}
function Info({ label, value }: any) {
  const { colors, rtl } = useApp();
  return (
    <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", paddingVertical: 3 }}>
      <Text style={{ color: colors.textSub, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.sm },
  tab: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.5)", borderWidth: 1, borderColor: "rgba(170,240,209,0.5)" },
  tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark },
  searchBar: { padding: 6, paddingHorizontal: 14, alignItems: "center", gap: 10, borderRadius: 30 },
  actBtn: { paddingVertical: 10, borderRadius: 14, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 6 },
  badge: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: "#27AE60" },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modal: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 8, maxHeight: "92%" },
  modalHandle: { width: 50, height: 5, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.15)", alignSelf: "center", marginBottom: 4 },
});
