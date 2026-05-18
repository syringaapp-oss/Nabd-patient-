/**
 * Reusable GPS hook — fetches device location, reverse-geocodes to
 * { street, district, city, country }, returns loading state, error,
 * a `pick()` trigger and a `clear()` to reset.
 */
import { useState } from 'react';
import { Alert, Platform } from 'react-native';
import * as Location from 'expo-location';
import { t } from '@/src/i18n';

export type Geo = {
  lat: number;
  lng: number;
  street?: string;
  district?: string;
  city?: string;
  country?: string;
  formatted?: string;
};

export function useGps() {
  const [coords, setCoords] = useState<Geo | null>(null);
  const [loading, setLoading] = useState(false);

  const pick = async (): Promise<Geo | null> => {
    setLoading(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert(t('gps.permission_denied') || 'لم يتم منح صلاحية الموقع');
        return null;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      let geo: Geo = { lat, lng };
      try {
        const rev = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        if (rev && rev[0]) {
          const r = rev[0];
          const street = [r.streetNumber, r.street, r.name].filter(Boolean).join(' ');
          const district = r.district || r.subregion || undefined;
          const city = r.city || r.region || undefined;
          const country = r.country || undefined;
          const formatted = [street, district, city].filter(Boolean).join(' - ') || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
          geo = { lat, lng, street, district, city, country, formatted };
        } else {
          geo.formatted = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        }
      } catch {
        geo.formatted = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      }
      setCoords(geo);
      return geo;
    } catch (e: any) {
      Alert.alert(t('gps.address_fail') || 'تعذر تحديد الموقع', e?.message || '');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const clear = () => setCoords(null);

  return { coords, loading, pick, clear, setCoords };
}
