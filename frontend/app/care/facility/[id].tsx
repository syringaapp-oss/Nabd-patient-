import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Linking, Platform } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, Star, MapPin, Phone, Globe, Shield, Building2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { LoadingState, ErrorState, EmptyState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

export default function FacilityProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [f, setF] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null); setF(null);
    try { setF(await api.care.facility(String(id))); }
    catch (e: any) { setError(e?.message || t('common.error')); }
  };
  useEffect(() => { load(); }, [id]);

  if (error) return <ScreenGradient><ErrorState message={error} onRetry={load} /></ScreenGradient>;
  if (!f) return <ScreenGradient><LoadingState /></ScreenGradient>;

  const Back = isRTL() ? ArrowRight : ArrowLeft;
  const hero = (f.images && f.images[0]) || f.logo_url;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        {/* Hero image */}
        <View style={{ height: 200, position: 'relative' }}>
          {hero ? (
            <Image source={{ uri: hero }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          ) : (
            <View style={{ flex: 1, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Building2 color={Theme.primary} size={56} />
            </View>
          )}
          <TouchableOpacity onPress={() => router.back()} style={[styles.backFloating, { top: insets.top + 8 }]}>
            <Back color={Theme.text} size={20} />
          </TouchableOpacity>
        </View>

        {/* Card */}
        <View style={{ paddingHorizontal: 18, marginTop: -34 }}>
          <GlassCard style={{ padding: 18, gap: 8 }}>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 19 }}>{f.name_ar}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <View style={{ backgroundColor: Theme.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 11 }}>{t(`facility.type.${f.type}`)}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Star color="#F59E0B" size={13} fill="#F59E0B" />
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 12 }}>{(f.rating ?? 0).toFixed(1)}</Text>
                <Text style={{ color: Theme.textMuted, fontSize: 11 }}>· {t('facility.reviews_count', { n: f.reviews_count || 0 })}</Text>
              </View>
              {f.accepts_insurance && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Shield color="#10B981" size={12} />
                  <Text style={{ color: '#10B981', fontWeight: '800', fontSize: 11 }}>{t('care.insurance_label')}</Text>
                </View>
              )}
            </View>
            {!!f.description_ar && <Text style={{ color: Theme.textMuted, fontSize: 13, lineHeight: 21, marginTop: 4 }}>{f.description_ar}</Text>}
          </GlassCard>

          {/* Location */}
          {(f.address || f.city) && (
            <>
              <Text style={styles.section}>{t('care.hospital')}</Text>
              <GlassCard style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#10B98115', alignItems: 'center', justifyContent: 'center' }}>
                  <MapPin color="#10B981" size={20} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{f.address || `${f.city} · ${f.district || ''}`}</Text>
                  {!!f.city && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{f.city}{f.district ? ` • ${f.district}` : ''}</Text>}
                </View>
              </GlassCard>
            </>
          )}

          {/* Contact */}
          {(f.phone || f.website) && (
            <>
              <Text style={styles.section}>{t('facility.contact')}</Text>
              <View style={{ gap: 8 }}>
                {!!f.phone && (
                  <TouchableOpacity onPress={() => Linking.openURL(`tel:${f.phone}`)} activeOpacity={0.85}>
                    <GlassCard style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Phone color={Theme.primary} size={18} />
                      <Text style={{ flex: 1, color: Theme.text, fontWeight: '700', fontSize: 13 }}>{f.phone}</Text>
                    </GlassCard>
                  </TouchableOpacity>
                )}
                {!!f.website && (
                  <TouchableOpacity onPress={() => Linking.openURL(f.website)} activeOpacity={0.85}>
                    <GlassCard style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Globe color={Theme.primary} size={18} />
                      <Text style={{ flex: 1, color: Theme.text, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>{f.website}</Text>
                    </GlassCard>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}

          {/* Departments */}
          {!!f.departments?.length && (
            <>
              <Text style={styles.section}>{t('facility.departments')}</Text>
              <View style={styles.pillsWrap}>
                {f.departments.map((d: string) => (
                  <View key={d} style={styles.pill}>
                    <Text style={styles.pillText}>{d}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Insurances */}
          {!!f.accepted_insurance?.length && (
            <>
              <Text style={styles.section}>{t('care.filters.insurance')}</Text>
              <View style={styles.pillsWrap}>
                {f.accepted_insurance.map((ins: string) => (
                  <View key={ins} style={[styles.pill, { backgroundColor: '#10B98115', borderColor: '#10B98140' }]}>
                    <Shield color="#10B981" size={10} />
                    <Text style={[styles.pillText, { color: '#10B981' }]}>{t(`ins.${ins}` as any) || ins}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Doctors */}
          <Text style={styles.section}>{t('facility.doctors_at')}</Text>
          {!f.doctors?.length ? (
            <GlassCard style={{ padding: 18 }}><EmptyState icon="👨‍⚕️" title={t('care.no_doctors')} /></GlassCard>
          ) : (
            <View style={{ gap: 8 }}>
              {f.doctors.map((d: any) => (
                <TouchableOpacity key={d.id} onPress={() => router.push(`/care/doctor/${d.id}` as any)} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 22 }}>👨‍⚕️</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{d.name_ar}</Text>
                      <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{d.academic_degree ? t(`degree.${d.academic_degree}` as any) + ' · ' : ''}{d.specialty}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Star color="#F59E0B" size={12} fill="#F59E0B" />
                      <Text style={{ color: Theme.text, fontSize: 11, fontWeight: '800' }}>{(d.rating ?? 0).toFixed(1)}</Text>
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  backFloating: { position: 'absolute', left: 18, width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center', ...(Platform.OS === 'web' ? { boxShadow: '0 2px 12px rgba(0,0,0,0.15)' } as any : { elevation: 3 }) },
  section: { color: Theme.text, fontWeight: '800', fontSize: 14, marginTop: 18, marginBottom: 8 },
  pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  pillText: { color: Theme.text, fontWeight: '700', fontSize: 11 },
});
