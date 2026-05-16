import React from "react";
import { View, Text, StyleSheet, Pressable, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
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
    ...([doctor.price_clinic, doctor.price_online, doctor.price_home].filter(
      (p) => typeof p === "number" && p! > 0
    ) as number[])
  );
  const photoSide = rtl ? "right" : "left";
  const goClinic = () => {
    if (!doctor.hospital) return;
    const slug = encodeURIComponent(doctor.hospital.replace(/\s+/g, "-"));
    router.push(`/clinic/${slug}`);
  };

  return (
    <Pressable
      testID={`doctor-card-${doctor.id}`}
      onPress={() => router.push(`/doctor/${doctor.id}`)}
      style={{ marginBottom: SPACING.lg }}
    >
      <View style={[styles.card, { backgroundColor: colors.bg }]}>
        <View style={{ flexDirection: rtl ? "row-reverse" : "row" }}>
          {/* Photo (no circle, rectangular with rounded corners) */}
          <View style={styles.photoWrap}>
            {doctor.avatar ? (
              <Image source={{ uri: doctor.avatar }} style={styles.photo} resizeMode="cover" />
            ) : (
              <View style={[styles.photo, { backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }]}>
                <Ionicons name="person" size={42} color="#0A0F1C" />
              </View>
            )}
          </View>

          {/* Info column */}
          <View style={{ flex: 1, padding: SPACING.md, gap: 4 }}>
            <Text style={[styles.name, { textAlign: rtl ? "right" : "left" }]} numberOfLines={1}>
              {doctor.title} {doctor.full_name_ar}
            </Text>
            <Text style={[styles.spec, { color: colors.text, textAlign: rtl ? "right" : "left" }]} numberOfLines={2}>
              {doctor.specialty}
              {doctor.sub_specialties?.length ? ` • ${doctor.sub_specialties.slice(0, 2).join("، ")}` : ""}
            </Text>

            {/* Hospital - clickable */}
            {doctor.hospital ? (
              <Pressable testID={`doctor-clinic-${doctor.id}`} onPress={goClinic}>
                <View style={[styles.hospitalRow, { flexDirection: rtl ? "row-reverse" : "row" }]}>
                  <Ionicons name="business" size={12} color={COLORS.primaryDark} />
                  <Text style={[styles.hospitalText, { textAlign: rtl ? "right" : "left" }]} numberOfLines={1}>
                    {doctor.hospital}
                  </Text>
                  <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={12} color={COLORS.primaryDark} />
                </View>
              </Pressable>
            ) : null}

            {/* Rating */}
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 3, marginTop: 2 }}>
              {[1, 2, 3, 4, 5].map((i) => (
                <Ionicons key={i} name="star" size={11} color={i <= Math.round(doctor.rating || 0) ? COLORS.star : "rgba(0,0,0,0.15)"} />
              ))}
              <Text style={{ fontSize: 10, color: colors.textMuted, marginHorizontal: 3 }}>({doctor.reviews_count || 0})</Text>
            </View>

            {/* Bottom row: city + book button */}
            <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", marginTop: 8, gap: SPACING.sm }}>
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 3, flex: 1 }}>
                <Ionicons name="location" size={11} color={colors.textMuted} />
                <Text style={{ fontSize: 10, color: colors.textMuted }} numberOfLines={1}>
                  {doctor.city} - {doctor.district}
                </Text>
              </View>
              <Pressable testID={`doctor-card-book-${doctor.id}`} onPress={() => router.push(`/doctor/${doctor.id}`)}>
                <View style={styles.bookBtn}>
                  <Text style={styles.bookBtnText}>{t("doctor.book_now")}</Text>
                </View>
              </Pressable>
            </View>

            {/* Available today strip */}
            {doctor.available_today ? (
              <View style={[styles.availStrip, { flexDirection: rtl ? "row-reverse" : "row" }]}>
                <Ionicons name="checkmark-circle" size={12} color={COLORS.primaryDark} />
                <Text style={styles.availText} numberOfLines={1}>
                  متاح اليوم{doctor.next_slot ? ` من ${doctor.next_slot}` : ""}
                </Text>
                {minPrice && minPrice !== Infinity ? (
                  <Text style={styles.priceText}>
                    {t("doctor.from")} {minPrice} {t("doctor.currency")}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  photoWrap: {
    width: 120,
    minHeight: 150,
    backgroundColor: "#F4F4F4",
  },
  photo: { width: "100%", height: "100%" },
  name: { fontSize: 16, fontWeight: "900", color: COLORS.secondary },
  spec: { fontSize: 12, fontWeight: "500", lineHeight: 16 },
  hospitalRow: {
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: "rgba(170,240,209,0.25)",
    borderRadius: 8,
    alignSelf: "flex-start",
    marginVertical: 2,
  },
  hospitalText: { fontSize: 11, color: COLORS.primaryDark, fontWeight: "700", maxWidth: 140 },
  bookBtn: {
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#E74C3C",
  },
  bookBtnText: { color: "#FFF", fontWeight: "800", fontSize: 13 },
  availStrip: {
    marginTop: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: "rgba(170,240,209,0.45)",
    borderRadius: 10,
    alignItems: "center",
    gap: 4,
  },
  availText: { fontSize: 10, color: COLORS.primaryDark, fontWeight: "700", flex: 1 },
  priceText: { fontSize: 10, color: COLORS.secondary, fontWeight: "800" },
});
