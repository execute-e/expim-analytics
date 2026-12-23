import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import '@fontsource-variable/golos-text';
import './globals.css';
import { Shell } from '@/components/Shell';

export const metadata: Metadata = {
  title: 'EXPIM — управленческая аналитика',
  description: 'Прибыль, расходы и остатки по продажам на Ozon и Wildberries',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <Suspense fallback={<p className="loading">Загружаем…</p>}>
          <Shell>{children}</Shell>
        </Suspense>
      </body>
    </html>
  );
}
