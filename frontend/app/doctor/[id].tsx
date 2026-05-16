import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Image, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

// JS Date.getDay() returns 0=Sunday … 6=Saturday — order must match
const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const TIME_SLOTS = ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];

export default function DoctorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, colors, rtl, user } = useApp();
  const router = useRouter();
  const [doctor, setDoctor] = useState<any>(null);
  const [mode, setMode] = useState<"clinic" | "online" | "home">("clinic");
  const [dateIdx, setDateIdx] = useState(0);
  const [timeSlot, setTimeSlot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/doctors/${id}`).then(setDoctor).catch(() => {});
  }, [id]);

  if (!doctor) {
    return (
      <AppBackground>
        <SafeAreaView style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.text }}>{t("loading")}</Text>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const today = new Date();
  const dates = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d;
  });

  const price = doctor[`price_${mode}`] || 0;

  const book = async () => {
    if (!timeSlot) {
      Alert.alert(t("error"), t("doctor.select_time"));
      return;
    }
    setBusy(true);
    try {
      const date = dates[dateIdx].toISOString().split("T")[0];
      await api.post("/appointments", {
        doctor_id: doctor.id, mode, date, time: timeSlot,
      });
      Alert.alert("✓", "تم الحجز بنجاح");
      router.back();
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 130 }}>
          {/* Header */}
          <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
            <Pressable testID="back-btn" onPress={() => router.back()} style={{ alignSelf: rtl ? "flex-end" : "flex-start" }}>
              <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
                <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
              </GlassCard>
            </Pressable>
          </View>

          {/* Profile card */}
          <GlassCard style={{ margin: SPACING.lg, padding: SPACING.lg, alignItems: "center" }}>
            <View style={styles.avatarRing}>
              {doctor.avatar ? <Image source={{ uri: doctor.avatar }} style={styles.avatar} /> : <View style={[styles.avatar, { backgroundColor: COLORS.primary }]} />}
            </View>
            <Text style={{ color: COLORS.secondary, fontSize: 20, fontWeight: "900", marginTop: SPACING.sm }}>
              {doctor.title} {doctor.full_name_ar}
            </Text>
            <Text style={{ color: colors.textSub, fontSize: 13, marginTop: 4 }}>{doctor.specialty}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 4, textAlign: "center" }}>{doctor.credentials}</Text>

            <View style={{ flexDirection: "row", gap: SPACING.lg, marginTop: SPACING.md }}>
              <Stat icon="star" value={String(doctor.rating || "0")} label={t("doctor.rating")} />
              <Stat icon="people" value={String(doctor.reviews_count || 0)} label={t("doctor.patients_count")} />
              <Stat icon="location" value={doctor.city || ""} label={doctor.district || ""} />
            </View>
            {doctor.hospital ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: SPACING.md, backgroundColor: "rgba(170,240,209,0.2)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}>
                <Ionicons name="medkit" size={14} color={COLORS.primaryDark} />
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{doctor.hospital}</Text>
              </View>
            ) : null}
          </GlassCard>

          {/* Mode selection */}
          <Text style={{ paddingHorizontal: SPACING.lg, fontSize: 16, fontWeight: "800", color: colors.text, textAlign: rtl ? "right" : "left" }}>
            نوع الكشف
          </Text>
          <View style={{ flexDirection: rtl ? "row-reverse" : "row", paddingHorizontal: SPACING.lg, gap: SPACING.sm, marginTop: SPACING.sm }}>
            {(["clinic", "online", "home"] as const).filter(m => doctor.consultation_modes?.includes(m)).map((m) => (
              <Pressable key={m} testID={`mode-${m}`} onPress={() => setMode(m)} style={{ flex: 1 }}>
                <GlassCard style={[styles.modeCard, mode === m && { borderColor: COLORS.primary, borderWidth: 2 }]}>
                  <Ionicons name={m === "home" ? "home" : m === "online" ? "videocam" : "business"} size={20} color={mode === m ? COLORS.secondary : colors.textSub} />
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 11, marginTop: 4 }}>
                    {t(`triple_gate.${m === "clinic" ? "clinic" : m === "online" ? "online" : "home_visit"}`)}
                  </Text>
                  <Text style={{ color: COLORS.primaryDark, fontWeight: "800", fontSize: 11, marginTop: 2 }}>{doctor[`price_${m}`]} ر.س</Text>
                </GlassCard>
              </Pressable>
            ))}
          </View>

          {/* Date picker */}
          <Text style={[styles.label, { color: colors.text, textAlign: rtl ? "right" : "left" }]}>{t("doctor.select_date")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm }}>
            {dates.map((d, i) => (
              <Pressable key={i} testID={`date-${i}`} onPress={() => setDateIdx(i)}>
                <View style={[styles.dateChip, dateIdx === i && { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark }]}>
                  <Text style={{ color: dateIdx === i ? "#0A0F1C" : colors.textSub, fontSize: 10, fontWeight: "600" }}>{DAYS[d.getDay()]}</Text>
                  <Text style={{ color: dateIdx === i ? "#0A0F1C" : colors.text, fontSize: 18, fontWeight: "900" }}>{d.getDate()}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>

          {/* Time picker */}
          <Text style={[styles.label, { color: colors.text, textAlign: rtl ? "right" : "left" }]}>{t("doctor.select_time")}</Text>
          <View style={{ paddingHorizontal: SPACING.lg, flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm }}>
            {TIME_SLOTS.map((s) => (
              <Pressable key={s} testID={`time-${s}`} onPress={() => setTimeSlot(s)}>
                <View style={[styles.timeChip, timeSlot === s && { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark }]}>
                  <Text style={{ color: timeSlot === s ? "#0A0F1C" : colors.text, fontSize: 12, fontWeight: "700" }}>{s}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {/* Sticky CTA */}
        <View style={[styles.sticky, { backgroundColor: colors.bg + "ee" }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textMuted, fontSize: 11 }}>{t("doctor.consultation_price")}</Text>
            <Text style={{ color: COLORS.secondary, fontWeight: "900", fontSize: 18 }}>{price} {t("doctor.currency")}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Button testID="book-confirm" title={t("doctor.confirm_booking")} fullWidth onPress={book} loading={busy} />
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

function Stat({ icon, value, label }: any) {
  const { colors } = useApp();
  return (
    <View style={{ alignItems: "center", gap: 4 }}>
      <Ionicons name={icon} size={20} color={COLORS.secondary} />
      <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13 }}>{value}</Text>
      <Text style={{ color: colors.textMuted, fontSize: 10 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatarRing: { width: 110, height: 110, borderRadius: 55, padding: 4, borderWidth: 3, borderColor: COLORS.primary },
  avatar: { width: "100%", height: "100%", borderRadius: 52 },
  modeCard: { padding: SPACING.md, alignItems: "center", justifyContent: "center", minHeight: 90 },
  label: { fontSize: 14, fontWeight: "800", paddingHorizontal: SPACING.lg, marginTop: SPACING.lg, marginBottom: SPACING.sm },
  dateChip: { padding: 12, borderRadius: 18, minWidth: 56, alignItems: "center", borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", backgroundColor: "rgba(255,255,255,0.5)" },
  timeChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", backgroundColor: "rgba(255,255,255,0.5)" },
  sticky: { position: "absolute", bottom: 0, left: 0, right: 0, padding: SPACING.lg, flexDirection: "row", gap: SPACING.md, alignItems: "center", borderTopWidth: 1, borderColor: "rgba(170,240,209,0.4)" },
});
