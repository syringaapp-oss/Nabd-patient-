import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Image, RefreshControl, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

const SERVICE_ITEMS = [
  { key: "doctors", icon: "medkit" as const, route: "/(patient)/doctors", color: COLORS.secondary },
  { key: "pharmacy", icon: "basket" as const, route: "/(patient)/pharmacy", color: COLORS.primaryDark },
  { key: "labs", icon: "flask" as const, route: "/labs", color: "#9B59B6" },
  { key: "radiology", icon: "scan" as const, route: "/radiology", color: "#F39C12" },
];

const SPEC_ICONS: Record<string, any> = {
  "جلدية": "color-palette", "أسنان": "happy-outline", "أطفال": "balloon",
  "نفسي": "bulb", "قلب وأوعية دموية": "heart", "عظام": "fitness",
  "عيون": "eye", "نساء وتوليد": "female", "تغذية": "nutrition",
  "أنف وأذن وحنجرة": "headset", "مخ وأعصاب": "git-network",
  "باطنة": "body", "أورام": "ribbon", "كلى": "water", "مسالك بولية": "flask",
  "أمراض دم": "thermometer", "قلب": "heart", "جراحة تجميل": "diamond",
  "جراحة أطفال": "cut", "ذكورة وعقم": "male", "سكر وغدد صماء": "pulse",
  "طب الأسرة": "people", "طب المسنين": "accessibility", "طب تقويمي": "settings",
  "علاج الآلام": "bandage", "علاج طبيعي": "walk", "معامل تحاليل": "beaker",
  "مراكز أشعة": "scan", "جراحة السمنة ومناظير": "barbell"
};

