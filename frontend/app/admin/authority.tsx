import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Modal, RefreshControl } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Shield, AlertTriangle, X, Check, UserX, Repeat, Pause } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';

type Tab = 'orders' | 'labs' | 'radiology' | 'log';

export default function AdminAuthorityScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('orders');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<{ kind: string; id: string; label: string; status?: 'approved' | 'rejected' } | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'orders') {
        const r: any = await api.get('/admin/pharmacy/orders');
        setItems(r || []);
      } else if (tab === 'labs') {
        const r: any = await api.labs2.adminAll({});
        setItems(r || []);
      } else if (tab === 'radiology') {
        const r: any = await api.radiology2.adminAll({});
        setItems(r || []);
      } else if (tab === 'log') {
        const r: any = await api.adminAuthority.actionsLog({ limit: 200 });
        setItems(r || []);
      }
    } catch {}
    finally { setLoading(false); }
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  const [executing, setExecuting] = useState(false);
  const executeAction = async () => {
    if (!action || executing) return;
    if (!reason.trim()) { Alert.alert(t('common.notice'), t('admin.auth.reason.required')); return; }
    setExecuting(true);
    try {
      if (action.kind === 'cancel_order') await api.adminAuthority.forceCancelOrder(action.id, reason);
      else if (action.kind === 'complete_order') await api.adminAuthority.forceCompleteOrder(action.id, reason);
      else if (action.kind === 'cancel_lab') await api.adminAuthority.forceCancelLab(action.id, reason);
      else if (action.kind === 'complete_lab') await api.adminAuthority.forceCompleteLab(action.id, reason);
      else if (action.kind === 'override_lab_ins') await api.adminAuthority.overrideLabIns(action.id, action.status!, reason);
      else if (action.kind === 'cancel_rad') await api.adminAuthority.forceCancelRad(action.id, reason);
      else if (action.kind === 'complete_rad') await api.adminAuthority.forceCompleteRad(action.id, reason);
      else if (action.kind === 'override_rad_ins') await api.adminAuthority.overrideRadIns(action.id, action.status!, reason);
      Alert.alert(t('admin.auth.done'), t('admin.auth.done'));
      setAction(null); setReason(''); load();
    } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setExecuting(false); }
  };

  const renderActions = (it: any) => {
    if (tab === 'orders') return (
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
        <TouchableOpacity onPress={() => setAction({ kind: 'cancel_order', id: it.id, label: 'إلغاء إجباري' })} style={[styles.actBtn, { backgroundColor: Theme.dangerSoft }]}><X color={Theme.danger} size={12} /><Text style={[styles.actTxt, { color: Theme.danger }]}>إلغاء</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setAction({ kind: 'complete_order', id: it.id, label: 'إكمال إجباري' })} style={[styles.actBtn, { backgroundColor: Theme.successSoft }]}><Check color={Theme.success} size={12} /><Text style={[styles.actTxt, { color: Theme.success }]}>إكمال</Text></TouchableOpacity>
      </View>
    );
    if (tab === 'labs') return (
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        <TouchableOpacity onPress={() => setAction({ kind: 'cancel_lab', id: it.id, label: 'إلغاء' })} style={[styles.actBtn, { backgroundColor: Theme.dangerSoft }]}><Text style={[styles.actTxt, { color: Theme.danger }]}>إلغاء</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setAction({ kind: 'complete_lab', id: it.id, label: 'إكمال' })} style={[styles.actBtn, { backgroundColor: Theme.successSoft }]}><Text style={[styles.actTxt, { color: Theme.success }]}>إكمال</Text></TouchableOpacity>
        {it.payment_method === 'insurance' && it.insurance_status !== 'approved' && (
          <TouchableOpacity onPress={() => setAction({ kind: 'override_lab_ins', id: it.id, label: 'اعتماد تأمين', status: 'approved' })} style={[styles.actBtn, { backgroundColor: Theme.accentSoft }]}><Text style={[styles.actTxt, { color: Theme.accent }]}>اعتماد تأمين</Text></TouchableOpacity>
        )}
      </View>
    );
    return (
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        <TouchableOpacity onPress={() => setAction({ kind: 'cancel_rad', id: it.id, label: 'إلغاء' })} style={[styles.actBtn, { backgroundColor: Theme.dangerSoft }]}><Text style={[styles.actTxt, { color: Theme.danger }]}>إلغاء</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setAction({ kind: 'complete_rad', id: it.id, label: 'إكمال' })} style={[styles.actBtn, { backgroundColor: Theme.successSoft }]}><Text style={[styles.actTxt, { color: Theme.success }]}>إكمال</Text></TouchableOpacity>
        {it.payment_method === 'insurance' && it.insurance_status !== 'approved' && (
          <TouchableOpacity onPress={() => setAction({ kind: 'override_rad_ins', id: it.id, label: 'اعتماد تأمين', status: 'approved' })} style={[styles.actBtn, { backgroundColor: Theme.accentSoft }]}><Text style={[styles.actTxt, { color: Theme.accent }]}>اعتماد تأمين</Text></TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.h1}>صلاحيات الإدارة</Text><Text style={styles.sub}>إجراءات قسرية · تسجّل جميعها</Text></View>
        <Shield color={Theme.danger} size={22} />
      </View>

      <View style={{ flexDirection: 'row', gap: 6, padding: 14 }}>
        {([['orders', 'طلبات'], ['labs', 'تحاليل'], ['radiology', 'أشعة'], ['log', 'سجل']] as [Tab, string][]).map(([k, label]) => (
          <TouchableOpacity key={k} onPress={() => setTab(k)} style={[styles.tab, tab === k && styles.tabActive]}>
            <Text style={[styles.tabTxt, tab === k && { color: '#fff' }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        {loading ? <ActivityIndicator color={Theme.primary} /> : items.length === 0 ? (
          <Text style={{ color: Theme.textMuted, textAlign: 'center', marginTop: 30 }}>لا توجد عناصر</Text>
        ) : tab === 'log' ? (
          items.slice(0, 200).map((a: any) => (
            <GlassCard key={a.id} style={{ padding: 12, marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 11 }}>{a.action}</Text>
                <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{new Date(a.createdAt).toLocaleString('ar-SA')}</Text>
              </View>
              <Text style={{ color: Theme.text, fontSize: 11, marginTop: 4 }}>{a.target_type} #{String(a.target_id).slice(-8).toUpperCase()}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 10, marginTop: 2 }}>بواسطة: {a.admin_name || a.admin_id?.slice(0, 8)}</Text>
              {a.reason && <Text style={{ color: Theme.text, fontSize: 11, marginTop: 4, backgroundColor: Theme.bgSoft, padding: 6, borderRadius: 6 }}>{a.reason}</Text>}
            </GlassCard>
          ))
        ) : items.slice(0, 100).map((it: any) => (
          <GlassCard key={it.id} style={{ padding: 12, marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12, fontFamily: 'monospace' }}>#{String(it.tracking_id || it.id).slice(-8).toUpperCase()}</Text>
              <Text style={{ color: Theme.primary, fontSize: 10, fontWeight: '900' }}>{it.state}</Text>
            </View>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }} numberOfLines={1}>{it.patient_name || it.patient_id?.slice(0, 8)} · {it.total || it.subtotal || 0} ر.س</Text>
            {renderActions(it)}
          </GlassCard>
        ))}
      </ScrollView>

      <Modal visible={!!action} animationType="fade" transparent onRequestClose={() => setAction(null)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', padding: 20 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 18, width: '100%', maxWidth: 420 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <AlertTriangle color={Theme.danger} size={20} />
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16, flex: 1 }}>{action?.label}</Text>
            </View>
            <Text style={{ color: Theme.textMuted, fontSize: 12, marginBottom: 10 }}>سيتم تسجيل هذا الإجراء في سجل الإدارة بشكل دائم.</Text>
            <TextInput value={reason} onChangeText={setReason} placeholder="أدخل السبب والتفصيل" multiline style={{ borderWidth: 1, borderColor: Theme.borderSoft, borderRadius: 10, padding: 10, minHeight: 70, color: Theme.text, fontSize: 13 }} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity onPress={() => setAction(null)} style={[styles.confirmBtn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.text, fontWeight: '900' }}>{t('common.cancel')}</Text></TouchableOpacity>
              <TouchableOpacity onPress={executeAction} disabled={executing} style={[styles.confirmBtn, { backgroundColor: Theme.danger, opacity: executing ? 0.5 : 1 }]}>
                {executing ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>{t('act.confirm') || 'تأكيد'}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  tabActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  tabTxt: { color: Theme.text, fontWeight: '900', fontSize: 12 },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  actTxt: { fontSize: 11, fontWeight: '900' },
  confirmBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
});
