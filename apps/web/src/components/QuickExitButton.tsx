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
      aria-label="Exit"
      onClick={exitNow}
      style={{
        border: 'none',
        background: 'transparent',
        fontSize: '1.25rem',
        lineHeight: 1,
        cursor: 'pointer',
        color: varColor(),
      }}
    >
      ×
    </button>
  );
}

function varColor() {
  return 'var(--color-muted)';
}

function exitNow() {
  // Clear in-memory caches here as features add them
  window.location.replace(WebRoutes.notes);
}
