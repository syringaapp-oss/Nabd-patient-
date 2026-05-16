import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, FlatList, Image, TextInput, Alert, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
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
  const [altModal, setAltModal] = useState<{ open: boolean; product?: any; alts?: any[] }>({ open: false });

  useEffect(() => {
    const q: string[] = [`category=${activeCat}`];
    if (search) q.push(`search=${encodeURIComponent(search)}`);
    api.get(`/products?${q.join("&")}`).then(setProducts).catch(() => {});
  }, [activeCat, search]);

  const showAlternatives = async (product: any) => {
    try {
      const alts = await api.get(`/products/${product.id}/alternatives`);
      setAltModal({ open: true, product, alts });
    } catch {
      setAltModal({ open: true, product, alts: [] });
    }
  };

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
              <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} style={styles.cameraBtn}>
                <Ionicons name="camera" size={18} color="#0A0F1C" />
              </LinearGradient>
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
          ListEmptyComponent={() => (
            <View style={{ alignItems: "center", padding: 40 }}>
              <Ionicons name="search-circle" size={56} color={colors.textMuted} />
              <Text style={{ color: colors.textSub, marginTop: 12 }}>لا توجد منتجات</Text>
              <Pressable testID="pharm-not-found" onPress={() => router.push("/contact")} style={{ marginTop: SPACING.md }}>
                <View style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, backgroundColor: COLORS.primary }}>
                  <Text style={{ color: "#0A0F1C", fontWeight: "800", fontSize: 12 }}>🔍 لم تجد دواءك؟ اطلب إضافته</Text>
                </View>
              </Pressable>
            </View>
          )}
          renderItem={({ item }) => {
            const oos = item.in_stock === false;
            return (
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
                    {oos ? (
                      <View style={styles.oosTag}>
                        <Ionicons name="warning" size={10} color="#FFF" />
                        <Text style={{ color: "#FFF", fontSize: 9, fontWeight: "800" }}>قد يكون ناقص</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13, marginTop: 6 }} numberOfLines={2}>
                    {item.name_ar}
                  </Text>
                  {item.active_ingredient ? (
                    <Text style={{ color: COLORS.secondary, fontSize: 10, marginTop: 2 }} numberOfLines={1}>
                      🧪 {item.active_ingredient}
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
                    <Text style={{ color: COLORS.primaryDark, fontWeight: "900", fontSize: 14 }}>{item.price} ر.س</Text>
                    {oos ? (
                      <Pressable
                        testID={`alts-${item.id}`}
                        onPress={() => showAlternatives(item)}
                      >
                        <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: "#F39C12", flexDirection: "row", alignItems: "center", gap: 3 }}>
                          <Ionicons name="swap-horizontal" size={11} color="#FFF" />
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "800" }}>بدائل</Text>
                        </View>
                      </Pressable>
                    ) : (
                      <Pressable
                        testID={`add-cart-${item.id}`}
                        onPress={() => {
                          addToCart({ product_id: item.id, name_ar: item.name_ar, price: item.price, qty: 1, image: item.image });
                        }}
                      >
                        <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}>
                          <Ionicons name="add" size={18} color="#0A0F1C" />
                        </View>
                      </Pressable>
                    )}
                  </View>
                </GlassCard>
              </Pressable>
            );
          }}
        />

        {/* Alternatives Modal */}
        <Modal visible={altModal.open} transparent animationType="slide" onRequestClose={() => setAltModal({ open: false })}>
          <Pressable style={styles.modalBg} onPress={() => setAltModal({ open: false })}>
            <Pressable onPress={() => {}}>
              <View style={[styles.modal, { backgroundColor: colors.bg }]}>
                <View style={styles.modalHandle} />
                <Text style={{ color: colors.text, fontWeight: "900", fontSize: 18, textAlign: "center", marginBottom: 6 }}>
                  بدائل لـ {altModal.product?.name_ar}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: "center", marginBottom: SPACING.md }}>
                  جميع البدائل تحتوي على نفس المادة الفعالة:{" "}
                  <Text style={{ color: COLORS.secondary, fontWeight: "800" }}>{altModal.product?.active_ingredient}</Text>
                </Text>
                <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: SPACING.sm }}>
                  {altModal.alts?.length ? altModal.alts.map((a) => (
                    <Pressable
                      key={a.id}
                      testID={`modal-alt-${a.id}`}
                      onPress={() => {
                        setAltModal({ open: false });
                        router.push(`/product/${a.id}`);
                      }}
                    >
                      <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
                        {a.image ? <Image source={{ uri: a.image }} style={{ width: 50, height: 50, borderRadius: 12 }} /> : (
                          <View style={{ width: 50, height: 50, borderRadius: 12, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}><Ionicons name="medical" size={22} color="#FFF" /></View>
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>{a.name_ar}</Text>
                          <Text style={{ color: COLORS.primaryDark, fontWeight: "800", marginTop: 4 }}>{a.price} ر.س</Text>
                        </View>
                        <Pressable
                          testID={`modal-add-${a.id}`}
                          onPress={() => {
                            addToCart({ product_id: a.id, name_ar: a.name_ar, price: a.price, qty: 1, image: a.image });
                            Alert.alert("✓", "تمت إضافة البديل");
                            setAltModal({ open: false });
                          }}
                        >
                          <View style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: COLORS.primary, flexDirection: "row", gap: 4, alignItems: "center" }}>
                            <Ionicons name="add" size={14} color="#0A0F1C" />
                            <Text style={{ color: "#0A0F1C", fontWeight: "800", fontSize: 11 }}>أضف</Text>
                          </View>
                        </Pressable>
                      </GlassCard>
                    </Pressable>
                  )) : (
                    <View style={{ alignItems: "center", padding: 30, gap: 8 }}>
                      <Ionicons name="cube-outline" size={48} color={colors.textMuted} />
                      <Text style={{ color: colors.textSub }}>لا توجد بدائل متاحة حالياً</Text>
                      <Pressable testID="modal-contact" onPress={() => { setAltModal({ open: false }); router.push("/contact"); }}>
                        <Text style={{ color: COLORS.secondary, fontWeight: "800", marginTop: 8 }}>تواصل معنا للمساعدة →</Text>
                      </Pressable>
                    </View>
                  )}
                </ScrollView>
                <Pressable testID="modal-close" onPress={() => setAltModal({ open: false })} style={{ marginTop: SPACING.md }}>
                  <View style={{ paddingVertical: 12, alignItems: "center", borderRadius: 16, backgroundColor: "rgba(0,0,0,0.05)" }}>
                    <Text style={{ color: colors.textSub, fontWeight: "700" }}>إغلاق</Text>
                  </View>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.md },
  title: { fontSize: 24, fontWeight: "900" },
  searchBar: { padding: 6, paddingHorizontal: 14, alignItems: "center", gap: 10, borderRadius: 30 },
  cameraBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  catCard: { padding: SPACING.sm, alignItems: "center", justifyContent: "center", width: 92, minHeight: 80 },
  productImgWrap: { position: "relative", borderRadius: RADIUS.lg, overflow: "hidden" },
  productImg: { width: "100%", height: 130, borderRadius: RADIUS.lg },
  oosTag: { position: "absolute", top: 6, right: 6, backgroundColor: "#E74C3C", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 3 },
  badge: { position: "absolute", top: 6, right: 6, backgroundColor: "#E74C3C", width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modal: { padding: SPACING.lg, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: "85%" },
  modalHandle: { width: 50, height: 5, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.15)", alignSelf: "center", marginBottom: SPACING.md },
});
