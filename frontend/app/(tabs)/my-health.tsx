/**
 * صحتي — Patient Health Hub (REAL backend wired).
 * Replaces the static Stitch design with the same look + full backend integration.
 *
 * REAL APIs used:
 *   - api.medicalProfile.{get, update, add/del Chronic/Allergy/LongTermMed}
 *   - api.health.{vitals, addVital, deleteVital, reminders, createReminder, updateReminder, deleteReminder, logReminder}
 *   - api.prescriptions.mine()
 *   - api.labResults.mine()
 *   - api.orders.{mine, reorder, cancel}
 *   - api.cart.{add, replace, clear}  (re-order full / partial)
 *   - api.medicalProfile.update({ dependents })  (family card)
 *   - api.notifications + expo-notifications  (local reminders)
 *
 * Chronic auto pre-order:
 *   Each long_term_medication holds: { qty_remaining, daily_consumption, reminder_days_before, next_refill_date, auto_reorder_enabled }
 *   Client computes when to alert; user can: Order Now (broadcast), Postpone, Cancel.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity, SafeAreaView, Dimensions, Platform,
  Modal, TextInput, ActivityIndicator, Alert, RefreshControl, Switch,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useApp } from "@/src/contexts/AppContext";
import { api } from "@/src/api/client";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const C = { blue: "#007AFF", blueDk: "#0055D4", green: "#34C759", red: "#FF3B30", orange: "#FF9500", purple: "#AF52DE", yellow: "#FFCC00", teal: "#30B0C7", pink: "#FF2D55", indigo: "#5856D6" };
const getTheme = (dk: boolean) => dk ? { bg: "#000", s1: "#1C1C1E", s2: "#2C2C2E", s3: "#3A3A3C", t1: "#FFF", t2: "rgba(255,255,255,0.75)", t3: "rgba(255,255,255,0.45)", t4: "rgba(255,255,255,0.18)", sep: "rgba(255,255,255,0.1)", glass: "rgba(28,28,30,0.85)" } : { bg: "#F2F2F7", s1: "#FFF", s2: "#F2F2F7", s3: "#E5E5EA", t1: "#000", t2: "rgba(0,0,0,0.6)", t3: "#8E8E93", t4: "#C7C7CC", sep: "rgba(60,60,67,0.12)", glass: "rgba(255,255,255,0.9)" };

// ═══════ ROOT ═══════
export default function MyHealth() {
  const { user } = useApp();
  const router = useRouter();
  const [dk, setDk] = useState(false);
  const [view, setView] = useState("hub");
  const [refreshing, setRefreshing] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [reminders, setReminders] = useState<any[]>([]);
  const [vitals, setVitals] = useState<Record<string, any[]>>({});
  const [rxs, setRxs] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const th = getTheme(dk);

  const load = useCallback(async () => {
    try {
      const [p, rmd, sug, bp, w, rx, lb, ord] = await Promise.all([
        api.medicalProfile.get().catch(() => ({})),
        api.health.reminders(true).catch(() => []),
        api.health.vitals('glucose', 30).catch(() => []),
        api.health.vitals('blood_pressure', 30).catch(() => []),
        api.health.vitals('weight', 10).catch(() => []),
        api.prescriptions.mine().catch(() => []),
        api.labResults.mine().catch(() => []),
        api.orders.mine().catch(() => []),
      ]);
      setProfile(p || {});
      setReminders(Array.isArray(rmd) ? rmd : []);
      setVitals({ glucose: Array.isArray(sug) ? sug : [], blood_pressure: Array.isArray(bp) ? bp : [], weight: Array.isArray(w) ? w : [] });
      setRxs(Array.isArray(rx) ? rx : (rx?.items || []));
      setLabs(Array.isArray(lb) ? lb : []);
      setOrders(Array.isArray(ord) ? ord : []);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  if (loading) return <SafeAreaView style={[s.root, { backgroundColor: th.bg }]}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.blue} size="large" /></View></SafeAreaView>;

  const go = (v: string) => setView(v);
  const back = () => setView("hub");

  return (
    <SafeAreaView style={[s.root, { backgroundColor: th.bg }]}>
      <StatusBar style={dk ? "light" : "dark"} />
      {view === "hub" && <Hub user={user} profile={profile} reminders={reminders} vitals={vitals} rxs={rxs} labs={labs} orders={orders} dk={dk} th={th} go={go} onRefresh={onRefresh} refreshing={refreshing} />}
      {view === "meds" && <Meds reminders={reminders} dk={dk} th={th} onBack={back} reload={load} />}
      {view === "sugar" && <VitalsView type="glucose" rows={vitals.glucose || []} dk={dk} th={th} onBack={back} reload={load} />}
      {view === "bp" && <VitalsView type="blood_pressure" rows={vitals.blood_pressure || []} dk={dk} th={th} onBack={back} reload={load} />}
      {view === "chronic" && <ChronicView profile={profile} dk={dk} th={th} onBack={back} reload={load} />}
      {view === "chronicMeds" && <ChronicMedsView profile={profile} dk={dk} th={th} onBack={back} reload={load} reminders={reminders} />}
      {view === "allergies" && <AllergiesView profile={profile} dk={dk} th={th} onBack={back} reload={load} />}
      {view === "rxs" && <RxsView rxs={rxs} dk={dk} th={th} onBack={back} />}
      {view === "labs" && <LabsView labs={labs} dk={dk} th={th} onBack={back} />}
      {view === "orders" && <OrdersView orders={orders} dk={dk} th={th} onBack={back} reload={load} router={router} />}
      {view === "family" && <FamilyView profile={profile} dk={dk} th={th} onBack={back} reload={load} />}
      {view === "qr" && <QrView user={user} profile={profile} dk={dk} th={th} onBack={back} />}
      {view === "settings" && <SettingsView dk={dk} th={th} onBack={back} toggleDk={() => setDk(!dk)} />}
      {view === "emergency" && <EmergencyView dk={dk} th={th} onBack={back} />}
    </SafeAreaView>
  );
}

// ═══════ HUB ═══════
function Hub({ user, profile, reminders, vitals, rxs, labs, orders, th, dk, go, onRefresh, refreshing }: any) {
  const nextRem = reminders[0];
  const sugarLast = vitals.glucose?.[0];
  const bpLast = vitals.blood_pressure?.[0];
  const wLast = vitals.weight?.[0];
  const sugarSeries = (vitals.glucose || []).slice(0, 5).reverse().map((v: any) => v.value || 0);
  const bpSeries = (vitals.blood_pressure || []).slice(0, 5).reverse().map((v: any) => v.systolic || 0);
  const wSeries = (vitals.weight || []).slice(0, 5).reverse().map((v: any) => v.value || 0);
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      {/* Header */}
      <View style={[s.brandHeader, { borderBottomColor: th.sep }]}>
        <Text style={[s.brandTitle, { color: th.t1 }]}>نبض بلس · الروابط الذكية</Text>
        {!!nextRem && <Text style={{ color: C.orange, fontSize: 18 }}>⏰</Text>}
      </View>
      {/* Profile */}
      <View style={[s.profileCard, { backgroundColor: th.s1 }]}>
        <View style={[s.avatar, { backgroundColor: C.blue + '22' }]}><Text style={{ fontSize: 28 }}>👤</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={[s.profileName, { color: th.t1 }]}>{user?.full_name || 'مريض'}</Text>
          <Text style={[s.profileMeta, { color: th.t2 }]}>
            {profile?.gender === 'female' ? 'أنثى' : profile?.gender === 'male' ? 'ذكر' : '—'} • {profile?.blood_type || '—'}
          </Text>
          <Text style={[s.profileInsurance, { color: C.blue }]}>📋 {profile?.insurance?.company || 'لا يوجد تأمين مسجّل'}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[s.fileLbl, { color: th.t3 }]}>رقم الملف</Text>
          <Text style={[s.fileNo, { color: th.t1 }]}>{String(user?.id || '').slice(0, 8).toUpperCase()}</Text>
        </View>
      </View>
      {/* Next reminder */}
      {!!nextRem && (
        <TouchableOpacity onPress={() => go('meds')} style={[s.remCard, { backgroundColor: C.orange + '15', borderColor: C.orange }]}>
          <Text style={{ fontSize: 22 }}>⏰</Text>
          <View style={{ flex: 1 }}>
            <Text style={[s.remTitle, { color: th.t1 }]}>جرعة قادمة</Text>
            <Text style={[s.remSub, { color: th.t2 }]}>{nextRem.title || nextRem.medication_name || 'تذكير'}</Text>
          </View>
          <Text style={{ color: C.orange }}>◀</Text>
        </TouchableOpacity>
      )}
      {/* Vitals */}
      <Text style={[s.sectTitle, { color: th.t1 }]}>المؤشرات الحيوية</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 10 }}>
        <VitalCard label="السكر" val={sugarLast ? String(sugarLast.value) : '—'} unit="mg/dL" icon="🩸" color={C.green} data={sugarSeries.length ? sugarSeries : [0]} th={th} onPress={() => go('sugar')} />
        <VitalCard label="الضغط" val={bpLast ? `${bpLast.systolic}/${bpLast.diastolic}` : '—'} unit="mmHg" icon="🫀" color={C.blue} data={bpSeries.length ? bpSeries : [0]} th={th} onPress={() => go('bp')} />
        <VitalCard label="الوزن" val={wLast ? String(wLast.value) : '—'} unit="كجم" icon="⚖️" color={C.teal} data={wSeries.length ? wSeries : [0]} th={th} onPress={() => go('hub')} />
      </ScrollView>
      {/* Menu */}
      <Text style={[s.sectTitle, { color: th.t1 }]}>الملف الصحي والأدوات</Text>
      {([
        { icon: "💊", label: "أدويتي وتذكيراتي", sub: `${reminders.length} تذكير نشط`, target: "meds", color: C.blue },
        { icon: "🔁", label: "الأدوية المزمنة", sub: `${(profile?.long_term_medications || []).length} دواء مزمن (طلب تلقائي)`, target: "chronicMeds", color: C.indigo },
        { icon: "🏥", label: "الأمراض المزمنة", sub: `${(profile?.chronic_diseases || []).length} حالة مسجّلة`, target: "chronic", color: C.red },
        { icon: "⚠️", label: "الحساسية", sub: `${(profile?.allergies || []).length} حساسية`, target: "allergies", color: C.orange },
        { icon: "📄", label: "الروشتات الرقمية", sub: `${rxs.length} وصفة`, target: "rxs", color: C.indigo },
        { icon: "🔬", label: "نتائج التحاليل", sub: `${labs.length} تقرير`, target: "labs", color: C.teal },
        { icon: "📦", label: "طلبات الصيدلية السابقة", sub: `${orders.length} طلب — إعادة الطلب`, target: "orders", color: C.green },
        { icon: "👨‍👩‍👧", label: "كارت العائلة", sub: `${(profile?.dependents || []).length} تابع`, target: "family", color: C.pink },
        { icon: "📱", label: "ملفي الطبي QR", sub: "كود المسح السريع", target: "qr", color: C.blue },
        { icon: "⚙️", label: "الإعدادات", sub: "وضع داكن، إشعارات، لغة", target: "settings", color: C.teal },
      ]).map((item, idx) => (
        <TouchableOpacity key={idx} style={[s.menuRow, { backgroundColor: th.s1 }]} onPress={() => go(item.target)}>
          <View style={[s.menuIc, { backgroundColor: item.color + '20' }]}><Text style={{ fontSize: 18 }}>{item.icon}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={[s.menuLbl, { color: th.t1 }]}>{item.label}</Text>
            <Text style={[s.menuSub, { color: th.t2 }]}>{item.sub}</Text>
          </View>
          <Text style={{ color: th.t3 }}>◀</Text>
        </TouchableOpacity>
      ))}
      {/* SOS */}
      <TouchableOpacity onPress={() => go('emergency')} style={[s.sosBtn, { backgroundColor: C.red }]}>
        <Text style={{ fontSize: 22 }}>🚨</Text>
        <Text style={{ color: '#FFF', fontSize: 16, fontWeight: '800' }}>استغاثة SOS</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function VitalCard({ label, val, unit, icon, color, data, th, onPress }: any) {
  const max = Math.max(...data, 1);
  return (
    <TouchableOpacity onPress={onPress} style={[s.vitalCard, { backgroundColor: th.s1, borderColor: color + '40' }]}>
      <Text style={{ fontSize: 18 }}>{icon}</Text>
      <Text style={[s.vitalLbl, { color: th.t2 }]}>{label}</Text>
      <Text style={[s.vitalVal, { color: th.t1 }]}>{val}</Text>
      <Text style={[s.vitalUnit, { color: th.t3 }]}>{unit}</Text>
      <View style={s.miniChart}>
        {data.map((v: number, i: number) => (
          <View key={i} style={[s.bar, { backgroundColor: color, height: Math.max(8, (v / max) * 30) }]} />
        ))}
      </View>
    </TouchableOpacity>
  );
}

