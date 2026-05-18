import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, FlatList, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle as SvgCircle, Polygon as SvgPolygon, Line, G, Text as SvgText } from 'react-native-svg';
import { ArrowRight, Plus, Trash2, Edit3, MapPin, Circle as CircleIcon, Hexagon } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';

// Riyadh bounding box for the SVG preview (approximate)
const LAT_MIN = 24.3, LAT_MAX = 25.1, LNG_MIN = 46.4, LNG_MAX = 47.2;
const W = 300, H = 240;
function project(lat: number, lng: number) {
  const x = ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * W;
  const y = H - ((lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * H;
  return { x, y };
}
function kmToSvgRadius(km: number, lat: number) {
  const degLat = km / 111;
  const r1 = (degLat / (LAT_MAX - LAT_MIN)) * H;
  return Math.max(2, r1);
}

export default function ZonesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await providerApi.zones.list() || []); } catch { setItems([]); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (form: any) => {
    setBusy(true);
    try { await providerApi.zones.upsert(form); setEditing(null); await load(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل الحفظ'); }
    finally { setBusy(false); }
  };

  const remove = (id: string) => {
    Alert.alert('حذف المنطقة', 'هل أنت متأكد؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => {
        try { await providerApi.zones.delete(id); await load(); } catch (e: any) { Alert.alert('خطأ', e?.message); }
      } },
    ]);
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>مناطق خدمتي</Text>
        <TouchableOpacity onPress={() => setEditing({ shape: 'circle' })} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}><Plus color={'#fff'} size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}>
        {/* MAP PREVIEW */}
        <GlassCard style={{ padding: 14, alignItems: 'center' }}>
          <Text style={styles.mapTitle}>معاينة الرياض</Text>
          <View style={{ marginTop: 8 }}>
            <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
              <G>
                {[0.25, 0.5, 0.75].map((p, i) => (
                  <Line key={'h' + i} x1={0} y1={H * p} x2={W} y2={H * p} stroke={Theme.borderSoft} strokeWidth={0.5} />
                ))}
                {[0.25, 0.5, 0.75].map((p, i) => (
                  <Line key={'v' + i} x1={W * p} y1={0} x2={W * p} y2={H} stroke={Theme.borderSoft} strokeWidth={0.5} />
                ))}
                <SvgText x={4} y={12} fontSize={9} fill={Theme.textSubtle}>{LAT_MAX.toFixed(1)}°N</SvgText>
                <SvgText x={4} y={H - 4} fontSize={9} fill={Theme.textSubtle}>{LAT_MIN.toFixed(1)}°N</SvgText>
              </G>
              {items.map((z: any) => {
                if (z.shape === 'circle' && z.center) {
                  const { x, y } = project(z.center.lat, z.center.lng);
                  const r = kmToSvgRadius(z.radius_km || 1, z.center.lat);
                  return (
                    <G key={z.id}>
                      <SvgCircle cx={x} cy={y} r={r} fill={Theme.success + '33'} stroke={Theme.success} strokeWidth={1.5} />
                      <SvgCircle cx={x} cy={y} r={3} fill={Theme.success} />
                    </G>
                  );
                }
                if (z.shape === 'polygon' && z.polygon?.length >= 3) {
                  const pts = z.polygon.map((p: any) => { const pr = project(p.lat, p.lng); return `${pr.x},${pr.y}`; }).join(' ');
                  return <SvgPolygon key={z.id} points={pts} fill={Theme.primary + '33'} stroke={Theme.primary} strokeWidth={1.5} />;
                }
                return null;
              })}
            </Svg>
          </View>
          <Text style={styles.mapHint}>معاينة SVG · الدوائر بالأخضر والمضلعات بالأزرق</Text>
        </GlassCard>

        {/* LIST */}
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 24 }} /> : (
          items.length === 0 ? (
            <GlassCard style={{ padding: 24, alignItems: 'center', marginTop: 14 }}>
              <MapPin color={Theme.textSubtle} size={28} />
              <Text style={{ color: Theme.textMuted, marginTop: 10, fontSize: 13 }}>لا توجد مناطق</Text>
              <Text style={{ color: Theme.textSubtle, fontSize: 11, marginTop: 4, textAlign: 'center' }}>اضغط + لإضافة منطقة في صورة دائرة أو مضلع</Text>
            </GlassCard>
          ) : items.map((z: any) => (
            <GlassCard key={z.id} style={{ padding: 14, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.zIcon, { backgroundColor: z.shape === 'circle' ? Theme.successSoft : Theme.primarySoft }]}>
                {z.shape === 'circle' ? <CircleIcon color={Theme.success} size={18} /> : <Hexagon color={Theme.primary} size={18} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.zTitle}>{z.name}</Text>
                <Text style={styles.zSub}>
                  {z.shape === 'circle' ? `دائرة · ${z.radius_km}كم · مركز: ${z.center?.lat?.toFixed(2)}, ${z.center?.lng?.toFixed(2)}` : `مضلع · ${z.polygon?.length || 0} نقاط`}
                  {z.base_fee ? ` · رسوم: ${z.base_fee} SAR` : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setEditing(z)} style={styles.actionIcon}><Edit3 color={Theme.primary} size={14} /></TouchableOpacity>
              <TouchableOpacity onPress={() => remove(z.id)} style={styles.actionIcon}><Trash2 color={Theme.danger} size={14} /></TouchableOpacity>
            </GlassCard>
          ))
        )}
      </ScrollView>

      <ZoneEditor open={!!editing} initial={editing} onClose={() => setEditing(null)} onSave={save} loading={busy} />
    </ScreenGradient>
  );
}

