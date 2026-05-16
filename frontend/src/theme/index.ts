export type Theme = "light" | "dark";

export const COLORS = {
  primary: "#AAF0D1",
  primaryDark: "#7FE8B6",
  secondary: "#2E5BFF",
  secondaryLight: "#5B7FFF",
  light: {
    bg: "#F7F9FC",
    bgAlt: "#EEF2F8",
    surface: "#FFFFFF",
    glass: "rgba(255, 255, 255, 0.75)",
    border: "rgba(170, 240, 209, 0.6)",
    text: "#1A1A1A",
    textSub: "#4A4A4A",
    textMuted: "#8A8A8A",
    danger: "#E74C3C",
    success: "#27AE60",
    warning: "#F39C12",
  },
  dark: {
    bg: "#0A0F1C",
    bgAlt: "#0E152A",
    surface: "#141B30",
    glass: "rgba(20, 25, 40, 0.65)",
    border: "rgba(170, 240, 209, 0.8)",
    text: "#FFFFFF",
    textSub: "#B0B5C0",
    textMuted: "#737A8A",
    danger: "#FF6B6B",
    success: "#5EE0A1",
    warning: "#FFB347",
  },
  star: "#FFD700",
};

export const getColors = (theme: Theme) => ({
  ...COLORS[theme],
  primary: COLORS.primary,
  primaryDark: COLORS.primaryDark,
  secondary: COLORS.secondary,
  secondaryLight: COLORS.secondaryLight,
  star: COLORS.star,
});

export const RADIUS = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  full: 999,
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
};

export const FONT = {
  // Use system font - Tajawal can be loaded later if needed
  family: undefined,
};
