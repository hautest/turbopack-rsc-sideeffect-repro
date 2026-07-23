# evidence/ — 실제 빌드 산출물 스냅샷

글·README의 "왜 실행 안 되는가" 설명이 **실제 빌드 결과물**에서 나온 것임을 검증할 수 있도록, 관련 파일만 골라 원본 그대로 담았습니다. Next 16.2.7 / React 19.2.7 / pnpm 빌드 기준입니다.

> 모듈 id·청크 해시(예: `64824`, `8300`, `0lbos16clmhja.js`)는 이 빌드의 값입니다. 소스·버전이 같으면 결정적으로 재생성되지만, 다시 빌드하면 값이 달라질 수 있습니다. 아래 "재생성" 명령으로 직접 확인하세요.

## 핵심 대조 한 줄

두 번들러 모두 A(`a-marker.client.ts`)의 **코드는 클라이언트 청크까지 배달**한다. 갈리는 건 "누가 그 코드를 호출하느냐"다 — webpack은 번들러가 만든 합성 엔트리가 호출하고, Turbopack은 아무도 호출하지 않는다.

## webpack/

### `layout-client-chunk.js`
webpack이 `layout`용으로 만든 클라이언트 엔트리 청크 원본(`.next/static/chunks/app/layout-<hash>.js`). 두 지점을 보면 된다.

- 소스에 없는 **합성 엔트리 모듈**(이 빌드에선 `691`)이 layout에서 수집된 `'use client'` 모듈들을 직접 require한다:
  ```js
  691:(e,t,s)=>{ Promise.resolve().then(s.bind(s,8300)); Promise.resolve().then(s.bind(s,995)); }
  //                                              ^^^^ a-marker.client(A)      ^^^ ClientWidget
  ```
- 모듈 `8300`이 A 본체이고, 청크 말미 스타트업 `e.O(...,()=>e(e.s=691))`이 청크 로드 즉시 이 엔트리를 실행한다 → A 실행.

### `served-index.html`
`/`의 서빙 HTML 원본. layout 청크가 `<script>`로 로드되지만, **RSC flight payload에는 A(`8300`)가 없고 ClientWidget(`I[995,...]`)만 있다.** 즉 A의 실행은 RSC 참조가 아니라 위 합성 엔트리가 시키는 것.

```bash
grep -c '\[8300'  served-index.html   # → 0  (A는 payload에 없음)
grep -o 'I\[995'  served-index.html   # → ClientWidget 참조만 존재
```

## turbopack/

### `client-chunk.js`
A와 ClientWidget 팩토리가 **같은 청크에 나란히 등록**된 원본(`.next/static/chunks/<hash>.js`, 424B).

```js
(globalThis.TURBOPACK||(...)).push([...,
  64824, t=>{ (0,t.i(...).recordMarker)("A", "...") , t.s([]) },  // a-marker.client(A) 팩토리
  42672, t=>{ ... ClientWidget ... }                              // ClientWidget 팩토리
]);
```
팩토리는 **등록**만 될 뿐, 누군가 참조·인스턴스화해야 실행된다.

### `client-reference-manifest.excerpt.txt`
`page_client-reference-manifest.js`에서 A·ClientWidget 항목만 발췌. A는 `<module evaluation>` 참조 id(`64824`)까지 발급받아 등록돼 있다 — 즉 "실릴 준비"는 끝났다. (읽기 편하도록 프로젝트 루트 접두사만 `[project]/src/…`로 정리했고 id·chunks·플래그는 원본 그대로다.)

### `served-index.html`
`/`의 서빙 HTML 원본. **A(`64824`)는 HTML 전체에서 0회**, ClientWidget(`2:I[42672,...]`)만 payload에 실린다. manifest에 id까지 있는데 그 id를 불러주는 곳이 없어 A 팩토리는 영원히 실행되지 않는다.

```bash
grep -c '64824' served-index.html   # → 0  (A 참조 없음)
grep -c '42672' served-index.html   # → 1  (ClientWidget 참조)
```

## 재생성

```bash
# turbopack
pnpm build && pnpm start
#   A 청크:     grep -rl a-marker .next/static/chunks/
#   manifest:   .next/server/app/page_client-reference-manifest.js
#   payload:    curl -s localhost:3000/ | grep -o '64824\|42672'

# webpack
pnpm build:webpack && pnpm start
#   layout 청크: grep -rl '서버 컴포넌트' .next/static/chunks/app/
#   payload:     curl -s localhost:3000/ | grep -o '\[8300\|I\[995'
```

부가로, `src/app/layout.tsx`에서 `<ClientWidget />`을 지우고 `build:webpack`하면 layout 클라이언트 청크가 payload에서 참조되지 않아 아예 로드되지 않고, webpack에서도 A가 죽는다(숨은 조건 검증).
