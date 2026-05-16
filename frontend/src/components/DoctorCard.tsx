import React from "react";
import { View, Text, StyleSheet, Pressable, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { GlassCard } from "./GlassCard";
import { Button } from "./Button";
import { useApp } from "@/src/contexts/AppContext";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

interface Doctor {
  id: string;
  full_name_ar: string;
  specialty: string;
  title: string;
  sub_specialties: string[];
  hospital?: string;
  city: string;
  district: string;
  price_clinic?: number;
  price_online?: number;
  price_home?: number;
  rating: number;
  reviews_count: number;
  avatar?: string;
  available_today?: boolean;
  next_slot?: string;
  wait_time_min?: number;
}

export function DoctorCard({ doctor }: { doctor: Doctor }) {
  const { colors, t, rtl } = useApp();
  const router = useRouter();
  const minPrice = Math.min(
    ...[doctor.price_clinic, doctor.price_online, doctor.price_home]
      .filter((p) => typeof p === "number" && p! > 0) as number[]
  );

  return (
    <Pressable
      testID={`doctor-card-${doctor.id}`}
      onPress={() => router.push(`/doctor/${doctor.id}`)}
      style={{ marginBottom: SPACING.base, marginTop: 30 }}
    >
      <GlassCard style={{ padding: SPACING.base, paddingTop: 30 }} radius={RADIUS.xl}>
        <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "flex-start", gap: SPACING.md }}>
          {/* Avatar protruding above card */}
          <View style={[styles.avatarRing, { marginTop: -50, marginBottom: -10 }]}>
            {doctor.avatar ? (
              <Image source={{ uri: doctor.avatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }]}>
                <Ionicons name="person" size={32} color="#0A0F1C" />
              </View>
            )}
          </View>

          {/* Center info */}
          <View style={{ flex: 1, alignItems: rtl ? "flex-end" : "flex-start" }}>
            <Text style={[styles.name, { color: COLORS.secondary, textAlign: rtl ? "right" : "left" }]} numberOfLines={1}>
              {doctor.title} {doctor.full_name_ar}
            </Text>
            <Text style={[styles.spec, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]} numberOfLines={1}>
              {doctor.specialty}{doctor.sub_specialties?.length ? ` • ${doctor.sub_specialties[0]}` : ""}
            </Text>
            {/* Rating */}
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 4, marginTop: 4 }}>
              {[1, 2, 3, 4, 5].map((i) => (
                <Ionicons key={i} name="star" size={12} color={i <= Math.round(doctor.rating || 0) ? COLORS.star : "rgba(0,0,0,0.15)"} />
              ))}
              <Text style={{ fontSize: 11, color: colors.textMuted, marginLeft: 4 }}>
                ({doctor.reviews_count || 0})
              </Text>
            </View>
            {/* Location & price */}
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md, marginTop: 6, flexWrap: "wrap" }}>
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 3 }}>
                <Ionicons name="location" size={11} color={colors.textMuted} />
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{doctor.city} - {doctor.district}</Text>
              </View>
              {minPrice && minPrice !== Infinity ? (
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 3 }}>
                  <Ionicons name="pricetag" size={11} color={COLORS.secondary} />
                  <Text style={{ fontSize: 11, fontWeight: "700", color: COLORS.secondary }}>
                    {t("doctor.from")} {minPrice} {t("doctor.currency")}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {/* Hospital strip */}
        {doctor.hospital ? (
          <View style={[styles.hospitalStrip, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <Ionicons name="medkit" size={12} color={COLORS.primaryDark} />
            <Text style={{ fontSize: 11, color: colors.text, fontWeight: "600", flex: 1, textAlign: rtl ? "right" : "left" }} numberOfLines={1}>
              {doctor.hospital}
            </Text>
            {doctor.available_today && doctor.next_slot ? (
              <Text style={{ fontSize: 10, color: COLORS.primaryDark, fontWeight: "700" }}>
                {t("doctor.available_today")} • {doctor.next_slot}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Book Now floating button */}
        <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "flex-end", marginTop: SPACING.sm }}>
          <Button
            testID={`doctor-card-book-${doctor.id}`}
            title={t("doctor.book_now")}
            size="sm"
            variant="primary"
            onPress={() => router.push(`/doctor/${doctor.id}`)}
            icon={<Ionicons name="calendar" size={14} color="#0A0F1C" />}
          />
        </View>
      </GlassCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avatarRing: {
    width: 78, height: 78, borderRadius: 39,
    padding: 3,
    borderWidth: 2,
    borderColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
  },
  avatar: {
    width: "100%", height: "100%", borderRadius: 36,
  },
  name: { fontSize: 16, fontWeight: "800" },
  spec: { fontSize: 12, marginTop: 2 },
  hospitalStrip: {
    marginTop: 10, paddingVertical: 6, paddingHorizontal: 10,
    backgroundColor: "rgba(170,240,209,0.18)",
    borderRadius: RADIUS.md,
    alignItems: "center", gap: 6,
  },
});
