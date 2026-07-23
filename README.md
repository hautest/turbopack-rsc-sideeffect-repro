# RSC client-module side-effect import: webpack vs Turbopack

서버 컴포넌트에서 `import './x.client'` 처럼 **export 없는 `'use client'` 모듈을 side-effect로 import**해 클라이언트 전역 초기화를 실행시키는 패턴이, 번들러에 따라 실행되거나 실행되지 않는 것을 재현하는 최소 프로젝트입니다.

**요약**: 이 패턴은 webpack에서는 실행되지만 **Turbopack에서는 실행되지 않습니다.** 빌드 에러·경고 없이, 심지어 그 모듈의 CSS는 정상 적용된 채 JS 평가만 조용히 누락됩니다.

## 실행 방법

```bash
pnpm install

# Turbopack (기본)
pnpm build && pnpm start        # → http://localhost:3000

# webpack
pnpm build:webpack && pnpm start
```

브라우저에서 콘솔을 열거나 페이지의 표를 보면 각 마커의 실행 여부(`window.__markers`)가 나옵니다. `pnpm dev`(Turbopack dev)로도 확인할 수 있습니다.

## 마커 3종

| 마커 | 경로 | 위치 |
| --- | --- | --- |
| **A** | 서버 컴포넌트(`layout.tsx`)가 side-effect import한 `'use client'` 모듈 | `src/app/a-marker.client.ts` |
| **B** | Next.js 공식 클라이언트 진입점 | `src/instrumentation-client.ts` |
| **C** | 클라이언트 컴포넌트(`page.tsx`)가 side-effect import한 모듈 (대조군) | `src/app/c-marker.client.ts` |

각 모듈은 실행되면 `window.__markers`에 흔적을 남깁니다.

## 결과

| 구성 | A | B | C | A 모듈의 CSS |
| --- | --- | --- | --- | --- |
| Next 16.2 webpack (`build:webpack`) | ✅ 실행 | ✅ | ✅ | 적용 |
| Next 16.2 **Turbopack** (`build` / `dev`) | ❌ **미실행** | ✅ | ✅ | **적용** |
| Next 14.2 webpack¹ | ✅ 실행 | (미지원) | ✅ | 적용 |

¹ webpack 동작은 버전 무관합니다. `package.json`의 `next`/`react`를 14.2 / 18로 낮추면 확인할 수 있습니다(`instrumentation-client`는 15.3+ 기능이라 Next 14에선 B가 빠집니다).

## 왜 이런 차이가 나는가 (요지)

> 아래 설명이 실제 빌드 결과물에서 나온 것임을 검증할 수 있게, 관련 산출물 원본을 [`evidence/`](./evidence)에 스냅샷으로 담아뒀습니다.

두 번들러 모두 A의 **코드는 클라이언트 청크까지 배달**합니다. 갈리는 건 "누가 그 코드를 호출해주느냐"입니다.

- **webpack** — `layout`의 클라이언트 엔트리 청크(`.next/static/chunks/app/layout-*.js`) 안에 번들러가 **합성 엔트리 모듈**을 만들어 넣고, 거기서 layout이 수집한 `'use client'` 모듈들(A 포함)을 `Promise.resolve().then(require)`로 직접 호출합니다. 청크가 로드되면 이 엔트리가 즉시 실행되면서 A도 실행됩니다. (RSC payload에는 A 참조가 없습니다 — 실행은 번들러 엔트리가 시키는 것)
- **Turbopack** — 청크는 팩토리를 레지스트리에 **등록만** 하고, 팩토리는 다른 모듈이 import하거나 RSC payload의 클라이언트 참조가 인스턴스화할 때만 실행됩니다. A는 client-reference-manifest에 `<module evaluation>` id까지 발급받지만, 그 id를 **불러주는 곳이 어디에도 없어** 영원히 미실행입니다. webpack의 합성 엔트리 같은 장치가 없습니다.

CSS는 모듈 평가와 무관하게 빌드 타임에 추출·주입되므로 스타일은 양쪽 다 멀쩡합니다. 그래서 "번들에 들어갔는가"로는 이 문제가 안 보입니다 — **"런타임에 실행됐는가"는 다른 질문**입니다.

### 숨은 조건

webpack에서 A가 실행되려면 `layout`이 **렌더되는 클라이언트 컴포넌트를 하나 이상 import**해야 합니다(이 repo에선 `<ClientWidget />`). 없으면 RSC payload에 layout발 클라이언트 참조가 안 실려 layout 청크 자체가 페이지에 포함되지 않고, 합성 엔트리도 실행되지 못합니다. 즉 webpack의 "동작함"조차 설계된 기능이 아니라 엔트리 수집 방식의 부산물입니다. `src/app/layout.tsx`에서 `<ClientWidget />`을 지우고 `build:webpack`으로 다시 빌드하면 webpack에서도 A가 죽습니다.

## 결론

클라이언트 전역 초기화(폴리필, SDK 초기화 등)는 **`instrumentation-client.ts`** 에 둡니다. Next 15.3+ 공식 클라이언트 진입점으로, 번들러와 무관하게 하이드레이션 전 실행이 보장됩니다(위 표에서 B가 모든 구성에서 실행). 서버 컴포넌트의 side-effect import는 이 용도에 쓰지 마세요.

## 구조

```
src/
├── markers.ts                  # window.__markers에 실행 흔적 기록
├── instrumentation-client.ts   # B 마커 (공식 경로)
└── app/
    ├── layout.tsx              # 서버 컴포넌트: A side-effect import + <ClientWidget />
    ├── a-marker.client.ts      # A 마커 (문제의 패턴, CSS import 포함)
    ├── a-style.css
    ├── client-widget.tsx       # webpack이 A를 실행하게 만드는 숨은 조건
    ├── c-marker.client.ts      # C 마커 (대조군)
    └── page.tsx                # 'use client', 마커 결과 표 렌더
```

## 환경

Next.js 16.2.7 / React 19.2.7 / pnpm 기준으로 확인.
