'use client';

import './c-marker.client';

import { useEffect, useState } from 'react';

import { readMarker } from '@/markers';

const ROWS: { name: 'A' | 'B' | 'C'; label: string; expectProd: boolean }[] = [
  { name: 'A', label: "layout(서버 컴포넌트) → 'use client' side-effect import", expectProd: false },
  { name: 'B', label: 'instrumentation-client.ts', expectProd: true },
  { name: 'C', label: "page(클라이언트 컴포넌트) → 'use client' side-effect import", expectProd: true },
];

export default function Page() {
  const [ran, setRan] = useState<Record<string, boolean> | null>(null);

  useEffect(() => {
    setRan({ A: readMarker('A'), B: readMarker('B'), C: readMarker('C') });
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 760, margin: '40px auto', padding: 16 }}>
      <h1 style={{ fontSize: 22 }}>Turbopack RSC side-effect import 재현</h1>
      <p style={{ color: '#555', lineHeight: 1.6 }}>
        각 마커는 <code>window.__markers</code>에 실행 여부를 기록합니다. 브라우저에서 side-effect가
        실행됐으면 <b style={{ color: '#16a34a' }}>RAN</b>, 아니면 <b style={{ color: '#dc2626' }}>NOT RAN</b>.
      </p>

      <table style={{ borderCollapse: 'collapse', width: '100%', marginTop: 16 }}>
        <thead>
          <tr style={{ textAlign: 'left', borderBottom: '2px solid #ddd' }}>
            <th style={{ padding: '8px 6px' }}>마커</th>
            <th style={{ padding: '8px 6px' }}>경로</th>
            <th style={{ padding: '8px 6px' }}>실측</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ name, label }) => {
            const value = ran?.[name];
            return (
              <tr key={name} style={{ borderBottom: '1px solid #eee' }}>
                <td style={{ padding: '10px 6px', fontWeight: 700 }}>{name}</td>
                <td style={{ padding: '10px 6px' }}>{label}</td>
                <td style={{ padding: '10px 6px', fontWeight: 700 }}>
                  {ran == null ? (
                    <span style={{ color: '#999' }}>측정 중…</span>
                  ) : value ? (
                    <span style={{ color: '#16a34a' }}>✅ RAN</span>
                  ) : (
                    <span style={{ color: '#dc2626' }}>❌ NOT RAN</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <p style={{ color: '#555', marginTop: 20, lineHeight: 1.6 }}>
        실측: <code>build:webpack</code>은 A·B·C 모두 RAN, Turbopack(<code>dev</code>·<code>build</code> 모두)은
        <b> A만 NOT RAN</b>. 단 A 모듈의 CSS는 Turbopack에서도 적용됨(JS 평가만 누락) — 스타일은 멀쩡해서
        더 발견하기 어려운 이유. 전제 조건: layout이 렌더되는 클라이언트 컴포넌트를 하나 이상 import해야
        webpack이 A를 클라이언트 엔트리에 실음(없으면 webpack도 A 미실행).
      </p>
    </main>
  );
}
