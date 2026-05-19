import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput } from 'react-native';

export type PaymentMethod = 'cash' | 'card' | 'insurance';

export function PaymentSelector({
  value, onChange, insuranceProvider, onInsuranceProvider, policyNumber, onPolicyNumber,
}: {
  value: PaymentMethod;
  onChange: (m: PaymentMethod) => void;
  insuranceProvider?: string;
  onInsuranceProvider?: (s: string) => void;
  policyNumber?: string;
  onPolicyNumber?: (s: string) => void;
}) {
  const opt = (m: PaymentMethod, label: string, icon: string) => (
    <TouchableOpacity key={m} onPress={() => onChange(m)} style={[s.opt, value === m && s.optActive]}>
      <Text style={s.icon}>{icon}</Text>
      <Text style={[s.label, value === m && s.labelActive]}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={s.wrap}>
      <Text style={s.title}>طريقة الدفع</Text>
      <View style={s.row}>
        {opt('cash', 'نقدي', '💵')}
        {opt('card', 'بطاقة', '💳')}
        {opt('insurance', 'تأمين', '🏥')}
      </View>
      {value === 'insurance' && (
        <View style={s.insuranceBox}>
          <TextInput style={s.input} value={insuranceProvider} onChangeText={onInsuranceProvider} placeholder="شركة التأمين (مثل: BUPA)" />
          <TextInput style={s.input} value={policyNumber} onChangeText={onPolicyNumber} placeholder="رقم البوليصة" />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 8 },
  title: { fontSize: 14, fontWeight: '700', color: '#111827' },
  row: { flexDirection: 'row', gap: 8 },
  opt: { flex: 1, alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff' },
  optActive: { borderColor: '#0ea5e9', backgroundColor: '#eff6ff' },
  icon: { fontSize: 22, marginBottom: 4 },
  label: { fontSize: 13, color: '#6b7280', fontWeight: '600' },
  labelActive: { color: '#0ea5e9' },
  insuranceBox: { gap: 8, marginTop: 4 },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 12, fontSize: 14, backgroundColor: '#fff' },
});
