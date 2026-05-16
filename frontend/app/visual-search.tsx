import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable, Image, ActivityIndicator, Alert, ScrollView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";
import { AppBackground } from "@/src/components/AppBackground";
import { GlassCard } from "@/src/components/GlassCard";
import { Button } from "@/src/components/Button";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

export default function VisualSearchScreen() {
  const { t, colors, rtl, addToCart } = useApp();
  const router = useRouter();
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const pickImage = async (useCamera: boolean) => {
    try {
      let res;
      if (useCamera && Platform.OS !== "web") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(t("error"), "نحتاج إذن الكاميرا");
          return;
        }
        res = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.6, mediaTypes: ImagePicker.MediaTypeOptions.Images });
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(t("error"), "نحتاج إذن المعرض");
          return;
        }
        res = await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.6, mediaTypes: ImagePicker.MediaTypeOptions.Images });
      }
      if (res.canceled || !res.assets?.[0]?.base64) return;
      const uri = res.assets[0].uri;
      const b64 = res.assets[0].base64!;
      setImage(uri);
      analyze(b64);
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    }
  };

  const analyze = async (b64: string) => {
    setLoading(true);
    setResult(null);
    try {
      const r = await api.post("/products/visual-search", { image_base64: b64 });
      setResult(r);
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <View style={[{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center" }]}>
            <Pressable testID="back-btn" onPress={() => router.back()}>
              <GlassCard style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
                <Ionicons name={rtl ? "chevron-forward" : "chevron-back"} size={20} color={colors.text} />
              </GlassCard>
            </Pressable>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>{t("visual_search.title")}</Text>
            <View style={{ width: 40 }} />
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }}>
          <Text style={{ color: colors.textSub, fontSize: 14, textAlign: "center", marginBottom: SPACING.lg }}>
            {t("visual_search.subtitle")}
          </Text>

          {!image ? (
            <View style={{ gap: SPACING.md }}>
              <Pressable testID="vs-camera" onPress={() => pickImage(true)}>
                <GlassCard style={styles.pickerCard}>
                  <View style={styles.pickerIconWrap}>
                    <Ionicons name="camera" size={40} color={COLORS.secondary} />
                  </View>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, marginTop: 12 }}>{t("visual_search.take_photo")}</Text>
                </GlassCard>
              </Pressable>
              <Pressable testID="vs-gallery" onPress={() => pickImage(false)}>
                <GlassCard style={styles.pickerCard}>
                  <View style={styles.pickerIconWrap}>
                    <Ionicons name="images" size={40} color={COLORS.primaryDark} />
                  </View>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, marginTop: 12 }}>{t("visual_search.from_gallery")}</Text>
                </GlassCard>
              </Pressable>
            </View>
          ) : (
            <GlassCard style={{ padding: SPACING.md }}>
              <Image source={{ uri: image }} style={{ width: "100%", height: 240, borderRadius: RADIUS.lg }} />
              {loading ? (
                <View style={{ alignItems: "center", padding: SPACING.lg }}>
                  <ActivityIndicator size="large" color={COLORS.secondary} />
                  <Text style={{ color: colors.textSub, marginTop: 8 }}>{t("visual_search.analyzing")}</Text>
                </View>
              ) : result ? (
                <View style={{ marginTop: SPACING.md, gap: SPACING.sm }}>
                  <Text style={{ color: colors.textSub, fontSize: 12 }}>{t("visual_search.identified")}:</Text>
                  <Text style={{ color: COLORS.secondary, fontWeight: "900", fontSize: 18 }}>{result.identified?.name}</Text>
                  {result.identified?.active_ingredient ? (
                    <Text style={{ color: colors.text, fontSize: 13 }}>المادة الفعالة: {result.identified.active_ingredient}</Text>
                  ) : null}
                  {result.matches?.length ? (
                    <>
                      <Text style={{ color: colors.text, fontWeight: "800", marginTop: SPACING.sm }}>{t("visual_search.matches")}</Text>
                      {result.matches.map((m: any) => (
                        <Pressable key={m.id} testID={`vs-match-${m.id}`} onPress={() => router.push(`/product/${m.id}`)}>
                          <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, backgroundColor: "rgba(170,240,209,0.1)" }}>
                            <Image source={{ uri: m.image }} style={{ width: 48, height: 48, borderRadius: 10 }} />
                            <View style={{ flex: 1 }}>
                              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13 }}>{m.name_ar}</Text>
                              <Text style={{ color: COLORS.primaryDark, fontWeight: "700", fontSize: 12 }}>{m.price} ر.س</Text>
                            </View>
                            <Ionicons name={rtl ? "chevron-back" : "chevron-forward"} size={18} color={colors.textMuted} />
                          </View>
                        </Pressable>
                      ))}
                    </>
                  ) : (
                    <View style={{ gap: SPACING.sm }}>
                      <Text style={{ color: colors.textMuted, textAlign: "center" }}>{t("visual_search.no_match")}</Text>
                      <Pressable testID="vs-add-manual" onPress={() => router.push("/contact")}>
                        <View style={{ padding: 12, backgroundColor: COLORS.primary, borderRadius: 14, alignItems: "center" }}>
                          <Text style={{ color: "#0A0F1C", fontWeight: "800", fontSize: 13 }}>
                            🔍 لم تجد دواءك؟ اكتب اسمه يدوياً وسنضيفه للمنصة
                          </Text>
                        </View>
                      </Pressable>
                    </View>
                  )}
                </View>
              ) : null}
              <Pressable testID="vs-retry" onPress={() => { setImage(null); setResult(null); }} style={{ marginTop: SPACING.md }}>
                <Text style={{ color: COLORS.secondary, textAlign: "center", fontWeight: "700" }}>{t("retry")}</Text>
              </Pressable>
            </GlassCard>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  pickerCard: { padding: SPACING.xl, alignItems: "center", justifyContent: "center", minHeight: 160 },
  pickerIconWrap: { width: 80, height: 80, borderRadius: 40, backgroundColor: "rgba(46,91,255,0.15)", alignItems: "center", justifyContent: "center" },
});
