/**
 * صحتي — My Health Hub (Real System, fully wired to NestJS backend).
 * UI: Stitch-inspired iOS-style. Data: live from APIs.
 * - medicalProfile: chronic diseases, allergies, surgeries, long-term meds
 * - health.vitals: glucose / bp / weight readings
 * - health.reminders: medication reminders (chronic flag → refill alerts)
 * - orders: history + reorder (full/partial)
 * - prescriptions / lab-results: read-only listings
 */
import React, { useEffect, useState, useMemo, useCallback } from "react";
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity, SafeAreaView,
  Platform, Modal, TextInput, ActivityIndicator, RefreshControl, Alert, Switch,
  KeyboardAvoidingView,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { api } from "@/src/api/client";
import { useApp } from "@/src/contexts/AppContext";
import { showGlobalToast } from "@/src/components/Toast";

// ═════ COLORS & THEME ═════
const C = {
  blue: "#007AFF", blueDk: "#0055D4", green: "#34C759", red: "#FF3B30",
  orange: "#FF9500", purple: "#AF52DE", yellow: "#FFCC00", teal: "#30B0C7",
  pink: "#FF2D55", indigo: "#5856D6",
};
const getTheme = (dk: boolean) => dk ? {
  bg: "#000", s1: "#1C1C1E", s2: "#2C2C2E", s3: "#3A3A3C",
  t1: "#FFF", t2: "rgba(255,255,255,0.75)", t3: "rgba(255,255,255,0.45)", t4: "rgba(255,255,255,0.18)",
  sep: "rgba(255,255,255,0.1)", glass: "rgba(28,28,30,0.85)",
} : {
  bg: "#F2F2F7", s1: "#FFF", s2: "#F2F2F7", s3: "#E5E5EA",
  t1: "#000", t2: "rgba(0,0,0,0.6)", t3: "#8E8E93", t4: "#C7C7CC",
  sep: "rgba(60,60,67,0.12)", glass: "rgba(255,255,255,0.9)",
};

// Vital types used by backend (see health.service VALID_TYPES)
const V_GLUCOSE = "glucose"; const V_BP = "bp"; const V_WEIGHT = "weight";

// helpers
const fmtDate = (d: any) => {
  if (!d) return "—";
  try {
    const dt = new Date(d);
    return dt.toLocaleDateString("ar-EG", { day: "numeric", month: "short", year: "numeric" });
  } catch { return String(d); }
};
const fmtTimeShort = (d: any) => {
  if (!d) return "";
  try {
    return new Date(d).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
  } catch { return ""; }
};
const daysBetween = (a: any, b: any = new Date()) => {
  if (!a) return null;
  return Math.ceil((new Date(a).getTime() - new Date(b).getTime()) / 86400000);
};

// ═════ Reusable ═════
function Header({ dk, title, onBack, rightButton }: any) {
  const th = getTheme(dk);
  return (
    <View style={[styles.headerContainer, { borderBottomColor: th.sep, backgroundColor: th.bg }]}>
      <TouchableOpacity onPress={onBack} style={[styles.backButton, { backgroundColor: th.s3 }]}>
        <Text style={{ color: C.blue, fontSize: 20, fontWeight: "bold" }}>➔</Text>
      </TouchableOpacity>
      <Text style={[styles.headerTitle, { color: th.t1 }]}>{title}</Text>
      {rightButton ? rightButton : <View style={{ width: 38 }} />}
    </View>
  );
}
function MiniChart({ data, color }: { data: number[]; color: string }) {
  if (!data?.length) return <View style={[styles.chartContainer, { opacity: 0.3 }]} />;
  const max = Math.max(...data, 1);
  return (
    <View style={styles.chartContainer}>
      {data.map((val, idx) => {
        const h = Math.min(Math.max((val / max) * 100, 20), 100);
        return (
          <View key={idx} style={styles.chartBarWrapper}>
            <View style={[styles.chartBar, { height: `${h}%`, backgroundColor: color }]} />
          </View>
        );
      })}
    </View>
  );
}
function EmptyState({ icon = "📭", text, dk }: any) {
  const th = getTheme(dk);
  return (
    <View style={{ alignItems: "center", padding: 32, opacity: 0.7 }}>
      <Text style={{ fontSize: 40, marginBottom: 8 }}>{icon}</Text>
      <Text style={{ color: th.t3, fontSize: 13, textAlign: "center" }}>{text}</Text>
    </View>
  );
}

