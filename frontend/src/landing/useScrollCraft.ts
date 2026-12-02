import { RefObject, useEffect, useRef, useState } from 'react';
// The scroll-craft engine, vendored unmodified. It is an IIFE that defines
// window.ScrollCraft; it never builds DOM, it only drives data-sc-* markup.
import './engine/scrollcraft.js';
import engineCssUrl from './engine/scrollcraft.css?url';

interface ScrollCraftApi {
  layout: () => void;
  destroy: () => void;
}

declare global {
  interface Window {
    ScrollCraft?: { mount: (root: Element, opts?: object) => ScrollCraftApi };
  }
}

/**
 * Mounts the engine on `rootRef` for as long as the landing page is on screen.
 *
 * The engine stylesheet carries a document reset (body, html, focus ring,
 * selection). Loading it with a plain import would leak that reset into the
 * dashboard after client-side navigation, so it is attached as a <link> while
 * the page is mounted and removed on the way out.
 */
export function useScrollCraft(rootRef: RefObject<HTMLElement>) {
  const [ready, setReady] = useState(false);
  const apiRef = useRef<ScrollCraftApi | null>(null);

  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[data-scrollcraft]');
    const created = !link;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = engineCssUrl;
      link.dataset.scrollcraft = '';
      document.head.appendChild(link);
    }
    document.documentElement.classList.add('sx-page');

    let cancelled = false;
    const start = () => {
      if (cancelled || !rootRef.current || !window.ScrollCraft) return;
      apiRef.current = window.ScrollCraft.mount(rootRef.current);
      setReady(true);
    };

    if (link.sheet) start();
    else {
      link.addEventListener('load', start, { once: true });
      // A failed stylesheet must not leave the page invisible.
      link.addEventListener('error', start, { once: true });
    }

    return () => {
      cancelled = true;
      apiRef.current?.destroy();
      apiRef.current = null;
      document.documentElement.classList.remove('sx-page');
      document.documentElement.style.removeProperty('--sc-canvas');
      if (created) link?.remove();
    };
  }, [rootRef]);

  return { ready, relayout: () => apiRef.current?.layout() };
}

/**
 * Reads an act's published --sc-p every frame and reports which of `stops`
 * it has passed. Only re-renders when the step changes, so scroll never
 * re-renders React on every tick.
 */
export function useActStep(actRef: RefObject<HTMLElement>, stops: number[]) {
  const [step, setStep] = useState(0);
  const stopsKey = stops.join(',');

  useEffect(() => {
    let raf = 0;
    let last = -1;
    const tick = () => {
      const el = actRef.current;
      if (el) {
        const p = parseFloat(el.style.getPropertyValue('--sc-p') || '0') || 0;
        let s = 0;
        for (let i = 0; i < stops.length; i++) if (p >= stops[i]) s = i + 1;
        if (s !== last) {
          last = s;
          setStep(s);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actRef, stopsKey]);

  return step;
}
