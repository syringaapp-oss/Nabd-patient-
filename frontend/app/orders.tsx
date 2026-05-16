import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, SPACING } from "@/src/theme";

export default function OrdersScreen() {
  const { t, colors, rtl } = useApp();
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  useEffect(() => { api.get("/orders/mine").then(setOrders).catch(() => {}); }, []);
  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
          <Pressable testID="back-btn" onPress={() => router.back()}>
            <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
              <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
            </GlassCard>
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>طلباتي</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {orders.length === 0 ? (
            <View style={{ alignItems: "center", padding: 40 }}>
              <Ionicons name="basket-outline" size={48} color={colors.textMuted} />
              <Text style={{ color: colors.textSub, marginTop: 12 }}>لا توجد طلبات</Text>
            </View>
          ) : orders.map((o) => (
            <Pressable key={o.id} testID={`order-${o.id}`} onPress={() => router.push({ pathname: "/receipt/[id]", params: { id: o.id, type: "order" } })}>
              <GlassCard style={{ padding: SPACING.md }}>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between" }}>
                  <Text style={{ color: colors.text, fontWeight: "800" }}>#{o.id.substring(0, 8)}</Text>
                  <Text style={{ color: COLORS.primaryDark, fontWeight: "800" }}>{o.total} ر.س</Text>
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 4 }}>{o.items?.length || 0} منتج • {o.status}</Text>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 6, marginTop: 8 }}>
                  <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: "rgba(46,91,255,0.12)" }}>
                    <Ionicons name="receipt" size={12} color={COLORS.secondary} />
                    <Text style={{ color: COLORS.secondary, fontSize: 10, fontWeight: "800" }}>عرض الفاتورة</Text>
                  </View>
                </View>
              </GlassCard>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}
