import React, { useEffect, useState, useRef } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, KeyboardAvoidingView, Platform, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function ChatScreen() {
  const { id: roomId } = useLocalSearchParams<{ id: string }>();
  const { t, colors, rtl, user } = useApp();
  const router = useRouter();
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [isActive, setIsActive] = useState(true);
  const scrollRef = useRef<ScrollView>(null);

  const load = async () => {
    try {
      const res = await api.get(`/chats/${roomId}/messages`);
      setMessages(res.messages || []);
      setIsActive(res.is_active);
    } catch {}
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, [roomId]);

  const send = async () => {
    if (!text.trim()) return;
    try {
      await api.post(`/chats/${roomId}/messages`, { text });
      setText("");
      load();
    } catch (e: any) {
      // silent
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <GlassCard style={[styles.header, { flexDirection: rtl ? "row-reverse" : "row" }]} radius={0}>
          <Pressable testID="back-btn" onPress={() => router.back()}>
            <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={22} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={{ color: colors.text, fontWeight: "800" }}>المحادثة</Text>
            <Text style={{ color: isActive ? COLORS.primaryDark : "#E74C3C", fontSize: 11 }}>{isActive ? "● نشط" : "● مغلق"}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable testID="voice-call" onPress={() => router.push({ pathname: "/call/[channel]", params: { channel: id, mode: "audio" } })}><LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} style={styles.callBtn}><Ionicons name="call" size={16} color="#0A0F1C" /></LinearGradient></Pressable>
            <Pressable testID="video-call" onPress={() => router.push({ pathname: "/call/[channel]", params: { channel: id, mode: "video" } })}><LinearGradient colors={[COLORS.secondary, "#5B7FFF"]} style={styles.callBtn}><Ionicons name="videocam" size={16} color="#FFF" /></LinearGradient></Pressable>
          </View>
        </GlassCard>

        {/* Doodle wallpaper effect */}
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.05, alignItems: "center", justifyContent: "center" }} pointerEvents="none">
          <Text style={{ fontSize: 200, color: COLORS.primary }}>💊</Text>
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
          <ScrollView ref={scrollRef} contentContainerStyle={{ padding: SPACING.md, gap: 8 }} onContentSizeChange={() => scrollRef.current?.scrollToEnd()}>
            {messages.map((m) => {
              const mine = m.sender_id === user?.id;
              return (
                <View key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%" }}>
                  <View style={{
                    backgroundColor: mine ? COLORS.primary : "rgba(255,255,255,0.85)",
                    padding: 10, borderRadius: 16,
                    borderBottomRightRadius: mine ? 4 : 16,
                    borderBottomLeftRadius: mine ? 16 : 4,
                    shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 4,
                  }}>
                    <Text style={{ color: mine ? "#0A0F1C" : "#1A1A1A", fontSize: 14 }}>{m.text}</Text>
                    <Text style={{ color: mine ? "#0A0F1C99" : "#999", fontSize: 9, marginTop: 4 }}>{new Date(m.created_at).toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" })}</Text>
                  </View>
                </View>
              );
            })}
            {messages.length === 0 && (
              <View style={{ alignItems: "center", padding: 40 }}>
                <Ionicons name="chatbubbles-outline" size={48} color={colors.textMuted} />
                <Text style={{ color: colors.textSub, marginTop: 8 }}>ابدأ المحادثة</Text>
              </View>
            )}
          </ScrollView>

          {/* Input */}
          {isActive ? (
            <View style={[styles.inputRow, { flexDirection: rtl ? "row-reverse" : "row", backgroundColor: colors.glass }]}>
              <TextInput
                testID="chat-input"
                value={text} onChangeText={setText}
                placeholder={t("chat.type_message")}
                placeholderTextColor={colors.textMuted}
                style={{ flex: 1, color: colors.text, fontSize: 14, textAlign: rtl ? "right" : "left", outlineStyle: "none" as any }}
              />
              <Pressable testID="chat-send" onPress={send}>
                <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} style={styles.sendBtn}>
                  <Ionicons name={rtl ? "arrow-back" : "arrow-forward"} size={18} color="#0A0F1C" />
                </LinearGradient>
              </Pressable>
            </View>
          ) : (
            <View style={{ padding: SPACING.md, alignItems: "center", backgroundColor: "rgba(231,76,60,0.1)" }}>
              <Text style={{ color: "#E74C3C", fontSize: 12, fontWeight: "700", textAlign: "center" }}>{t("chat.chat_closed")}</Text>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  header: { padding: SPACING.md, alignItems: "center", borderBottomWidth: 1, borderColor: "rgba(170,240,209,0.3)" },
  callBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  inputRow: { padding: 8, gap: 8, alignItems: "center", borderTopWidth: 1, borderColor: "rgba(170,240,209,0.3)", paddingHorizontal: 14 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
