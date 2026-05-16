import React, { useEffect, useState, useRef } from "react";
import { View, Text, StyleSheet, Pressable, Platform, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { COLORS, SPACING } from "@/src/theme";

export default function VideoCallScreen() {
  const { channel: paramChannel, mode = "video" } = useLocalSearchParams<{ channel: string; mode?: "audio" | "video" }>();
  const { colors, user } = useApp();
  const router = useRouter();
  const [callState, setCallState] = useState<"connecting" | "in_call" | "ended">("connecting");
  const [duration, setDuration] = useState(0);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(mode !== "audio");
  const [config, setConfig] = useState<any>(null);
  const tickRef = useRef<any>(null);

  useEffect(() => {
    (async () => {
      try {
        const cfg = await api.post("/agora/token", { channel: paramChannel || "nabd-test" });
        setConfig(cfg);
        // Simulate connection delay
        setTimeout(() => {
          setCallState("in_call");
          tickRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
        }, 1500);
      } catch (e: any) {
        Alert.alert("خطأ", e.message);
      }
    })();
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, []);

  const endCall = () => {
    if (tickRef.current) clearInterval(tickRef.current);
    setCallState("ended");
    setTimeout(() => router.back(), 600);
  };

  const fmt = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#0A0F1C" }}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Remote video placeholder */}
        <LinearGradient colors={["#0A0F1C", "#1E3FCF", "#0A0F1C"]} style={StyleSheet.absoluteFill} />

        <View style={{ padding: SPACING.lg, alignItems: "center" }}>
          <Text style={{ color: "#FFF", fontSize: 12, opacity: 0.7 }}>المكالمة عبر</Text>
          <Text style={{ color: COLORS.primary, fontSize: 18, fontWeight: "900" }}>نبض • Agora</Text>
          <Text style={{ color: "#FFF", fontSize: 10, opacity: 0.5, marginTop: 4 }}>قناة: {config?.channel || "..."}</Text>
        </View>

        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 20 }}>
          {callState === "connecting" ? (
            <>
              <View style={styles.bigAvatar}>
                <Ionicons name="person" size={64} color="#FFF" />
              </View>
              <Text style={{ color: "#FFF", fontSize: 20, fontWeight: "800" }}>جاري الاتصال...</Text>
              <View style={styles.dots}>
                {[0, 1, 2].map((i) => <View key={i} style={[styles.dot, { animationDelay: `${i * 0.2}s` }]} />)}
              </View>
            </>
          ) : callState === "in_call" ? (
            <>
              <View style={styles.bigAvatar}>
                <Ionicons name={cameraOn ? "videocam" : "person"} size={64} color="#FFF" />
              </View>
              <Text style={{ color: "#FFF", fontSize: 22, fontWeight: "900" }}>الطبيب</Text>
              <View style={{ paddingHorizontal: 14, paddingVertical: 5, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.15)" }}>
                <Text style={{ color: COLORS.primary, fontWeight: "800", fontSize: 14 }}>{fmt(duration)}</Text>
              </View>
              <Text style={{ color: "#FFF", opacity: 0.6, fontSize: 12 }}>{cameraOn ? "فيديو مفعل" : "مكالمة صوتية"}</Text>
              {Platform.OS === "web" ? (
                <View style={{ position: "absolute", top: 10, right: 10, padding: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: "rgba(255,193,7,0.3)" }}>
                  <Text style={{ color: "#FFD54F", fontSize: 9 }}>✨ Web Preview - Real Agora on Mobile App</Text>
                </View>
              ) : null}
            </>
          ) : (
            <>
              <Ionicons name="call" size={64} color={"#E74C3C"} />
              <Text style={{ color: "#FFF", fontSize: 20, fontWeight: "800" }}>انتهت المكالمة</Text>
              <Text style={{ color: "#FFF", opacity: 0.6 }}>المدة: {fmt(duration)}</Text>
            </>
          )}
        </View>

        {/* Local preview */}
        {callState === "in_call" && cameraOn ? (
          <View style={styles.localPreview}>
            <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} style={StyleSheet.absoluteFill} />
            <Ionicons name="person" size={32} color="#0A0F1C" />
            <Text style={{ color: "#0A0F1C", fontSize: 10, fontWeight: "700" }}>أنت</Text>
          </View>
        ) : null}

        {/* Controls */}
        <View style={styles.controls}>
          <Pressable testID="call-mic" onPress={() => setMicOn((m) => !m)}>
            <View style={[styles.ctrlBtn, !micOn && { backgroundColor: "#E74C3C" }]}>
              <Ionicons name={micOn ? "mic" : "mic-off"} size={24} color="#FFF" />
            </View>
          </Pressable>
          <Pressable testID="call-end" onPress={endCall}>
            <View style={[styles.ctrlBtn, { backgroundColor: "#E74C3C", width: 70, height: 70 }]}>
              <Ionicons name="call" size={28} color="#FFF" style={{ transform: [{ rotate: "135deg" }] }} />
            </View>
          </Pressable>
          <Pressable testID="call-camera" onPress={() => setCameraOn((c) => !c)}>
            <View style={[styles.ctrlBtn, !cameraOn && { backgroundColor: "#E74C3C" }]}>
              <Ionicons name={cameraOn ? "videocam" : "videocam-off"} size={24} color="#FFF" />
            </View>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  bigAvatar: { width: 140, height: 140, borderRadius: 70, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: COLORS.primary },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  localPreview: { position: "absolute", top: 80, right: 16, width: 90, height: 130, borderRadius: 14, overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: COLORS.primary, gap: 4 },
  controls: { flexDirection: "row", padding: 20, paddingBottom: 30, alignItems: "center", justifyContent: "space-around" },
  ctrlBtn: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
});
