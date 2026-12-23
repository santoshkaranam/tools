import { CheckIcon } from '@heroicons/react/24/outline';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Small "Copied …" toast, announced to screen readers. Rendered in a
 * portal: the tool card uses backdrop-blur, which would otherwise make
 * position: fixed relative to the card instead of the viewport.
 */
export function useToast() {
  const [msg, setMsg] = useState('');
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((text: string) => {
    setMsg(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 1600);
  }, []);
  const toastEl = (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
    >
      {msg && (
        <p
          data-testid="toast"
          className="flex animate-fade-up items-center gap-2 rounded-full border border-neon-lime/50 bg-surface px-4 py-2 font-mono text-sm text-fg shadow-glow-lime"
        >
          <CheckIcon className="size-4 text-neon-lime" aria-hidden="true" />
          {msg}
        </p>
      )}
    </div>
  );
  const node = mounted ? createPortal(toastEl, document.body) : null;
  return { show, node };
}
