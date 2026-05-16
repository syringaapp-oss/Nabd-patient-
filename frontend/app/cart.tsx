import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Image, Alert, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function CartScreen() {
  const { t, colors, rtl, cart, cartTotal, removeFromCart, updateQty, clearCart, user, setUser } = useApp();
  const router = useRouter();
  const [phone, setPhone] = useState(user?.phone?.startsWith("guest-") ? "" : user?.phone || "");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState<"cash" | "card" | "insurance">("cash");
  const [busy, setBusy] = useState(false);

  const checkout = async () => {
    if (!phone || !address) {
      Alert.alert(t("error"), t("errors.fields_required"));
      return;
    }
    if (user?.is_guest && payment === "insurance") {
      Alert.alert("ℹ️", t("cart.insurance_blocked"));
      return;
    }
    setBusy(true);
    try {
      // If guest with temp phone, update it
      if (user?.is_guest && user.phone?.startsWith("guest-")) {
        const res = await api.post("/auth/guest", { phone });
        await api.setToken(res.token);
        setUser(res.user);
      }
      await api.post("/orders", {
        items: cart.map((c) => ({ product_id: c.product_id, qty: c.qty })),
        payment_method: payment,
        delivery_address: { text: address },
      });
      clearCart();
      Alert.alert("✓", "تم تأكيد طلبك بنجاح!");
      router.replace("/(patient)/home");
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    } finally {
      setBusy(false);
    }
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
            <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{t("cart.title")}</Text>
            <View style={{ width: 40 }} />
          </View>
        </View>

        {cart.length === 0 ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: SPACING.md }}>
            <Ionicons name="basket-outline" size={64} color={colors.textMuted} />
            <Text style={{ color: colors.textSub }}>{t("cart.empty")}</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 200 }}>
            {cart.map((c) => (
              <GlassCard key={c.product_id} style={{ padding: SPACING.md, marginBottom: SPACING.sm, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
                {c.image ? <Image source={{ uri: c.image }} style={{ width: 60, height: 60, borderRadius: 12 }} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "800" }} numberOfLines={2}>{c.name_ar}</Text>
                  <Text style={{ color: COLORS.primaryDark, fontWeight: "800", marginTop: 4 }}>{c.price} ر.س</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Pressable testID={`qty-dec-${c.product_id}`} onPress={() => updateQty(c.product_id, Math.max(1, c.qty - 1))}>
                    <Ionicons name="remove-circle" size={26} color={COLORS.secondary} />
                  </Pressable>
                  <Text style={{ color: colors.text, fontWeight: "800", minWidth: 20, textAlign: "center" }}>{c.qty}</Text>
                  <Pressable testID={`qty-inc-${c.product_id}`} onPress={() => updateQty(c.product_id, c.qty + 1)}>
                    <Ionicons name="add-circle" size={26} color={COLORS.secondary} />
                  </Pressable>
                </View>
                <Pressable testID={`remove-${c.product_id}`} onPress={() => removeFromCart(c.product_id)}>
                  <Ionicons name="trash" size={20} color="#E74C3C" />
                </Pressable>
              </GlassCard>
            ))}

            {/* Checkout form */}
            <GlassCard style={{ padding: SPACING.lg, marginTop: SPACING.md, gap: SPACING.md }}>
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: rtl ? "right" : "left" }}>{t("guest_checkout.title")}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: rtl ? "right" : "left" }}>{t("guest_checkout.subtitle")}</Text>

              <View>
                <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{t("cart.phone_label")}</Text>
                <View style={styles.inputBox}>
                  <TextInput testID="checkout-phone" value={phone} onChangeText={setPhone} placeholder={t("guest_checkout.phone_hint")} placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left" }]} keyboardType="phone-pad" />
                </View>
              </View>

              <View>
                <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{t("cart.location_label")}</Text>
                <View style={styles.inputBox}>
                  <TextInput testID="checkout-address" value={address} onChangeText={setAddress} placeholder="الحي، الشارع، رقم المبنى" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, textAlign: rtl ? "right" : "left", minHeight: 50 }]} multiline />
                </View>
              </View>

              <View>
                <Text style={[styles.lbl, { color: colors.textSub, textAlign: rtl ? "right" : "left" }]}>{t("cart.payment_method")}</Text>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
                  {(["cash", "card", "insurance"] as const).map((m) => (
                    <Pressable key={m} testID={`pay-${m}`} onPress={() => setPayment(m)} style={{ flex: 1 }}>
                      <View style={[styles.payOpt, payment === m && { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark }]}>
                        <Ionicons name={m === "cash" ? "cash" : m === "card" ? "card" : "shield-checkmark"} size={18} color={payment === m ? "#0A0F1C" : colors.textSub} />
                        <Text style={{ fontSize: 11, fontWeight: "700", color: payment === m ? "#0A0F1C" : colors.text, marginTop: 4 }}>{t(`cart.${m}`)}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
                {user?.is_guest && payment === "insurance" ? (
                  <Text style={{ color: "#F39C12", fontSize: 11, marginTop: 6, textAlign: rtl ? "right" : "left" }}>⚠️ {t("cart.insurance_blocked")}</Text>
                ) : null}
              </View>
            </GlassCard>
          </ScrollView>
        )}

        {/* Sticky total */}
        {cart.length > 0 ? (
          <View style={[styles.sticky, { backgroundColor: colors.bg + "ee" }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>{t("cart.total")}</Text>
              <Text style={{ color: COLORS.secondary, fontWeight: "900", fontSize: 20 }}>{cartTotal} ر.س</Text>
            </View>
            <View style={{ flex: 1.2 }}>
              <Button testID="checkout-btn" title={t("cart.checkout")} fullWidth onPress={checkout} loading={busy} />
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: "space-between", alignItems: "center" },
  lbl: { fontSize: 12, marginBottom: 4 },
  inputBox: { borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.5)" },
  input: { fontSize: 14, minHeight: 36, outlineStyle: "none" as any },
  payOpt: { padding: 10, borderRadius: 14, borderWidth: 1, borderColor: "rgba(170,240,209,0.5)", backgroundColor: "rgba(255,255,255,0.5)", alignItems: "center" },
  sticky: { position: "absolute", bottom: 0, left: 0, right: 0, padding: SPACING.lg, flexDirection: "row", gap: SPACING.md, alignItems: "center", borderTopWidth: 1, borderColor: "rgba(170,240,209,0.4)" },
});
