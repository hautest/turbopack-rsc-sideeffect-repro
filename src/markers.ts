export type MarkerName = 'A' | 'B' | 'C';

declare global {
  interface Window {
    __markers?: Record<string, boolean>;
  }
}

export function recordMarker(name: MarkerName, detail: string) {
  if (typeof window === 'undefined') return;
  window.__markers = window.__markers ?? {};
  window.__markers[name] = true;
  console.log(`[marker ${name}] side-effect RAN — ${detail}`);
}

export function readMarker(name: MarkerName): boolean {
  return typeof window !== 'undefined' && !!window.__markers?.[name];
}
