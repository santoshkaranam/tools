import { PlayCircleIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useEffect, useRef, useState } from 'react';

import type { Tool } from '@/lib/tools';
import { track } from '@/lib/analytics';
import { ACCENT } from '@/lib/tools';

type DemoInfo = Pick<Tool, 'name' | 'demo' | 'accent'>;

export const DEMO_ID = 'demo';
const OPEN_EVENT = 'dt-open-demo';

/** Opens the demo section on the current page and scrolls to it. */
export function openDemo() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/** Button for the tool header. */
export function DemoButton({ tool }: { tool: DemoInfo }) {
  return (
    <button
      type="button"
      onClick={openDemo}
      className={`btn shrink-0 whitespace-nowrap px-3.5 py-2 ${
        ACCENT[tool.accent].ring
      }`}
      aria-controls={DEMO_ID}
      data-testid="demo-button"
    >
      <PlayCircleIcon
        className={`size-5 ${ACCENT[tool.accent].text}`}
        aria-hidden="true"
      />
      Watch demo
    </button>
  );
}

/**
 * Collapsible demo section. The GIF (up to ~1.5 MB) is only requested once
 * the section is opened, either via the button, the summary, or a link
 * ending in #demo.
 */
export function DemoSection({
  tool,
  title,
}: {
  tool: DemoInfo;
  /** Collapsed label; defaults to "See it in action". */
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const show = (via: string) => {
      setOpen(true);
      track('demo-open', { demo: tool.demo, via });
      // Wait for the section to expand before scrolling.
      requestAnimationFrame(() =>
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      );
    };
    if (window.location.hash === `#${DEMO_ID}`) show('link');
    const onOpen = () => show('button');
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [tool.demo]);

  const a = ACCENT[tool.accent];

  return (
    <section
      id={DEMO_ID}
      ref={ref}
      aria-label={`${tool.name} demo`}
      className="mx-auto mt-8 max-w-5xl scroll-mt-24 px-4 sm:px-6"
    >
      {open ? (
        <div className={`card animate-fade-up overflow-hidden ${a.border}`}>
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <PlayCircleIcon
                className={`size-5 ${a.text}`}
                aria-hidden="true"
              />
              Demo: {tool.name}
            </h2>
            <button
              type="button"
              className="btn"
              onClick={() => setOpen(false)}
              aria-label="Close demo"
            >
              <XMarkIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
          {/* GIFs are already optimised; next/image would not help here. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/demos/${tool.demo}`}
            alt={`Animated demo: ${tool.name}`}
            className="block h-auto w-full bg-raised"
            data-testid="demo-gif"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            track('demo-open', { demo: tool.demo, via: 'section' });
          }}
          className={`card flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${a.ring}`}
          aria-expanded="false"
        >
          <span className="flex items-center gap-2 font-semibold">
            <PlayCircleIcon className={`size-5 ${a.text}`} aria-hidden="true" />
            {title ?? 'See it in action'}
          </span>
          <span className="text-sm text-muted">Show demo</span>
        </button>
      )}
    </section>
  );
}
