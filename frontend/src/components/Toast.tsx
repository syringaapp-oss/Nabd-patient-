import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Platform } from 'react-native';

type Tone = 'success' | 'error' | 'info';
interface ToastItem { id: string; msg: string; tone: Tone }

const Ctx = createContext<{ show: (msg: string, tone?: Tone) => void }>({ show: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const anims = useRef<Record<string, Animated.Value>>({}).current;

  const show = useCallback((msg: string, tone: Tone = 'info') => {
    const id = String(Date.now() + Math.random());
    anims[id] = new Animated.Value(0);
    setItems(prev => [...prev, { id, msg, tone }]);
    Animated.timing(anims[id], { toValue: 1, duration: 220, useNativeDriver: true }).start();
    setTimeout(() => {
      Animated.timing(anims[id], { toValue: 0, duration: 220, useNativeDriver: true }).start(() => {
        setItems(prev => prev.filter(i => i.id !== id));
        delete anims[id];
      });
    }, tone === 'error' ? 4500 : 2800);
  }, []);

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <View pointerEvents="none" style={s.host}>
        {items.map(i => {
          const bg = i.tone === 'success' ? '#16a34a' : i.tone === 'error' ? '#ef4444' : '#0ea5e9';
          const a = anims[i.id] || new Animated.Value(1);
          return (
            <Animated.View key={i.id} style={[s.toast, { backgroundColor: bg, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }]}>
              <Text style={s.txt} numberOfLines={3}>{i.msg}</Text>
            </Animated.View>
          );
        })}
      </View>
    </Ctx.Provider>
  );
}

export function useToast() { return useContext(Ctx); }

/** Global setter so non-React code (API client interceptors) can trigger toasts. */
let _globalShow: ((m: string, t?: Tone) => void) | null = null;
export function registerGlobalToast(fn: (m: string, t?: Tone) => void) { _globalShow = fn; }
export function showGlobalToast(msg: string, tone: Tone = 'info') { _globalShow?.(msg, tone); }

const s = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, bottom: Platform.OS === 'ios' ? 40 : 20, alignItems: 'center', zIndex: 9999 },
  toast: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, marginBottom: 8, maxWidth: '90%', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
  txt: { color: '#fff', fontWeight: '700', fontSize: 13, textAlign: 'center' },
});