// ═════ MAIN ═════
export default function MyHealthPage() {
  const { user } = useApp();
  const [dk, setDk] = useState(false);
  const [view, setView] = useState<string>("hub");
  const [refreshing, setRefreshing] = useState(false);

  // Shared data (loaded once, mutated by sub-screens via callbacks)
  const [profile, setProfile] = useState<any>(null);
  const [reminders, setReminders] = useState<any[]>([]);
  const [glucose, setGlucose] = useState<any[]>([]);
  const [bp, setBp] = useState<any[]>([]);
  const [weight, setWeight] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [labResults, setLabResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const th = getTheme(dk);

  const loadAll = useCallback(async () => {
    try {
      const [p, rem, g, b, w, o, rx, lr] = await Promise.allSettled([
        api.medicalProfile.get(),
        api.health.reminders(true),
        api.health.vitals(V_GLUCOSE, 30),
        api.health.vitals(V_BP, 30),
        api.health.vitals(V_WEIGHT, 10),
        api.orders.mine(),
        api.prescriptions.mine(),
        api.labResults.mine(),
      ]);
      if (p.status === "fulfilled") setProfile(p.value);
      if (rem.status === "fulfilled") setReminders(Array.isArray(rem.value) ? rem.value : (rem.value?.items || []));
      if (g.status === "fulfilled") setGlucose(Array.isArray(g.value) ? g.value : []);
      if (b.status === "fulfilled") setBp(Array.isArray(b.value) ? b.value : []);
      if (w.status === "fulfilled") setWeight(Array.isArray(w.value) ? w.value : []);
      if (o.status === "fulfilled") setOrders(Array.isArray(o.value) ? o.value : []);
      if (rx.status === "fulfilled") setPrescriptions(Array.isArray(rx.value) ? rx.value : []);
      if (lr.status === "fulfilled") setLabResults(Array.isArray(lr.value) ? lr.value : []);
    } catch (e) {
      // silent — individual screens show empty states
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  // ── Renderer ──
  const renderView = () => {
    const shared = { dk, profile, setProfile, reminders, setReminders, glucose, setGlucose, bp, setBp, weight, setWeight, orders, setOrders, prescriptions, labResults, refreshAll: loadAll, user };
    switch (view) {
      case "hub": return <HubScreen {...shared} go={setView} />;
      case "meds": return <MedsScreen {...shared} onBack={() => setView("hub")} />;
      case "sugar": return <SugarScreen {...shared} onBack={() => setView("hub")} />;
      case "bp": return <BPScreen {...shared} onBack={() => setView("hub")} />;
      case "chronic": return <ChronicScreen {...shared} onBack={() => setView("hub")} />;
      case "allergies": return <AllergiesScreen {...shared} onBack={() => setView("hub")} />;
      case "surgeries": return <SurgeriesScreen {...shared} onBack={() => setView("hub")} />;
      case "rxs": return <RxScreen {...shared} onBack={() => setView("hub")} />;
      case "labs": return <LabsScreen {...shared} onBack={() => setView("hub")} />;
      case "orders": return <OrdersHistoryScreen {...shared} onBack={() => setView("hub")} />;
      case "settings": return <SettingsScreen {...shared} onBack={() => setView("hub")} toggleDk={() => setDk(!dk)} />;
      default: return <HubScreen {...shared} go={setView} />;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: th.bg, alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={{ color: th.t2, marginTop: 12 }}>تحميل ملفك الصحي...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: th.bg }]}>
      <StatusBar style={dk ? "light" : "dark"} />
      <ScrollView
        style={{ flex: 1, width: "100%" }}
        contentContainerStyle={{ paddingBottom: 80 }}
        refreshControl={view === "hub" ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
        showsVerticalScrollIndicator={false}
      >
        {renderView()}
      </ScrollView>

      {/* Floating quick nav pills */}
      <View style={[styles.devPillsContainer, { backgroundColor: th.s1, borderTopColor: th.sep }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 10 }}>
          {[
            { id: "hub", name: "الملف" }, { id: "meds", name: "الأدوية" },
            { id: "sugar", name: "السكر" }, { id: "bp", name: "الضغط" },
            { id: "chronic", name: "المزمنة" }, { id: "allergies", name: "الحساسية" },
            { id: "orders", name: "طلباتي" }, { id: "settings", name: "الإعدادات" },
          ].map((pill) => (
            <TouchableOpacity key={pill.id} style={[styles.devPill, { backgroundColor: view === pill.id ? C.blue : th.s3 }]} onPress={() => setView(pill.id)}>
              <Text style={{ color: view === pill.id ? "#fff" : th.t1, fontSize: 12, fontWeight: "600" }}>{pill.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// ═════ HUB ═════
function HubScreen({ dk, profile, reminders, glucose, bp, weight, orders, user, go }: any) {
  const th = getTheme(dk);
  const latestGlucose = glucose[0];
  const latestBp = bp[0];
  const latestWeight = weight[0];
  // refill alerts
  const refillAlerts = useMemo(() =>
    reminders.filter((r: any) => r.chronic && r.refill_date && (daysBetween(r.refill_date) ?? 99) <= 3),
    [reminders]
  );

  return (
    <View style={{ padding: 16 }}>
      <View style={styles.brandingRow}>
        <View style={styles.brandingBadge}>
          <Text style={styles.brandingText}>نبض بلس · الملف الصحي</Text>
        </View>
      </View>

      <View style={[styles.profileCard, { backgroundColor: C.blue }]}>
        <View style={styles.profileHeader}>
          <View style={styles.avatarCircle}><Text style={{ fontSize: 32 }}>👤</Text></View>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={styles.profileName}>{user?.full_name || "—"}</Text>
            <Text style={styles.profileMeta}>
              {profile?.gender === "male" ? "ذكر" : profile?.gender === "female" ? "أنثى" : "—"}
              {profile?.blood_type ? ` • ${profile.blood_type}` : ""}
              {profile?.height_cm ? ` • ${profile.height_cm}سم` : ""}
            </Text>
            <Text style={styles.profileInsurance}>📱 {user?.phone || "—"}</Text>
          </View>
        </View>
        <View style={styles.fileNoContainer}>
          <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 12 }}>المعرف:</Text>
          <Text style={styles.fileNoText}>{(user?.id || "—").slice(0, 8).toUpperCase()}</Text>
        </View>
      </View>

      {refillAlerts.length > 0 && (
        <TouchableOpacity style={[styles.reminderBar, { backgroundColor: th.s1, borderColor: C.orange }]} onPress={() => go("meds")}>
          <Text style={{ fontSize: 18, marginLeft: 8 }}>⚠️</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.orange, fontWeight: "700", fontSize: 14 }}>تنبيه إعادة طلب — {refillAlerts.length} دواء</Text>
            <Text style={{ color: th.t3, fontSize: 12 }}>{refillAlerts[0].medicine_name_ar} — متبقي {daysBetween(refillAlerts[0].refill_date) ?? "—"} أيام</Text>
          </View>
          <Text style={{ color: th.t3 }}>◀</Text>
        </TouchableOpacity>
      )}

      {/* Vitals */}
      <Text style={[styles.sectionTitle, { color: th.t1 }]}>المؤشرات الحيوية</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
        <VitalCard dk={dk} label="السكر" icon="🩸" color={C.green}
          val={latestGlucose ? String(latestGlucose.value) : "—"} unit="mg/dL"
          data={glucose.slice(0, 6).reverse().map((v: any) => Number(v.value) || 0)}
          onPress={() => go("sugar")} />
        <VitalCard dk={dk} label="الضغط" icon="🫀" color={C.blue}
          val={latestBp ? String(latestBp.value) : "—"} unit="mmHg"
          data={bp.slice(0, 6).reverse().map((v: any) => Number(String(v.value).split("/")[0]) || 0)}
          onPress={() => go("bp")} />
        <VitalCard dk={dk} label="الوزن" icon="⚖️" color={C.teal}
          val={latestWeight ? String(latestWeight.value) : "—"} unit="كجم"
          data={weight.slice(0, 6).reverse().map((v: any) => Number(v.value) || 0)}
          onPress={() => { /* future */ }} />
      </ScrollView>

      {/* Menu */}
      <Text style={[styles.sectionTitle, { color: th.t1 }]}>الملف الصحي والأدوات</Text>
      <View style={[styles.menuListContainer, { backgroundColor: th.s1 }]}>
        {[
          { icon: "💊", label: "أدويتي وتذكيراتي", sub: `${reminders.length} دواء نشط`, target: "meds", color: C.blue },
          { icon: "🏥", label: "الأمراض المزمنة", sub: `${profile?.chronic_diseases?.length || 0} حالة مسجلة`, target: "chronic", color: C.red },
          { icon: "⚠️", label: "الحساسية", sub: `${profile?.allergies?.length || 0} حالة حساسية`, target: "allergies", color: C.orange },
          { icon: "🔪", label: "العمليات الجراحية", sub: `${profile?.surgeries?.length || 0} عملية مسجلة`, target: "surgeries", color: C.purple },
          { icon: "📄", label: "الروشتات الرقمية", sub: `${prescriptions.length} وصفة`, target: "rxs", color: C.indigo },
          { icon: "🔬", label: "نتائج التحاليل", sub: `${0} تقرير مخبري`, target: "labs", color: C.teal },
          { icon: "📦", label: "طلباتي السابقة", sub: `${orders.length} طلب — إعادة الطلب`, target: "orders", color: C.pink },
          { icon: "⚙️", label: "الإعدادات العامة", sub: "الوضع الداكن واللغة", target: "settings", color: C.teal },
        ].map((item, idx) => (
          <TouchableOpacity key={idx} style={[styles.menuItem, { borderBottomColor: th.sep }]} onPress={() => go(item.target)}>
            <View style={[styles.menuItemIconBg, { backgroundColor: `${item.color}15` }]}>
              <Text style={{ fontSize: 18 }}>{item.icon}</Text>
            </View>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={[styles.menuItemLabel, { color: th.t1 }]}>{item.label}</Text>
              <Text style={[styles.menuItemSub, { color: th.t3 }]}>{item.sub}</Text>
            </View>
            <Text style={{ color: th.t4, fontSize: 16 }}>◀</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.emergencyContainer}>
        <TouchableOpacity style={styles.emergencyButton} onPress={() => router.push("/sos" as any)}>
          <Text style={{ fontSize: 28 }}>🚨</Text>
          <Text style={styles.emergencyButtonText}>استغاثة SOS</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function VitalCard({ dk, label, icon, color, val, unit, data, onPress }: any) {
  const th = getTheme(dk);
  return (
    <TouchableOpacity style={[styles.vitalMiniCard, { backgroundColor: th.s1 }]} onPress={onPress}>
      <View style={styles.vitalMiniHeader}>
        <Text style={{ fontSize: 18 }}>{icon}</Text>
        <Text style={[styles.vitalLabel, { color: th.t3 }]}>{label}</Text>
      </View>
      <Text style={[styles.vitalValue, { color: th.t1 }]}>{val} <Text style={{ fontSize: 11, color: th.t3 }}>{unit}</Text></Text>
      <MiniChart data={data} color={color} />
    </TouchableOpacity>
  );
}

// ═════ MEDS SCREEN ═════
function MedsScreen({ dk, reminders, setReminders, refreshAll, onBack, user }: any) {
  const th = getTheme(dk);
  const [showAdd, setShowAdd] = useState(false);

  const handleRefillBroadcast = async (rem: any) => {
    Alert.alert(
      "إعادة طلب الدواء",
      `هل تريد بث طلب إعادة صرف "${rem.medicine_name_ar}" إلى أقرب الصيدليات الآن؟`,
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "اطلب الآن", onPress: async () => {
            try {
              // Direct order to nearest pharmacy using current delivery profile from user
              router.push({
                pathname: "/order/composer" as any,
                params: { medicine_name: rem.medicine_name_ar, medicine_id: rem.medicine_id || "", qty: "1" }
              } as any);
            } catch (e: any) {
              showGlobalToast(e?.message || "تعذر إرسال الطلب", "error");
            }
          }
        }
      ]
    );
  };

  const handleSnooze = async (rem: any) => {
    try {
      const newDate = new Date(Date.now() + 3 * 86400000).toISOString();
      await api.health.updateReminder(rem.id, { refill_date: newDate });
      showGlobalToast("تم تأجيل التنبيه 3 أيام", "success");
      refreshAll();
    } catch (e: any) { showGlobalToast(e?.message || "فشلت العملية", "error"); }
  };

  const handleDelete = async (rem: any) => {
    Alert.alert("حذف الدواء", `حذف "${rem.medicine_name_ar}" من تذكيراتك؟`, [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف", style: "destructive", onPress: async () => {
          try {
            await api.health.deleteReminder(rem.id);
            setReminders((prev: any[]) => prev.filter(x => x.id !== rem.id));
            showGlobalToast("تم الحذف", "success");
          } catch (e: any) { showGlobalToast(e?.message || "فشل الحذف", "error"); }
        }
      }
    ]);
  };

  const handleToggleChronic = async (rem: any) => {
    try {
      await api.health.updateReminder(rem.id, { chronic: !rem.chronic });
      setReminders((prev: any[]) => prev.map(x => x.id === rem.id ? { ...x, chronic: !rem.chronic } : x));
    } catch (e: any) { showGlobalToast(e?.message || "فشلت العملية", "error"); }
  };

  const handleLog = async (rem: any, status: "taken" | "skipped") => {
    try {
      await api.health.logReminder(rem.id, status, "");
      showGlobalToast(status === "taken" ? "تم تسجيل أخذ الجرعة" : "تم التخطي", "success");
      refreshAll();
    } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
  };

  return (
    <View>
      <Header dk={dk} title="أدويتي وتذكيراتي" onBack={onBack}
        rightButton={
          <TouchableOpacity onPress={() => setShowAdd(true)} style={[styles.backButton, { backgroundColor: C.blue + "20" }]}>
            <Text style={{ color: C.blue, fontSize: 22, fontWeight: "700" }}>+</Text>
          </TouchableOpacity>
        } />
      <View style={{ padding: 16 }}>
        {reminders.length === 0 ? (
          <EmptyState dk={dk} icon="💊" text="لا توجد أدوية مسجلة. اضغط + لإضافة دواء وتذكير." />
        ) : reminders.map((med: any) => {
          const daysLeft = med.refill_date ? daysBetween(med.refill_date) : null;
          const needsRefill = med.chronic && daysLeft !== null && daysLeft <= 3;
          return (
            <View key={med.id} style={[styles.subScreenCard, { backgroundColor: th.s1, borderLeftWidth: needsRefill ? 4 : 0, borderLeftColor: C.orange }]}>
              <View style={styles.cardHeaderRow}>
                <View style={[styles.cardIconBox, { backgroundColor: C.blue + "15" }]}>
                  <Text style={{ fontSize: 22 }}>💊</Text>
                </View>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={[styles.medNameText, { color: th.t1 }]}>{med.medicine_name_ar}</Text>
                  <Text style={{ color: th.t3, fontSize: 12 }}>{med.dose} • {med.frequency || "يومياً"}</Text>
                </View>
                <TouchableOpacity onPress={() => handleDelete(med)} style={{ padding: 6 }}>
                  <Text style={{ color: C.red, fontSize: 18 }}>🗑️</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.medTimesRow}>
                {(med.times || []).map((t: string, i: number) => (
                  <View key={i} style={[styles.timeBadge, { backgroundColor: C.blue + "15" }]}>
                    <Text style={{ color: C.blue, fontSize: 11, fontWeight: "600" }}>⏰ {t}</Text>
                  </View>
                ))}
                {med.instructions_ar ? (
                  <View style={[styles.timeBadge, { backgroundColor: C.green + "15" }]}>
                    <Text style={{ color: C.green, fontSize: 11, fontWeight: "600" }}>📝 {med.instructions_ar}</Text>
                  </View>
                ) : null}
              </View>

              {needsRefill && (
                <View style={{ marginTop: 12, padding: 10, backgroundColor: C.orange + "10", borderRadius: 10 }}>
                  <Text style={{ color: C.orange, fontWeight: "700", fontSize: 12, marginBottom: 8 }}>
                    ⚠️ متبقي {daysLeft} أيام — يُنصح بإعادة الطلب الآن
                  </Text>
                  <View style={{ flexDirection: "row-reverse", gap: 6 }}>
                    <TouchableOpacity onPress={() => handleRefillBroadcast(med)} style={{ flex: 1, backgroundColor: C.orange, padding: 8, borderRadius: 8, alignItems: "center" }}>
                      <Text style={{ color: "#fff", fontWeight: "700", fontSize: 12 }}>اطلب الآن</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleSnooze(med)} style={{ flex: 1, backgroundColor: th.s3, padding: 8, borderRadius: 8, alignItems: "center" }}>
                      <Text style={{ color: th.t1, fontWeight: "700", fontSize: 12 }}>أجّل 3 أيام</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <View style={{ flexDirection: "row-reverse", marginTop: 10, gap: 6 }}>
                <TouchableOpacity onPress={() => handleLog(med, "taken")} style={{ flex: 1, backgroundColor: C.green + "20", padding: 8, borderRadius: 8, alignItems: "center" }}>
                  <Text style={{ color: C.green, fontWeight: "700", fontSize: 12 }}>✓ أخذتها</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleLog(med, "skipped")} style={{ flex: 1, backgroundColor: C.red + "10", padding: 8, borderRadius: 8, alignItems: "center" }}>
                  <Text style={{ color: C.red, fontWeight: "700", fontSize: 12 }}>تخطّي</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleToggleChronic(med)} style={{ flex: 1, backgroundColor: med.chronic ? C.purple + "20" : th.s3, padding: 8, borderRadius: 8, alignItems: "center" }}>
                  <Text style={{ color: med.chronic ? C.purple : th.t2, fontWeight: "700", fontSize: 12 }}>{med.chronic ? "✓ مزمن" : "تحديد مزمن"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>
      <AddReminderModal visible={showAdd} onClose={() => setShowAdd(false)} onSaved={refreshAll} dk={dk} />
    </View>
  );
}

// ═════ Vitals: SUGAR ═════
function SugarScreen({ dk, glucose, setGlucose, refreshAll, onBack, user }: any) {
  const th = getTheme(dk);
  const [showAdd, setShowAdd] = useState(false);

  const handleDelete = async (id: string) => {
    Alert.alert("حذف القراءة", "تأكيد الحذف؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف", style: "destructive", onPress: async () => {
          try {
            await api.health.deleteVital(id);
            setGlucose((prev: any[]) => prev.filter(x => x.id !== id));
            showGlobalToast("تم الحذف", "success");
          } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
        }
      }
    ]);
  };

  const chartData = glucose.slice(0, 7).reverse().map((g: any) => Number(g.value) || 0);
  return (
    <View>
      <Header dk={dk} title="قراءات سكر الدم" onBack={onBack}
        rightButton={
          <TouchableOpacity onPress={() => setShowAdd(true)} style={[styles.backButton, { backgroundColor: C.blue + "20" }]}>
            <Text style={{ color: C.blue, fontSize: 22, fontWeight: "700" }}>+</Text>
          </TouchableOpacity>
        } />
      <View style={{ padding: 16 }}>
        <View style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
          <Text style={[styles.cardTitle, { color: th.t1 }]}>مخطط آخر 7 قراءات</Text>
          <MiniChart data={chartData} color={C.blue} />
        </View>
        {glucose.length === 0 ? (
          <EmptyState dk={dk} icon="🩸" text="لم تسجّل أي قراءة بعد. اضغط + لإضافة قراءة." />
        ) : glucose.map((r: any) => (
          <TouchableOpacity key={r.id} onLongPress={() => handleDelete(r.id)} style={[styles.readingRowItem, { backgroundColor: th.s1 }]}>
            <View>
              <Text style={[styles.badgeType, { backgroundColor: C.orange + "15", color: C.orange }]}>{r.context || "قراءة"}</Text>
              <Text style={{ color: th.t3, fontSize: 11, marginTop: 4 }}>{fmtDate(r.measured_at)} • {fmtTimeShort(r.measured_at)}</Text>
            </View>
            <Text style={[styles.readingValueText, { color: Number(r.value) > 140 ? C.red : C.green }]}>
              {r.value} <Text style={{ fontSize: 12, color: th.t3 }}>{r.unit || "mg/dL"}</Text>
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <AddVitalModal visible={showAdd} onClose={() => setShowAdd(false)} type={V_GLUCOSE} unit="mg/dL" onSaved={refreshAll} dk={dk} />
    </View>
  );
}

// ═════ Vitals: BP ═════
function BPScreen({ dk, bp, setBp, refreshAll, onBack }: any) {
  const th = getTheme(dk);
  const [showAdd, setShowAdd] = useState(false);

  const handleDelete = async (id: string) => {
    Alert.alert("حذف القياس", "تأكيد الحذف؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف", style: "destructive", onPress: async () => {
          try {
            await api.health.deleteVital(id);
            setBp((prev: any[]) => prev.filter(x => x.id !== id));
            showGlobalToast("تم الحذف", "success");
          } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
        }
      }
    ]);
  };

  return (
    <View>
      <Header dk={dk} title="قياسات ضغط الدم" onBack={onBack}
        rightButton={
          <TouchableOpacity onPress={() => setShowAdd(true)} style={[styles.backButton, { backgroundColor: C.blue + "20" }]}>
            <Text style={{ color: C.blue, fontSize: 22, fontWeight: "700" }}>+</Text>
          </TouchableOpacity>
        } />
      <View style={{ padding: 16 }}>
        {bp.length === 0 ? (
          <EmptyState dk={dk} icon="🫀" text="لم تسجّل أي قياس ضغط بعد. اضغط + لإضافة قياس." />
        ) : bp.map((r: any) => {
          const [sys, dia] = String(r.value).split("/");
          return (
            <TouchableOpacity key={r.id} onLongPress={() => handleDelete(r.id)} style={[styles.readingRowItem, { backgroundColor: th.s1 }]}>
              <View>
                <Text style={{ color: th.t1, fontWeight: "600" }}>{fmtDate(r.measured_at)} — {fmtTimeShort(r.measured_at)}</Text>
                {r.context ? <Text style={{ color: C.red, fontSize: 12, marginTop: 4 }}>📝 {r.context}</Text> : null}
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ fontSize: 22, fontWeight: "800", color: th.t1 }}>{sys}/{dia || "—"}</Text>
                <Text style={{ color: th.t3, fontSize: 10 }}>{r.unit || "mmHg"}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      <AddVitalModal visible={showAdd} onClose={() => setShowAdd(false)} type={V_BP} unit="mmHg" onSaved={refreshAll} dk={dk} dualValue />
    </View>
  );
}

// ═════ Chronic Diseases ═════
function ChronicScreen({ dk, profile, setProfile, refreshAll, onBack }: any) {
  const th = getTheme(dk);
  const [showAdd, setShowAdd] = useState(false);
  const items = profile?.chronic_diseases || [];

  const handleDelete = async (id: string) => {
    Alert.alert("حذف الحالة", "تأكيد حذف هذه الحالة من ملفك الطبي؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف", style: "destructive", onPress: async () => {
          try {
            const updated = await api.medicalProfile.delChronicDisease(id);
            setProfile(updated);
            showGlobalToast("تم الحذف", "success");
          } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
        }
      }
    ]);
  };

  return (
    <View>
      <Header dk={dk} title="الأمراض المزمنة" onBack={onBack}
        rightButton={
          <TouchableOpacity onPress={() => setShowAdd(true)} style={[styles.backButton, { backgroundColor: C.blue + "20" }]}>
            <Text style={{ color: C.blue, fontSize: 22, fontWeight: "700" }}>+</Text>
          </TouchableOpacity>
        } />
      <View style={{ padding: 16 }}>
        {items.length === 0 ? (
          <EmptyState dk={dk} icon="🏥" text="لا توجد أمراض مزمنة مسجلة. اضغط + للإضافة." />
        ) : items.map((item: any) => (
          <View key={item.id} style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
            <View style={{ flexDirection: "row-reverse", alignItems: "center" }}>
              <View style={[styles.cardIconBox, { backgroundColor: C.red + "15" }]}>
                <Text style={{ fontSize: 20 }}>🩺</Text>
              </View>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={[styles.medNameText, { color: th.t1 }]}>{item.name_ar || item.name}</Text>
                <Text style={{ color: th.t3, fontSize: 12 }}>
                  {item.since_year ? `منذ ${item.since_year}` : ""}
                  {item.severity ? ` • ${item.severity}` : ""}
                </Text>
              </View>
              <TouchableOpacity onPress={() => handleDelete(item.id)}><Text style={{ color: C.red, fontSize: 18 }}>🗑️</Text></TouchableOpacity>
            </View>
            {item.notes ? <Text style={[styles.notesContainer, { backgroundColor: th.s2, color: th.t2 }]}>{item.notes}</Text> : null}
          </View>
        ))}
      </View>
      <AddListItemModal
        visible={showAdd} onClose={() => setShowAdd(false)} dk={dk}
        title="إضافة مرض مزمن"
        fields={[
          { key: "name_ar", label: "اسم الحالة", required: true },
          { key: "since_year", label: "سنة التشخيص (مثال: 2023)", keyboard: "numeric" as const },
          { key: "severity", label: "الشدة (خفيف/متوسط/شديد)" },
          { key: "notes", label: "ملاحظات", multiline: true },
        ]}
        onSave={async (data: any) => {
          const updated = await api.medicalProfile.addChronicDisease(data);
          setProfile(updated);
        }}
      />
    </View>
  );
}

// ═════ Allergies ═════
function AllergiesScreen({ dk, profile, setProfile, onBack }: any) {
  const th = getTheme(dk);
  const [showAdd, setShowAdd] = useState(false);
  const items = profile?.allergies || [];

  const handleDelete = async (id: string) => {
    Alert.alert("حذف الحساسية", "تأكيد الحذف؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف", style: "destructive", onPress: async () => {
          try {
            const updated = await api.medicalProfile.delAllergy(id);
            setProfile(updated);
            showGlobalToast("تم الحذف", "success");
          } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
        }
      }
    ]);
  };

  const sevColor = (s: string) => s === "severe" || s === "شديدة" ? C.red : s === "moderate" || s === "متوسطة" ? C.orange : C.yellow;

  return (
    <View>
      <Header dk={dk} title="سجل الحساسية" onBack={onBack}
        rightButton={
          <TouchableOpacity onPress={() => setShowAdd(true)} style={[styles.backButton, { backgroundColor: C.blue + "20" }]}>
            <Text style={{ color: C.blue, fontSize: 22, fontWeight: "700" }}>+</Text>
          </TouchableOpacity>
        } />
      <View style={{ padding: 16 }}>
        {items.length === 0 ? (
          <EmptyState dk={dk} icon="⚠️" text="لا توجد حساسيات مسجلة. اضغط + للإضافة." />
        ) : items.map((item: any) => (
          <TouchableOpacity key={item.id} onLongPress={() => handleDelete(item.id)} style={[styles.readingRowItem, { backgroundColor: th.s1, borderRightWidth: 4, borderRightColor: sevColor(item.severity) }]}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={[styles.medNameText, { color: th.t1 }]}>{item.name_ar || item.name}</Text>
                {item.severity ? <Text style={[styles.badgeType, { backgroundColor: sevColor(item.severity) + "15", color: sevColor(item.severity) }]}>{item.severity}</Text> : null}
              </View>
              {item.reaction ? <Text style={{ color: C.red, fontSize: 12, marginTop: 6, textAlign: "right" }}>⚠️ {item.reaction}</Text> : null}
              {item.type ? <Text style={{ color: th.t3, fontSize: 11, marginTop: 4, textAlign: "right" }}>النوع: {item.type}</Text> : null}
            </View>
          </TouchableOpacity>
        ))}
        <Text style={{ color: th.t3, fontSize: 11, textAlign: "center", marginTop: 12 }}>اضغط مطولاً على حساسية للحذف</Text>
      </View>
      <AddListItemModal
        visible={showAdd} onClose={() => setShowAdd(false)} dk={dk}
        title="إضافة حساسية"
        fields={[
          { key: "name_ar", label: "اسم الحساسية (دواء / طعام / مادة)", required: true },
          { key: "type", label: "النوع (دواء/طعام/بيئي)" },
          { key: "severity", label: "الشدة (خفيفة/متوسطة/شديدة)" },
          { key: "reaction", label: "رد الفعل (مثال: طفح، ضيق تنفس)", multiline: true },
        ]}
        onSave={async (data: any) => {
          const updated = await api.medicalProfile.addAllergy(data);
          setProfile(updated);
        }}
      />
    </View>
  );
}

// ═════ Surgeries ═════
function SurgeriesScreen({ dk, profile, setProfile, onBack }: any) {
  const th = getTheme(dk);
  const [showAdd, setShowAdd] = useState(false);
  const items = profile?.surgeries || [];

  const handleDelete = async (id: string) => {
    Alert.alert("حذف العملية", "تأكيد الحذف؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف", style: "destructive", onPress: async () => {
          try {
            const updated = await api.medicalProfile.delSurgery(id);
            setProfile(updated);
            showGlobalToast("تم الحذف", "success");
          } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
        }
      }
    ]);
  };

  return (
    <View>
      <Header dk={dk} title="العمليات الجراحية" onBack={onBack}
        rightButton={
          <TouchableOpacity onPress={() => setShowAdd(true)} style={[styles.backButton, { backgroundColor: C.blue + "20" }]}>
            <Text style={{ color: C.blue, fontSize: 22, fontWeight: "700" }}>+</Text>
          </TouchableOpacity>
        } />
      <View style={{ padding: 16 }}>
        {items.length === 0 ? (
          <EmptyState dk={dk} icon="🔪" text="لا توجد عمليات مسجلة. اضغط + للإضافة." />
        ) : items.map((item: any) => (
          <View key={item.id} style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
            <View style={{ flexDirection: "row-reverse", alignItems: "center" }}>
              <View style={[styles.cardIconBox, { backgroundColor: C.purple + "15" }]}>
                <Text style={{ fontSize: 20 }}>🔪</Text>
              </View>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={[styles.medNameText, { color: th.t1 }]}>{item.name_ar || item.name}</Text>
                <Text style={{ color: th.t3, fontSize: 12 }}>
                  {item.year ? `السنة ${item.year}` : ""}
                  {item.hospital ? ` • ${item.hospital}` : ""}
                </Text>
              </View>
              <TouchableOpacity onPress={() => handleDelete(item.id)}><Text style={{ color: C.red, fontSize: 18 }}>🗑️</Text></TouchableOpacity>
            </View>
            {item.notes ? <Text style={[styles.notesContainer, { backgroundColor: th.s2, color: th.t2 }]}>{item.notes}</Text> : null}
          </View>
        ))}
      </View>
      <AddListItemModal
        visible={showAdd} onClose={() => setShowAdd(false)} dk={dk}
        title="إضافة عملية جراحية"
        fields={[
          { key: "name_ar", label: "اسم العملية", required: true },
          { key: "year", label: "السنة", keyboard: "numeric" as const },
          { key: "hospital", label: "المستشفى" },
          { key: "notes", label: "ملاحظات", multiline: true },
        ]}
        onSave={async (data: any) => {
          const updated = await api.medicalProfile.addSurgery(data);
          setProfile(updated);
        }}
      />
    </View>
  );
}

// ═════ Prescriptions ═════
function RxScreen({ dk, prescriptions, onBack }: any) {
  const th = getTheme(dk);
  return (
    <View>
      <Header dk={dk} title="الروشتات الرقمية" onBack={onBack} />
      <View style={{ padding: 16 }}>
        {prescriptions.length === 0 ? (
          <EmptyState dk={dk} icon="📄" text="لا توجد وصفات مسجلة بعد." />
        ) : prescriptions.map((rx: any) => (
          <TouchableOpacity key={rx.id} style={[styles.subScreenCard, { backgroundColor: th.s1 }]}
            onPress={() => router.push(`/prescription/${rx.id}` as any)}>
            <Text style={{ color: th.t1, fontWeight: "700", fontSize: 16, textAlign: "right" }}>{rx.doctor_name || rx.created_by_name || "وصفة طبية"}</Text>
            <Text style={{ color: th.t3, fontSize: 12, marginBottom: 8, textAlign: "right" }}>
              {fmtDate(rx.created_at || rx.createdAt)}
              {rx.specialty ? ` • ${rx.specialty}` : ""}
            </Text>
            {rx.diagnosis ? <Text style={{ color: th.t2, fontSize: 13, marginBottom: 8, textAlign: "right" }}>التشخيص: {rx.diagnosis}</Text> : null}
            <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 }}>
              {(rx.items || []).slice(0, 5).map((m: any, idx: number) => (
                <View key={idx} style={[styles.timeBadge, { backgroundColor: th.s2 }]}>
                  <Text style={{ color: th.t2, fontSize: 11 }}>💊 {m.medicine_name_ar || m.name_ar || m.name}</Text>
                </View>
              ))}
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ═════ Lab Results ═════
function LabsScreen({ dk, onBack }: any) {
  const th = getTheme(dk);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.labResults.mine();
        setResults(Array.isArray(r) ? r : []);
      } catch { setResults([]); }
      finally { setLoading(false); }
    })();
  }, []);

  return (
    <View>
      <Header dk={dk} title="نتائج التحاليل المخبرية" onBack={onBack} />
      <View style={{ padding: 16 }}>
        {loading ? <ActivityIndicator color={C.blue} /> :
          results.length === 0 ? (
            <EmptyState dk={dk} icon="🔬" text="لا توجد نتائج تحاليل مسجلة." />
          ) : results.map((item: any) => (
            <View key={item.id} style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
              <Text style={{ color: th.t1, fontWeight: "700", fontSize: 16, textAlign: "right" }}>{item.lab_name || "مختبر"}</Text>
              <Text style={{ color: th.t3, fontSize: 12, marginBottom: 12, textAlign: "right" }}>{fmtDate(item.created_at || item.createdAt)}</Text>
              {(item.tests || []).map((t: any, idx: number) => (
                <View key={idx} style={[styles.menuItem, { borderBottomWidth: 0, paddingVertical: 8 }]}>
                  <Text style={{ color: th.t1, flex: 1, textAlign: "right" }}>{t.name}</Text>
                  <Text style={{ color: t.status === "normal" ? C.green : C.red, fontWeight: "700" }}>{t.value}</Text>
                </View>
              ))}
            </View>
          ))}
      </View>
    </View>
  );
}

// ═════ Orders History + Reorder ═════
function OrdersHistoryScreen({ dk, orders, refreshAll, onBack, user }: any) {
  const th = getTheme(dk);
  const [reorderTarget, setReorderTarget] = useState<any>(null);

  const handleFullReorder = async (order: any) => {
    Alert.alert("إعادة الطلب الكامل", "إرسال نفس العناصر إلى أقرب صيدلية؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "تأكيد", onPress: async () => {
          try {
            const newOrder: any = await api.orders.reorder(order.id);
            showGlobalToast("تم إنشاء الطلب", "success");
            if (newOrder?.id) router.push(`/order/${newOrder.id}` as any);
          } catch (e: any) { showGlobalToast(e?.message || "فشلت إعادة الطلب", "error"); }
        }
      }
    ]);
  };

  return (
    <View>
      <Header dk={dk} title="طلباتي السابقة" onBack={onBack} />
      <View style={{ padding: 16 }}>
        {orders.length === 0 ? (
          <EmptyState dk={dk} icon="📦" text="لا توجد طلبات سابقة." />
        ) : orders.map((o: any) => (
          <View key={o.id} style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
            <View style={{ flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <Text style={{ color: th.t1, fontWeight: "700", fontSize: 14 }}>طلب #{(o.id || "").slice(-6).toUpperCase()}</Text>
              <Text style={[styles.badgeType, { backgroundColor: stateColor(o.state) + "15", color: stateColor(o.state) }]}>{stateLabel(o.state)}</Text>
            </View>
            <Text style={{ color: th.t3, fontSize: 12, textAlign: "right" }}>{fmtDate(o.createdAt || o.created_at)} • {(o.items || []).length} عنصر • {o.total || 0} ر.س</Text>
            <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 4, marginTop: 8 }}>
              {(o.items || []).slice(0, 3).map((it: any, i: number) => (
                <View key={i} style={[styles.timeBadge, { backgroundColor: th.s2 }]}>
                  <Text style={{ color: th.t2, fontSize: 10 }}>💊 {it.name_ar} ×{it.qty}</Text>
                </View>
              ))}
              {(o.items || []).length > 3 ? <Text style={{ color: th.t3, fontSize: 11, alignSelf: "center" }}>+{(o.items || []).length - 3}</Text> : null}
            </View>
            <View style={{ flexDirection: "row-reverse", gap: 6, marginTop: 12 }}>
              <TouchableOpacity onPress={() => handleFullReorder(o)} style={{ flex: 1, backgroundColor: C.blue, padding: 10, borderRadius: 10, alignItems: "center" }}>
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>↻ إعادة كاملة</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setReorderTarget(o)} style={{ flex: 1, backgroundColor: C.purple, padding: 10, borderRadius: 10, alignItems: "center" }}>
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>✏️ إعادة بتعديل</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push(`/order/${o.id}` as any)} style={{ flex: 0.7, backgroundColor: th.s3, padding: 10, borderRadius: 10, alignItems: "center" }}>
                <Text style={{ color: th.t1, fontWeight: "700", fontSize: 13 }}>👁</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>
      <PartialReorderModal
        visible={!!reorderTarget} order={reorderTarget}
        onClose={() => setReorderTarget(null)}
        onDone={(newOrderId: string) => {
          setReorderTarget(null);
          if (newOrderId) router.push(`/order/${newOrderId}` as any);
        }}
        dk={dk}
      />
    </View>
  );
}

