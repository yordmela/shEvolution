import { useEffect, useRef } from 'react';
import { WebRoutes } from '@biruh-enat/shared';

/** FE-2: × or Esc pressed twice within 1s → replace to decoy notes <300ms */
export function QuickExitButton() {
  const lastEsc = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const now = performance.now();
      if (now - lastEsc.current <= 1000) {
        exitNow();
      }
      lastEsc.current = now;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <button
      type="button"
      className="quick-exit"
      aria-label="Quickly hide screen"
      title="Quick hide"
      onClick={exitNow}
    >
      <span aria-hidden>👁‍🗨</span>
      <style>{`
        .quick-exit {
          width: 2.25rem;
          height: 2.25rem;
          border-radius: 9999px;
          border: 1px solid var(--color-outline-variant);
          background: var(--color-surface-low);
          color: var(--color-muted);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          line-height: 1;
        }
        .quick-exit:hover {
          background: var(--color-lavender);
          color: var(--color-primary);
        }
      `}</style>
    </button>
  );
}

function exitNow() {
  window.location.replace(WebRoutes.notes);
}
