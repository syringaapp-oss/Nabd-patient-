import React from "react";
import { View, StyleSheet, ViewStyle, Platform } from "react-native";
import { BlurView } from "expo-blur";
import { useApp } from "@/src/contexts/AppContext";
import { RADIUS } from "@/src/theme";

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  intensity?: number;
  radius?: number;
  neonBorder?: boolean;
  testID?: string;
}

export function GlassCard({ children, style, intensity = 30, radius = RADIUS.xl, neonBorder = true, testID }: Props) {
  const { theme, colors } = useApp();
  const tint = theme === "dark" ? "dark" : "light";

  // Use BlurView on iOS/Android, fallback to translucent on web
  if (Platform.OS === "web") {
    return (
      <View
        testID={testID}
        style={[
          styles.base,
          {
            borderRadius: radius,
            backgroundColor: colors.glass,
            borderColor: neonBorder ? colors.border : "transparent",
            borderWidth: neonBorder ? 1 : 0,
            // @ts-ignore web-only
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <View
      testID={testID}
      style={[
        styles.base,
        {
          borderRadius: radius,
          borderColor: neonBorder ? colors.border : "transparent",
          borderWidth: neonBorder ? 1 : 0,
          overflow: "hidden",
        },
        style,
      ]}
    >
      <BlurView intensity={intensity} tint={tint} style={StyleSheet.absoluteFillObject} pointerEvents="none" />
      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: colors.glass }]} pointerEvents="none" />
      <View style={{ width: "100%" }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 6,
  },
});
