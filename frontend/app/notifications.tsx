import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, SPACING } from "@/src/theme";

const TYPE_ICONS: Record<string, any> = {
  info: "information-circle",
  appointment: "calendar",
  order: "basket",
  promo: "pricetag",
  alert: "warning",
};
const TYPE_COLORS: Record<string, string> = {
  info: COLORS.secondary,
  appointment: "#27AE60",
  order: "#F39C12",
  promo: "#9B59B6",
  alert: "#E74C3C",
};

export default function NotificationsScreen() {
  const { user, colors, rtl } = useApp();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.get("/notifications");
      setItems(data);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const markAll = async () => {
    await api.post("/notifications/read-all", {});
    load();
  };

  const handleTap = async (n: any) => {
    await api.post(`/notifications/${n.id}/read`, {});
    load();
  };

  const isRead = (n: any) => (n.read_by || []).includes(user?.id);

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
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>الإشعارات</Text>
            <Pressable testID="mark-all-read" onPress={markAll}>
              <Text style={{ color: COLORS.secondary, fontSize: 12, fontWeight: "800" }}>قراءة الكل</Text>
            </Pressable>
          </View>
        </View>
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100, gap: SPACING.sm }}
          ListEmptyComponent={() => (
            <View style={{ alignItems: "center", padding: 50, gap: 10 }}>
              <Ionicons name="notifications-off-outline" size={48} color={colors.textMuted} />
              <Text style={{ color: colors.textSub }}>لا توجد إشعارات</Text>
            </View>
          )}
          renderItem={({ item }) => {
            const read = isRead(item);
            const icon = TYPE_ICONS[item.type] || "information-circle";
            const c = TYPE_COLORS[item.type] || COLORS.secondary;
            return (
              <Pressable testID={`notif-${item.id}`} onPress={() => handleTap(item)}>
                <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "flex-start", gap: SPACING.md, opacity: read ? 0.7 : 1, borderLeftWidth: read ? 0 : 4, borderLeftColor: c }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c + "22", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name={icon} size={20} color={c} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: read ? "600" : "800", fontSize: 14, textAlign: rtl ? "right" : "left" }}>{item.title}</Text>
                    <Text style={{ color: colors.textSub, fontSize: 12, marginTop: 2, textAlign: rtl ? "right" : "left" }}>{item.body}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 10, marginTop: 4, textAlign: rtl ? "right" : "left" }}>{new Date(item.created_at).toLocaleString("ar-SA")}</Text>
                  </View>
                  {!read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} /> : null}
                </GlassCard>
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.md },
});