function stateColor(s: string): string {
  if (s === "delivered") return C.green;
  if (s === "cancelled" || s === "rejected") return C.red;
  if (s === "out_for_delivery" || s === "preparing") return C.orange;
  return C.blue;
}
function stateLabel(s: string): string {
  const m: any = {
    created: "تم الإنشاء", validated: "مؤكد", pharmacy_received: "في الصيدلية",
    accepted: "مقبول", preparing: "قيد التحضير", ready_for_dispatch: "جاهز",
    assigned_to_delivery: "مسند للتوصيل", out_for_delivery: "في الطريق",
    delivered: "تم التسليم", cancelled: "ملغي", rejected: "مرفوض",
    escalated_to_admin: "مع الإدارة", partially_fulfilled: "جزئي",
  };
  return m[s] || s;
}

// ═════ Settings ═════
function SettingsScreen({ dk, profile, setProfile, onBack, toggleDk, user }: any) {
  const th = getTheme(dk);
  const { logout } = useApp();
  const [showEditProfile, setShowEditProfile] = useState(false);

  return (
    <View>
      <Header dk={dk} title="الإعدادات" onBack={onBack} />
      <View style={{ padding: 16 }}>
        <View style={[styles.menuListContainer, { backgroundColor: th.s1 }]}>
          <TouchableOpacity style={[styles.menuItem, { borderBottomColor: th.sep }]} onPress={() => setShowEditProfile(true)}>
            <Text style={{ color: th.t1, flex: 1, textAlign: "right", fontSize: 15 }}>تعديل البيانات الأساسية (الوزن/الطول/فصيلة الدم)</Text>
            <Text style={{ color: th.t3 }}>◀</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.menuItem, { borderBottomColor: th.sep }]} onPress={toggleDk}>
            <Text style={{ color: th.t1, flex: 1, textAlign: "right", fontSize: 15 }}>الوضع الداكن</Text>
            <Text style={{ fontSize: 18 }}>{dk ? "☀️" : "🌙"}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.menuItem, { borderBottomWidth: 0 }]} onPress={async () => {
            Alert.alert("تسجيل الخروج", "هل أنت متأكد؟", [
              { text: "إلغاء", style: "cancel" },
              { text: "خروج", style: "destructive", onPress: () => logout() },
            ]);
          }}>
            <Text style={{ color: C.red, flex: 1, textAlign: "right", fontSize: 15, fontWeight: "600" }}>تسجيل الخروج</Text>
          </TouchableOpacity>
        </View>
      </View>
      <EditProfileModal visible={showEditProfile} onClose={() => setShowEditProfile(false)} profile={profile} setProfile={setProfile} dk={dk} />
    </View>
  );
}

