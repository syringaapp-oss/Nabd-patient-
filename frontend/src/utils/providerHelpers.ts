import { Pill, FlaskConical, Scan, Stethoscope, HomeIcon, Bell, AlertCircle } from 'lucide-react-native';
import { Theme } from '@/src/theme';

export function typeIcon(t: string) {
  switch (t) {
    case 'pharmacy': return Pill;
    case 'lab': return FlaskConical;
    case 'radiology': return Scan;
    case 'doctor': return Stethoscope;
    case 'home_care': return HomeIcon;
    default: return AlertCircle;
  }
}

export function typeColor(t: string) {
  switch (t) {
    case 'pharmacy': return Theme.accent;
    case 'lab': return Theme.primary;
    case 'radiology': return Theme.purple;
    case 'doctor': return Theme.pink;
    case 'home_care': return Theme.warning;
    default: return Theme.textMuted;
  }
}

export function statusColor(s: string) {
  switch (s) {
    case 'pending': return Theme.warning;
    case 'accepted': return Theme.primary;
    case 'in_progress': return Theme.purple;
    case 'completed': return Theme.success;
    case 'rejected': return Theme.danger;
    case 'cancelled': return Theme.textSubtle;
    default: return Theme.textMuted;
  }
}

export function statusSoftBg(s: string) {
  switch (s) {
    case 'pending': return Theme.warningSoft;
    case 'accepted': return Theme.primarySoft;
    case 'in_progress': return Theme.primarySoft;
    case 'completed': return Theme.successSoft;
    case 'rejected': return Theme.dangerSoft;
    case 'cancelled': return Theme.bgSoft;
    default: return Theme.bgSoft;
  }
}

export function timeAgoAr(iso: string | Date | undefined): string {
  if (!iso) return '';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'الآن';
  if (diff < 3600) return `منذ ${Math.floor(diff / 60)} د`;
  if (diff < 86400) return `منذ ${Math.floor(diff / 3600)} س`;
  if (diff < 86400 * 7) return `منذ ${Math.floor(diff / 86400)} ي`;
  return d.toLocaleDateString('ar-SA', { day: '2-digit', month: '2-digit' });
}

export function formatDateTimeAr(iso: string | Date | undefined): string {
  if (!iso) return '';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleString('ar-SA', { dateStyle: 'short', timeStyle: 'short' });
}
