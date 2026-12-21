'use client';

import { useEffect, useState } from 'react';
import { GoogleTagManager } from '@next/third-parties/google';

const EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
const FALLBACK_MS = 5000;

/**
 * Loads GTM only after the first user interaction (or a fallback timeout),
 * keeping its ~125 KiB off the critical path.
 */
export default function LazyGTM({ gtmId }: { gtmId: string }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = () => {
      setReady(true);
      cleanup();
    };
    const timer = window.setTimeout(load, FALLBACK_MS);
    const cleanup = () => {
      window.clearTimeout(timer);
      EVENTS.forEach((e) => window.removeEventListener(e, load));
    };
    EVENTS.forEach((e) =>
      window.addEventListener(e, load, { once: true, passive: true })
    );
    return cleanup;
  }, []);

  return ready && gtmId ? <GoogleTagManager gtmId={gtmId} /> : null;
}
