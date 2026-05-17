import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setToken, getToken } from '@/src/api/client';
import { applyServerBundle, getLang, setLang, isRTL, Lang, SUPPORTED_LANGS } from '@/src/i18n';
import { I18nManager } from 'react-native';

type User = {
  id: string; full_name: string; phone: string; role: string;
  preferred_lang?: string; is_guest?: boolean;
} | null;

type CartItem = { medicine_id: string; name_ar: string; name_en?: string; price: number; qty: number; image?: string; is_manual_entry?: boolean };
type Cart = { items: CartItem[]; pharmacy_id?: string };

type Ctx = {
  user: User; token: string | null; booting: boolean;
  lang: Lang;
  cart: Cart;
  // auth
  login: (phone: string, password: string) => Promise<void>;
  register: (data: { full_name: string; phone: string; password: string }) => Promise<void>;
  guestLogin: () => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  // lang
  changeLang: (l: Lang) => Promise<void>;
  // cart
  addToCart: (item: CartItem) => void;
  updateQty: (medicine_id: string, qty: number) => void;
  removeFromCart: (medicine_id: string) => void;
  setPharmacy: (pharmacy_id: string | undefined) => void;
  clearCart: () => void;
};

const AppCtx = createContext<Ctx>({} as any);
export const useApp = () => useContext(AppCtx);

const CART_KEY = 'nabd_cart_v2';
const LANG_KEY = 'nabd_lang_v2';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [token, setTok] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [lang, setLangState] = useState<Lang>('ar');
  const [cart, setCart] = useState<Cart>({ items: [], pharmacy_id: undefined });

  // ====== Boot ======
  useEffect(() => {
    (async () => {
      try {
        // 1. restore lang
        const savedLang = (await AsyncStorage.getItem(LANG_KEY)) as Lang | null;
        const l = savedLang && SUPPORTED_LANGS.includes(savedLang) ? savedLang : 'ar';
        setLang(l); setLangState(l);
        // 2. force RTL when needed (web supports flip via direction style; native via I18nManager)
        try {
          const want = isRTL();
          if (I18nManager.isRTL !== want) {
            I18nManager.allowRTL(want); I18nManager.forceRTL(want);
          }
        } catch {}
        // 3. fetch i18n bundle from server (non-blocking)
        api.i18n.bundle(l).then(applyServerBundle).catch(() => {});
        // 4. restore cart
        const savedCart = await AsyncStorage.getItem(CART_KEY);
        if (savedCart) {
          try { setCart(JSON.parse(savedCart)); } catch {}
        }
        // 5. restore token + user
        const t = await getToken();
        if (t) {
          setTok(t);
          try {
            const me = await api.auth.me();
            setUser(me);
          } catch {
            await setToken(null); setTok(null);
          }
        }
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  // persist cart
  useEffect(() => { AsyncStorage.setItem(CART_KEY, JSON.stringify(cart)).catch(() => {}); }, [cart]);

  // ====== Auth ======
  const finalizeAuth = async (r: any) => {
    await setToken(r.token); setTok(r.token); setUser(r.user);
  };

  const login = async (phone: string, password: string) => {
    const r = await api.auth.login(phone, password);
    await finalizeAuth(r);
  };
  const register = async (data: { full_name: string; phone: string; password: string }) => {
    const r = await api.auth.register(data);
    await finalizeAuth(r);
  };
  const guestLogin = async () => {
    const r = await api.auth.guest();
    await finalizeAuth(r);
  };
  const logout = async () => {
    await setToken(null); setTok(null); setUser(null); setCart({ items: [], pharmacy_id: undefined });
  };
  const refresh = async () => {
    if (!token) return;
    try { const me = await api.auth.me(); setUser(me); } catch {}
  };

  // ====== Lang ======
  const changeLang = async (l: Lang) => {
    setLang(l); setLangState(l);
    await AsyncStorage.setItem(LANG_KEY, l);
    try { applyServerBundle(await api.i18n.bundle(l)); } catch {}
    try {
      const want = isRTL();
      if (I18nManager.isRTL !== want) { I18nManager.allowRTL(want); I18nManager.forceRTL(want); }
    } catch {}
  };

  // ====== Cart ======
  const addToCart = (item: CartItem) => {
    setCart((c) => {
      const existing = c.items.find((x) => x.medicine_id === item.medicine_id);
      if (existing) {
        return { ...c, items: c.items.map((x) => x.medicine_id === item.medicine_id ? { ...x, qty: x.qty + item.qty } : x) };
      }
      return { ...c, items: [...c.items, item] };
    });
  };
  const updateQty = (medicine_id: string, qty: number) => {
    setCart((c) => ({ ...c, items: qty <= 0 ? c.items.filter((x) => x.medicine_id !== medicine_id) : c.items.map((x) => x.medicine_id === medicine_id ? { ...x, qty } : x) }));
  };
  const removeFromCart = (medicine_id: string) => {
    setCart((c) => ({ ...c, items: c.items.filter((x) => x.medicine_id !== medicine_id) }));
  };
  const setPharmacy = (pharmacy_id: string | undefined) => setCart((c) => ({ ...c, pharmacy_id }));
  const clearCart = () => setCart({ items: [], pharmacy_id: undefined });

  const value = useMemo(() => ({
    user, token, booting, lang, cart,
    login, register, guestLogin, logout, refresh,
    changeLang,
    addToCart, updateQty, removeFromCart, setPharmacy, clearCart,
  }), [user, token, booting, lang, cart]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
