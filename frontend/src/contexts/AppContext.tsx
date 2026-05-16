import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { I18nManager } from "react-native";
import { storage } from "@/src/utils/storage";
import { api } from "@/src/api/client";
import { Lang, isRTL, t as translate } from "@/src/i18n";
import { Theme, getColors } from "@/src/theme";

type CartItem = { product_id: string; name_ar: string; price: number; qty: number; image?: string };

interface User {
  id: string;
  full_name?: string;
  phone?: string;
  role: string;
  is_guest?: boolean;
  email?: string;
}

interface AppCtx {
  ready: boolean;
  lang: Lang;
  setLang: (l: Lang) => Promise<void>;
  theme: Theme;
  setTheme: (t: Theme) => Promise<void>;
  colors: ReturnType<typeof getColors>;
  rtl: boolean;
  user: User | null;
  setUser: (u: User | null) => void;
  signOut: () => Promise<void>;
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (productId: string) => void;
  updateQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  cartTotal: number;
  t: (key: string) => string;
}

const Context = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [lang, setLangState] = useState<Lang>("ar");
  const [theme, setThemeState] = useState<Theme>("light");
  const [user, setUserState] = useState<User | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    (async () => {
      const savedLang = (await storage.getItem<string>("nabd_lang", "ar")) as Lang;
      const savedTheme = (await storage.getItem<string>("nabd_theme", "light")) as Theme;
      const savedCart = await storage.getItem<string>("nabd_cart", "");
      setLangState(savedLang || "ar");
      setThemeState(savedTheme || "light");
      if (savedCart) {
        try { setCart(JSON.parse(savedCart)); } catch {}
      }
      // Apply RTL
      const rtl = isRTL(savedLang || "ar");
      try {
        I18nManager.allowRTL(rtl);
        I18nManager.forceRTL(rtl);
      } catch {}

      const tk = await api.loadToken();
      if (tk) {
        try {
          const u = await api.get("/auth/me");
          setUserState(u);
        } catch {
          await api.setToken(null);
        }
      }
      setReady(true);
    })();
  }, []);

  const setLang = useCallback(async (l: Lang) => {
    setLangState(l);
    await storage.setItem("nabd_lang", l);
    const rtl = isRTL(l);
    try {
      I18nManager.allowRTL(rtl);
      I18nManager.forceRTL(rtl);
    } catch {}
  }, []);

  const setTheme = useCallback(async (th: Theme) => {
    setThemeState(th);
    await storage.setItem("nabd_theme", th);
  }, []);

  const setUser = useCallback((u: User | null) => setUserState(u), []);

  const signOut = useCallback(async () => {
    await api.setToken(null);
    setUserState(null);
    setCart([]);
    await storage.removeItem("nabd_cart");
  }, []);

  const addToCart = useCallback((item: CartItem) => {
    setCart((prev) => {
      const existing = prev.find((p) => p.product_id === item.product_id);
      const next = existing
        ? prev.map((p) => (p.product_id === item.product_id ? { ...p, qty: p.qty + item.qty } : p))
        : [...prev, item];
      storage.setItem("nabd_cart", JSON.stringify(next));
      return next;
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => {
      const next = prev.filter((p) => p.product_id !== productId);
      storage.setItem("nabd_cart", JSON.stringify(next));
      return next;
    });
  }, []);

  const updateQty = useCallback((productId: string, qty: number) => {
    setCart((prev) => {
      const next = prev.map((p) => (p.product_id === productId ? { ...p, qty } : p));
      storage.setItem("nabd_cart", JSON.stringify(next));
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    storage.removeItem("nabd_cart");
  }, []);

  const cartTotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const colors = getColors(theme);
  const rtl = isRTL(lang);
  const t = useCallback((k: string) => translate(lang, k), [lang]);

  const value: AppCtx = {
    ready, lang, setLang, theme, setTheme, colors, rtl,
    user, setUser, signOut,
    cart, addToCart, removeFromCart, updateQty, clearCart, cartTotal,
    t,
  };

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useApp must be inside AppProvider");
  return ctx;
}
