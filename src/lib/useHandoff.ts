import { useEffect } from 'react';

import { takeHandoff } from './detect';
import type { ToolId } from './tools';

/** On mount, fills a tool's input with text pasted on the landing page. */
export function useHandoff(tool: ToolId, apply: (value: string) => void) {
  useEffect(() => {
    const value = takeHandoff(tool);
    if (value !== undefined) apply(value);
    // Run once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
