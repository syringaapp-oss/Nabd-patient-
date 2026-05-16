import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Image, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, colors, rtl, addToCart } = useApp();
  const router = useRouter();
  const [product, setProduct] = useState<any>(null);
  const [alts, setAlts] = useState<any[]>([]);
  const [showAlts, setShowAlts] = useState(false);

  useEffect(() => {
    api.get(`/products/${id}`).then(setProduct).catch(() => {});
    api.get(`/products/${id}/alternatives`).then(setAlts).catch(() => {});
  }, [id]);

  if (!product) return <AppBackground><SafeAreaView style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Text style={{ color: colors.text }}>{t("loading")}</Text></SafeAreaView></AppBackground>;

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 150 }}>
          <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
            <Pressable testID="back-btn" onPress={() => router.back()}>
              <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20, alignSelf: rtl ? "flex-end" : "flex-start" }}>
                <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
              </GlassCard>
            </Pressable>
          </View>

          {/* Image */}
          <View style={{ paddingHorizontal: SPACING.lg, marginTop: SPACING.md }}>
            {product.image ? (
              <Image source={{ uri: product.image }} style={{ width: "100%", height: 280, borderRadius: RADIUS.xl }} />
            ) : (
              <View style={{ width: "100%", height: 280, borderRadius: RADIUS.xl, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="medical" size={64} color="#FFF" />
              </View>
            )}
          </View>

          {/* Info */}
          <View style={{ paddingHorizontal: SPACING.lg, marginTop: SPACING.lg }}>
            <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900", textAlign: rtl ? "right" : "left" }}>{product.name_ar}</Text>
            <Text style={{ color: colors.textSub, fontSize: 14, marginTop: 4, textAlign: rtl ? "right" : "left" }}>{product.name_en}</Text>

            {product.active_ingredient ? (
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 6, marginTop: SPACING.md }}>
                <View style={{ backgroundColor: COLORS.secondary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                  <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "800" }}>{t("product.active_ingredient")}</Text>
                </View>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>{product.active_ingredient}</Text>
              </View>
            ) : null}

            <Text style={{ color: colors.textSub, fontSize: 14, marginTop: SPACING.md, lineHeight: 22, textAlign: rtl ? "right" : "left" }}>
              {product.description_ar}
            </Text>

            {product.requires_prescription ? (
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 6, marginTop: SPACING.md, backgroundColor: "rgba(243,156,18,0.2)", padding: 10, borderRadius: 12 }}>
                <Ionicons name="warning" size={16} color="#F39C12" />
                <Text style={{ color: "#F39C12", fontWeight: "700", fontSize: 12 }}>{t("product.requires_prescription")}</Text>
              </View>
            ) : null}
          </View>

          {/* Alternatives - show when needed */}
          {(showAlts || !product.in_stock) && alts.length ? (
            <View style={{ paddingHorizontal: SPACING.lg, marginTop: SPACING.lg }}>
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 6, marginBottom: SPACING.sm }}>
                <Ionicons name="swap-horizontal" size={18} color={COLORS.secondary} />
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: rtl ? "right" : "left" }}>
                  {t("product.alternatives")} ({alts.length})
                </Text>
              </View>
              <Text style={{ color: colors.textMuted, fontSize: 11, marginBottom: SPACING.sm, textAlign: rtl ? "right" : "left" }}>
                جميع البدائل تحتوي على نفس المادة الفعالة
              </Text>
              {alts.map((a) => (
                <Pressable key={a.id} testID={`alt-${a.id}`} onPress={() => router.replace(`/product/${a.id}`)}>
                  <GlassCard style={{ padding: SPACING.md, marginBottom: SPACING.sm, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
                    {a.image ? <Image source={{ uri: a.image }} style={{ width: 60, height: 60, borderRadius: 12 }} /> : (
                      <View style={{ width: 60, height: 60, borderRadius: 12, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}><Ionicons name="medical" size={24} color="#FFF" /></View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "800" }}>{a.name_ar}</Text>
                      <Text style={{ color: COLORS.primaryDark, fontWeight: "800", marginTop: 4 }}>{a.price} ر.س</Text>
                      {a.in_stock ? <Text style={{ color: "#27AE60", fontSize: 10, fontWeight: "700", marginTop: 2 }}>✓ متوفر</Text> : <Text style={{ color: "#F39C12", fontSize: 10, fontWeight: "700", marginTop: 2 }}>⚠ قد يكون ناقص</Text>}
                    </View>
                    <Pressable
                      testID={`add-alt-${a.id}`}
                      onPress={() => {
                        addToCart({ product_id: a.id, name_ar: a.name_ar, price: a.price, qty: 1, image: a.image });
                        Alert.alert("✓", "تمت إضافة البديل");
                      }}
                    >
                      <View style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: COLORS.primary }}>
                        <Ionicons name="add-circle" size={18} color="#0A0F1C" />
                      </View>
                    </Pressable>
                  </GlassCard>
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>

        {/* Sticky CTA */}
        <View style={[styles.sticky, { backgroundColor: colors.bg + "ee" }]}>
          {alts.length > 0 ? (
            <Pressable testID="show-alts-btn" onPress={() => setShowAlts(!showAlts)} style={{ flex: 1 }}>
              <View style={{ paddingVertical: 12, borderRadius: 28, borderWidth: 1.5, borderColor: COLORS.secondary, alignItems: "center" }}>
                <Text style={{ color: COLORS.secondary, fontWeight: "800", fontSize: 13 }}>{t("product.show_alternatives")}</Text>
              </View>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Button
              testID="add-to-cart-btn"
              title={`${t("product.add_to_cart")} • ${product.price} ر.س`}
              fullWidth
              disabled={!product.in_stock}
              onPress={() => {
                addToCart({ product_id: product.id, name_ar: product.name_ar, price: product.price, qty: 1, image: product.image });
                Alert.alert("✓", "تمت الإضافة");
              }}
            />
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  sticky: { position: "absolute", bottom: 0, left: 0, right: 0, padding: SPACING.lg, flexDirection: "row", gap: SPACING.md, alignItems: "center", borderTopWidth: 1, borderColor: "rgba(170,240,209,0.4)" },
});
