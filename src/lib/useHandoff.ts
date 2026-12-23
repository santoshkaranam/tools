import { useEffect } from 'react';

import { takeHandoff } from './detect';
import type { ToolId } from './tools';

/**
 * Reads input passed in the URL fragment: /jwt/#input=<url-encoded text>.
 * The fragment never reaches any server (or analytics), so AI assistants and
 * other sites can deep-link into a tool without exposing the data. It is
 * removed from the address bar right after reading.
 */
export function takeHashInput(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return undefined;
  const value = new URLSearchParams(hash).get('input');
  if (value === null) return undefined;
  const url = new URL(window.location.href);
  url.hash = '';
  window.history.replaceState(window.history.state, '', url);
  return value;
}

/**
 * On mount, fills a tool's input with text pasted on the landing page
 * (sessionStorage hand-off) or passed via #input= in the URL.
 */
export function useHandoff(tool: ToolId, apply: (value: string) => void) {
  useEffect(() => {
    const value = takeHandoff(tool) ?? takeHashInput();
    if (value !== undefined) apply(value);
    // Run once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
