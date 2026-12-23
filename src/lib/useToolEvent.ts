import { useEffect, useRef } from 'react';

import { track } from './analytics';

/**
 * Reports one tool action after the user pauses typing (debounced), e.g.
 * useToolEvent('jwt-decode', input ? { ok, alg } : null, [input]).
 * Pass null to skip (empty input). Identical consecutive events are
 * reported once.
 */
export function useToolEvent(
  name: string,
  data: Record<string, string | number | boolean | undefined> | null,
  delay = 1200
) {
  const last = useRef('');
  const key = data ? JSON.stringify(data) : '';

  useEffect(() => {
    if (!data || key === last.current) return undefined;
    const t = setTimeout(() => {
      last.current = key;
      track(name, data);
    }, delay);
    return () => clearTimeout(t);
    // key captures data; data itself is a new object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, key, delay]);
}
