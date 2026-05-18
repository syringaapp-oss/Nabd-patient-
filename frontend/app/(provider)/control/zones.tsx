import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Plus, Trash2, Edit3, MapPin, Circle as CircleIcon, Hexagon, Eye, EyeOff, Save, X as XIcon, Pencil } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import MapHost from '@/src/components/MapHost';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';

// Default center: Riyadh — Olaya
const DEFAULT_CENTER = { lat: 24.7136, lng: 46.6753 };

// ============================================================================
// CROSS-PLATFORM MAP HOST is imported from '@/src/components/MapHost' (above)
// — uses react-native-webview on native, falls back to <iframe srcdoc> on web.
// ============================================================================

/**
 * Provider Delivery Zones screen — Phase 1C
 * Lists all zones with a live Leaflet map preview, supports CRUD with
 * interactive drawing (circle or polygon) inside a WebView.
 */
export default function ZonesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems((await providerApi.zones.list()) || []); } catch { setItems([]); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (form: any) => {
    setBusy(true);
    try {
      await providerApi.zones.upsert(form);
      setEditing(null);
      await load();
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل الحفظ'); }
    finally { setBusy(false); }
  };

  const toggleActive = async (z: any) => {
    try {
      await providerApi.zones.upsert({ ...z, active: !z.active });
      await load();
    } catch (e: any) { Alert.alert('خطأ', e?.message); }
  };

  const remove = (id: string) => {
    Alert.alert('حذف المنطقة', 'سيتم حذف المنطقة نهائياً، هل أنت متأكد؟', [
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
        <Text style={styles.title}>مناطق التوصيل</Text>
        <TouchableOpacity onPress={() => setEditing({ shape: 'circle', active: true })} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}><Plus color={'#fff'} size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}>
        {/* MAP PREVIEW (all zones) */}
        <GlassCard style={{ padding: 0, overflow: 'hidden', height: 240 }}>
          <ZonesMapPreview zones={items} />
        </GlassCard>
        <Text style={styles.mapHint}>📍 معاينة كل المناطق · OpenStreetMap عبر Leaflet</Text>

        {/* LIST */}
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 24 }} /> : (
          items.length === 0 ? (
            <GlassCard style={{ padding: 24, alignItems: 'center', marginTop: 14 }}>
              <MapPin color={Theme.textSubtle} size={28} />
              <Text style={{ color: Theme.textMuted, marginTop: 10, fontSize: 13 }}>لا توجد مناطق</Text>
              <Text style={{ color: Theme.textSubtle, fontSize: 11, marginTop: 4, textAlign: 'center' }}>اضغط + لإضافة منطقة (دائرة أو مضلع)</Text>
              <TouchableOpacity onPress={() => setEditing({ shape: 'circle', active: true })} style={styles.emptyBtn}>
                <Plus color={'#fff'} size={14} />
                <Text style={styles.emptyBtnTxt}>إنشاء أول منطقة</Text>
              </TouchableOpacity>
            </GlassCard>
          ) : items.map((z: any) => (
            <GlassCard key={z.id} style={{ padding: 14, marginTop: 10, opacity: z.active ? 1 : 0.55 } as any}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.zIcon, { backgroundColor: z.shape === 'circle' ? Theme.successSoft : Theme.primarySoft }]}>
                  {z.shape === 'circle' ? <CircleIcon color={Theme.success} size={20} /> : <Hexagon color={Theme.primary} size={20} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.zTitle} numberOfLines={1}>{z.name}</Text>
                  <Text style={styles.zSub}>
                    {z.shape === 'circle'
                      ? `دائرة · ${z.radius_km}كم · ${z.center?.lat?.toFixed(3)}, ${z.center?.lng?.toFixed(3)}`
                      : `مضلع · ${z.polygon?.length || 0} نقاط`}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                    {z.base_fee ? (
                      <View style={[styles.miniPill, { backgroundColor: Theme.warningSoft }]}>
                        <Text style={[styles.miniPillTxt, { color: Theme.warning }]}>رسوم: {z.base_fee} ر.س</Text>
                      </View>
                    ) : null}
                    {z.free_delivery_above ? (
                      <View style={[styles.miniPill, { backgroundColor: Theme.successSoft }]}>
                        <Text style={[styles.miniPillTxt, { color: Theme.success }]}>مجاني فوق {z.free_delivery_above}</Text>
                      </View>
                    ) : null}
                    <View style={[styles.miniPill, { backgroundColor: z.active ? Theme.primarySoft : Theme.bgSoft }]}>
                      <Text style={[styles.miniPillTxt, { color: z.active ? Theme.primary : Theme.textMuted }]}>
                        {z.active ? '● نشط' : '○ معطّل'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TouchableOpacity onPress={() => toggleActive(z)} style={[styles.actionBtn, { backgroundColor: Theme.bgSoft }]}>
                  {z.active ? <EyeOff color={Theme.textMuted} size={14} /> : <Eye color={Theme.success} size={14} />}
                  <Text style={[styles.actionTxt, { color: z.active ? Theme.textMuted : Theme.success }]}>
                    {z.active ? 'تعطيل' : 'تفعيل'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setEditing(z)} style={[styles.actionBtn, { backgroundColor: Theme.primarySoft }]}>
                  <Edit3 color={Theme.primary} size={14} />
                  <Text style={[styles.actionTxt, { color: Theme.primary }]}>تعديل</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => remove(z.id)} style={[styles.actionBtn, { backgroundColor: Theme.dangerSoft }]}>
                  <Trash2 color={Theme.danger} size={14} />
                  <Text style={[styles.actionTxt, { color: Theme.danger }]}>حذف</Text>
                </TouchableOpacity>
              </View>
            </GlassCard>
          ))
        )}
      </ScrollView>

      <ZoneEditor open={!!editing} initial={editing} onClose={() => setEditing(null)} onSave={save} loading={busy} />
    </ScreenGradient>
  );
}