// ═════ MODALS ═════
function ModalShell({ visible, onClose, title, children, dk }: any) {
  const th = getTheme(dk);
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: th.s1 }]}>
            <View style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <Text style={{ color: th.t1, fontSize: 16, fontWeight: "700" }}>{title}</Text>
              <TouchableOpacity onPress={onClose}><Text style={{ color: th.t3, fontSize: 18 }}>✕</Text></TouchableOpacity>
            </View>
            {children}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AddListItemModal({ visible, onClose, title, fields, onSave, dk }: any) {
  const th = getTheme(dk);
  const [state, setState] = useState<any>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (visible) setState({}); }, [visible]);

  const handleSave = async () => {
    for (const f of fields) {
      if (f.required && !state[f.key]) {
        showGlobalToast(`الحقل "${f.label}" مطلوب`, "error");
        return;
      }
    }
    setBusy(true);
    try {
      await onSave(state);
      showGlobalToast("تمت الإضافة", "success");
      onClose();
    } catch (e: any) { showGlobalToast(e?.message || "فشل الحفظ", "error"); }
    finally { setBusy(false); }
  };

  return (
    <ModalShell visible={visible} onClose={onClose} title={title} dk={dk}>
      <ScrollView style={{ maxHeight: 400 }}>
        {fields.map((f: any) => (
          <View key={f.key} style={{ marginBottom: 12 }}>
            <Text style={{ color: th.t2, fontSize: 12, marginBottom: 6, textAlign: "right" }}>{f.label}{f.required ? " *" : ""}</Text>
            <TextInput
              value={state[f.key] || ""}
              onChangeText={(v) => setState((s: any) => ({ ...s, [f.key]: v }))}
              keyboardType={f.keyboard || "default"}
              multiline={!!f.multiline}
              style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right", minHeight: f.multiline ? 60 : 44 }]}
              placeholderTextColor={th.t3}
            />
          </View>
        ))}
      </ScrollView>
      <TouchableOpacity onPress={handleSave} disabled={busy} style={[styles.primaryBtn, { backgroundColor: C.blue, opacity: busy ? 0.5 : 1 }]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>حفظ</Text>}
      </TouchableOpacity>
    </ModalShell>
  );
}

