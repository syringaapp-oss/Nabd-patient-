import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setToken, getToken } from '@/src/api/client';
import { applyServerBundle, getLang, setLang, isRTL, Lang, SUPPORTED_LANGS } from '@/src/i18n';
import { I18nManager, Appearance } from 'react-native';
import { setMode as setThemeMode, getMode as getThemeMode, ColorMode } from '@/src/theme';

export type ThemePref = 'light' | 'dark' | 'system';

type User = {
  id: string; full_name: string; phone: string; role: string;
  preferred_lang?: string; is_guest?: boolean;
} | null;

type CartItem = {
  medicine_id: string; // for custom items this will be `custom-<uuid>`
  name_ar: string; name_en?: string;
  price: number; qty: number;
  image?: string;
  is_manual_entry?: boolean;
  // Catalog medicine flags propagated to the cart
  requires_prescription?: boolean;
  category?: string;
  // Custom item support (medicine not in catalog)
  custom_item?: boolean;
  custom_notes?: string; // dose / frequency / etc
  custom_image?: string; // base64 (e.g., medicine box / Rx page)
  active_ingredient?: string;
  // Per-item Rx attachment (when this specific item requires prescription)
  prescription_image?: string; // base64
};
type Cart = { items: CartItem[]; pharmacy_id?: string };

type DeliveryProfile = {
  name?: string; phone?: string;
  address?: string; district?: string; city?: string;
  lat?: number; lng?: number;
  notes?: string;
};

type Ctx = {
  user: User; token: string | null; booting: boolean;
  lang: Lang;
  themePref: ThemePref;
  cart: Cart;
  // auth
  login: (phone: string, password: string) => Promise<User>;
  register: (data: { full_name: string; phone: string; password: string }) => Promise<User>;
  guestLogin: () => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  // lang
  changeLang: (l: Lang) => Promise<void>;
  // theme
  changeTheme: (p: ThemePref) => Promise<void>;
  // cart
  addToCart: (item: CartItem) => void;
  addCustomItem: (data: { name_ar: string; name_en?: string; price?: number; notes?: string; image?: string; active_ingredient?: string; qty?: number }) => void;
  updateQty: (medicine_id: string, qty: number) => void;
  removeFromCart: (medicine_id: string) => void;
  setPharmacy: (pharmacy_id: string | undefined) => void;
  clearCart: () => void;
  cartQtyOf: (medicine_id: string) => number;
  attachPrescriptionToItem: (medicine_id: string, image_base64: string) => void;
  removePrescriptionFromItem: (medicine_id: string) => void;
  // delivery profile (persisted)
  deliveryProfile: DeliveryProfile;
  saveDeliveryProfile: (p: DeliveryProfile) => Promise<void>;
};

const AppCtx = createContext<Ctx>({} as any);
export const useApp = () => useContext(AppCtx);

const CART_KEY = 'nabd_cart_v2';
const LANG_KEY = 'nabd_lang_v2';
const PROFILE_KEY = 'nabd_delivery_profile_v1';
const THEME_KEY = 'nabd_theme_pref_v1';

function resolveMode(pref: ThemePref): ColorMode {
  if (pref === 'system') {
    const sys = Appearance.getColorScheme();
    return sys === 'dark' ? 'dark' : 'light';
  }
  return pref;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [token, setTok] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [lang, setLangState] = useState<Lang>('ar');
  const [themePref, setThemePrefState] = useState<ThemePref>('light');
  const [cart, setCart] = useState<Cart>({ items: [], pharmacy_id: undefined });
  const [deliveryProfile, setDeliveryProfile] = useState<DeliveryProfile>({});

  // ====== Boot ======
  useEffect(() => {
    (async () => {
      try {
        // 1. restore lang
        const savedLang = (await AsyncStorage.getItem(LANG_KEY)) as Lang | null;
        const l = savedLang && SUPPORTED_LANGS.includes(savedLang) ? savedLang : 'ar';
        setLang(l); setLangState(l);
        // 1b. restore theme preference
        const savedPref = (await AsyncStorage.getItem(THEME_KEY)) as ThemePref | null;
        const pref: ThemePref = (savedPref === 'dark' || savedPref === 'light' || savedPref === 'system') ? savedPref : 'light';
        setThemePrefState(pref);
        setThemeMode(resolveMode(pref));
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
        // 4b. restore delivery profile
        const savedProfile = await AsyncStorage.getItem(PROFILE_KEY);
        if (savedProfile) {
          try { setDeliveryProfile(JSON.parse(savedProfile)); } catch {}
        }
        // 4c. boot calendar preference (Gregorian / Hijri)
        try { const { bootCalendarPref } = await import('../utils/calendar'); await bootCalendarPref(); } catch {}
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
    return r.user;
  };
  const register = async (data: { full_name: string; phone: string; password: string }) => {
    const r = await api.auth.register(data);
    await finalizeAuth(r);
    return r.user;
  };
  const guestLogin = async () => {
    const r = await api.auth.guest();
    await finalizeAuth(r);
    return r.user;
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

  // ====== Theme ======
  const changeTheme = async (p: ThemePref) => {
    setThemePrefState(p);
    setThemeMode(resolveMode(p));
    try { await AsyncStorage.setItem(THEME_KEY, p); } catch {}
    // Persist to server via settings API (non-blocking)
    try { await api.support.updateSettings?.({ theme: p }); } catch {}
  };

  // Watch system color scheme when pref === 'system'
  useEffect(() => {
    if (themePref !== 'system') return;
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setThemeMode(colorScheme === 'dark' ? 'dark' : 'light');
    });
    return () => sub.remove();
  }, [themePref]);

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
  const attachPrescriptionToItem = (medicine_id: string, image_base64: string) => {
    setCart((c) => ({ ...c, items: c.items.map((x) => (x.medicine_id === medicine_id ? { ...x, prescription_image: image_base64 } : x)) }));
  };
  const removePrescriptionFromItem = (medicine_id: string) => {
    setCart((c) => ({ ...c, items: c.items.map((x) => (x.medicine_id === medicine_id ? { ...x, prescription_image: undefined } : x)) }));
  };

  // Add a non-catalog medicine to the cart (Rx item we couldn't match, image-search miss, manual entry)
  const addCustomItem = (data: { name_ar: string; name_en?: string; price?: number; notes?: string; image?: string; active_ingredient?: string; qty?: number }) => {
    const id = `custom-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    addToCart({
      medicine_id: id,
      name_ar: data.name_ar,
      name_en: data.name_en,
      active_ingredient: data.active_ingredient,
      price: typeof data.price === 'number' ? data.price : 0,
      qty: data.qty || 1,
      custom_item: true,
      custom_notes: data.notes,
      custom_image: data.image,
      is_manual_entry: true,
    });
  };

  const saveDeliveryProfile = async (p: DeliveryProfile) => {
    setDeliveryProfile(p);
    try { await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch {}
  };

  const value = useMemo(() => ({
    user, token, booting, lang, themePref, cart,
    login, register, guestLogin, logout, refresh,
    changeLang, changeTheme,
    addToCart, addCustomItem, updateQty, removeFromCart, setPharmacy, clearCart,
    attachPrescriptionToItem, removePrescriptionFromItem,
    cartQtyOf: (mid: string) => (cart.items.find((i) => i.medicine_id === mid)?.qty || 0),
    deliveryProfile, saveDeliveryProfile,
  }), [user, token, booting, lang, themePref, cart, deliveryProfile]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
