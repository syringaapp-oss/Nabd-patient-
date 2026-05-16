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

export default function ProviderChats() {
  const { colors, rtl } = useApp();
  const router = useRouter();
  const [appts, setAppts] = useState<any[]>([]);
  useEffect(() => { api.get("/appointments/mine").then(setAppts).catch(() => {}); }, []);

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>المحادثات</Text>
          <Text style={{ color: colors.textSub, fontSize: 12, marginTop: 2 }}>تغلق المحادثة تلقائياً بعد 30 دقيقة من إنهاء الاستشارة</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100, gap: SPACING.sm }}>
          {appts.length === 0 ? (
            <View style={{ alignItems: "center", padding: 40 }}>
              <Ionicons name="chatbubbles-outline" size={48} color={colors.textMuted} />
              <Text style={{ color: colors.textSub, marginTop: 12 }}>لا توجد محادثات</Text>
            </View>
          ) : appts.map((a) => (
            <Pressable key={a.id} testID={`prov-chat-${a.id}`} onPress={() => router.push(`/chat/${a.id}`)}>
              <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: SPACING.md }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="person" size={20} color="#0A0F1C" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>{a.patient_name || "مريض"}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>{a.date} • {a.time} • {a.status}</Text>
                </View>
                <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={20} color={colors.textMuted} />
              </GlassCard>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}
