import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Image, Dimensions } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { storage } from "@/src/utils/storage";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

const { width } = Dimensions.get("window");

export default function Onboarding() {
  const { t, colors, rtl, setUser } = useApp();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  const slides = [
    { title: t("onboarding.title1"), desc: t("onboarding.desc1"), icon: "heart-circle" as const, color: COLORS.primary },
    { title: t("onboarding.title2"), desc: t("onboarding.desc2"), icon: "calendar" as const, color: COLORS.secondary },
    { title: t("onboarding.title3"), desc: t("onboarding.desc3"), icon: "medical" as const, color: COLORS.primaryDark },
  ];

  const guestEnter = async () => {
    setBusy(true);
    try {
      // Generate a temp phone for guest browsing - they can add real one at checkout
      const tempPhone = `guest-${Date.now()}`;
      const res = await api.post("/auth/guest", { phone: tempPhone });
      await api.setToken(res.token);
      setUser(res.user);
      await storage.setItem("nabd_onboarded", true);
      router.replace("/(patient)/home");
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  const isLast = step === slides.length - 1;
  const current = slides[step];

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, padding: SPACING.lg }}>
          {/* Skip */}
          <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "flex-end" }}>
            <Pressable testID="onboarding-skip" onPress={() => setStep(slides.length - 1)}>
              <Text style={{ color: colors.textSub, fontSize: 14 }}>{t("skip")}</Text>
            </Pressable>
          </View>

          {/* Slide content */}
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: SPACING.xl }}>
            <LinearGradient
              colors={[current.color, COLORS.secondary]}
              style={styles.iconWrap}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Ionicons name={current.icon} size={90} color="#FFF" />
            </LinearGradient>
            <Text style={[styles.title, { color: colors.text }]}>{current.title}</Text>
            <Text style={[styles.desc, { color: colors.textSub }]}>{current.desc}</Text>

            {/* Dots */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              {slides.map((_, i) => (
                <View key={i} style={{
                  width: step === i ? 32 : 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: step === i ? COLORS.secondary : "rgba(46,91,255,0.25)",
                }} />
              ))}
            </View>
          </View>

          {/* Bottom CTA */}
          <View style={{ gap: SPACING.md }}>
            {!isLast ? (
              <Button
                testID="onboarding-next"
                title={t("next")}
                fullWidth
                onPress={() => setStep(step + 1)}
                icon={<Ionicons name={rtl ? "arrow-back" : "arrow-forward"} size={18} color="#0A0F1C" />}
              />
            ) : (
              <>
                <Button
                  testID="onboarding-guest"
                  title={t("onboarding.skip_browse")}
                  fullWidth
                  size="lg"
                  variant="primary"
                  onPress={guestEnter}
                  loading={busy}
                  icon={<Ionicons name="rocket" size={18} color="#0A0F1C" />}
                />
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", gap: SPACING.sm }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      testID="onboarding-login"
                      title={t("onboarding.login")}
                      variant="outline"
                      fullWidth
                      onPress={() => router.push("/auth/login")}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      testID="onboarding-register"
                      title={t("onboarding.create_account")}
                      variant="secondary"
                      fullWidth
                      onPress={() => router.push("/auth/register")}
                    />
                  </View>
                </View>
                <Pressable testID="onboarding-join-doctor" onPress={() => router.push("/join-network")} style={{ marginTop: SPACING.sm }}>
                  <GlassCard style={{ padding: SPACING.md, flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", justifyContent: "center", gap: SPACING.sm }}>
                    <Ionicons name="medkit" size={18} color={COLORS.secondary} />
                    <Text style={{ color: COLORS.secondary, fontWeight: "700", fontSize: 14 }}>
                      {t("onboarding.join_doctor")}
                    </Text>
                  </GlassCard>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 180, height: 180, borderRadius: 90,
    alignItems: "center", justifyContent: "center",
    shadowColor: COLORS.primary, shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: 0, height: 0 },
  },
  title: { fontSize: 28, fontWeight: "900", textAlign: "center", paddingHorizontal: SPACING.lg },
  desc: { fontSize: 15, lineHeight: 24, textAlign: "center", paddingHorizontal: SPACING.xl },
});