export default function HomeScreen() {
  const { t, colors, rtl, user, lang } = useApp();
  const router = useRouter();
  const [doctors, setDoctors] = useState<any[]>([]);
  const [specialties, setSpecialties] = useState<any[]>([]);
  const [scarcity, setScarcity] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [notifBadge, setNotifBadge] = useState(0);

  const load = async () => {
    try {
      const [d, s, sc] = await Promise.all([
        api.get("/doctors"),
        api.get("/ref/specialties"),
        api.get("/products/scarcity/all"),
      ]);
      setDoctors(d.slice(0, 5));
      setSpecialties(s);
      setScarcity(sc);
      if (user && !user.is_guest) {
        try {
          const notifs = await api.get("/notifications");
          const unread = notifs.filter((n: any) => !(n.read_by || []).includes(user.id));
          setNotifBadge(unread.length);
        } catch {}
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => { load(); }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const greetingName = user?.is_guest ? t("home.guest_name") : (user?.full_name || "").split(" ")[0];

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.secondary} />}
        >
          {/* Header */}
          <View style={[styles.header, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <View style={{ flex: 1, alignItems: rtl ? "flex-end" : "flex-start" }}>
              <Text style={{ color: colors.textSub, fontSize: 13 }}>{t("home.hello")} 👋</Text>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{greetingName}</Text>
            </View>
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 8 }}>
              <Pressable testID="home-notif-btn" onPress={() => router.push("/notifications")}>
                <GlassCard style={styles.iconBtn}>
                  <Ionicons name="notifications" size={22} color={colors.text} />
                  {(notifBadge || 0) > 0 ? (
                    <View style={{ position: "absolute", top: 6, right: 6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: "#E74C3C", alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
                      <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "800" }}>{notifBadge}</Text>
                    </View>
                  ) : null}
                </GlassCard>
              </Pressable>
              <Pressable testID="home-settings-btn" onPress={() => router.push("/(patient)/profile")}>
                <GlassCard style={styles.iconBtn}>
                  <Ionicons name="settings-outline" size={22} color={colors.text} />
                </GlassCard>
              </Pressable>
            </View>
          </View>

          {/* Search bar */}
          <View style={{ paddingHorizontal: SPACING.lg, marginTop: SPACING.md }}>
            <GlassCard style={[styles.searchBar, { flexDirection: rtl ? "row-reverse" : "row" }]}>
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                testID="home-search-input"
                placeholder={t("home.search_placeholder")}
                placeholderTextColor={colors.textMuted}
                value={search}
                onChangeText={setSearch}
                onSubmitEditing={() => router.push({ pathname: "/(patient)/doctors", params: { search } })}
                style={{ flex: 1, color: colors.text, fontSize: 14, textAlign: rtl ? "right" : "left", outlineStyle: "none" as any }}
              />
              <Pressable testID="home-visual-search-btn" onPress={() => router.push("/visual-search")}>
                <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} style={styles.cameraBtn}>
                  <Ionicons name="camera" size={18} color="#0A0F1C" />
                </LinearGradient>
              </Pressable>
            </GlassCard>
          </View>

          {/* AI Triage Banner */}
          <View style={{ paddingHorizontal: SPACING.lg, marginTop: SPACING.md }}>
            <Pressable testID="home-ai-triage-btn" onPress={() => router.push("/ai-triage")}>
              <LinearGradient colors={["#9B59B6", COLORS.secondary]} style={{ padding: 14, borderRadius: 18, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 10 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="sparkles" size={22} color="#FFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: "#FFF", fontWeight: "900", fontSize: 14 }}>المساعد الذكي AI</Text>
                  <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 11 }}>اكتب أعراضك واحصل على التخصص المناسب 🧠</Text>
                </View>
                <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={20} color="#FFF" />
              </LinearGradient>
            </Pressable>
          </View>

          {/* Scarcity alert banner */}
          {scarcity.length > 0 ? (
            <View style={{ paddingHorizontal: SPACING.lg, marginTop: SPACING.md }}>
              <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.sm, borderColor: "#F39C12", borderWidth: 1.5 }}>
                <Ionicons name="warning" size={20} color="#F39C12" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "800", color: colors.text, fontSize: 13 }}>{t("home.scarcity_alert")}</Text>
                  <Text style={{ color: colors.textSub, fontSize: 11 }}>{scarcity.length} منتجات في النقص</Text>
                </View>
              </GlassCard>
            </View>
          ) : null}

          {/* Service Triple-Gate */}
          <Text style={[styles.section, { color: colors.text, textAlign: rtl ? "right" : "left" }]}>{t("home.services")}</Text>
          <View style={[styles.servicesGrid, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            {SERVICE_ITEMS.map((s) => (
              <Pressable
                key={s.key}
                testID={`service-${s.key}`}
                onPress={() => router.push(s.route as any)}
                style={{ flex: 1 }}
              >
                <GlassCard style={[styles.serviceCard]}>
                  <LinearGradient colors={[s.color, COLORS.secondary]} style={styles.serviceIconWrap}>
                    <Ionicons name={s.icon} size={26} color="#FFF" />
                  </LinearGradient>
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 12, marginTop: 8 }}>
                    {t(`home.${s.key}`)}
                  </Text>
                </GlassCard>
              </Pressable>
            ))}
          </View>

          {/* Specialties */}
          <View style={[styles.rowBetween, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <Text style={[styles.section, { color: colors.text, marginTop: 0 }]}>{t("home.specialties")}</Text>
            <Pressable onPress={() => router.push("/(patient)/doctors")}>
              <Text style={{ color: COLORS.secondary, fontSize: 13, fontWeight: "600" }}>{t("see_all")}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm }} style={{ marginTop: SPACING.sm }}>
            {specialties.map((s) => (
              <Pressable
                key={s.id}
                testID={`specialty-${s.ar}`}
                onPress={() => router.push({ pathname: "/(patient)/doctors", params: { specialty: s.ar } })}
              >
                <GlassCard style={styles.specCard}>
                  <View style={styles.specIconBg}>
                    <Ionicons name={(SPEC_ICONS[s.ar] || "medical")} size={22} color={COLORS.secondary} />
                  </View>
                  <Text style={{ color: colors.text, fontSize: 11, fontWeight: "700", textAlign: "center" }} numberOfLines={2}>
                    {lang === "ar" ? s.ar : s.en}
                  </Text>
                </GlassCard>
              </Pressable>
            ))}
          </ScrollView>

          {/* Top doctors */}
          <View style={[styles.rowBetween, { flexDirection: rtl ? "row-reverse" : "row", marginTop: SPACING.lg }]}>
            <Text style={[styles.section, { color: colors.text, marginTop: 0 }]}>{t("home.top_doctors")}</Text>
            <Pressable onPress={() => router.push("/(patient)/doctors")}>
              <Text style={{ color: COLORS.secondary, fontSize: 13, fontWeight: "600" }}>{t("see_all")}</Text>
            </Pressable>
          </View>
          <View style={{ paddingHorizontal: SPACING.lg, marginTop: SPACING.sm }}>
            {doctors.map((d) => (
              <Pressable key={d.id} testID={`home-doctor-${d.id}`} onPress={() => router.push(`/doctor/${d.id}`)}>
                <GlassCard style={{ padding: SPACING.md, marginBottom: SPACING.sm, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
                  <View style={styles.avatarRing}>
                    {d.avatar ? <Image source={{ uri: d.avatar }} style={styles.avatar} /> : <View style={[styles.avatar, { backgroundColor: COLORS.primary }]} />}
                  </View>
                  <View style={{ flex: 1, alignItems: rtl ? "flex-end" : "flex-start" }}>
                    <Text style={{ color: COLORS.secondary, fontWeight: "800", fontSize: 14 }}>{d.title} {d.full_name_ar}</Text>
                    <Text style={{ color: colors.textSub, fontSize: 11, marginTop: 2 }}>{d.specialty}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, marginTop: 4 }}>
                      <Ionicons name="star" size={12} color={COLORS.star} />
                      <Text style={{ color: colors.text, fontSize: 11, fontWeight: "700" }}>{d.rating}</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 10 }}>• {d.city}</Text>
                    </View>
                  </View>
                  <View style={{ alignItems: "center" }}>
                    <Text style={{ color: COLORS.primaryDark, fontWeight: "900", fontSize: 14 }}>{d.price_clinic || d.price_online} ر.س</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 10 }}>{t("doctor.from")}</Text>
                  </View>
                </GlassCard>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, alignItems: "center" },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 },
  searchBar: { padding: 6, paddingHorizontal: 14, alignItems: "center", gap: 10, borderRadius: 30 },
  cameraBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  section: { fontSize: 17, fontWeight: "800", paddingHorizontal: SPACING.lg, marginTop: SPACING.lg },
  servicesGrid: { paddingHorizontal: SPACING.lg, gap: SPACING.sm, marginTop: SPACING.sm },
  serviceCard: { padding: SPACING.md, alignItems: "center", justifyContent: "center", minHeight: 90 },
  serviceIconWrap: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  rowBetween: { paddingHorizontal: SPACING.lg, justifyContent: "space-between", alignItems: "center", marginTop: SPACING.lg },
  specCard: { padding: SPACING.sm, alignItems: "center", justifyContent: "center", width: 86, minHeight: 86, gap: 4 },
  specIconBg: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(46,91,255,0.12)", alignItems: "center", justifyContent: "center" },
  avatarRing: { width: 56, height: 56, borderRadius: 28, padding: 2, borderWidth: 2, borderColor: COLORS.primary },
  avatar: { width: "100%", height: "100%", borderRadius: 26 },
});
