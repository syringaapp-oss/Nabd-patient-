import React, { useEffect } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/src/contexts/AppContext";
import { storage } from "@/src/utils/storage";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Lang, LANG_NAMES } from "@/src/i18n";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function LanguageScreen() {
  const { ready, lang, setLang, colors } = useApp();
  const router = useRouter();

  useEffect(() => {
    (async () => {
      if (!ready) return;
      const seen = await storage.getItem<boolean>("nabd_lang_chosen", false);
      if (seen) {
        const onb = await storage.getItem<boolean>("nabd_onboarded", false);
        router.replace(onb ? "/(patient)/home" : "/onboarding");
      }
    })();
  }, [ready]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F7F9FC" }}>
        <ActivityIndicator color={COLORS.secondary} />
      </View>
    );
  }

  const handleSelect = async (l: Lang) => {
    await setLang(l);
    await storage.setItem("nabd_lang_chosen", true);
    router.replace("/onboarding");
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.container}>
          {/* Logo */}
          <View style={styles.logoWrap}>
            <LinearGradient
              colors={[COLORS.primary, COLORS.secondary]}
              style={styles.logo}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Ionicons name="heart" size={48} color="#FFF" />
            </LinearGradient>
            <Text style={[styles.appName, { color: colors.text }]}>نبض</Text>
            <Text style={[styles.tagline, { color: colors.textSub }]}>Nabd Healthcare</Text>
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: colors.text }]}>اختر لغتك / Choose your language</Text>

          {/* Options */}
          <View style={{ gap: SPACING.md, marginTop: SPACING.xl }}>
            {(["ar", "en", "ur"] as Lang[]).map((l) => (
              <Pressable
                key={l}
                testID={`lang-${l}`}
                onPress={() => handleSelect(l)}
                style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
              >
                <GlassCard
                  style={{
                    padding: SPACING.lg,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderWidth: lang === l ? 2 : 1,
                    borderColor: lang === l ? COLORS.primary : "rgba(170,240,209,0.4)",
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.md }}>
                    <Text style={{ fontSize: 28 }}>{LANG_NAMES[l].flag}</Text>
                    <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>
                      {LANG_NAMES[l].native}
                    </Text>
                  </View>
                  {lang === l ? (
                    <Ionicons name="checkmark-circle" size={26} color={COLORS.primaryDark} />
                  ) : (
                    <Ionicons name="chevron-forward" size={22} color={colors.textMuted} />
                  )}
                </GlassCard>
              </Pressable>
            ))}
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: SPACING.xl, justifyContent: "center" },
  logoWrap: { alignItems: "center", marginBottom: SPACING.xxl },
  logo: {
    width: 100, height: 100, borderRadius: 50,
    alignItems: "center", justifyContent: "center",
    shadowColor: COLORS.primary, shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 0 },
  },
  appName: { fontSize: 42, fontWeight: "900", marginTop: SPACING.md },
  tagline: { fontSize: 14, marginTop: 4, letterSpacing: 1 },
  title: { fontSize: 18, fontWeight: "600", textAlign: "center" },
});
