import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Switch, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Stethoscope, Pill, FlaskConical, Scan, Building2, HomeIcon, Hospital, Check, MapPin, Plus, Trash2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';
import { useApp } from '@/src/contexts/AppContext';

type PType = 'pharmacy' | 'lab' | 'radiology' | 'doctor' | 'clinic' | 'hospital' | 'home_care';

const TYPES: { key: PType; label: string; icon: any; color: string }[] = [
  { key: 'doctor', label: 'طبيب', icon: Stethoscope, color: Theme.primary },
  { key: 'pharmacy', label: 'صيدلية', icon: Pill, color: Theme.accent },
  { key: 'lab', label: 'مختبر تحاليل', icon: FlaskConical, color: Theme.success },
  { key: 'radiology', label: 'مركز أشعة', icon: Scan, color: '#8B5CF6' },
  { key: 'clinic', label: 'عيادة', icon: Building2, color: '#F59E0B' },
  { key: 'hospital', label: 'مستشفى', icon: Hospital, color: Theme.danger },
  { key: 'home_care', label: 'تمريض/رعاية منزلية', icon: HomeIcon, color: '#06B6D4' },
];

const INSURANCE_PROVIDERS = ['Bupa', 'Tawuniya', 'MedGulf', 'Walaa', 'Saudi NextCare'];

