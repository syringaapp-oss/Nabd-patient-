import React from "react";
import { View, StyleSheet, Platform, ImageBackground } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/src/contexts/AppContext";

interface Props {
  children: React.ReactNode;
}

export function AppBackground({ children }: Props) {
  const { theme, colors } = useApp();

  const lightColors: [string, string, string] = ["#F7F9FC", "#EEF6FF", "#E8FFF4"];
  const darkColors: [string, string, string] = ["#0A0F1C", "#0E1530", "#0A1A2E"];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient
        colors={theme === "dark" ? darkColors : lightColors}
        style={StyleSheet.absoluteFillObject}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      {/* Decorative blobs */}
      <View style={[styles.blob, { top: -80, left: -80, backgroundColor: "rgba(170,240,209,0.25)" }]} />
      <View style={[styles.blob, { bottom: -100, right: -60, backgroundColor: "rgba(46,91,255,0.18)" }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  blob: {
    position: "absolute",
    width: 250, height: 250, borderRadius: 125,
    opacity: 0.7,
  },
});
