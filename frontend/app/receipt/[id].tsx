import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, SPACING } from "@/src/theme";

export default function ReceiptScreen() {
  const { id, type = "order" } = useLocalSearchParams<{ id: string; type?: "order" | "appointment" }>();
  const { colors, rtl, user } = useApp();
  const router = useRouter();
  const [doc, setDoc] = useState<any>(null);

  useEffect(() => {
    (async () => {
      try {
        if (type === "order") {
          const orders = await api.get("/orders/mine");
          const o = orders.find((x: any) => x.id === id);
          setDoc(o);
        } else {
          const appts = await api.get("/appointments/mine");
          const a = appts.find((x: any) => x.id === id);
          setDoc(a);
        }
      } catch {}
    })();
  }, [id, type]);

  const printPage = () => {
    if (typeof window !== "undefined" && (window as any).print) {
      (window as any).print();
    }
  };

  if (!doc) {
    return (
      <AppBackground>
        <SafeAreaView style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.text }}>جاري التحميل...</Text>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const total = doc.total ?? doc.price ?? 0;
  const items = doc.items || (type === "appointment" ? [{ name: doc.doctor_name || "استشارة طبية", price: total, qty: 1 }] : []);
  const subtotal = items.reduce((s: number, i: any) => s + (i.price * (i.qty || 1)), 0);
  const fees = total - subtotal;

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
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900" }}>الفاتورة</Text>
            <Pressable testID="print-pdf" onPress={printPage}>
              <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
                <Ionicons name="print" size={20} color={COLORS.secondary} />
              </GlassCard>
            </Pressable>
          </View>
        </View>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}>
          <View style={{ backgroundColor: "#FFF", borderRadius: 20, padding: 24, gap: 14, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }}>
            {/* Header */}
            <View style={{ alignItems: "center", borderBottomWidth: 2, borderBottomColor: COLORS.primary, paddingBottom: 14, gap: 6 }}>
              <LinearGradient colors={[COLORS.primary, COLORS.secondary]} style={{ width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="medical" size={30} color="#FFF" />
              </LinearGradient>
              <Text style={{ fontSize: 22, fontWeight: "900", color: COLORS.secondary }}>نبض | Nabd</Text>
              <Text style={{ color: "#666", fontSize: 11 }}>فاتورة {type === "appointment" ? "موعد" : "طلب"}</Text>
            </View>
            {/* Info */}
            <View style={{ gap: 6 }}>
              <Row label="رقم الفاتورة" value={`#${doc.id?.substring(0, 12) || "-"}`} />
              <Row label="التاريخ" value={new Date(doc.created_at || Date.now()).toLocaleDateString("ar-SA")} />
              <Row label="العميل" value={user?.full_name || "عميل"} />
              <Row label="الهاتف" value={user?.phone || "-"} />
              <Row label="الحالة" value={doc.status || "-"} highlight />
            </View>
            {/* Items */}
            <View style={{ borderTopWidth: 1, borderTopColor: "#EEE", paddingTop: 14, gap: 6 }}>
              <Text style={{ fontWeight: "800", color: "#000" }}>العناصر</Text>
              {items.map((it: any, i: number) => (
                <View key={i} style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                  <Text style={{ color: "#333", flex: 1 }}>{it.name_ar || it.name || "-"} x{it.qty || 1}</Text>
                  <Text style={{ color: "#000", fontWeight: "700" }}>{(it.price * (it.qty || 1)).toFixed(2)} ر.س</Text>
                </View>
              ))}
            </View>
            {/* Totals */}
            <View style={{ borderTopWidth: 1, borderTopColor: "#EEE", paddingTop: 14, gap: 4 }}>
              <Row label="المجموع الفرعي" value={`${subtotal.toFixed(2)} ر.س`} />
              {fees > 0 ? <Row label="رسوم/توصيل" value={`${fees.toFixed(2)} ر.س`} /> : null}
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", paddingTop: 8, borderTopWidth: 2, borderTopColor: COLORS.primary }}>
                <Text style={{ fontWeight: "900", color: "#000", fontSize: 16 }}>الإجمالي</Text>
                <Text style={{ fontWeight: "900", color: COLORS.secondary, fontSize: 18 }}>{Number(total).toFixed(2)} ر.س</Text>
              </View>
            </View>
            {/* Footer */}
            <View style={{ alignItems: "center", marginTop: 10, gap: 4 }}>
              <View style={{ width: 60, height: 60, backgroundColor: "#000", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="qr-code" size={48} color="#FFF" />
              </View>
              <Text style={{ color: "#999", fontSize: 10, textAlign: "center" }}>شكراً لاستخدامك تطبيق نبض
Nabd Healthcare © 2026</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text style={{ color: "#666", fontSize: 12 }}>{label}</Text>
      <Text style={{ color: highlight ? COLORS.primaryDark : "#000", fontWeight: "700", fontSize: 12 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.md },
});
