import './a-marker.client';

import type { ReactNode } from 'react';

import { ClientWidget } from './client-widget';

export const metadata = {
  title: 'Turbopack RSC side-effect repro',
};

export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <ClientWidget />
        {children}
      </body>
    </html>
  );
}
