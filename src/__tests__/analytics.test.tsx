import { act, fireEvent, render, screen } from '@testing-library/react';

import { Analytics } from '@/components/Analytics';
import {
  elementLabel,
  flushQueue,
  setAnalyticsOptOut,
  sizeBucket,
  syncAnalyticsFlag,
  track,
} from '@/lib/analytics';
import JsonPage from '@/pages/json';
import JwtPage from '@/pages/jwt';

jest.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/',
    asPath: '/',
    push: jest.fn(),
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  }),
}));
jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('next/script', () => ({
  __esModule: true,
  default: ({ onReady, ...props }: Record<string, unknown>) => (
    // A div stands in for next/script; onReady is not a DOM attribute.
    <div data-testid="umami-script" data-ready={typeof onReady} {...(props as object)} />
  ),
}));

const calls: [string, Record<string, unknown> | undefined][] = [];

beforeEach(() => {
  calls.length = 0;
  localStorage.clear();
  document.cookie = 'dt-consent=; Max-Age=0; Path=/';
  window.umami = {
    track: (name, data) => calls.push([name as string, data]),
    identify: jest.fn(),
  };
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('analytics helpers', () => {
  it('buckets sizes without exposing exact lengths', () => {
    expect(sizeBucket(0)).toBe('0');
    expect(sizeBucket(42)).toBe('<100');
    expect(sizeBucket(5000)).toBe('<10k');
    expect(sizeBucket(1e6)).toBe('100k+');
  });

  it('labels elements by data-track, aria-label, then text', () => {
    const el = document.createElement('button');
    el.textContent = '  Copy   all ';
    expect(elementLabel(el)).toBe('Copy all');
    el.setAttribute('aria-label', 'Copy everything');
    expect(elementLabel(el)).toBe('Copy everything');
    el.setAttribute('data-track', 'copy-all');
    expect(elementLabel(el)).toBe('copy-all');
  });

  it('queues events until the script loads', () => {
    const umami = window.umami!;
    delete window.umami;
    track('early', { a: 1 });
    expect(calls).toHaveLength(0);
    window.umami = umami;
    flushQueue();
    expect(calls).toEqual([['early', { a: 1 }]]);
  });

  it('stops tracking for essential-only consent and explicit opt-out', () => {
    syncAnalyticsFlag(true);
    track('blocked');
    syncAnalyticsFlag(false);
    track('allowed');
    setAnalyticsOptOut(true, false);
    track('opted-out');
    setAnalyticsOptOut(false, false);
    track('back-on');
    expect(calls.map(([n]) => n)).toEqual(['allowed', 'back-on']);
    expect(localStorage.getItem('umami.disabled')).toBeNull();
  });
});

describe('Analytics component', () => {
  it('loads Umami with privacy-preserving settings', () => {
    render(<Analytics />);
    const s = screen.getByTestId('umami-script');
    expect(s).toHaveAttribute('src', 'https://cloud.umami.is/script.js');
    expect(s).toHaveAttribute('data-website-id', '620d64e5-c273-4b04-a48e-f4ee45d69e99');
    expect(s).toHaveAttribute('data-exclude-search', 'true');
    expect(s).toHaveAttribute('data-errors', 'true');
    expect(s).toHaveAttribute('data-performance', 'true');
  });

  it('does not load for essential-only users', () => {
    document.cookie = 'dt-consent=essential; Path=/';
    render(<Analytics />);
    expect(screen.queryByTestId('umami-script')).not.toBeInTheDocument();
  });

  it('tracks clicks, toggles and tool outcomes but never the input', () => {
    const SECRET = 'SUPER-SECRET-VALUE-123';
    render(
      <>
        <Analytics />
        <JsonPage />
      </>
    );
    fireEvent.change(screen.getByLabelText('Input JSON'), {
      target: { value: `{"password":"${SECRET}"}` },
    });
    fireEvent.click(screen.getByText('Sort keys A→Z'));
    fireEvent.click(screen.getByRole('radio', { name: 'Minify' }));
    act(() => {
      jest.advanceTimersByTime(2000);
    });

    const names = calls.map(([n]) => n);
    expect(names).toContain('json-format');
    expect(names).toContain('toggle');
    expect(names).toContain('option-select');
    const json = calls.find(([n]) => n === 'json-format')![1];
    expect(json).toMatchObject({ ok: true, mode: 'minify', sortKeys: true, size: '<100' });
    expect(JSON.stringify(calls)).not.toContain(SECRET);
  });

  it('records JWT metadata only', () => {
    render(
      <>
        <Analytics />
        <JwtPage />
      </>
    );
    fireEvent.click(screen.getByText('Sample'));
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    const jwt = calls.find(([n]) => n === 'jwt-decode')![1];
    expect(jwt).toMatchObject({ ok: true, alg: 'HS256', status: 'valid' });
    expect(JSON.stringify(calls)).not.toContain('Ada Lovelace');
    expect(JSON.stringify(calls)).not.toContain('eyJ');
  });
});

describe('robustness', () => {
  it('never throws when window.umami is not the real API', () => {
    // e.g. an element with id="umami" or an ad-blocker stub
    (window as unknown as { umami: unknown }).umami = document.createElement('script');
    expect(() => track('x')).not.toThrow();
    expect(() => flushQueue()).not.toThrow();
    (window as unknown as { umami: unknown }).umami = {
      track: () => {
        throw new Error('blocked');
      },
    };
    expect(() => track('y')).not.toThrow();
  });
});
