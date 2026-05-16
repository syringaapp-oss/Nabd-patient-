import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, FlatList, Image, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

const CATEGORIES = [
  { key: "medications", label_ar: "أدوية", label_en: "Medications", icon: "medical" as const },
  { key: "skincare", label_ar: "العناية بالبشرة", label_en: "Skin Care", icon: "sparkles" as const },
  { key: "haircare", label_ar: "العناية بالشعر", label_en: "Hair Care", icon: "cut" as const },
  { key: "babycare", label_ar: "عناية الأطفال", label_en: "Baby Care", icon: "happy" as const },
];

export default function PharmacyScreen() {
  const { t, colors, rtl, lang, addToCart, cart } = useApp();
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [activeCat, setActiveCat] = useState<string>("medications");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const q: string[] = [`category=${activeCat}`];
    if (search) q.push(`search=${encodeURIComponent(search)}`);
    api.get(`/products?${q.join("&")}`).then(setProducts).catch(() => {});
  }, [activeCat, search]);

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <View style={[styles.header, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <Text style={[styles.title, { color: colors.text }]}>{t("home.pharmacy")}</Text>
            <Pressable testID="cart-btn" onPress={() => router.push("/cart")}>
              <GlassCard style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 }}>
                <Ionicons name="basket" size={20} color={colors.text} />
                {cart.length > 0 ? (
                  <View style={styles.badge}>
                    <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "800" }}>{cart.length}</Text>
                  </View>
                ) : null}
              </GlassCard>
            </Pressable>
          </View>

          {/* Search */}
          <GlassCard style={[styles.searchBar, { flexDirection: rtl ? "row-reverse" : "row" }]}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              testID="pharmacy-search"
              placeholder={t("search")}
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
              style={{ flex: 1, color: colors.text, fontSize: 14, textAlign: rtl ? "right" : "left", outlineStyle: "none" as any }}
            />
            <Pressable testID="pharmacy-visual-search" onPress={() => router.push("/visual-search")}>
              <Ionicons name="camera" size={18} color={COLORS.secondary} />
            </Pressable>
          </GlassCard>

          {/* Categories */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SPACING.sm, marginTop: SPACING.md }}>
            {CATEGORIES.map((c) => (
              <Pressable
                key={c.key}
                testID={`cat-${c.key}`}
                onPress={() => setActiveCat(c.key)}
              >
                <GlassCard style={[styles.catCard, activeCat === c.key && { borderColor: COLORS.primary, borderWidth: 2 }]}>
                  <Ionicons name={c.icon} size={22} color={activeCat === c.key ? COLORS.secondary : colors.textSub} />
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 11, marginTop: 4 }}>
                    {lang === "ar" ? c.label_ar : c.label_en}
                  </Text>
                </GlassCard>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={{ gap: SPACING.md, paddingHorizontal: SPACING.lg }}
          contentContainerStyle={{ paddingVertical: SPACING.md, paddingBottom: 120, gap: SPACING.md }}
          renderItem={({ item }) => (
            <Pressable
              testID={`product-${item.id}`}
              onPress={() => router.push(`/product/${item.id}`)}
              style={{ flex: 1 }}
            >
              <GlassCard style={{ padding: SPACING.sm }}>
                <View style={styles.productImgWrap}>
                  {item.image ? (
                    <Image source={{ uri: item.image }} style={styles.productImg} />
                  ) : (
                    <View style={[styles.productImg, { backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }]}>
                      <Ionicons name="medical" size={36} color="#FFF" />
                    </View>
                  )}
                  {!item.in_stock ? (
                    <View style={styles.oosTag}><Text style={{ color: "#FFF", fontSize: 10, fontWeight: "800" }}>{t("product.out_of_stock")}</Text></View>
                  ) : null}
                </View>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13, marginTop: 6 }} numberOfLines={2}>
                  {item.name_ar}
                </Text>
                {item.active_ingredient ? (
                  <Text style={{ color: COLORS.secondary, fontSize: 10, marginTop: 2 }} numberOfLines={1}>
                    {item.active_ingredient}
                  </Text>
                ) : null}
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
                  <Text style={{ color: COLORS.primaryDark, fontWeight: "900", fontSize: 14 }}>{item.price} ر.س</Text>
                  <Pressable
                    testID={`add-cart-${item.id}`}
                    disabled={!item.in_stock}
                    onPress={() => addToCart({ product_id: item.id, name_ar: item.name_ar, price: item.price, qty: 1, image: item.image })}
                  >
                    <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: item.in_stock ? COLORS.primary : "rgba(0,0,0,0.1)", alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name="add" size={18} color="#0A0F1C" />
                    </View>
                  </Pressable>
                </View>
              </GlassCard>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.md },
  title: { fontSize: 24, fontWeight: "900" },
  searchBar: { padding: 6, paddingHorizontal: 14, alignItems: "center", gap: 10, borderRadius: 30 },
  catCard: { padding: SPACING.sm, alignItems: "center", justifyContent: "center", width: 92, minHeight: 80 },
  productImgWrap: { position: "relative", borderRadius: RADIUS.lg, overflow: "hidden" },
  productImg: { width: "100%", height: 130, borderRadius: RADIUS.lg },
  oosTag: { position: "absolute", top: 6, right: 6, backgroundColor: "#E74C3C", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  badge: { position: "absolute", top: 6, right: 6, backgroundColor: "#E74C3C", width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
});
