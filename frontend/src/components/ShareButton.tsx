import React from 'react';
import { TouchableOpacity, Platform, Share, Alert } from 'react-native';
import { Share2 } from 'lucide-react-native';
import { Theme } from '@/src/theme';

type Props = { url: string; title?: string; message?: string; size?: number; color?: string };

export default function ShareButton({ url, title, message, size = 18, color }: Props) {
  const onPress = async () => {
    try {
      if (Platform.OS === 'web') {
        // Web Share API or copy to clipboard fallback
        // @ts-ignore
        if (navigator.share) {
          // @ts-ignore
          await navigator.share({ title, text: message || title, url });
        } else {
          // @ts-ignore
          await navigator.clipboard.writeText(url);
          Alert.alert('تم نسخ الرابط إلى الحافظة');
        }
      } else {
        await Share.share({ title, message: `${message || title || ''} ${url}`.trim(), url });
      }
    } catch (e) {/* user cancelled */}
  };
  return (
    <TouchableOpacity onPress={onPress} hitSlop={10}>
      <Share2 color={color || Theme.primary} size={size} />
    </TouchableOpacity>
  );
}