function ZoneEditor({ open, initial, onClose, onSave, loading }: any) {
  const [shape, setShape] = useState<'circle' | 'polygon'>('circle');
  const [name, setName] = useState('');
  const [lat, setLat] = useState('24.7');
  const [lng, setLng] = useState('46.67');
  const [radius, setRadius] = useState('10');
  const [baseFee, setBaseFee] = useState('0');
  const [polygonText, setPolygonText] = useState('');

  useEffect(() => {
    if (!initial) return;
    setShape(initial.shape || 'circle');
    setName(initial.name || '');
    if (initial.center) { setLat(String(initial.center.lat || 24.7)); setLng(String(initial.center.lng || 46.67)); }
    setRadius(String(initial.radius_km || 10));
    setBaseFee(String(initial.base_fee || 0));
    setPolygonText((initial.polygon || []).map((p: any) => `${p.lat},${p.lng}`).join('\n'));
  }, [initial]);

  const submit = () => {
    if (!name) { Alert.alert('تنبيه', 'الاسم مطلوب'); return; }
    const body: any = { id: initial?.id, name, shape, base_fee: Number(baseFee) || 0, active: true };
    if (shape === 'circle') {
      body.center = { lat: parseFloat(lat), lng: parseFloat(lng) };
      body.radius_km = parseFloat(radius);
    } else {
      const points = polygonText.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
        const [la, ln] = l.split(',').map((s) => parseFloat(s.trim()));
        return { lat: la, lng: ln };
      }).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
      if (points.length < 3) { Alert.alert('تنبيه', 'المضلع يحتاج 3 نقاط على الأقل (صيغة: lat,lng في كل سطر)'); return; }
      body.polygon = points;
    }
    onSave(body);
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
        <ScrollView style={styles.modalCard} contentContainerStyle={{ paddingBottom: 20 }}>
          <Text style={styles.modalTitle}>{initial?.id ? 'تعديل منطقة' : 'إضافة منطقة'}</Text>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <TouchableOpacity onPress={() => setShape('circle')} style={[styles.shapeBtn, shape === 'circle' && styles.shapeActive]}>
              <CircleIcon color={shape === 'circle' ? '#fff' : Theme.text} size={16} />
              <Text style={[styles.shapeTxt, shape === 'circle' && { color: '#fff' }]}>دائرة</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShape('polygon')} style={[styles.shapeBtn, shape === 'polygon' && styles.shapeActive]}>
              <Hexagon color={shape === 'polygon' ? '#fff' : Theme.text} size={16} />
              <Text style={[styles.shapeTxt, shape === 'polygon' && { color: '#fff' }]}>مضلع</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.fieldLabel}>الاسم *</Text>
          <TextInput value={name} onChangeText={setName} placeholder="Olaya / Malqa" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" />

          {shape === 'circle' ? (
            <>
              <Text style={styles.fieldLabel}>العرض (lat)</Text>
              <TextInput value={lat} onChangeText={setLat} keyboardType="numeric" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" />
              <Text style={styles.fieldLabel}>الطول (lng)</Text>
              <TextInput value={lng} onChangeText={setLng} keyboardType="numeric" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" />
              <Text style={styles.fieldLabel}>نصف القطر (كم)</Text>
              <TextInput value={radius} onChangeText={setRadius} keyboardType="numeric" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" />
            </>
          ) : (
            <>
              <Text style={styles.fieldLabel}>نقاط المضلع (سطر لكل نقطة بصيغة lat,lng)</Text>
              <TextInput value={polygonText} onChangeText={setPolygonText} multiline numberOfLines={5} placeholder="24.70,46.60\n24.80,46.70\n24.75,46.80" placeholderTextColor={Theme.textSubtle} style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]} />
            </>
          )}
          <Text style={styles.fieldLabel}>رسوم التوصيل الأساسية (SAR)</Text>
          <TextInput value={baseFee} onChangeText={setBaseFee} keyboardType="numeric" style={styles.input} textAlign="right" />

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <TouchableOpacity onPress={onClose} style={[styles.modalBtn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity disabled={loading} onPress={submit} style={[styles.modalBtn, { backgroundColor: Theme.primary, flex: 1.5 }]}>
              {loading ? <ActivityIndicator color={'#fff'} /> : <Text style={{ color: '#fff', fontWeight: '900' }}>حفظ</Text>}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  mapTitle: { color: Theme.textMuted, fontSize: 11, fontWeight: '900' },
  mapHint: { color: Theme.textSubtle, fontSize: 10, marginTop: 8 },
  zIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  zTitle: { color: Theme.text, fontSize: 13, fontWeight: '800' },
  zSub: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  actionIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%' },
  modalTitle: { color: Theme.text, fontSize: 18, fontWeight: '900' },
  fieldLabel: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  shapeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 12, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  shapeActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  shapeTxt: { color: Theme.text, fontSize: 12, fontWeight: '900' },
  modalBtn: { flex: 1, padding: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