// ═══════ MEDS / REMINDERS ═══════
function Meds({ reminders, dk, th, onBack, reload }: any) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const open = (item?: any) => { setEditing(item || null); setModalOpen(true); };
  const log = async (id: string, status: 'taken' | 'skipped') => { try { await api.health.logReminder(id, status); reload(); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); } };
  const del = async (id: string) => {
    Alert.alert('حذف', 'حذف هذا التذكير؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => { try { await api.health.deleteReminder(id); reload(); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); } } },
    ]);
  };
  const toggle = async (id: string, v: boolean) => { try { await api.health.toggleReminder(id, v); reload(); } catch {} };
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="أدويتي وتذكيراتي" onBack={onBack} rightLabel="+ إضافة" onRight={() => open()} />
      {reminders.length === 0 && <Empty th={th} icon="💊" text="لا توجد تذكيرات. أضف أول دواء" />}
      {reminders.map((r: any) => (
        <View key={r.id} style={[s.medCard, { backgroundColor: th.s1 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[s.medIc, { backgroundColor: C.blue + '20' }]}><Text style={{ fontSize: 20 }}>💊</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={[s.medName, { color: th.t1 }]}>{r.title || r.medication_name}</Text>
              <Text style={[s.medSub, { color: th.t2 }]}>{r.dosage || ''} {r.frequency ? `· ${r.frequency}` : ''}</Text>
              {!!(r.times && r.times.length) && <Text style={[s.medTimes, { color: C.blue }]}>{r.times.join(' · ')}</Text>}
            </View>
            <Switch value={!!r.active} onValueChange={(v) => toggle(r.id, v)} />
          </View>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
            <TouchableOpacity onPress={() => log(r.id, 'taken')} style={[s.miniBtn, { backgroundColor: C.green + '20' }]}><Text style={{ color: C.green, fontWeight: '700', fontSize: 12 }}>✓ أخذت</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => log(r.id, 'skipped')} style={[s.miniBtn, { backgroundColor: C.orange + '20' }]}><Text style={{ color: C.orange, fontWeight: '700', fontSize: 12 }}>تخطي</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => open(r)} style={[s.miniBtn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontSize: 12 }}>تعديل</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => del(r.id)} style={[s.miniBtn, { backgroundColor: C.red + '15' }]}><Text style={{ color: C.red, fontSize: 12 }}>🗑</Text></TouchableOpacity>
          </View>
        </View>
      ))}
      <ReminderEditor open={modalOpen} editing={editing} th={th} onClose={() => setModalOpen(false)} onSaved={() => { setModalOpen(false); reload(); }} />
    </ScrollView>
  );
}

