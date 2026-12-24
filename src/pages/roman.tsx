import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { Badge, ErrorNote } from '@/components/ui';
import { fromRoman, MAX_ROMAN, ROMAN_CHART, toRoman } from '@/lib/roman';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

const QUICK = [2026, 1999, 2000, 1984, 444, 3999, 12345];

const RomanTool = () => {
  const [input, setInput] = useState('MMXXVI');
  useHandoff('roman', setInput);

  const text = input.trim().replace(/[,_\s]/g, '');
  const isNumber = /^\d+$/.test(text);
  const result = useMemo(() => {
    if (!text) return undefined;
    if (isNumber) {
      const r = toRoman(Number(text));
      return r.ok
        ? { ok: true as const, out: r.value.roman, parts: r.value.parts }
        : r;
    }
    const r = fromRoman(input);
    return r.ok
      ? {
          ok: true as const,
          out: r.value.value.toLocaleString('en'),
          parts: r.value.parts,
        }
      : r;
  }, [text, isNumber, input]);

  useToolEvent(
    'roman-convert',
    result
      ? { ok: result.ok, direction: isNumber ? 'to-roman' : 'to-number' }
      : null
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="roman-input" className="label">
          Roman numeral or number
        </label>
        <input
          id="roman-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          placeholder="MMXXVI or 2026"
          className={`field py-3 text-2xl tracking-wider ${
            result && !result.ok ? 'border-danger' : ''
          }`}
        />
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setInput(String(n))}
              className="rounded-full border border-line px-2.5 py-0.5 font-mono text-xs text-muted hover:border-neon-violet hover:text-neon-violet"
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {result && !result.ok && <ErrorNote>{result.error}</ErrorNote>}
      {result?.ok && (
        <div className="animate-fade-up rounded-xl border border-neon-violet/40 bg-neon-violet/5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Badge tone="pink">
                {isNumber ? 'In Roman numerals' : 'As a number'}
              </Badge>
              <p
                className="mt-2 break-all font-serif text-4xl font-bold tracking-wide text-neon-violet"
                data-testid="roman-result"
              >
                {result.out}
              </p>
            </div>
            <CopyButton value={result.out.replace(/,/g, '')} />
          </div>
          <div
            className="mt-4 flex flex-wrap gap-2"
            data-testid="roman-breakdown"
          >
            {result.parts.map((p, i) => (
              <span
                // Parts can repeat (e.g. "X" twice), so the index is part of the key.
                // eslint-disable-next-line react/no-array-index-key
                key={i}
                className="rounded-lg border border-line bg-surface px-2.5 py-1 text-sm"
              >
                <span className="font-serif font-bold">{p.symbol}</span>{' '}
                <span className="font-mono text-muted">
                  = {p.value.toLocaleString('en')}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-line bg-raised/40 p-4">
        <h2 className="label mb-2">Roman numeral chart</h2>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-sm sm:grid-cols-4">
          {ROMAN_CHART.map((c) => (
            <div
              key={c.symbol}
              className="flex justify-between border-b border-line/50 py-1"
            >
              <span className="font-serif text-base font-bold">{c.symbol}</span>
              <span className="text-muted">{c.value.toLocaleString('en')}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">
          Range 1 – {MAX_ROMAN.toLocaleString('en')}. A line over a symbol
          multiplies it by 1,000.
        </p>
      </div>
    </div>
  );
};

const RomanPage = () => (
  <ToolPage
    id="roman"
    about={
      <>
        <h2>The rules</h2>
        <ul>
          <li>
            Symbols are added from left to right, largest first: VIII = 5 + 3 =
            8.
          </li>
          <li>
            A smaller symbol before a larger one is subtracted — only I before
            V/X, X before L/C and C before D/M: IV = 4, XC = 90, CM = 900.
          </li>
          <li>
            The same symbol repeats at most three times in a row (III, not
            IIII).
          </li>
        </ul>
        <h2>Converting in code</h2>
        <pre>
          <code>{`const map = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],
  [50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
const toRoman = (n) => map.reduce((s, [v, r]) => {
  while (n >= v) { s += r; n -= v; } return s; }, '');`}</code>
        </pre>
      </>
    }
  >
    <RomanTool />
  </ToolPage>
);

export default RomanPage;