// ============================================================================
//  ZONES MAP PREVIEW (all zones, read-only) — Leaflet via WebView
// ============================================================================
function ZonesMapPreview({ zones }: { zones: any[] }) {
  const html = useMemo(() => buildPreviewHtml(zones), [zones]);
  return (
    <MapHost
      html={html}
      style={{ flex: 1, backgroundColor: 'transparent' }}
      scrollEnabled={false}
    />
  );
}

function buildPreviewHtml(zones: any[]) {
  const cleaned = (zones || []).filter((z) => z.active !== false);
  const safe = JSON.stringify(cleaned);
  return `<!DOCTYPE html><html><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
  html,body,#map{margin:0;padding:0;height:100%;width:100%;background:#f7fafc;}
  .leaflet-control-attribution{font-size:8px;}
</style>
</head><body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  const zones = ${safe};
  const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([${DEFAULT_CENTER.lat}, ${DEFAULT_CENTER.lng}], 11);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  const bounds = [];
  zones.forEach(z => {
    if (z.shape === 'circle' && z.center) {
      const c = L.circle([z.center.lat, z.center.lng], { radius: (z.radius_km||1)*1000, color: '#22C55E', weight: 2, fillColor: '#22C55E', fillOpacity: 0.15 }).addTo(map);
      c.bindTooltip(z.name, { permanent: false });
      bounds.push([z.center.lat, z.center.lng]);
    } else if (z.shape === 'polygon' && z.polygon && z.polygon.length >= 3) {
      const pts = z.polygon.map(p => [p.lat, p.lng]);
      const pg = L.polygon(pts, { color: '#0EA5E9', weight: 2, fillColor: '#0EA5E9', fillOpacity: 0.18 }).addTo(map);
      pg.bindTooltip(z.name, { permanent: false });
      bounds.push(...pts);
    }
  });
  if (bounds.length > 0) {
    map.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
  }
</script>
</body></html>`;
}