function AddVitalModal({ visible, onClose, type, unit, dualValue, onSaved, dk }: any) {
  const th = getTheme(dk);
  const [val, setVal] = useState("");
  const [val2, setVal2] = useState("");
  const [context, setContext] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (visible) { setVal(""); setVal2(""); setContext(""); } }, [visible]);

  const handleSave = async () => {
    if (!val) { showGlobalToast("القيمة مطلوبة", "error"); return; }
    setBusy(true);
    try {
      const value = dualValue ? `${val}/${val2}` : val;
      await api.health.addVital({ type, value, value_secondary: dualValue ? Number(val2) : undefined, unit, context });
      showGlobalToast("تم تسجيل القراءة", "success");
      onSaved?.();
      onClose();
    } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
    finally { setBusy(false); }
  };

  return (
    <ModalShell visible={visible} onClose={onClose} title={dualValue ? "إضافة قياس ضغط" : "إضافة قراءة سكر"} dk={dk}>
      <Text style={{ color: th.t2, fontSize: 12, marginBottom: 6, textAlign: "right" }}>القيمة {dualValue ? "(الانقباضي)" : ""} *</Text>
      <TextInput value={val} onChangeText={setVal} keyboardType="numeric" style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right" }]} placeholder={dualValue ? "120" : "95"} placeholderTextColor={th.t3} />
      {dualValue && (
        <>
          <Text style={{ color: th.t2, fontSize: 12, marginVertical: 6, textAlign: "right" }}>الانبساطي *</Text>
          <TextInput value={val2} onChangeText={setVal2} keyboardType="numeric" style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right" }]} placeholder="80" placeholderTextColor={th.t3} />
        </>
      )}
      <Text style={{ color: th.t2, fontSize: 12, marginVertical: 6, textAlign: "right" }}>السياق (اختياري)</Text>
      <TextInput value={context} onChangeText={setContext} style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right" }]} placeholder="صائم / بعد الأكل / صباحاً" placeholderTextColor={th.t3} />
      <TouchableOpacity onPress={handleSave} disabled={busy} style={[styles.primaryBtn, { backgroundColor: C.blue, opacity: busy ? 0.5 : 1, marginTop: 14 }]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>حفظ القراءة</Text>}
      </TouchableOpacity>
    </ModalShell>
  );
}

