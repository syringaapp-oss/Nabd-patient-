import React from "react";
import { View, Text, StyleSheet, Pressable, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS, RADIUS } from "@/src/theme";

interface Props {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
  fullWidth?: boolean;
}

export function Button({
  title, onPress, variant = "primary", size = "md", disabled, loading,
  icon, style, testID, fullWidth = false
}: Props) {
  const heights = { sm: 36, md: 48, lg: 56 };
  const paddings = { sm: 14, md: 20, lg: 28 };
  const fonts = { sm: 13, md: 15, lg: 17 };

  if (variant === "primary") {
    return (
      <Pressable testID={testID} onPress={onPress} disabled={disabled || loading} style={[
        { borderRadius: RADIUS.full, overflow: "hidden", opacity: disabled ? 0.5 : 1, alignSelf: fullWidth ? "stretch" : "auto" },
        style,
      ]}>
        <LinearGradient
          colors={[COLORS.primary, COLORS.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            height: heights[size],
            paddingHorizontal: paddings[size],
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          {icon}
          <Text style={{ fontSize: fonts[size], fontWeight: "700", color: "#0A0F1C" }}>{title}</Text>
        </LinearGradient>
      </Pressable>
    );
  }

  if (variant === "secondary") {
    return (
      <Pressable testID={testID} onPress={onPress} disabled={disabled} style={[{
        height: heights[size], paddingHorizontal: paddings[size],
        backgroundColor: COLORS.secondary,
        borderRadius: RADIUS.full,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
        opacity: disabled ? 0.5 : 1,
        alignSelf: fullWidth ? "stretch" : "auto",
      }, style]}>
        {icon}
        <Text style={{ fontSize: fonts[size], fontWeight: "700", color: "#FFF" }}>{title}</Text>
      </Pressable>
    );
  }

  if (variant === "danger") {
    return (
      <Pressable testID={testID} onPress={onPress} disabled={disabled} style={[{
        height: heights[size], paddingHorizontal: paddings[size],
        backgroundColor: "#E74C3C",
        borderRadius: RADIUS.full,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
        opacity: disabled ? 0.5 : 1,
      }, style]}>
        {icon}
        <Text style={{ fontSize: fonts[size], fontWeight: "700", color: "#FFF" }}>{title}</Text>
      </Pressable>
    );
  }

  // outline / ghost
  return (
    <Pressable testID={testID} onPress={onPress} disabled={disabled} style={[{
      height: heights[size], paddingHorizontal: paddings[size],
      backgroundColor: variant === "outline" ? "transparent" : "rgba(170,240,209,0.15)",
      borderRadius: RADIUS.full,
      borderWidth: variant === "outline" ? 1.5 : 0,
      borderColor: COLORS.primary,
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
      opacity: disabled ? 0.5 : 1,
    }, style]}>
      {icon}
      <Text style={{ fontSize: fonts[size], fontWeight: "600", color: COLORS.secondary }}>{title}</Text>
    </Pressable>
  );
}
