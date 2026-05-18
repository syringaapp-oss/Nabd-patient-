/**
 * Universal share landing page — deep-links open this. URL shape:
 *   /s/[type]/[slug]
 *
 * On native app: redirect to the matching internal screen.
 * On web: render a public preview card with meta tags for SEO.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, Image, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import Head from 'expo-router/head';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Share2, ExternalLink, Download } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { shareEntity } from '@/src/utils/share';

export default function ShareLanding() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { type, slug } = useLocalSearchParams<{ type: string; slug: string }>();
  const [meta, setMeta] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const m: any = await api.seo.meta(String(type), String(slug));
        setMeta(m);
        // If running inside the app, auto-route into the matching screen
        if (m?.found && m?.id) {
          if (type === 'medicine') router.replace(`/product/${m.id}` as any);
          else if (type === 'doctor') router.replace(`/care/doctor/${m.id}` as any);
          else if (type === 'lab-service') router.replace(`/labs/booking/${m.id}` as any);
          else if (type === 'home-care-service') router.replace(`/home-care/booking/${m.id}` as any);
        }
      } finally { setLoading(false); }
    })();
  }, [type, slug]);

  const onShare = () => {
    if (!meta?.found) return;
    shareEntity({ type: type as any, name: meta.entity?.name_ar || meta.entity?.name_en || meta.entity?.full_name || '', id: meta.entity?.id });
  };

  return (
    <ScreenGradient>
      {/* Web SEO meta tags — injected to <head> on web platform */}
      {meta?.found && (
        <Head>
          <title>{meta.title}</title>
          <meta name="description" content={meta.description || ''} />
          <link rel="canonical" href={meta.canonical || ''} />
          <meta property="og:type" content={meta.og?.type || 'website'} />
          <meta property="og:title" content={meta.og?.title || meta.title} />
          <meta property="og:description" content={meta.og?.description || ''} />
          <meta property="og:url" content={meta.og?.url || ''} />
          {meta.og?.image ? <meta property="og:image" content={meta.og.image} /> : null}
          <meta property="og:site_name" content="Nabd — نبض" />
          <meta property="og:locale" content="ar_SA" />
          <meta name="twitter:card" content={meta.twitter?.card || 'summary'} />
          <meta name="twitter:title" content={meta.twitter?.title || meta.title} />
          <meta name="twitter:description" content={meta.twitter?.description || ''} />
          {meta.twitter?.image ? <meta name="twitter:image" content={meta.twitter.image} /> : null}
        </Head>
      )}
      <Stack.Screen
        options={{
          title: meta?.title || 'نبض',
          headerShown: false,
        }}
      />
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.brand}>نبض • Nabd</Text>
        <TouchableOpacity onPress={onShare} style={styles.iconBtn} hitSlop={8} disabled={!meta?.found}>
          <Share2 color={meta?.found ? Theme.primary : Theme.textSubtle} size={18} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View>
      ) : !meta?.found ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 18 }}>الرابط غير صالح</Text>
          <Text style={{ color: Theme.textMuted, marginTop: 6, textAlign: 'center' }}>لم نتمكن من العثور على هذا العنصر — ربما تم حذفه أو الرابط غير صحيح</Text>
          <PrimaryButton title="افتح التطبيق" onPress={() => router.replace('/' as any)} style={{ marginTop: 24 }} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 32 }}>
          <GlassCard style={{ padding: 18 }}>
            {!!meta.image && (
              <Image source={{ uri: meta.image }} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 14, marginBottom: 14 }} resizeMode="cover" />
            )}
            <Text style={styles.title}>{meta.entity?.name_ar || meta.entity?.name_en || meta.entity?.full_name}</Text>
            {!!meta.description && <Text style={styles.desc}>{meta.description}</Text>}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
              <PrimaryButton title="افتح في التطبيق" onPress={() => router.replace('/' as any)} style={{ flex: 1 }} />
              <TouchableOpacity onPress={onShare} style={[styles.shareBtn]}>
                <Share2 color={Theme.primary} size={16} />
                <Text style={{ color: Theme.primary, fontWeight: '900', marginHorizontal: 6 }}>مشاركة</Text>
              </TouchableOpacity>
            </View>
          </GlassCard>

          <GlassCard style={{ padding: 14, marginTop: 14 }}>
            <Text style={{ color: Theme.textMuted, fontSize: 11, fontWeight: '800' }}>رابط دائم</Text>
            <Text style={{ color: Theme.text, fontSize: 12, marginTop: 4 }} selectable>{meta.canonical}</Text>
          </GlassCard>
        </ScrollView>
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8 },
  brand: { color: Theme.primary, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  title: { color: Theme.text, fontWeight: '900', fontSize: 20 },
  desc: { color: Theme.textMuted, fontSize: 13, lineHeight: 20, marginTop: 8 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 16, borderRadius: 14, backgroundColor: Theme.primarySoft },
});