function AddReminderModal({ visible, onClose, onSaved, dk }: any) {
  const th = getTheme(dk);
  const [name, setName] = useState("");
  const [dose, setDose] = useState("1 قرص");
  const [times, setTimes] = useState("08:00,20:00");
  const [chronic, setChronic] = useState(false);
  const [refillDays, setRefillDays] = useState("30");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (visible) { setName(""); setDose("1 قرص"); setTimes("08:00,20:00"); setChronic(false); setRefillDays("30"); } }, [visible]);

  const handleSave = async () => {
    if (!name) { showGlobalToast("اسم الدواء مطلوب", "error"); return; }
    setBusy(true);
    try {
      const timesArr = times.split(",").map(s => s.trim()).filter(Boolean);
      const reminderData: any = {
        medicine_name_ar: name, dose, times: timesArr, frequency: "daily",
        chronic, source: "manual",
      };
      if (chronic && refillDays) {
        const days = parseInt(refillDays, 10) || 30;
        reminderData.refill_date = new Date(Date.now() + days * 86400000).toISOString();
        reminderData.pills_remaining = days * timesArr.length;
      }
      await api.health.createReminder(reminderData);
      showGlobalToast("تم حفظ الدواء", "success");
      onSaved?.();
      onClose();
    } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
    finally { setBusy(false); }
  };

  return (
    <ModalShell visible={visible} onClose={onClose} title="إضافة دواء جديد" dk={dk}>
      <ScrollView style={{ maxHeight: 400 }}>
        <Text style={{ color: th.t2, fontSize: 12, marginBottom: 6, textAlign: "right" }}>اسم الدواء *</Text>
        <TextInput value={name} onChangeText={setName} style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right" }]} placeholder="مثال: ميتفورمين 500" placeholderTextColor={th.t3} />
        <Text style={{ color: th.t2, fontSize: 12, marginVertical: 6, textAlign: "right" }}>الجرعة</Text>
        <TextInput value={dose} onChangeText={setDose} style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right" }]} />
        <Text style={{ color: th.t2, fontSize: 12, marginVertical: 6, textAlign: "right" }}>أوقات الجرعات (مفصولة بفاصلة)</Text>
        <TextInput value={times} onChangeText={setTimes} style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right" }]} placeholder="08:00, 14:00, 20:00" placeholderTextColor={th.t3} />
        <View style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", marginTop: 14, padding: 10, backgroundColor: th.s2, borderRadius: 10 }}>
          <Text style={{ color: th.t1, fontSize: 14, fontWeight: "600" }}>دواء مزمن (إعادة طلب تلقائية)</Text>
          <Switch value={chronic} onValueChange={setChronic} />
        </View>
        {chronic && (
          <>
            <Text style={{ color: th.t2, fontSize: 12, marginVertical: 6, textAlign: "right" }}>عدد أيام العلبة (للتذكير قبل النفاد)</Text>
            <TextInput value={refillDays} onChangeText={setRefillDays} keyboardType="numeric" style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right" }]} />
            <Text style={{ color: th.t3, fontSize: 11, textAlign: "right", marginTop: 4 }}>سننبهك قبل 3 أيام من نفاد العلبة لإعادة الطلب.</Text>
          </>
        )}
      </ScrollView>
      <TouchableOpacity onPress={handleSave} disabled={busy} style={[styles.primaryBtn, { backgroundColor: C.blue, opacity: busy ? 0.5 : 1, marginTop: 14 }]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>حفظ الدواء</Text>}
      </TouchableOpacity>
    </ModalShell>
  );
}

