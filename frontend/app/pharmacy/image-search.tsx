import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image, Pressable, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Upload as UploadIcon, X, RotateCcw, Sparkles } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

/**
 * Medicine image search — take photo of a box; AI returns name+ingredient and
 * we match against catalog. Tap any candidate to open details.
 */
export default function ImageSearch() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [match, setMatch] = useState<any | null>(null);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const pick = async (fromCamera: boolean) => {
    setError(null);
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { setError(t('rx.upload.permission_denied')); return; }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85, base64: true })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85, base64: true });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const a = res.assets[0];
      setImageUri(a.uri);
      if (a.base64) await runSearch(a.base64);
    } catch (e: any) {
      setError(e?.message || 'Image pick failed');
    }
  };

  const runSearch = async (b64: string) => {
    setSearching(true); setError(null); setMatch(null); setCandidates([]);
    try {
      const res: any = await api.ai.medicineImageSearch(b64);
      if (!res.ok) {
        setError(res.error || 'AI failure');
      } else {
        setMatch(res.match || null);
        setCandidates(res.candidates || []);
      }
    } catch (e: any) {
      setError(e?.message || 'Search failed');
    } finally { setSearching(false); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('imgsearch.title')}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 30 }}>
        {!imageUri ? (
          <GlassCard style={{ padding: 20, marginTop: 8 }}>
            <View style={{ alignItems: 'center', paddingVertical: 18 }}>
              <View style={styles.heroIcon}><Camera color={Theme.primary} size={36} /></View>
              <Text style={styles.hero}>{t('imgsearch.title')}</Text>
              <Text style={styles.heroSub}>{t('imgsearch.subtitle')}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Pressable onPress={() => pick(true)} style={({ pressed }) => [styles.bigBtn, { backgroundColor: Theme.primary }, pressed && { opacity: 0.85 }]}>
                <Camera color="#fff" size={18} /><Text style={styles.bigBtnTxt}>{t('rx.upload.take_photo')}</Text>
              </Pressable>
              <Pressable onPress={() => pick(false)} style={({ pressed }) => [styles.bigBtn, { backgroundColor: Theme.accent }, pressed && { opacity: 0.85 }]}>
                <UploadIcon color="#fff" size={18} /><Text style={styles.bigBtnTxt}>{t('rx.upload.choose_image')}</Text>
              </Pressable>
            </View>
          </GlassCard>
        ) : (
          <>
            <GlassCard style={{ padding: 10, marginTop: 6 }}>
              <Image source={{ uri: imageUri }} style={{ width: '100%', height: 220, borderRadius: 14, resizeMode: 'cover' }} />
              <TouchableOpacity onPress={() => { setImageUri(null); setMatch(null); setCandidates([]); setError(null); }} style={{ marginTop: 10, flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 4 }}>
                <RotateCcw color={Theme.primary} size={14} />
                <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 12 }}>{t('rx.upload.try_again')}</Text>
              </TouchableOpacity>
            </GlassCard>

            {searching && (
              <GlassCard style={{ padding: 14, marginTop: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator color={Theme.primary} size="small" />
                  <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{t('imgsearch.searching')}</Text>
                </View>
              </GlassCard>
            )}

            {!!error && (
              <GlassCard style={{ padding: 12, marginTop: 10 }}>
                <Text style={{ color: Theme.danger, fontSize: 12 }}>{error}</Text>
              </GlassCard>
            )}

            {!searching && match && (
              <GlassCard style={{ padding: 14, marginTop: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Sparkles color={Theme.accent} size={14} />
                  <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{t('rx.upload.confidence')}: {Math.round((match.confidence || 0) * 100)}%</Text>
                </View>
                <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16, marginTop: 6 }}>{match.name_ar || match.name || ''}</Text>
                {!!match.name_en && <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 2 }}>{match.name_en}</Text>}
                {!!match.active_ingredient && <Text style={{ color: Theme.text, fontSize: 12, marginTop: 6 }}>{t('med.active_ingredient')}: <Text style={{ fontWeight: '800' }}>{match.active_ingredient}</Text></Text>}
                {!!match.manufacturer && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>{match.manufacturer}</Text>}
              </GlassCard>
            )}

            {!searching && (candidates.length > 0 ? (
              <>
                <Text style={styles.section}>{t('imgsearch.match_found')}</Text>
                <View style={{ gap: 8 }}>
                  {candidates.map((c) => (
                    <TouchableOpacity key={c.id} onPress={() => router.push(`/product/${c.id}` as any)} activeOpacity={0.85}>
                      <GlassCard style={{ padding: 12 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <View style={styles.itemIcon}><Text style={{ fontSize: 18 }}>💊</Text></View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{c.name_ar}</Text>
                            {!!c.active_ingredient && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{c.active_ingredient}</Text>}
                          </View>
                          <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{c.price} {t('common.currency')}</Text>
                        </View>
                      </GlassCard>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : (match && !candidates.length ? (
              <GlassCard style={{ padding: 14, marginTop: 10 }}>
                <Text style={{ color: Theme.textMuted, fontSize: 12 }}>{t('imgsearch.no_match')}</Text>
              </GlassCard>
            ) : null))}
          </>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  hero: { color: Theme.text, fontWeight: '900', fontSize: 18, marginTop: 12 },
  heroSub: { color: Theme.textMuted, fontSize: 12, marginTop: 6, textAlign: 'center' },
  heroIcon: { width: 76, height: 76, borderRadius: 24, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  bigBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14 },
  bigBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  itemIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: Theme.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
