import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'نبض | لوحة الإدارة',
  description: 'Nabd Healthcare Admin Command Center',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
