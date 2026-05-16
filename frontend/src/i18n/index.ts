import ar from "./ar.json";
import en from "./en.json";
import ur from "./ur.json";

export type Lang = "ar" | "en" | "ur";

export const STRINGS = { ar, en, ur };

export const isRTL = (lang: Lang) => lang === "ar" || lang === "ur";

export function t(lang: Lang, key: string): string {
  const parts = key.split(".");
  let cur: any = STRINGS[lang];
  for (const p of parts) {
    if (cur == null) return key;
    cur = cur[p];
  }
  return typeof cur === "string" ? cur : key;
}

export const LANG_NAMES: Record<Lang, { native: string; flag: string }> = {
  ar: { native: "العربية", flag: "🇸🇦" },
  en: { native: "English", flag: "🇬🇧" },
  ur: { native: "اردو", flag: "🇵🇰" },
};
