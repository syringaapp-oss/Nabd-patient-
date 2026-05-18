import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Platform, Pressable } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar, Clock as ClockIcon, X } from 'lucide-react-native';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';

/**
 * Native wheel-style Date/Time picker.
 * - iOS: spinner inline modal
 * - Android: native dialog
 * - Web: HTML <input type="date|time"> via custom modal
 */
type Props = {
  mode: 'date' | 'time' | 'datetime';
  value: Date;
  onChange: (d: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
  label?: string;
  placeholder?: string;
};

function formatDate(d: Date) {
  return d.toLocaleDateString('ar-SA-u-ca-gregory', { day: '2-digit', month: 'short', year: 'numeric', weekday: 'short' });
}
function formatTime(d: Date) {
  return d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', hour12: true });
}
function pad(n: number) { return String(n).padStart(2, '0'); }
function toDateValue(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function toTimeValue(d: Date) { return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }

export default function DateTimePickerField({ mode, value, onChange, minimumDate, maximumDate, label, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const labelText = mode === 'time' ? formatTime(value) : mode === 'date' ? formatDate(value) : `${formatDate(value)} • ${formatTime(value)}`;
  const Icon = mode === 'time' ? ClockIcon : Calendar;

  // Web: use native HTML input via modal
  if (Platform.OS === 'web') {
    return (
      <>
        <TouchableOpacity onPress={() => setOpen(true)} style={styles.btn} activeOpacity={0.8}>
          <Icon color={Theme.primary} size={18} />
          <Text style={styles.lbl}>{labelText || placeholder || ''}</Text>
        </TouchableOpacity>
        <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable onPress={() => setOpen(false)} style={styles.backdrop} />
          <View style={styles.webCard}>
            <View style={styles.headerRow}>
              <Text style={styles.title}>{label || (mode === 'time' ? 'اختر الوقت' : 'اختر التاريخ')}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}><X color={Theme.text} size={20} /></TouchableOpacity>
            </View>
            {(mode === 'date' || mode === 'datetime') && (
              <View style={{ marginTop: 14 }}>
                <Text style={styles.fieldLbl}>التاريخ</Text>
                {/* @ts-ignore - web only */}
                <input type="date" value={toDateValue(value)} min={minimumDate ? toDateValue(minimumDate) : undefined} max={maximumDate ? toDateValue(maximumDate) : undefined} onChange={(e: any) => { const [y, m, d] = e.target.value.split('-').map(Number); const nv = new Date(value); nv.setFullYear(y, m - 1, d); onChange(nv); }} style={{ padding: 14, borderRadius: 10, fontSize: 16, border: `1px solid ${Theme.borderSoft}`, width: '100%', boxSizing: 'border-box' }} />
              </View>
            )}
            {(mode === 'time' || mode === 'datetime') && (
              <View style={{ marginTop: 14 }}>
                <Text style={styles.fieldLbl}>الوقت</Text>
                {/* @ts-ignore */}
                <input type="time" value={toTimeValue(value)} onChange={(e: any) => { const [h, m] = e.target.value.split(':').map(Number); const nv = new Date(value); nv.setHours(h, m, 0, 0); onChange(nv); }} style={{ padding: 14, borderRadius: 10, fontSize: 16, border: `1px solid ${Theme.borderSoft}`, width: '100%', boxSizing: 'border-box' }} />
              </View>
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              {mode !== 'time' && <TouchableOpacity style={styles.quickBtn} onPress={() => { const nv = new Date(); if (mode === 'date') { nv.setHours(value.getHours(), value.getMinutes()); } onChange(nv); }}><Text style={styles.quickTxt}>اليوم</Text></TouchableOpacity>}
              {mode !== 'time' && <TouchableOpacity style={styles.quickBtn} onPress={() => { const nv = new Date(Date.now() + 86400000); nv.setHours(value.getHours(), value.getMinutes()); onChange(nv); }}><Text style={styles.quickTxt}>غداً</Text></TouchableOpacity>}
              <TouchableOpacity onPress={() => setOpen(false)} style={styles.doneBtn}><Text style={styles.doneTxt}>تم</Text></TouchableOpacity>
            </View>
          </View>
        </Modal>
      </>
    );
  }

  // iOS / Android native
  return (
    <>
      <TouchableOpacity onPress={() => setOpen(true)} style={styles.btn} activeOpacity={0.8}>
        <Icon color={Theme.primary} size={18} />
        <Text style={styles.lbl}>{labelText}</Text>
      </TouchableOpacity>
      {open && Platform.OS === 'ios' && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <Pressable onPress={() => setOpen(false)} style={styles.backdrop} />
          <View style={styles.iosCard}>
            <View style={styles.headerRow}><Text style={styles.title}>{label || ''}</Text><TouchableOpacity onPress={() => setOpen(false)}><Text style={[styles.doneTxt, { color: Theme.primary }]}>تم</Text></TouchableOpacity></View>
            <DateTimePicker value={value} mode={mode} display="spinner" minimumDate={minimumDate} maximumDate={maximumDate} onChange={(_, d) => { if (d) onChange(d); }} locale="ar" />
          </View>
        </Modal>
      )}
      {open && Platform.OS === 'android' && (
        <DateTimePicker value={value} mode={mode === 'datetime' ? 'date' : mode} display="default" minimumDate={minimumDate} maximumDate={maximumDate} is24Hour={false} onChange={(e, d) => { setOpen(false); if (d) onChange(d); }} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  lbl: { color: Theme.text, fontSize: 14, fontWeight: '700', flex: 1, textAlign: isRTL() ? 'right' : 'left' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  webCard: { position: 'absolute', left: 16, right: 16, top: '20%', backgroundColor: '#fff', borderRadius: 22, padding: 22, maxWidth: 420, alignSelf: 'center' },
  iosCard: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  fieldLbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 6 },
  quickBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: Theme.bgSoft },
  quickTxt: { color: Theme.text, fontWeight: '800', fontSize: 12 },
  doneBtn: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 10, backgroundColor: Theme.primary },
  doneTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
});