// ============================================================================
//  ZONE EDITOR — full-screen Modal with interactive Leaflet drawing
// ============================================================================
function ZoneEditor({ open, initial, onClose, onSave, loading }: any) {
  const [shape, setShape] = useState<'circle' | 'polygon'>('circle');
  const [name, setName] = useState('');
  const [baseFee, setBaseFee] = useState('0');
  const [freeAbove, setFreeAbove] = useState('0');
  const [center, setCenter] = useState<{ lat: number; lng: number }>(DEFAULT_CENTER);
  const [radius, setRadius] = useState('10');
  const [polygon, setPolygon] = useState<Array<{ lat: number; lng: number }>>([]);
  const webRef = useRef<WebView>(null);

  useEffect(() => {
    if (!initial) return;
    setShape(initial.shape || 'circle');
    setName(initial.name || '');
    setBaseFee(String(initial.base_fee || 0));
    setFreeAbove(String(initial.free_delivery_above || 0));
    if (initial.center) setCenter(initial.center);
    else setCenter(DEFAULT_CENTER);
    setRadius(String(initial.radius_km || 10));
    setPolygon(initial.polygon || []);
  }, [initial]);

  const editorHtml = useMemo(() => buildEditorHtml(shape, center, parseFloat(radius) || 5, polygon), [shape]);

  // Re-inject state when shape/center/radius/polygon changes (after initial load)
  useEffect(() => {
    if (!webRef.current) return;
    const js = `
      try {
        window.__setShape && window.__setShape(${JSON.stringify(shape)});
        window.__setState && window.__setState(${JSON.stringify({ center, radius: parseFloat(radius) || 5, polygon })});
      } catch(e) {}
      true;
    `;
    webRef.current.injectJavaScript(js);
  }, [shape, center, radius, polygon]);

  const onMessage = (e: any) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'circle') {
        setCenter({ lat: msg.lat, lng: msg.lng });
        if (msg.radius_km != null) setRadius(String(Number(msg.radius_km).toFixed(2)));
      }
      if (msg.type === 'polygon') {
        setPolygon(msg.points || []);
      }
    } catch {}
  };

  const submit = () => {
    if (!name.trim()) { Alert.alert('تنبيه', 'الاسم مطلوب'); return; }
    const body: any = {
      id: initial?.id,
      name: name.trim(),
      shape,
      base_fee: Number(baseFee) || 0,
      free_delivery_above: Number(freeAbove) || 0,
      active: initial?.active !== false,
    };
    if (shape === 'circle') {
      if (!Number.isFinite(center.lat) || !Number.isFinite(center.lng)) { Alert.alert('تنبيه', 'حدد مركز الدائرة على الخريطة'); return; }
      const r = parseFloat(radius);
      if (!Number.isFinite(r) || r <= 0) { Alert.alert('تنبيه', 'نصف القطر يجب أن يكون أكبر من صفر'); return; }
      body.center = center;
      body.radius_km = r;
    } else {
      if (!polygon || polygon.length < 3) { Alert.alert('تنبيه', 'المضلع يحتاج 3 نقاط على الأقل'); return; }
      body.polygon = polygon;
    }
    onSave(body);
  };

  const clearDrawing = () => {
    if (shape === 'polygon') setPolygon([]);
    else { setCenter(DEFAULT_CENTER); setRadius('10'); }
  };

  if (!open) return null;
  return (
    <Modal visible={open} transparent={false} animationType="slide" onRequestClose={onClose}>
      <ScreenGradient>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          {/* Header */}
          <View style={styles.editorHeader}>
            <TouchableOpacity onPress={onClose} style={styles.iconBtn}><XIcon color={Theme.text} size={18} /></TouchableOpacity>
            <Text style={styles.title}>{initial?.id ? 'تعديل منطقة' : 'منطقة جديدة'}</Text>
            <TouchableOpacity onPress={submit} disabled={loading} style={[styles.iconBtn, { backgroundColor: Theme.success }]}>
              {loading ? <ActivityIndicator color={'#fff'} size="small" /> : <Save color={'#fff'} size={18} />}
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 80 }}>
            {/* Shape selector */}
            <Text style={styles.fieldLabel}>نوع المنطقة</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setShape('circle')} style={[styles.shapeBtn, shape === 'circle' && styles.shapeActive]}>
                <CircleIcon color={shape === 'circle' ? '#fff' : Theme.text} size={16} />
                <Text style={[styles.shapeTxt, shape === 'circle' && { color: '#fff' }]}>دائرة (مركز + نصف قطر)</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShape('polygon')} style={[styles.shapeBtn, shape === 'polygon' && styles.shapeActive]}>
                <Hexagon color={shape === 'polygon' ? '#fff' : Theme.text} size={16} />
                <Text style={[styles.shapeTxt, shape === 'polygon' && { color: '#fff' }]}>مضلع (نقاط)</Text>
              </TouchableOpacity>
            </View>

            {/* MAP EDITOR */}
            <View style={{ height: 360, marginTop: 12, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: Theme.borderSoft }}>
              <MapHost
                ref={webRef as any}
                html={editorHtml}
                style={{ flex: 1 }}
                onMessage={onMessage}
              />
            </View>

            <View style={styles.helpRow}>
              <Pencil color={Theme.primary} size={12} />
              <Text style={styles.helpTxt}>
                {shape === 'circle'
                  ? 'اضغط على الخريطة لتحديد المركز · استخدم Slider نصف القطر أدناه'
                  : 'اضغط على الخريطة لإضافة نقاط (3+) · اضغط نقطة موجودة للحذف'}
              </Text>
            </View>

            <TouchableOpacity onPress={clearDrawing} style={styles.clearBtn}>
              <Text style={styles.clearTxt}>{shape === 'polygon' ? 'مسح جميع النقاط' : 'إعادة تعيين المركز'}</Text>
            </TouchableOpacity>

            {/* Read-only readout */}
            {shape === 'circle' ? (
              <GlassCard style={{ padding: 12, marginTop: 12 }}>
                <Text style={styles.readout}>المركز: {center.lat.toFixed(4)}, {center.lng.toFixed(4)}</Text>
                <Text style={styles.readout}>نصف القطر: {radius} كم</Text>
                <Text style={styles.fieldLabel}>نصف القطر بالكيلومتر (1 - 50)</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <TextInput value={radius} onChangeText={setRadius} keyboardType="numeric" style={[styles.input, { flex: 1 }]} textAlign="center" />
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {[3, 7, 10, 15].map((v) => (
                      <TouchableOpacity key={v} onPress={() => setRadius(String(v))} style={[styles.pill, parseFloat(radius) === v && styles.pillActive]}>
                        <Text style={[styles.pillTxt, parseFloat(radius) === v && { color: '#fff' }]}>{v}كم</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </GlassCard>
            ) : (
              <GlassCard style={{ padding: 12, marginTop: 12 }}>
                <Text style={styles.readout}>عدد النقاط: {polygon.length} / 3+ مطلوب</Text>
                <Text style={[styles.readout, { color: Theme.textSubtle, fontSize: 10, marginTop: 4 }]} numberOfLines={3}>
                  {polygon.length > 0 ? polygon.map((p) => `(${p.lat.toFixed(3)},${p.lng.toFixed(3)})`).join(' → ') : 'لم تُضَف نقاط بعد'}
                </Text>
              </GlassCard>
            )}

            {/* Common fields */}
            <Text style={styles.fieldLabel}>اسم المنطقة *</Text>
            <TextInput value={name} onChangeText={setName} placeholder="مثال: نطاق العليا · شمال الرياض" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>رسوم التوصيل (ر.س)</Text>
                <TextInput value={baseFee} onChangeText={setBaseFee} keyboardType="numeric" style={styles.input} textAlign="center" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>مجاني عند تخطي (ر.س)</Text>
                <TextInput value={freeAbove} onChangeText={setFreeAbove} keyboardType="numeric" style={styles.input} textAlign="center" />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ScreenGradient>
    </Modal>
  );
}

// Editor HTML: interactive Leaflet that lets user click to draw circle center or polygon points.
function buildEditorHtml(shape: 'circle' | 'polygon', center: { lat: number; lng: number }, radius_km: number, polygon: Array<{ lat: number; lng: number }>) {
  return `<!DOCTYPE html><html><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
  html,body,#map{margin:0;padding:0;height:100%;width:100%;background:#f7fafc;}
  .leaflet-control-attribution{font-size:8px;}
</style>
</head><body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  let mode = ${JSON.stringify(shape)};
  let state = { center: ${JSON.stringify(center)}, radius: ${radius_km}, polygon: ${JSON.stringify(polygon)} };
  const map = L.map('map').setView([state.center.lat, state.center.lng], 11);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OSM' }).addTo(map);

  let circleLayer = null, polygonLayer = null, markerLayer = null, pointMarkers = [];

  function post(msg) { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(msg)); }

  function drawCircle() {
    if (circleLayer) map.removeLayer(circleLayer);
    if (markerLayer) map.removeLayer(markerLayer);
    circleLayer = L.circle([state.center.lat, state.center.lng], { radius: state.radius*1000, color: '#22C55E', weight: 2, fillColor: '#22C55E', fillOpacity: 0.18 }).addTo(map);
    markerLayer = L.marker([state.center.lat, state.center.lng]).addTo(map);
  }
  function clearCircle() {
    if (circleLayer) { map.removeLayer(circleLayer); circleLayer = null; }
    if (markerLayer) { map.removeLayer(markerLayer); markerLayer = null; }
  }

  function drawPolygon() {
    if (polygonLayer) { map.removeLayer(polygonLayer); polygonLayer = null; }
    pointMarkers.forEach(m => map.removeLayer(m)); pointMarkers = [];
    state.polygon.forEach((p, idx) => {
      const m = L.circleMarker([p.lat, p.lng], { radius: 7, color: '#0EA5E9', weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(map);
      m.bindTooltip(String(idx+1), { permanent: true, direction: 'top', className: 'pt-label' });
      m.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        state.polygon = state.polygon.filter((_, i) => i !== idx);
        drawPolygon();
        post({ type: 'polygon', points: state.polygon });
      });
      pointMarkers.push(m);
    });
    if (state.polygon.length >= 3) {
      polygonLayer = L.polygon(state.polygon.map(p => [p.lat, p.lng]), { color: '#0EA5E9', weight: 2, fillColor: '#0EA5E9', fillOpacity: 0.18 }).addTo(map);
    }
  }
  function clearPolygon() {
    if (polygonLayer) { map.removeLayer(polygonLayer); polygonLayer = null; }
    pointMarkers.forEach(m => map.removeLayer(m)); pointMarkers = [];
  }

  function refresh() {
    clearCircle();
    clearPolygon();
    if (mode === 'circle') drawCircle();
    else drawPolygon();
  }

  map.on('click', (e) => {
    if (mode === 'circle') {
      state.center = { lat: e.latlng.lat, lng: e.latlng.lng };
      drawCircle();
      post({ type: 'circle', lat: state.center.lat, lng: state.center.lng });
    } else {
      state.polygon = [...state.polygon, { lat: e.latlng.lat, lng: e.latlng.lng }];
      drawPolygon();
      post({ type: 'polygon', points: state.polygon });
    }
  });

  // External update API
  window.__setShape = function(s) { mode = s; refresh(); };
  window.__setState = function(st) {
    state.center = st.center || state.center;
    state.radius = (typeof st.radius === 'number') ? st.radius : state.radius;
    state.polygon = Array.isArray(st.polygon) ? st.polygon : state.polygon;
    refresh();
  };

  refresh();
</script>
</body></html>`;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  mapHint: { color: Theme.textSubtle, fontSize: 10, marginTop: 6, textAlign: 'center' },
  zIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  zTitle: { color: Theme.text, fontSize: 14, fontWeight: '900' },
  zSub: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  miniPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  miniPillTxt: { fontSize: 10, fontWeight: '900' },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8, borderRadius: 10 },
  actionTxt: { fontSize: 11, fontWeight: '900' },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: Theme.primary },
  emptyBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 12 },

  editorHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: Platform.OS === 'ios' ? 50 : 12, paddingHorizontal: 12, paddingBottom: 8 },
  fieldLabel: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  shapeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 12, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  shapeActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  shapeTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  helpRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, paddingHorizontal: 4 },
  helpTxt: { color: Theme.textSubtle, fontSize: 10, flex: 1, lineHeight: 14 },
  clearBtn: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.dangerSoft },
  clearTxt: { color: Theme.danger, fontWeight: '900', fontSize: 11 },
  readout: { color: Theme.text, fontSize: 11, fontWeight: '700' },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  pillActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  pillTxt: { color: Theme.text, fontSize: 10, fontWeight: '800' },
});