export default function ProviderWizard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useApp();
  const [step, setStep] = useState(0); // 0 = pick type, 1 = creds, 2 = general, 3 = capabilities, 4 = submit
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState<PType | null>(null);
  const [creds, setCreds] = useState({ phone: user?.phone || '', password: '', full_name: user?.full_name || '', email: user?.email || '' });
  const [profile, setProfile] = useState<any>(null);
  const [general, setGeneral] = useState<any>({ name_ar: '', name_en: '', city: '', district: '', license_number: '', coverage_radius_km: 10, accepts_insurance: false, accepted_insurance: [], accepts_cash: true });
  const [caps, setCaps] = useState<any>({});

  useEffect(() => {
    (async () => {
      if (!user) return;
      try {
        const p: any = await api.providerOnboarding.progress();
        if (p?.started) {
          setProfile(p);
          if (p.type) setType(p.type);
          const s = p.onboarding_step || 0;
          setStep(s >= 3 ? 3 : Math.max(2, s + 1));
          setGeneral({
            name_ar: p.name_ar || '', name_en: p.name_en || '', city: p.city || '', district: p.district || '',
            license_number: p.license_number || '', coverage_radius_km: p.coverage_radius_km || 10,
            accepts_insurance: !!p.accepts_insurance, accepted_insurance: p.accepted_insurance || [], accepts_cash: !!p.accepts_cash,
          });
          setCaps({
            specialty: p.specialty, sub_specialties: p.sub_specialties || [],
            consultation_modes: p.consultation_modes || [],
            price_clinic: p.price_clinic, price_online: p.price_online, price_home: p.price_home,
            test_categories: p.test_categories || [],
            equipment_list: p.equipment_list || [],
            doctors_roster: p.doctors_roster || [],
            nursing_services: p.nursing_services || [],
            pharmacy_chain: p.pharmacy_chain, has_own_drivers: !!p.has_own_drivers, delivery_radius_km: p.delivery_radius_km,
            home_visit_supported: !!p.home_visit_supported, home_visit_radius_km: p.home_visit_radius_km, gender_pref: p.gender_pref || 'any',
            years_experience: p.years_experience,
          });
        }
      } catch {}
    })();
  }, [user]);

  const startWithType = async (selected: PType) => {
    setType(selected);
    if (!user) { setStep(1); return; } // need credentials first
    setBusy(true);
    try {
      const r: any = await api.providerOnboarding.start({ phone: creds.phone || user.phone, type: selected, full_name: user.full_name });
      setProfile(r); setStep(2);
    } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setBusy(false); }
  };

  const submitCreds = async () => {
    if (!type) return;
    if (!creds.phone || (!user && !creds.password)) { Alert.alert(t('common.notice'), 'الهاتف وكلمة المرور مطلوبة'); return; }
    setBusy(true);
    try {
      const r: any = await api.providerOnboarding.start({ phone: creds.phone, password: creds.password, full_name: creds.full_name, email: creds.email, type });
      setProfile(r); setStep(2);
    } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setBusy(false); }
  };

  const submitStep2 = async () => {
    if (!general.name_ar?.trim()) { Alert.alert(t('common.notice'), 'الاسم بالعربية مطلوب'); return; }
    setBusy(true);
    try { await api.providerOnboarding.step2(general); setStep(3); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setBusy(false); }
  };

  const submitStep3 = async () => {
    setBusy(true);
    try { await api.providerOnboarding.step3(caps); setStep(4); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setBusy(false); }
  };

  const finalSubmit = async () => {
    setBusy(true);
    try {
      await api.providerOnboarding.submit();
      Alert.alert('تم إرسال طلبك', 'سيتم مراجعة طلب التسجيل من قِبل الإدارة خلال 24 ساعة', [{ text: 'حسناً', onPress: () => router.replace('/' as any) }]);
    } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setBusy(false); }
  };

  // ============ RENDER ============
  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => step > 0 ? setStep(step - 1) : router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1}>تسجيل مزوّد خدمة</Text>
          <Text style={styles.sub}>خطوة {Math.max(1, step + (step > 0 ? 0 : 1))} من 4</Text>
        </View>
      </View>

      <View style={{ paddingHorizontal: 14, paddingVertical: 8 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {[0, 1, 2, 3].map(i => (
            <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? Theme.primary : Theme.borderSoft }} />
          ))}
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 100 }}>
          {step === 0 && (
            <>
              <Text style={styles.title}>اختر نوع المزوّد</Text>
              <Text style={styles.desc}>كل نوع له خدمات وإمكانيات مختلفة. الاختيار يحدّد الخطوات التالية.</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {TYPES.map(tp => {
                  const Icon = tp.icon;
                  return (
                    <TouchableOpacity key={tp.key} onPress={() => startWithType(tp.key)} style={[styles.typeCard, type === tp.key && { borderColor: tp.color, borderWidth: 2 }]}>
                      <View style={[styles.typeIc, { backgroundColor: tp.color + '22' }]}><Icon color={tp.color} size={26} /></View>
                      <Text style={styles.typeLbl}>{tp.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {step === 1 && (
            <>
              <Text style={styles.title}>بيانات الحساب</Text>
              <Text style={styles.desc}>سننشئ لك حساباً للوصول إلى لوحة المزوّد بعد المراجعة.</Text>
              <Label>الاسم الكامل</Label>
              <TextInput value={creds.full_name} onChangeText={v => setCreds({ ...creds, full_name: v })} style={styles.input} textAlign="right" />
              <Label>الهاتف</Label>
              <TextInput value={creds.phone} onChangeText={v => setCreds({ ...creds, phone: v })} keyboardType="phone-pad" style={styles.input} />
              <Label>البريد الإلكتروني (اختياري)</Label>
              <TextInput value={creds.email} onChangeText={v => setCreds({ ...creds, email: v })} keyboardType="email-address" style={styles.input} />
              <Label>كلمة المرور</Label>
              <TextInput value={creds.password} onChangeText={v => setCreds({ ...creds, password: v })} secureTextEntry style={styles.input} />
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.title}>البيانات العامة</Text>
              <Text style={styles.desc}>هذه البيانات تظهر للمرضى عند البحث.</Text>
              <Label>اسم المنشأة (عربي) *</Label>
              <TextInput value={general.name_ar} onChangeText={v => setGeneral({ ...general, name_ar: v })} style={styles.input} textAlign="right" />
              <Label>اسم المنشأة (انجليزي)</Label>
              <TextInput value={general.name_en} onChangeText={v => setGeneral({ ...general, name_en: v })} style={styles.input} />
              <Label>المدينة</Label>
              <TextInput value={general.city} onChangeText={v => setGeneral({ ...general, city: v })} placeholder="الرياض، جدة، ..." style={styles.input} textAlign="right" />
              <Label>الحي</Label>
              <TextInput value={general.district} onChangeText={v => setGeneral({ ...general, district: v })} style={styles.input} textAlign="right" />
              <Label>رقم الترخيص</Label>
              <TextInput value={general.license_number} onChangeText={v => setGeneral({ ...general, license_number: v })} style={styles.input} />
              <Label>نطاق الخدمة (كم)</Label>
              <TextInput value={String(general.coverage_radius_km || 10)} onChangeText={v => setGeneral({ ...general, coverage_radius_km: Number(v) || 10 })} keyboardType="numeric" style={styles.input} />
              <View style={styles.switchRow}><Text style={styles.switchLbl}>قبول التأمين</Text><Switch value={general.accepts_insurance} onValueChange={v => setGeneral({ ...general, accepts_insurance: v })} /></View>
              {general.accepts_insurance && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  {INSURANCE_PROVIDERS.map(ins => {
                    const on = general.accepted_insurance?.includes(ins);
                    return (
                      <TouchableOpacity key={ins} onPress={() => setGeneral({ ...general, accepted_insurance: on ? general.accepted_insurance.filter((x: string) => x !== ins) : [...(general.accepted_insurance || []), ins] })} style={[styles.chip, on && styles.chipActive]}>
                        <Text style={[styles.chipTxt, on && { color: '#fff' }]}>{ins}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
              <View style={styles.switchRow}><Text style={styles.switchLbl}>قبول الدفع نقداً</Text><Switch value={general.accepts_cash} onValueChange={v => setGeneral({ ...general, accepts_cash: v })} /></View>
            </>
          )}

          {step === 3 && (
            <>
              <Text style={styles.title}>القدرات والخدمات</Text>
              <Text style={styles.desc}>هذه الحقول تختلف حسب نوع المزوّد. أكمل الحقول المتاحة.</Text>
              {type === 'doctor' && <DoctorCaps caps={caps} setCaps={setCaps} />}
              {(type === 'clinic' || type === 'hospital') && <FacilityCaps caps={caps} setCaps={setCaps} />}
              {type === 'lab' && <LabCaps caps={caps} setCaps={setCaps} />}
              {type === 'radiology' && <RadiologyCaps caps={caps} setCaps={setCaps} />}
              {type === 'pharmacy' && <PharmacyCaps caps={caps} setCaps={setCaps} />}
              {type === 'home_care' && <NursingCaps caps={caps} setCaps={setCaps} />}
            </>
          )}

          {step === 4 && (
            <GlassCard style={{ padding: 24, alignItems: 'center' }}>
              <Check color={Theme.success} size={48} />
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 18, marginTop: 12, textAlign: 'center' }}>اكتمل الإعداد</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 8, textAlign: 'center', lineHeight: 18 }}>اضغط "إرسال للمراجعة" لإكمال التقديم. سيقوم فريق الإدارة بمراجعة طلبك وتفعيل حسابك خلال 24 ساعة.</Text>
            </GlassCard>
          )}
        </ScrollView>

        {step > 0 && (
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
            <TouchableOpacity
              onPress={step === 1 ? submitCreds : step === 2 ? submitStep2 : step === 3 ? submitStep3 : finalSubmit}
              disabled={busy}
              style={[styles.nextBtn, busy && { opacity: 0.5 }]}>
              {busy ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>{step === 4 ? 'إرسال للمراجعة' : 'التالي'}</Text>
                  <ChevronRight color="#fff" size={18} />
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const Label = ({ children }: any) => <Text style={styles.lbl}>{children}</Text>;

function DoctorCaps({ caps, setCaps }: any) {
  const MODES = [['clinic', 'في العيادة'], ['online', 'فيديو أونلاين'], ['audio', 'صوت'], ['home', 'زيارة منزلية']];
  return <>
    <Label>التخصص</Label>
    <TextInput value={caps.specialty || ''} onChangeText={v => setCaps({ ...caps, specialty: v })} placeholder="باطنة، أطفال، جلدية..." style={styles.input} textAlign="right" />
    <Label>سنوات الخبرة</Label>
    <TextInput value={String(caps.years_experience || '')} onChangeText={v => setCaps({ ...caps, years_experience: Number(v) || 0 })} keyboardType="numeric" style={styles.input} />
    <Label>أنواع الاستشارة</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
      {MODES.map(([k, label]) => {
        const on = (caps.consultation_modes || []).includes(k);
        return <TouchableOpacity key={k} onPress={() => setCaps({ ...caps, consultation_modes: on ? caps.consultation_modes.filter((x: string) => x !== k) : [...(caps.consultation_modes || []), k] })} style={[styles.chip, on && styles.chipActive]}><Text style={[styles.chipTxt, on && { color: '#fff' }]}>{label}</Text></TouchableOpacity>;
      })}
    </View>
    {(caps.consultation_modes || []).includes('clinic') && <><Label>سعر الكشف بالعيادة</Label><TextInput value={String(caps.price_clinic || '')} onChangeText={v => setCaps({ ...caps, price_clinic: Number(v) || 0 })} keyboardType="numeric" style={styles.input} /></>}
    {(caps.consultation_modes || []).includes('online') && <><Label>سعر الاستشارة الأونلاين</Label><TextInput value={String(caps.price_online || '')} onChangeText={v => setCaps({ ...caps, price_online: Number(v) || 0 })} keyboardType="numeric" style={styles.input} /></>}
    {(caps.consultation_modes || []).includes('home') && <><Label>سعر الزيارة المنزلية</Label><TextInput value={String(caps.price_home || '')} onChangeText={v => setCaps({ ...caps, price_home: Number(v) || 0 })} keyboardType="numeric" style={styles.input} /></>}
  </>;
}

function FacilityCaps({ caps, setCaps }: any) {
  const addDoctor = () => setCaps({ ...caps, doctors_roster: [...(caps.doctors_roster || []), { name: '', specialty: '', modes: ['clinic'] }] });
  const updateDoc = (i: number, k: string, v: any) => {
    const r = [...(caps.doctors_roster || [])]; r[i] = { ...r[i], [k]: v }; setCaps({ ...caps, doctors_roster: r });
  };
  const removeDoc = (i: number) => setCaps({ ...caps, doctors_roster: (caps.doctors_roster || []).filter((_: any, j: number) => j !== i) });
  return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={styles.section}>قائمة الأطباء ({(caps.doctors_roster || []).length})</Text>
      <TouchableOpacity onPress={addDoctor} style={[styles.miniBtn, { backgroundColor: Theme.primary }]}><Plus color="#fff" size={16} /></TouchableOpacity>
    </View>
    {(caps.doctors_roster || []).map((d: any, i: number) => (
      <GlassCard key={i} style={{ padding: 10, marginTop: 6 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TextInput value={d.name} onChangeText={v => updateDoc(i, 'name', v)} placeholder="اسم الطبيب" style={[styles.input, { flex: 2 }]} textAlign="right" />
          <TextInput value={d.specialty} onChangeText={v => updateDoc(i, 'specialty', v)} placeholder="التخصص" style={[styles.input, { flex: 1.5 }]} textAlign="right" />
          <TouchableOpacity onPress={() => removeDoc(i)} style={[styles.miniBtn, { backgroundColor: Theme.dangerSoft }]}><Trash2 color={Theme.danger} size={14} /></TouchableOpacity>
        </View>
      </GlassCard>
    ))}
    <Label>التحاليل المتاحة (افصل بـ ،)</Label>
    <TextInput value={(caps.test_categories || []).join('، ')} onChangeText={v => setCaps({ ...caps, test_categories: v.split(/[،,]/).map((x: string) => x.trim()).filter(Boolean) })} style={styles.input} textAlign="right" />
    <Label>الأشعة المتاحة (افصل بـ ،)</Label>
    <TextInput value={(caps.equipment_list || []).join('، ')} onChangeText={v => setCaps({ ...caps, equipment_list: v.split(/[،,]/).map((x: string) => x.trim()).filter(Boolean) })} style={styles.input} textAlign="right" />
  </>;
}

function LabCaps({ caps, setCaps }: any) {
  return <>
    <Label>فئات التحاليل (افصل بـ ،)</Label>
    <TextInput value={(caps.test_categories || []).join('، ')} onChangeText={v => setCaps({ ...caps, test_categories: v.split(/[،,]/).map((x: string) => x.trim()).filter(Boolean) })} placeholder="blood, hormones, diabetes" style={styles.input} textAlign="right" />
    <View style={styles.switchRow}><Text style={styles.switchLbl}>دعم سحب العينات منزلياً</Text><Switch value={!!caps.home_visit_supported} onValueChange={v => setCaps({ ...caps, home_visit_supported: v })} /></View>
    {caps.home_visit_supported && <><Label>نطاق الزيارة (كم)</Label><TextInput value={String(caps.home_visit_radius_km || 5)} onChangeText={v => setCaps({ ...caps, home_visit_radius_km: Number(v) || 5 })} keyboardType="numeric" style={styles.input} /></>}
    <Label>تفضيل جنس الفني</Label>
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
      {[['any', 'بدون تفضيل'], ['male_only', 'ذكور فقط'], ['female_only', 'إناث فقط']].map(([k, label]) => (
        <TouchableOpacity key={k} onPress={() => setCaps({ ...caps, gender_pref: k })} style={[styles.chip, caps.gender_pref === k && styles.chipActive]}><Text style={[styles.chipTxt, caps.gender_pref === k && { color: '#fff' }]}>{label}</Text></TouchableOpacity>
      ))}
    </View>
  </>;
}

function RadiologyCaps({ caps, setCaps }: any) {
  const MODALITIES = ['X-Ray', 'CT', 'MRI', 'Ultrasound', 'Mammography', 'DEXA'];
  return <>
    <Label>الأجهزة المتاحة</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
      {MODALITIES.map(m => {
        const on = (caps.equipment_list || []).includes(m);
        return <TouchableOpacity key={m} onPress={() => setCaps({ ...caps, equipment_list: on ? caps.equipment_list.filter((x: string) => x !== m) : [...(caps.equipment_list || []), m] })} style={[styles.chip, on && styles.chipActive]}><Text style={[styles.chipTxt, on && { color: '#fff' }]}>{m}</Text></TouchableOpacity>;
      })}
    </View>
    <View style={styles.switchRow}><Text style={styles.switchLbl}>دعم زيارة منزلية (للأشعة المتنقلة)</Text><Switch value={!!caps.home_visit_supported} onValueChange={v => setCaps({ ...caps, home_visit_supported: v })} /></View>
  </>;
}

function PharmacyCaps({ caps, setCaps }: any) {
  return <>
    <Label>اسم السلسلة (إن وجد)</Label>
    <TextInput value={caps.pharmacy_chain || ''} onChangeText={v => setCaps({ ...caps, pharmacy_chain: v })} placeholder="النهدي، الدواء، ..." style={styles.input} textAlign="right" />
    <View style={styles.switchRow}><Text style={styles.switchLbl}>لدينا مندوبي توصيل خاصين</Text><Switch value={!!caps.has_own_drivers} onValueChange={v => setCaps({ ...caps, has_own_drivers: v })} /></View>
    <Label>نطاق التوصيل (كم)</Label>
    <TextInput value={String(caps.delivery_radius_km || 10)} onChangeText={v => setCaps({ ...caps, delivery_radius_km: Number(v) || 10 })} keyboardType="numeric" style={styles.input} />
  </>;
}

function NursingCaps({ caps, setCaps }: any) {
  const PRESETS = [
    { key: 'injection', name_ar: 'حقن عضلية / وريدية', price: 50 },
    { key: 'iv_drip', name_ar: 'محاليل وريدية', price: 100 },
    { key: 'wound_care', name_ar: 'العناية بالجروح', price: 80 },
    { key: 'catheter', name_ar: 'تركيب قسطرة', price: 150 },
    { key: 'elderly_care', name_ar: 'رعاية مسنين', price: 200 },
    { key: 'post_op', name_ar: 'متابعة ما بعد العمليات', price: 120 },
  ];
  const toggle = (p: any) => {
    const existing = (caps.nursing_services || []).find((s: any) => s.key === p.key);
    setCaps({ ...caps, nursing_services: existing ? caps.nursing_services.filter((s: any) => s.key !== p.key) : [...(caps.nursing_services || []), p] });
  };
  return <>
    <Label>الخدمات المقدمة</Label>
    <View style={{ gap: 6, marginTop: 6 }}>
      {PRESETS.map(p => {
        const sel = (caps.nursing_services || []).find((s: any) => s.key === p.key);
        return (
          <TouchableOpacity key={p.key} onPress={() => toggle(p)} style={[styles.serviceItem, sel && { borderColor: Theme.success, borderWidth: 2 }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{p.name_ar}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{p.price} ر.س</Text>
            </View>
            {sel && <Check color={Theme.success} size={18} />}
          </TouchableOpacity>
        );
      })}
    </View>
    <Label>نطاق الزيارة المنزلية (كم)</Label>
    <TextInput value={String(caps.home_visit_radius_km || 15)} onChangeText={v => setCaps({ ...caps, home_visit_radius_km: Number(v) || 15 })} keyboardType="numeric" style={styles.input} />
  </>;
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  miniBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { color: Theme.text, fontWeight: '900', fontSize: 16, marginBottom: 4 },
  desc: { color: Theme.textMuted, fontSize: 12, marginBottom: 16, lineHeight: 18 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 13, marginTop: 8 },
  lbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 12, marginBottom: 4 },
  input: { backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  typeCard: { width: '48%', backgroundColor: '#fff', padding: 14, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  typeIc: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  typeLbl: { color: Theme.text, fontWeight: '900', fontSize: 13, textAlign: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, marginTop: 8 },
  switchLbl: { color: Theme.text, fontSize: 13, fontWeight: '700' },
  serviceItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 14, paddingTop: 10, backgroundColor: '#fff', borderTopWidth: 1, borderColor: Theme.borderSoft },
  nextBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Theme.primary, paddingVertical: 14, borderRadius: 14 },
});
