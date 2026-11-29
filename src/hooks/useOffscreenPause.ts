import { useEffect, useRef, useState } from 'react';

/**
 * LegacyBridge-inspired CPU throttling hook:
 * Observes a section with `rootMargin: '25% 0px'` and toggles `.is-offscreen`
 * so looping CSS animations pause when the section is outside the viewport.
 */
export function useOffscreenPause<T extends HTMLElement = HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [isOffscreen, setIsOffscreen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsOffscreen(!entry.isIntersecting);
        }
      },
      { rootMargin: '25% 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, isOffscreen };
}
