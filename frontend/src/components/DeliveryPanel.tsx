import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Truck, MapPin, User, Clock, CheckCircle2 } from 'lucide-react-native';
import { Theme } from '@/src/theme';
import { mapAllocToDelivery, DeliveryLabelAr, deliveryColor, simulatedCourier, etaHeuristic, simulatedCourierProgress } from '@/src/utils/delivery';

interface Props {
  alloc: any; // PharmacyAllocation document
  pharmacyName?: string;
}

/**
 * DeliveryPanel — read-only visibility layer over a single allocation.
 * Phase 2 delivery foundation: derives delivery semantics purely from allocation.status.
 */
export function DeliveryPanel({ alloc, pharmacyName }: Props) {
  const ds = mapAllocToDelivery(alloc?.status);
  const color = deliveryColor(ds);
  const courier = alloc?.delivery?.courier_name ? { name: alloc.delivery.courier_name, id: alloc.delivery.courier_id || '' } : simulatedCourier(alloc?.pharmacy_account_id);
  const eta = etaHeuristic(alloc?.status, alloc?.estimated_preparation_minutes);
  const progress = simulatedCourierProgress(alloc?.status);
  const isSim = !alloc?.delivery?.courier_name;

  return (
    <View style={[styles.box, { borderColor: color + '60' }]}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: color + '20' }]}>
          <Truck color={color} size={16} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>تتبع التوصيل</Text>
          <Text style={[styles.statusLbl, { color }]}>{DeliveryLabelAr[ds]}</Text>
        </View>
        <View style={styles.etaBox}>
          <Clock color={color} size={11} />
          <Text style={[styles.etaTxt, { color }]}>{eta.label}</Text>
        </View>
      </View>

      {/* Courier row */}
      <View style={styles.row}>
        <User color={Theme.textMuted} size={12} />
        <Text style={styles.rowTxt}>
          {courier.name}
          {isSim && <Text style={{ color: Theme.warning, fontSize: 10 }}>  · محاكاة</Text>}
        </Text>
      </View>

      {/* Mini map (CSS-positioned dots) */}
      <View style={styles.map}>
        <View style={styles.mapTrack} />
        {/* Pharmacy */}
        <View style={[styles.point, styles.pharmacyPoint]}>
          <MapPin color="#fff" size={10} />
        </View>
        <Text style={[styles.pointLbl, { left: 0 }]}>{pharmacyName || 'الصيدلية'}</Text>
        {/* Courier (animated by progress) */}
        {progress > 0 && progress < 1 && (
          <>
            <View style={[styles.point, styles.courierPoint, { left: `${progress * 100 - 5}%`, backgroundColor: color }]}>
              <Truck color="#fff" size={10} />
            </View>
          </>
        )}
        {/* Patient */}
        <View style={[styles.point, styles.patientPoint]}>
          <User color="#fff" size={10} />
        </View>
        <Text style={[styles.pointLbl, { right: 0 }]}>عنوانك</Text>
      </View>

      {/* Last update line */}
      {alloc?.timeline?.length > 0 && (
        <View style={styles.row}>
          <CheckCircle2 color={Theme.textMuted} size={11} />
          <Text style={styles.rowTxt}>آخر تحديث: {alloc.timeline[alloc.timeline.length - 1]?.event}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: 12, borderRadius: 12, borderWidth: 1, backgroundColor: Theme.surface, marginTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  statusLbl: { fontWeight: '900', fontSize: 11, marginTop: 2 },
  etaBox: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: Theme.bgSoft, borderRadius: 8 },
  etaTxt: { fontSize: 10, fontWeight: '900' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  rowTxt: { color: Theme.textMuted, fontSize: 11 },
  map: { height: 56, marginTop: 10, position: 'relative', justifyContent: 'center' },
  mapTrack: { height: 4, backgroundColor: Theme.bgSoft, borderRadius: 2 },
  point: { position: 'absolute', top: 14, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pharmacyPoint: { left: 0, backgroundColor: Theme.primary },
  patientPoint: { right: 0, backgroundColor: Theme.success },
  courierPoint: { width: 28, height: 28, borderRadius: 14, top: 12 },
  pointLbl: { position: 'absolute', bottom: 0, fontSize: 9, color: Theme.textMuted, fontWeight: '700' },
});