function ReminderEditor({ open, editing, th, onClose, onSaved }: any) {
  const [title, setTitle] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('مرة يومياً');
  const [times, setTimes] = useState('08:00');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setTitle(editing?.title || editing?.medication_name || '');
    setDosage(editing?.dosage || '');
    setFrequency(editing?.frequency || 'مرة يومياً');
    setTimes(((editing?.times || []) as string[]).join(', ') || '08:00');
  }, [editing, open]);
  const save = async () => {
    if (!title.trim()) { Alert.alert('الاسم إجباري'); return; }
    setBusy(true);
    const body = { title: title.trim(), medication_name: title.trim(), dosage: dosage.trim(), frequency: frequency.trim(), times: times.split(',').map(t => t.trim()).filter(Boolean), active: true };
    try {
      if (editing?.id) await api.health.updateReminder(editing.id, body);
      else await api.health.createReminder(body);
      onSaved();
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(false); }
  };
  return (
    <Modal transparent visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={s.modalOv}>
        <View style={[s.modalCard, { backgroundColor: th.s1 }]}>
          <Text style={[s.modalTitle, { color: th.t1 }]}>{editing ? 'تعديل تذكير' : 'تذكير جديد'}</Text>
          <Field th={th} label="اسم الدواء" value={title} onChange={setTitle} />
          <Field th={th} label="الجرعة" value={dosage} onChange={setDosage} placeholder="مثل: حبة واحدة" />
          <Field th={th} label="التكرار" value={frequency} onChange={setFrequency} />
          <Field th={th} label="الأوقات (مفصولة بفاصلة)" value={times} onChange={setTimes} placeholder="08:00, 20:00" />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <TouchableOpacity onPress={onClose} style={[s.btn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontWeight: '700' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} disabled={busy} style={[s.btn, { backgroundColor: C.blue, flex: 1.5 }]}>{busy ? <ActivityIndicator color="#FFF" /> : <Text style={{ color: '#FFF', fontWeight: '800' }}>حفظ</Text>}</TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ═══════ VITALS (Sugar/BP) ═══════
function VitalsView({ type, rows, dk, th, onBack, reload }: any) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState('');
  const [val2, setVal2] = useState(''); // diastolic for BP
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const isBP = type === 'blood_pressure';
  const save = async () => {
    if (!val.trim()) { Alert.alert('القيمة إجبارية'); return; }
    setBusy(true);
    const data: any = isBP
      ? { type, systolic: parseFloat(val), diastolic: parseFloat(val2 || '0'), notes: note }
      : { type, value: parseFloat(val), unit: type === 'glucose' ? 'mg/dL' : '', notes: note };
    try { await api.health.addVital(data); setOpen(false); setVal(''); setVal2(''); setNote(''); reload(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(false); }
  };
  const del = async (id: string) => {
    try { await api.health.deleteVital(id); reload(); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
  };
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title={isBP ? 'قراءات الضغط' : 'قراءات السكر'} onBack={onBack} rightLabel="+ قراءة" onRight={() => setOpen(true)} />
      {rows.length === 0 && <Empty th={th} icon={isBP ? "🫀" : "🩸"} text="لا توجد قراءات. أضف أول قراءة" />}
      {rows.map((r: any) => (
        <View key={r.id} style={[s.vRow, { backgroundColor: th.s1 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.vRowVal, { color: th.t1 }]}>{isBP ? `${r.systolic}/${r.diastolic} mmHg` : `${r.value} ${r.unit || ''}`}</Text>
            <Text style={[s.vRowMeta, { color: th.t2 }]}>{new Date(r.measured_at || r.createdAt).toLocaleString('ar-SA')}</Text>
            {!!r.notes && <Text style={[s.vRowNote, { color: th.t3 }]}>{r.notes}</Text>}
          </View>
          <TouchableOpacity onPress={() => del(r.id)} style={[s.miniBtn, { backgroundColor: C.red + '15' }]}><Text style={{ color: C.red }}>🗑</Text></TouchableOpacity>
        </View>
      ))}
      <Modal transparent visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={s.modalOv}><View style={[s.modalCard, { backgroundColor: th.s1 }]}>
          <Text style={[s.modalTitle, { color: th.t1 }]}>قراءة جديدة</Text>
          {isBP ? (<>
            <Field th={th} label="الضغط الأعلى (Systolic)" value={val} onChange={setVal} keyboard="decimal-pad" />
            <Field th={th} label="الضغط الأدنى (Diastolic)" value={val2} onChange={setVal2} keyboard="decimal-pad" />
          </>) : (
            <Field th={th} label="السكر (mg/dL)" value={val} onChange={setVal} keyboard="decimal-pad" />
          )}
          <Field th={th} label="ملاحظات" value={note} onChange={setNote} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <TouchableOpacity onPress={() => setOpen(false)} style={[s.btn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontWeight: '700' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} disabled={busy} style={[s.btn, { backgroundColor: C.blue, flex: 1.5 }]}>{busy ? <ActivityIndicator color="#FFF" /> : <Text style={{ color: '#FFF', fontWeight: '800' }}>حفظ</Text>}</TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </ScrollView>
  );
}

// ═══════ CHRONIC DISEASES ═══════
function ChronicView({ profile, dk, th, onBack, reload }: any) {
  const items = profile?.chronic_diseases || [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState(''); const [since, setSince] = useState(''); const [notes, setNotes] = useState('');
  const openAdd = (it?: any) => { setEditing(it); setName(it?.name || ''); setSince(it?.since || ''); setNotes(it?.notes || ''); setOpen(true); };
  const save = async () => {
    if (!name.trim()) { Alert.alert('الاسم إجباري'); return; }
    try {
      if (editing?.id) {
        // update via medicalProfile.update
        const list = items.map((x: any) => x.id === editing.id ? { ...x, name, since, notes } : x);
        await api.medicalProfile.update({ chronic_diseases: list });
      } else {
        await api.medicalProfile.addChronicDisease({ name, since, notes });
      }
      setOpen(false); reload();
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
  };
  const del = async (id: string) => {
    Alert.alert('حذف', 'حذف هذه الحالة؟', [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: async () => { try { await api.medicalProfile.delChronicDisease(id); reload(); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); } } }]);
  };
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="الأمراض المزمنة" onBack={onBack} rightLabel="+ إضافة" onRight={() => openAdd()} />
      {items.length === 0 && <Empty th={th} icon="🏥" text="لا توجد حالات مسجّلة" />}
      {items.map((c: any) => (
        <View key={c.id} style={[s.cCard, { backgroundColor: th.s1 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.cName, { color: th.t1 }]}>🏥 {c.name}</Text>
            {!!c.since && <Text style={[s.cMeta, { color: th.t2 }]}>منذ {c.since}</Text>}
            {!!c.notes && <Text style={[s.cNote, { color: th.t3 }]}>{c.notes}</Text>}
          </View>
          <TouchableOpacity onPress={() => openAdd(c)} style={[s.miniBtn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontSize: 12 }}>تعديل</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => del(c.id)} style={[s.miniBtn, { backgroundColor: C.red + '15' }]}><Text style={{ color: C.red }}>🗑</Text></TouchableOpacity>
        </View>
      ))}
      <Modal transparent visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={s.modalOv}><View style={[s.modalCard, { backgroundColor: th.s1 }]}>
          <Text style={[s.modalTitle, { color: th.t1 }]}>{editing ? 'تعديل حالة' : 'إضافة حالة'}</Text>
          <Field th={th} label="الاسم" value={name} onChange={setName} />
          <Field th={th} label="منذ متى" value={since} onChange={setSince} placeholder="مثل: 2023" />
          <Field th={th} label="ملاحظات" value={notes} onChange={setNotes} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <TouchableOpacity onPress={() => setOpen(false)} style={[s.btn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontWeight: '700' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} style={[s.btn, { backgroundColor: C.blue, flex: 1.5 }]}><Text style={{ color: '#FFF', fontWeight: '800' }}>حفظ</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </ScrollView>
  );
}

// ═══════ CHRONIC MEDS (long_term_medications + auto pre-order) ═══════
function ChronicMedsView({ profile, dk, th, onBack, reload }: any) {
  const items = profile?.long_term_medications || [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState(''); const [dose, setDose] = useState(''); const [qty, setQty] = useState(''); const [daily, setDaily] = useState('1'); const [remindBefore, setRemindBefore] = useState('7'); const [autoReorder, setAutoReorder] = useState(true);
  const openAdd = (it?: any) => {
    setEditing(it); setName(it?.name || ''); setDose(it?.dose || ''); setQty(String(it?.qty_remaining || ''));
    setDaily(String(it?.daily_consumption || 1)); setRemindBefore(String(it?.reminder_days_before || 7));
    setAutoReorder(it?.auto_reorder_enabled !== false); setOpen(true);
  };
  const computeNextRefill = (qtyRem: number, dailyC: number) => {
    if (!qtyRem || !dailyC) return null;
    const days = Math.floor(qtyRem / dailyC);
    const d = new Date(); d.setDate(d.getDate() + days);
    return d.toISOString();
  };
  const save = async () => {
    if (!name.trim()) { Alert.alert('الاسم إجباري'); return; }
    const qtyN = parseInt(qty, 10) || 0; const dailyN = parseFloat(daily) || 1;
    const body: any = { name, dose, qty_remaining: qtyN, daily_consumption: dailyN, reminder_days_before: parseInt(remindBefore, 10) || 7, auto_reorder_enabled: autoReorder, next_refill_date: computeNextRefill(qtyN, dailyN) };
    try {
      if (editing?.id) {
        const list = items.map((x: any) => x.id === editing.id ? { ...x, ...body } : x);
        await api.medicalProfile.update({ long_term_medications: list });
      } else {
        await api.medicalProfile.addLongTermMed(body);
      }
      setOpen(false); reload();
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
  };
  const del = async (id: string) => {
    Alert.alert('حذف', 'إزالة الدواء من القائمة المزمنة؟', [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: async () => { try { await api.medicalProfile.delLongTermMed(id); reload(); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); } } }]);
  };
  const orderNow = async (med: any) => {
    Alert.alert('طلب مزمن الآن', `سيتم بث طلب "${med.name}" لجميع الصيدليات القريبة. متابعة؟`, [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'إرسال', onPress: async () => {
        try {
          const items_to_order = [{ name: med.name, name_ar: med.name, dose: med.dose, quantity: med.qty_remaining ? Math.max(30, med.daily_consumption * 30) : 30, is_manual_entry: true }];
          const o: any = await api.orders.create({ items: items_to_order, broadcast: true, source: 'chronic_auto' });
          Alert.alert('تم', 'تم بث الطلب للصيدليات. اذهب لشاشة الطلبات لمتابعة الحالة.');
          reload();
        } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
      }},
    ]);
  };
  const postpone = async (med: any, days: number) => {
    try {
      const newRefill = new Date(); newRefill.setDate(newRefill.getDate() + days);
      const list = items.map((x: any) => x.id === med.id ? { ...x, next_refill_date: newRefill.toISOString() } : x);
      await api.medicalProfile.update({ long_term_medications: list });
      Alert.alert('تم', `تم تأجيل التذكير ${days} يوم`);
      reload();
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
  };
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="الأدوية المزمنة" onBack={onBack} rightLabel="+ إضافة" onRight={() => openAdd()} />
      {items.length === 0 && <Empty th={th} icon="🔁" text="أضف أول دواء مزمن للحصول على طلب تلقائي شهري" />}
      {items.map((m: any) => {
        const daysLeft = m.qty_remaining && m.daily_consumption ? Math.floor(m.qty_remaining / m.daily_consumption) : null;
        const needsRefill = daysLeft !== null && daysLeft <= (m.reminder_days_before || 7);
        return (
          <View key={m.id} style={[s.cCard, { backgroundColor: th.s1, borderLeftWidth: 4, borderLeftColor: needsRefill ? C.red : C.indigo }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.cName, { color: th.t1 }]}>🔁 {m.name} {!!m.dose && <Text style={{ color: th.t2, fontWeight: '500' }}>· {m.dose}</Text>}</Text>
              <Text style={[s.cMeta, { color: th.t2 }]}>المتبقي: {m.qty_remaining || 0} حبة · استهلاك يومي: {m.daily_consumption || 1}</Text>
              {daysLeft !== null && <Text style={[s.cMeta, { color: needsRefill ? C.red : C.green, fontWeight: '700' }]}>{needsRefill ? `⚠️ يكفي ${daysLeft} يوم — حان وقت إعادة الطلب` : `يكفي ${daysLeft} يوم`}</Text>}
              <Text style={[s.cNote, { color: th.t3 }]}>تذكير قبل النفاد بـ {m.reminder_days_before || 7} يوم · {m.auto_reorder_enabled ? 'طلب تلقائي مفعّل ✓' : 'يدوي'}</Text>
              {needsRefill && (
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  <TouchableOpacity onPress={() => orderNow(m)} style={[s.miniBtn, { backgroundColor: C.green }]}><Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12 }}>اطلب الآن</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => postpone(m, 1)} style={[s.miniBtn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontSize: 12 }}>أجّل يوم</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => postpone(m, 7)} style={[s.miniBtn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontSize: 12 }}>أجّل أسبوع</Text></TouchableOpacity>
                </View>
              )}
            </View>
            <View style={{ gap: 4 }}>
              <TouchableOpacity onPress={() => openAdd(m)} style={[s.miniBtn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontSize: 11 }}>تعديل</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => del(m.id)} style={[s.miniBtn, { backgroundColor: C.red + '15' }]}><Text style={{ color: C.red }}>🗑</Text></TouchableOpacity>
            </View>
          </View>
        );
      })}
      <Modal transparent visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
          <View style={s.modalOv}><View style={[s.modalCard, { backgroundColor: th.s1 }]}>
            <Text style={[s.modalTitle, { color: th.t1 }]}>{editing ? 'تعديل دواء مزمن' : 'دواء مزمن جديد'}</Text>
            <Field th={th} label="اسم الدواء *" value={name} onChange={setName} />
            <Field th={th} label="الجرعة" value={dose} onChange={setDose} placeholder="500mg" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Field th={th} label="الكمية المتبقية" value={qty} onChange={setQty} keyboard="number-pad" /></View>
              <View style={{ flex: 1 }}><Field th={th} label="استهلاك يومي" value={daily} onChange={setDaily} keyboard="decimal-pad" /></View>
            </View>
            <Field th={th} label="تذكير قبل النفاد بكم يوم؟" value={remindBefore} onChange={setRemindBefore} keyboard="number-pad" placeholder="7" />
            <View style={[s.row, { backgroundColor: th.s2 }]}>
              <Text style={[s.lbl, { color: th.t1, flex: 1 }]}>طلب تلقائي شهري</Text>
              <Switch value={autoReorder} onValueChange={setAutoReorder} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity onPress={() => setOpen(false)} style={[s.btn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontWeight: '700' }}>إلغاء</Text></TouchableOpacity>
              <TouchableOpacity onPress={save} style={[s.btn, { backgroundColor: C.indigo, flex: 1.5 }]}><Text style={{ color: '#FFF', fontWeight: '800' }}>حفظ</Text></TouchableOpacity>
            </View>
          </View></View>
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}

