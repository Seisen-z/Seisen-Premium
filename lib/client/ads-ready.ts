'use client';

import { useSyncExternalStore } from 'react';

/** Ads load on the first interaction, or this long after the page has loaded, whichever is first. */
const FALLBACK_MS = 8000;
const EVENTS = ['pointerdown', 'pointermove', 'touchstart', 'keydown', 'wheel', 'scroll'] as const;

let ready = false;
let armed = false;
const listeners = new Set<() => void>();

function fire() {
  if (ready) return;
  ready = true;
  EVENTS.forEach(e => window.removeEventListener(e, fire, true));
  listeners.forEach(notify => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (!armed) {
    armed = true;
    EVENTS.forEach(e => window.addEventListener(e, fire, { capture: true, passive: true }));
    const startTimer = () => setTimeout(fire, FALLBACK_MS);
    if (document.readyState === 'complete') startTimer();
    else window.addEventListener('load', startTimer, { once: true });
  }
  return () => { listeners.delete(notify); };
}

/** True once third-party ad code may load, so it never competes with the first render. */
export function useAdsReady(): boolean {
  return useSyncExternalStore(subscribe, () => ready, () => false);
}