function EditProfileModal({ visible, onClose, profile, setProfile, dk }: any) {
  const th = getTheme(dk);
  const [blood, setBlood] = useState(profile?.blood_type || "");
  const [height, setHeight] = useState(profile?.height_cm ? String(profile.height_cm) : "");
  const [weight, setWeight] = useState(profile?.weight_kg ? String(profile.weight_kg) : "");
  const [gender, setGender] = useState(profile?.gender || "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setBlood(profile?.blood_type || "");
      setHeight(profile?.height_cm ? String(profile.height_cm) : "");
      setWeight(profile?.weight_kg ? String(profile.weight_kg) : "");
      setGender(profile?.gender || "");
    }
  }, [visible, profile]);

  const handleSave = async () => {
    setBusy(true);
    try {
      const updated = await api.medicalProfile.update({
        blood_type: blood || undefined,
        height_cm: height ? Number(height) : undefined,
        weight_kg: weight ? Number(weight) : undefined,
        gender: gender || undefined,
      });
      setProfile(updated);
      showGlobalToast("تم الحفظ", "success");
      onClose();
    } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
    finally { setBusy(false); }
  };

  return (
    <ModalShell visible={visible} onClose={onClose} title="تعديل البيانات الأساسية" dk={dk}>
      <Text style={{ color: th.t2, fontSize: 12, marginBottom: 6, textAlign: "right" }}>فصيلة الدم</Text>
      <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
        {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map(b => (
          <TouchableOpacity key={b} onPress={() => setBlood(b)} style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: blood === b ? C.blue : th.s2, borderRadius: 8 }}>
            <Text style={{ color: blood === b ? "#fff" : th.t1, fontWeight: "700" }}>{b}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={{ color: th.t2, fontSize: 12, marginBottom: 6, textAlign: "right" }}>الجنس</Text>
      <View style={{ flexDirection: "row-reverse", gap: 6, marginBottom: 12 }}>
        {[{ k: "male", l: "ذكر" }, { k: "female", l: "أنثى" }].map(g => (
          <TouchableOpacity key={g.k} onPress={() => setGender(g.k)} style={{ flex: 1, padding: 10, backgroundColor: gender === g.k ? C.blue : th.s2, borderRadius: 8, alignItems: "center" }}>
            <Text style={{ color: gender === g.k ? "#fff" : th.t1, fontWeight: "700" }}>{g.l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={{ color: th.t2, fontSize: 12, marginBottom: 6, textAlign: "right" }}>الطول (سم)</Text>
      <TextInput value={height} onChangeText={setHeight} keyboardType="numeric" style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right" }]} />
      <Text style={{ color: th.t2, fontSize: 12, marginVertical: 6, textAlign: "right" }}>الوزن (كجم)</Text>
      <TextInput value={weight} onChangeText={setWeight} keyboardType="numeric" style={[styles.input, { backgroundColor: th.s2, color: th.t1, textAlign: "right" }]} />
      <TouchableOpacity onPress={handleSave} disabled={busy} style={[styles.primaryBtn, { backgroundColor: C.blue, opacity: busy ? 0.5 : 1, marginTop: 14 }]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>حفظ التعديلات</Text>}
      </TouchableOpacity>
    </ModalShell>
  );
}

function PartialReorderModal({ visible, order, onClose, onDone, dk }: any) {
  const th = getTheme(dk);
  const [items, setItems] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (order) {
      setItems((order.items || []).map((it: any) => ({
        medicine_id: it.medicine_id,
        name_ar: it.name_ar, name_en: it.name_en,
        qty: it.qty || 1, price: it.price || 0,
        included: true,
      })));
    }
  }, [order]);

  const updateQty = (idx: number, delta: number) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, qty: Math.max(1, (it.qty || 1) + delta) } : it));
  };
  const toggle = (idx: number) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, included: !it.included } : it));
  };

  const handleSubmit = async () => {
    const finalItems = items.filter(it => it.included).map(it => ({
      medicine_id: it.medicine_id, name_ar: it.name_ar, name_en: it.name_en, qty: it.qty, price: it.price,
    }));
    if (finalItems.length === 0) { showGlobalToast("اختر عنصراً واحداً على الأقل", "error"); return; }
    setBusy(true);
    try {
      const result: any = await api.orders.reorderPartial(order.id, { items: finalItems });
      showGlobalToast("تم إنشاء طلب جديد", "success");
      onDone?.(result?.id);
    } catch (e: any) { showGlobalToast(e?.message || "فشل", "error"); }
    finally { setBusy(false); }
  };

  if (!order) return null;
  return (
    <ModalShell visible={visible} onClose={onClose} title="إعادة الطلب بتعديل" dk={dk}>
      <Text style={{ color: th.t3, fontSize: 12, textAlign: "right", marginBottom: 10 }}>اختر العناصر وعدّل الكميات قبل إرسال الطلب الجديد</Text>
      <ScrollView style={{ maxHeight: 350 }}>
        {items.map((it, idx) => (
          <View key={idx} style={[styles.reorderItemRow, { backgroundColor: it.included ? th.s2 : th.s2 + "55", opacity: it.included ? 1 : 0.4 }]}>
            <TouchableOpacity onPress={() => toggle(idx)}>
              <Text style={{ fontSize: 22 }}>{it.included ? "✅" : "⬜"}</Text>
            </TouchableOpacity>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={{ color: th.t1, fontSize: 13, fontWeight: "600", textAlign: "right" }}>{it.name_ar || "—"}</Text>
              <Text style={{ color: th.t3, fontSize: 11, textAlign: "right" }}>{it.price} ر.س</Text>
            </View>
            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
              <TouchableOpacity onPress={() => updateQty(idx, -1)} disabled={!it.included} style={[styles.qtyBtn, { backgroundColor: th.s3 }]}><Text style={{ color: th.t1, fontWeight: "700" }}>−</Text></TouchableOpacity>
              <Text style={{ color: th.t1, minWidth: 24, textAlign: "center", fontWeight: "700" }}>{it.qty}</Text>
              <TouchableOpacity onPress={() => updateQty(idx, +1)} disabled={!it.included} style={[styles.qtyBtn, { backgroundColor: th.s3 }]}><Text style={{ color: th.t1, fontWeight: "700" }}>+</Text></TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
      <TouchableOpacity onPress={handleSubmit} disabled={busy} style={[styles.primaryBtn, { backgroundColor: C.purple, opacity: busy ? 0.5 : 1, marginTop: 12 }]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>إرسال الطلب الجديد</Text>}
      </TouchableOpacity>
    </ModalShell>
  );
}

// ═════ Styles ═════
const styles = StyleSheet.create({
  safeArea: { flex: 1, paddingTop: Platform.OS === "android" ? 24 : 0 },
  brandingRow: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  brandingBadge: { backgroundColor: "rgba(0,122,255,0.1)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100 },
  brandingText: { color: C.blue, fontSize: 12, fontWeight: "600" },
  profileCard: { borderRadius: 24, padding: 18, marginBottom: 16 },
  profileHeader: { flexDirection: "row-reverse", alignItems: "center" },
  avatarCircle: { width: 60, height: 60, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center" },
  profileName: { color: "#FFFFFF", fontSize: 18, fontWeight: "700", textAlign: "right" },
  profileMeta: { color: "rgba(255,255,255,0.8)", fontSize: 12, marginTop: 2, textAlign: "right" },
  profileInsurance: { color: "rgba(255,255,255,0.9)", fontSize: 12, marginTop: 4, textAlign: "right" },
  fileNoContainer: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginTop: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.15)" },
  fileNoText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800", letterSpacing: 1 },
  reminderBar: { flexDirection: "row-reverse", alignItems: "center", padding: 12, borderRadius: 16, borderWidth: 1, marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginBottom: 10, textAlign: "right", paddingHorizontal: 2 },
  vitalMiniCard: { width: 130, padding: 12, borderRadius: 18, marginRight: 10 },
  vitalMiniHeader: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  vitalLabel: { fontSize: 11 },
  vitalValue: { fontSize: 18, fontWeight: "800", textAlign: "right" },
  chartContainer: { flexDirection: "row", height: 30, alignItems: "flex-end", justifyContent: "space-between", marginTop: 8 },
  chartBarWrapper: { flex: 1, height: "100%", justifyContent: "flex-end", marginHorizontal: 2 },
  chartBar: { width: "100%", borderRadius: 2 },
  menuListContainer: { borderRadius: 20, overflow: "hidden", marginBottom: 20 },
  menuItem: { flexDirection: "row-reverse", alignItems: "center", padding: 14, borderBottomWidth: 1 },
  menuItemIconBg: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  menuItemLabel: { fontSize: 14, fontWeight: "600", textAlign: "right" },
  menuItemSub: { fontSize: 11, marginTop: 2, textAlign: "right" },
  emergencyContainer: { alignItems: "center", marginVertical: 16 },
  emergencyButton: { backgroundColor: C.red, width: 120, height: 120, borderRadius: 60, alignItems: "center", justifyContent: "center" },
  emergencyButtonText: { color: "#FFF", fontWeight: "800", fontSize: 13, marginTop: 4 },
  headerContainer: { flexDirection: "row-reverse", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  backButton: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700" },
  subScreenCard: { borderRadius: 18, padding: 16, marginBottom: 12 },
  cardHeaderRow: { flexDirection: "row-reverse", alignItems: "center" },
  cardIconBox: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  medNameText: { fontSize: 15, fontWeight: "700", textAlign: "right" },
  medTimesRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginTop: 12 },
  timeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  cardTitle: { fontSize: 14, fontWeight: "700", marginBottom: 8, textAlign: "right" },
  readingRowItem: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", padding: 14, borderRadius: 14, marginBottom: 10 },
  badgeType: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, fontSize: 11, fontWeight: "600", overflow: "hidden" },
  readingValueText: { fontSize: 20, fontWeight: "800" },
  notesContainer: { marginTop: 10, padding: 10, borderRadius: 10, fontSize: 12, lineHeight: 18, textAlign: "right" },
  devPillsContainer: { position: "absolute", bottom: 0, left: 0, right: 0, paddingVertical: 10, borderTopWidth: 1 },
  devPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100, marginLeft: 6 },
  // Modals
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30, maxHeight: "85%" },
  input: { borderRadius: 12, padding: 12, fontSize: 14, marginBottom: 4 },
  primaryBtn: { padding: 14, borderRadius: 12, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  reorderItemRow: { flexDirection: "row-reverse", alignItems: "center", padding: 10, borderRadius: 12, marginBottom: 8 },
  qtyBtn: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
});