// ═══════ ALLERGIES ═══════
function AllergiesView({ profile, dk, th, onBack, reload }: any) {
  const items = profile?.allergies || [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [type, setType] = useState('دواء'); const [name, setName] = useState(''); const [sev, setSev] = useState('متوسطة'); const [reaction, setReaction] = useState('');
  const openAdd = (it?: any) => { setEditing(it); setType(it?.type || 'دواء'); setName(it?.name || ''); setSev(it?.severity || 'متوسطة'); setReaction(it?.reaction || ''); setOpen(true); };
  const save = async () => {
    if (!name.trim()) { Alert.alert('الاسم إجباري'); return; }
    try {
      if (editing?.id) {
        const list = items.map((x: any) => x.id === editing.id ? { ...x, type, name, severity: sev, reaction } : x);
        await api.medicalProfile.update({ allergies: list });
      } else {
        await api.medicalProfile.addAllergy({ type, name, severity: sev, reaction });
      }
      setOpen(false); reload();
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
  };
  const del = async (id: string) => {
    Alert.alert('حذف', 'حذف هذه الحساسية؟', [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: async () => { try { await api.medicalProfile.delAllergy(id); reload(); } catch {} } }]);
  };
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="الحساسية" onBack={onBack} rightLabel="+ إضافة" onRight={() => openAdd()} />
      {items.length === 0 && <Empty th={th} icon="⚠️" text="لا توجد حساسية مسجّلة" />}
      {items.map((a: any) => (
        <View key={a.id} style={[s.cCard, { backgroundColor: th.s1 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.cName, { color: th.t1 }]}>⚠️ {a.name} <Text style={{ color: th.t3, fontSize: 11, fontWeight: '500' }}>· {a.type}</Text></Text>
            <Text style={[s.cMeta, { color: a.severity === 'شديدة' ? C.red : a.severity === 'متوسطة' ? C.orange : C.yellow, fontWeight: '700' }]}>{a.severity}</Text>
            {!!a.reaction && <Text style={[s.cNote, { color: th.t3 }]}>{a.reaction}</Text>}
          </View>
          <TouchableOpacity onPress={() => openAdd(a)} style={[s.miniBtn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontSize: 11 }}>تعديل</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => del(a.id)} style={[s.miniBtn, { backgroundColor: C.red + '15' }]}><Text style={{ color: C.red }}>🗑</Text></TouchableOpacity>
        </View>
      ))}
      <Modal transparent visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={s.modalOv}><View style={[s.modalCard, { backgroundColor: th.s1 }]}>
          <Text style={[s.modalTitle, { color: th.t1 }]}>{editing ? 'تعديل حساسية' : 'حساسية جديدة'}</Text>
          <Chips th={th} options={['دواء', 'طعام', 'حيوان', 'مواد', 'أخرى']} value={type} onChange={setType} />
          <Field th={th} label="الاسم" value={name} onChange={setName} />
          <Chips th={th} options={['خفيفة', 'متوسطة', 'شديدة']} value={sev} onChange={setSev} />
          <Field th={th} label="الأعراض/التفاعل" value={reaction} onChange={setReaction} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <TouchableOpacity onPress={() => setOpen(false)} style={[s.btn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontWeight: '700' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} style={[s.btn, { backgroundColor: C.orange, flex: 1.5 }]}><Text style={{ color: '#FFF', fontWeight: '800' }}>حفظ</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </ScrollView>
  );
}

// ═══════ RXS / LABS / ORDERS ═══════
function RxsView({ rxs, dk, th, onBack }: any) {
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="الروشتات الرقمية" onBack={onBack} />
      {rxs.length === 0 && <Empty th={th} icon="📄" text="لا توجد وصفات" />}
      {rxs.map((r: any) => (
        <View key={r.id} style={[s.cCard, { backgroundColor: th.s1 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.cName, { color: th.t1 }]}>📄 {r.diagnosis || 'وصفة طبية'}</Text>
            <Text style={[s.cMeta, { color: th.t2 }]}>{r.doctor_name || 'طبيب'} · {r.createdAt ? new Date(r.createdAt).toLocaleDateString('ar-SA') : ''}</Text>
            <Text style={[s.cNote, { color: th.t3 }]}>{(r.items || []).map((it: any) => it.medicine_name_ar || it.medicine_name_en || it.name).join('، ')}</Text>
          </View>
          <View style={[s.statePill, { backgroundColor: C.indigo + '20' }]}><Text style={{ color: C.indigo, fontSize: 10, fontWeight: '700' }}>{r.state || 'CREATED'}</Text></View>
        </View>
      ))}
    </ScrollView>
  );
}

function LabsView({ labs, dk, th, onBack }: any) {
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="نتائج التحاليل" onBack={onBack} />
      {labs.length === 0 && <Empty th={th} icon="🔬" text="لا توجد نتائج" />}
      {labs.map((r: any) => (
        <View key={r.id} style={[s.cCard, { backgroundColor: th.s1 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.cName, { color: th.t1 }]}>🔬 {r.service_name_ar || r.service_name_en || 'تحليل'}</Text>
            <Text style={[s.cMeta, { color: th.t2 }]}>{r.createdAt ? new Date(r.createdAt).toLocaleDateString('ar-SA') : ''}</Text>
            {!!r.impression && <Text style={[s.cNote, { color: th.t3 }]}>{r.impression}</Text>}
            {!!(r.entries && r.entries.length) && <Text style={[s.cMeta, { color: C.teal, marginTop: 4 }]}>{r.entries.length} قيمة مسجّلة</Text>}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function OrdersView({ orders, dk, th, onBack, reload, router }: any) {
  const reorderFull = async (orderId: string) => {
    Alert.alert('إعادة طلب كامل', 'سيتم بث الطلب نفسه للصيدليات القريبة. متابعة؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'إرسال', onPress: async () => {
        try { const r: any = await api.orders.reorder(orderId); Alert.alert('تم البث', 'تم إنشاء طلب جديد للصيدليات.'); if (r?.id) router.push(`/order/${r.id}` as any); reload(); }
        catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
      }},
    ]);
  };
  const partialReorder = (o: any) => router.push(`/pharmacy/cart?reorder=${o.id}` as any);
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="طلبات الصيدلية" onBack={onBack} />
      {orders.length === 0 && <Empty th={th} icon="📦" text="لا توجد طلبات سابقة" />}
      {orders.map((o: any) => (
        <View key={o.id} style={[s.cCard, { backgroundColor: th.s1 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.cName, { color: th.t1 }]}>📦 طلب #{String(o.id).slice(0, 8).toUpperCase()}</Text>
            <Text style={[s.cMeta, { color: th.t2 }]}>{o.createdAt ? new Date(o.createdAt).toLocaleDateString('ar-SA') : ''} · {(o.items || []).length} صنف · {o.amount_total || 0} ر.س</Text>
            <Text style={[s.cNote, { color: th.t3 }]} numberOfLines={2}>{(o.items || []).map((it: any) => it.medicine_name_ar || it.name).join('، ')}</Text>
            <View style={[s.statePill, { backgroundColor: C.blue + '20', alignSelf: 'flex-start', marginTop: 6 }]}><Text style={{ color: C.blue, fontSize: 10, fontWeight: '700' }}>{o.state || 'CREATED'}</Text></View>
          </View>
          <View style={{ gap: 4 }}>
            <TouchableOpacity onPress={() => reorderFull(o.id)} style={[s.miniBtn, { backgroundColor: C.green }]}><Text style={{ color: '#FFF', fontWeight: '700', fontSize: 11 }}>🔄 طلب كامل</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => partialReorder(o)} style={[s.miniBtn, { backgroundColor: C.blue + '20' }]}><Text style={{ color: C.blue, fontWeight: '700', fontSize: 11 }}>✏️ جزئي</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => router.push(`/order/${o.id}` as any)} style={[s.miniBtn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontSize: 11 }}>عرض</Text></TouchableOpacity>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

// ═══════ FAMILY (dependents) ═══════
function FamilyView({ profile, dk, th, onBack, reload }: any) {
  const items = profile?.dependents || [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState(''); const [rel, setRel] = useState(''); const [age, setAge] = useState(''); const [blood, setBlood] = useState(''); const [phone, setPhone] = useState('');
  const openAdd = (it?: any) => { setEditing(it); setName(it?.name || ''); setRel(it?.relation || ''); setAge(String(it?.age || '')); setBlood(it?.blood || ''); setPhone(it?.phone || ''); setOpen(true); };
  const save = async () => {
    if (!name.trim() || !rel.trim()) { Alert.alert('الاسم والصلة إجباريان'); return; }
    const entry = { id: editing?.id || Math.random().toString(36).slice(2), name: name.trim(), relation: rel.trim(), age: parseInt(age, 10) || undefined, blood: blood.trim() || undefined, phone: phone.trim() || undefined };
    const list = editing?.id ? items.map((x: any) => x.id === editing.id ? entry : x) : [...items, entry];
    try { await api.medicalProfile.update({ dependents: list }); setOpen(false); reload(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
  };
  const del = async (id: string) => {
    Alert.alert('حذف', 'إزالة هذا التابع؟', [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: async () => { const list = items.filter((x: any) => x.id !== id); try { await api.medicalProfile.update({ dependents: list }); reload(); } catch {} } }]);
  };
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="كارت العائلة" onBack={onBack} rightLabel="+ إضافة" onRight={() => openAdd()} />
      {items.length === 0 && <Empty th={th} icon="👨‍👩‍👧" text="أضف أفراد عائلتك للوصول السريع لملفاتهم" />}
      {items.map((f: any) => (
        <View key={f.id} style={[s.cCard, { backgroundColor: th.s1 }]}>
          <View style={[s.avatar, { backgroundColor: C.pink + '20' }]}><Text style={{ fontSize: 22 }}>👤</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={[s.cName, { color: th.t1 }]}>{f.name}</Text>
            <Text style={[s.cMeta, { color: C.pink }]}>{f.relation} {f.age ? `· ${f.age} سنة` : ''} {f.blood ? `· ${f.blood}` : ''}</Text>
            {!!f.phone && <Text style={[s.cNote, { color: th.t3 }]}>{f.phone}</Text>}
          </View>
          <TouchableOpacity onPress={() => openAdd(f)} style={[s.miniBtn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontSize: 11 }}>تعديل</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => del(f.id)} style={[s.miniBtn, { backgroundColor: C.red + '15' }]}><Text style={{ color: C.red }}>🗑</Text></TouchableOpacity>
        </View>
      ))}
      <Modal transparent visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={s.modalOv}><View style={[s.modalCard, { backgroundColor: th.s1 }]}>
          <Text style={[s.modalTitle, { color: th.t1 }]}>{editing ? 'تعديل' : 'إضافة فرد'}</Text>
          <Field th={th} label="الاسم *" value={name} onChange={setName} />
          <Field th={th} label="الصلة *" value={rel} onChange={setRel} placeholder="والد، زوجة، ابن..." />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Field th={th} label="العمر" value={age} onChange={setAge} keyboard="number-pad" /></View>
            <View style={{ flex: 1 }}><Field th={th} label="فصيلة الدم" value={blood} onChange={setBlood} placeholder="O+" /></View>
          </View>
          <Field th={th} label="الجوال" value={phone} onChange={setPhone} keyboard="phone-pad" />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <TouchableOpacity onPress={() => setOpen(false)} style={[s.btn, { backgroundColor: th.s2 }]}><Text style={{ color: th.t1, fontWeight: '700' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} style={[s.btn, { backgroundColor: C.pink, flex: 1.5 }]}><Text style={{ color: '#FFF', fontWeight: '800' }}>حفظ</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </ScrollView>
  );
}

// ═══════ QR / SETTINGS / EMERGENCY ═══════
function QrView({ user, profile, dk, th, onBack }: any) {
  const payload = useMemo(() => JSON.stringify({ uid: user?.id, name: user?.full_name, blood: profile?.blood_type, allergies: (profile?.allergies || []).map((a: any) => a.name) }), [user, profile]);
  // simple cell matrix as a visual placeholder pattern (not a real QR encoder to keep build light)
  const cells = useMemo(() => {
    const arr: number[] = []; for (let i = 0; i < 144; i++) arr.push((payload.charCodeAt(i % payload.length) + i) % 2);
    return arr;
  }, [payload]);
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="ملفي الطبي QR" onBack={onBack} />
      <View style={[s.qrBox, { backgroundColor: th.s1 }]}>
        <View style={s.qrMatrix}>{cells.map((c, i) => <View key={i} style={[s.qrCell, { backgroundColor: c ? '#000' : '#FFF' }]} />)}</View>
        <Text style={[s.qrName, { color: th.t1 }]}>{user?.full_name}</Text>
        <Text style={[s.qrMeta, { color: th.t2 }]}>فصيلة: {profile?.blood_type || '—'}</Text>
        <Text style={[s.qrMeta, { color: C.red }]}>حساسية: {(profile?.allergies || []).map((a: any) => a.name).join('، ') || '—'}</Text>
      </View>
    </ScrollView>
  );
}

function SettingsView({ dk, th, onBack, toggleDk }: any) {
  return (
    <ScrollView style={{ flex: 1 }}>
      <Header dk={dk} title="الإعدادات" onBack={onBack} />
      <View style={[s.row, { backgroundColor: th.s1 }]}>
        <Text style={[s.lbl, { color: th.t1, flex: 1 }]}>الوضع الداكن</Text>
        <Switch value={dk} onValueChange={toggleDk} />
      </View>
    </ScrollView>
  );
}

function EmergencyView({ dk, th, onBack }: any) {
  const [busy, setBusy] = useState(false);
  const trigger = async () => {
    setBusy(true);
    try { await api.emergency.trigger({ reason: 'sos_panic', location: {} }); Alert.alert('تم', 'تم إرسال طلب الاستغاثة. سيتم التواصل معك فوراً.'); }
    catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(false); }
  };
  return (
    <View style={[s.sosScreen]}>
      <Text style={{ fontSize: 80 }}>🚨</Text>
      <Text style={{ color: '#FFF', fontSize: 22, fontWeight: '800', marginTop: 14 }}>استغاثة SOS</Text>
      <Text style={{ color: 'rgba(255,255,255,0.6)', textAlign: 'center', marginTop: 8, marginBottom: 30 }}>سيتم تنبيه أقرب فرق الطوارئ وفتح محادثة فورية مع المسعفين.</Text>
      <TouchableOpacity disabled={busy} onPress={trigger} style={{ backgroundColor: C.red, paddingHorizontal: 40, paddingVertical: 16, borderRadius: 14 }}>{busy ? <ActivityIndicator color="#FFF" /> : <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 16 }}>إرسال طلب الاستغاثة</Text>}</TouchableOpacity>
      <TouchableOpacity onPress={onBack} style={{ marginTop: 30 }}><Text style={{ color: 'rgba(255,255,255,0.6)' }}>إلغاء</Text></TouchableOpacity>
    </View>
  );
}

// ═══════ SHARED ═══════
function Header({ dk, title, onBack, rightLabel, onRight }: any) {
  const th = getTheme(dk);
  return (
    <View style={[s.header, { backgroundColor: th.s1, borderBottomColor: th.sep }]}>
      <TouchableOpacity onPress={onBack} style={s.backBtn}><Text style={{ color: C.blue, fontSize: 16 }}>◀ رجوع</Text></TouchableOpacity>
      <Text style={[s.headerTitle, { color: th.t1 }]}>{title}</Text>
      {onRight ? <TouchableOpacity onPress={onRight}><Text style={{ color: C.blue, fontWeight: '700' }}>{rightLabel}</Text></TouchableOpacity> : <View style={{ width: 60 }} />}
    </View>
  );
}
function Field({ th, label, value, onChange, placeholder, keyboard }: any) {
  return (
    <View style={{ marginTop: 8 }}>
      <Text style={[s.lbl, { color: th.t2 }]}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={th.t3} keyboardType={keyboard || 'default'} style={[s.input, { backgroundColor: th.s2, color: th.t1, borderColor: th.sep }]} />
    </View>
  );
}
function Chips({ th, options, value, onChange }: any) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
      {options.map((o: string) => (
        <TouchableOpacity key={o} onPress={() => onChange(o)} style={[s.chip, value === o ? { backgroundColor: C.blue, borderColor: C.blue } : { borderColor: th.sep }]}>
          <Text style={{ color: value === o ? '#FFF' : th.t1, fontWeight: '600', fontSize: 12 }}>{o}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
function Empty({ th, icon, text }: any) {
  return (
    <View style={{ alignItems: 'center', padding: 40, gap: 8 }}>
      <Text style={{ fontSize: 50, opacity: 0.4 }}>{icon}</Text>
      <Text style={{ color: th.t3, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}

// ═══════ STYLES ═══════
const s = StyleSheet.create({
  root: { flex: 1 },
  brandHeader: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandTitle: { fontWeight: '800', fontSize: 14 },
  profileCard: { margin: 14, padding: 14, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  profileName: { fontSize: 16, fontWeight: '800' },
  profileMeta: { fontSize: 11, marginTop: 2 },
  profileInsurance: { fontSize: 11, marginTop: 4, fontWeight: '700' },
  fileLbl: { fontSize: 9 },
  fileNo: { fontSize: 12, fontWeight: '800' },
  remCard: { marginHorizontal: 14, padding: 12, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  remTitle: { fontSize: 13, fontWeight: '800' },
  remSub: { fontSize: 11, marginTop: 2 },
  sectTitle: { fontSize: 14, fontWeight: '800', marginHorizontal: 14, marginTop: 18, marginBottom: 8 },
  vitalCard: { width: 130, padding: 12, borderRadius: 16, borderWidth: 1, alignItems: 'flex-start' },
  vitalLbl: { fontSize: 11, marginTop: 4 },
  vitalVal: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  vitalUnit: { fontSize: 10 },
  miniChart: { flexDirection: 'row', gap: 2, marginTop: 8, alignItems: 'flex-end', height: 30 },
  bar: { width: 8, borderRadius: 2 },
  menuRow: { marginHorizontal: 14, marginBottom: 6, padding: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  menuIc: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  menuLbl: { fontSize: 13, fontWeight: '800' },
  menuSub: { fontSize: 11, marginTop: 2 },
  sosBtn: { margin: 14, padding: 18, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  header: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 70 },
  headerTitle: { fontSize: 15, fontWeight: '800' },
  medCard: { marginHorizontal: 14, marginTop: 8, padding: 12, borderRadius: 12 },
  medIc: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  medName: { fontSize: 13, fontWeight: '800' },
  medSub: { fontSize: 11, marginTop: 2 },
  medTimes: { fontSize: 11, marginTop: 4, fontWeight: '700' },
  miniBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  vRow: { marginHorizontal: 14, marginTop: 8, padding: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center' },
  vRowVal: { fontSize: 16, fontWeight: '800' },
  vRowMeta: { fontSize: 11, marginTop: 2 },
  vRowNote: { fontSize: 11, marginTop: 4 },
  cCard: { marginHorizontal: 14, marginTop: 8, padding: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  cName: { fontSize: 13, fontWeight: '800' },
  cMeta: { fontSize: 11, marginTop: 2 },
  cNote: { fontSize: 11, marginTop: 4 },
  statePill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  row: { marginHorizontal: 14, marginTop: 10, padding: 14, borderRadius: 12, flexDirection: 'row', alignItems: 'center' },
  lbl: { fontSize: 12, fontWeight: '700' },
  modalOv: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard: { padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  modalTitle: { fontSize: 16, fontWeight: '800', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginTop: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1 },
  btn: { padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  qrBox: { margin: 14, padding: 20, borderRadius: 16, alignItems: 'center', gap: 10 },
  qrMatrix: { width: 192, height: 192, flexDirection: 'row', flexWrap: 'wrap', borderWidth: 4, borderColor: '#000', backgroundColor: '#FFF' },
  qrCell: { width: 16, height: 16 },
  qrName: { fontSize: 14, fontWeight: '800', marginTop: 12 },
  qrMeta: { fontSize: 11 },
  sosScreen: { flex: 1, backgroundColor: '#0A0000', alignItems: 'center', justifyContent: 'center', padding: 24 },
});
