import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, FlatList } from "react-native";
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

const CATS = [
  { key: "all", label: "الكل", icon: "apps" as const },
  { key: "xray", label: "أشعة سينية", icon: "scan" as const },
  { key: "ultrasound", label: "موجات صوتية", icon: "radio" as const },
  { key: "mri", label: "رنين مغناطيسي", icon: "magnet" as const },
  { key: "ct", label: "مقطعية", icon: "layers" as const },
  { key: "mammogram", label: "ماموجرام", icon: "woman" as const },
  { key: "bone", label: "كثافة عظام", icon: "barbell" as const },
];

const CAT_ICONS: Record<string, any> = {
  xray: "scan",
  ultrasound: "radio",
  mri: "magnet",
  ct: "layers",
  mammogram: "woman",
  bone: "barbell",
};

type Item = { id: string; ar: string; en: string; category: string; price: number };

export default function RadiologyScreen() {
  const { t, colors, rtl, lang, addToCart } = useApp();
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("all");
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  useEffect(() => {
    api.get("/ref/radiology").then(setItems).catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    let arr = items;
    if (cat !== "all") arr = arr.filter((x) => x.category === cat);
    if (search) {
      const s = search.toLowerCase();
      arr = arr.filter((x) => x.ar.toLowerCase().includes(s) || x.en.toLowerCase().includes(s));
    }
    return arr;
  }, [items, cat, search]);

  const total = items.filter((x) => selected[x.id]).reduce((s, x) => s + x.price, 0);
  const count = Object.values(selected).filter(Boolean).length;

  const bookSelected = () => {
    const sel = items.filter((x) => selected[x.id]);
    sel.forEach((x) => addToCart({ product_id: x.id, name_ar: x.ar, price: x.price, qty: 1 }));
    setSelected({});
    router.push("/cart");
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <View style={[styles.header, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <Pressable testID="back-btn" onPress={() => router.back()}>
              <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
                <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
              </GlassCard>
            </Pressable>
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{t("home.radiology")}</Text>
              <Text style={{ color: colors.textSub, fontSize: 11 }}>{items.length} خدمة متاحة</Text>
            </View>
            <View style={{ width: 40 }} />
          </View>

          <GlassCard style={[styles.searchBar, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              testID="rad-search"
              placeholder="ابحث عن أشعة..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
              style={{ flex: 1, color: colors.text, fontSize: 14, textAlign: rtl ? "right" : "left", outlineStyle: "none" as any }}
            />
          </GlassCard>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginVertical: SPACING.sm }}>
            {CATS.map((c) => (
              <Pressable key={c.key} testID={`rad-cat-${c.key}`} onPress={() => setCat(c.key)}>
                <View style={[styles.chip, cat === c.key && styles.chipActive, { flexDirection: "row", alignItems: "center", gap: 6 }]}>
                  <Ionicons name={c.icon} size={14} color={cat === c.key ? "#0A0F1C" : colors.textSub} />
                  <Text style={{ color: cat === c.key ? "#0A0F1C" : colors.text, fontWeight: "700", fontSize: 12 }}>{c.label}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: count > 0 ? 140 : 100, gap: SPACING.sm }}
          renderItem={({ item }) => {
            const isSel = !!selected[item.id];
            return (
              <Pressable testID={`rad-${item.id}`} onPress={() => setSelected((s) => ({ ...s, [item.id]: !s[item.id] }))}>
                <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md, borderColor: isSel ? COLORS.primaryDark : "rgba(170,240,209,0.4)", borderWidth: isSel ? 2 : 1 }}>
                  <LinearGradient colors={isSel ? [COLORS.primary, COLORS.primaryDark] : ["rgba(243,156,18,0.15)", "rgba(243,156,18,0.05)"]} style={styles.icon}>
                    <Ionicons name={CAT_ICONS[item.category] || "scan"} size={20} color={isSel ? "#0A0F1C" : "#F39C12"} />
                  </LinearGradient>
                  <View style={{ flex: 1, alignItems: rtl ? "flex-end" : "flex-start" }}>
                    <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>{lang === "ar" ? item.ar : item.en}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>{item.category.toUpperCase()}</Text>
                  </View>
                  <View style={{ alignItems: "center" }}>
                    <Text style={{ color: COLORS.primaryDark, fontWeight: "900", fontSize: 15 }}>{item.price} ر.س</Text>
                    <Ionicons name={isSel ? "checkmark-circle" : "add-circle-outline"} size={20} color={isSel ? COLORS.primaryDark : colors.textMuted} />
                  </View>
                </GlassCard>
              </Pressable>
            );
          }}
          ListEmptyComponent={() => (
            <View style={{ alignItems: "center", paddingVertical: 40 }}>
              <Ionicons name="search-circle" size={56} color={colors.textMuted} />
              <Text style={{ color: colors.textSub, marginTop: 12 }}>لا توجد نتائج</Text>
            </View>
          )}
        />

        {count > 0 ? (
          <View style={[styles.sticky, { backgroundColor: colors.bg + "ee" }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>{count} خدمة محددة</Text>
              <Text style={{ color: COLORS.secondary, fontWeight: "900", fontSize: 18 }}>{total} ر.س</Text>
            </View>
            <View style={{ flex: 1.2 }}>
              <Button testID="rad-book" title="إضافة وحجز" fullWidth onPress={bookSelected} icon={<Ionicons name="basket" size={16} color="#0A0F1C" />} />
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.md },
  searchBar: { padding: 6, paddingHorizontal: 14, alignItems: "center", gap: 10, borderRadius: 30 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.5)", borderWidth: 1, borderColor: "rgba(170,240,209,0.5)" },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  sticky: { position: "absolute", bottom: 0, left: 0, right: 0, padding: SPACING.lg, flexDirection: "row", gap: SPACING.md, alignItems: "center", borderTopWidth: 1, borderColor: "rgba(170,240,209,0.4)" },
});
