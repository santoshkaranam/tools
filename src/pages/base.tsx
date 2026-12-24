import { TrashIcon } from '@heroicons/react/24/outline';
import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { ErrorNote, Toggle, ValueRow } from '@/components/ui';
import {
  bitLength,
  groupDigits,
  parseInBase,
  toBase,
  twosComplement,
} from '@/lib/numberBase';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

const BASES = Array.from({ length: 35 }, (_, i) => i + 2);
const label = (b: number) =>
  ({ 2: 'Binary (2)', 8: 'Octal (8)', 10: 'Decimal (10)', 16: 'Hex (16)' }[b] ??
  `Base ${b}`);

const BaseTool = () => {
  const [input, setInput] = useState('255');
  const [from, setFrom] = useState<number | 'auto'>('auto');
  const [custom, setCustom] = useState(36);
  const [grouped, setGrouped] = useState(true);
  const [upper, setUpper] = useState(true);
  useHandoff('base', (v) => {
    setFrom('auto');
    setInput(v);
  });

  const parsed = useMemo(
    () => (input.trim() ? parseInBase(input, from) : undefined),
    [input, from]
  );
  const v = parsed?.ok ? parsed.value.value : undefined;

  useToolEvent(
    'base-convert',
    parsed
      ? { ok: parsed.ok, from: parsed.ok ? parsed.value.base : String(from) }
      : null
  );

  const rows =
    v === undefined
      ? []
      : [
          { name: 'Binary', base: 2, prefix: '0b', group: 4 },
          { name: 'Octal', base: 8, prefix: '0o', group: 3 },
          { name: 'Decimal', base: 10, prefix: '', group: 3 },
          { name: 'Hexadecimal', base: 16, prefix: '0x', group: 4 },
          { name: label(custom), base: custom, prefix: '', group: 4 },
        ].map((r) => {
          const raw = toBase(v, r.base, upper);
          const shown = grouped
            ? groupDigits(raw, r.group, r.base === 10 ? ',' : ' ')
            : raw;
          return { ...r, raw, shown };
        });

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label htmlFor="base-input" className="block space-y-1">
          <span className="label">Number</span>
          <input
            id="base-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            placeholder="255, 0xFF, 0b1010, -42…"
            className={`field py-3 text-lg ${
              parsed && !parsed.ok ? 'border-danger' : ''
            }`}
          />
        </label>
        <label className="block space-y-1">
          <span className="label">Input base</span>
          <div className="flex gap-2">
            <select
              aria-label="Input base"
              value={from}
              onChange={(e) =>
                setFrom(
                  e.target.value === 'auto' ? 'auto' : Number(e.target.value)
                )
              }
              className="field w-auto py-3 font-sans"
              data-testid="base-from"
            >
              <option value="auto">Auto (0x / 0b / 0o or decimal)</option>
              {BASES.map((b) => (
                <option key={b} value={b}>
                  {label(b)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn"
              onClick={() => setInput('')}
              aria-label="Clear"
            >
              <TrashIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
        </label>
      </div>
      {parsed && !parsed.ok && <ErrorNote>{parsed.error}</ErrorNote>}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Toggle checked={grouped} onChange={setGrouped}>
          Group digits
        </Toggle>
        <Toggle checked={upper} onChange={setUpper}>
          Uppercase letters
        </Toggle>
        <label className="flex items-center gap-2 text-sm text-muted">
          Custom output base
          <select
            value={custom}
            onChange={(e) => setCustom(Number(e.target.value))}
            className="field w-auto py-1 font-sans"
            data-testid="base-custom"
          >
            {BASES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
      </div>

      {v !== undefined && (
        <div
          className="rounded-xl border border-line bg-raised/40 p-4"
          data-testid="base-results"
        >
          {rows.map((r) => (
            <ValueRow
              key={r.name}
              label={r.name}
              value={<span data-testid={`base-${r.base}`}>{r.shown}</span>}
              action={
                <CopyButton
                  value={`${r.raw.startsWith('-') ? '-' : ''}${
                    r.prefix
                  }${r.raw.replace('-', '')}`}
                  label=""
                />
              }
            />
          ))}
          <ValueRow
            label="Bit length"
            value={`${bitLength(v)} bits · ${Math.ceil(
              bitLength(v) / 8
            )} byte(s)`}
          />
        </div>
      )}

      {v !== undefined && (
        <div className="rounded-xl border border-line bg-raised/40 p-4">
          <h2 className="label mb-2">Two’s complement</h2>
          <table className="w-full text-left font-mono text-sm">
            <tbody>
              {[8, 16, 32, 64].map((bits) => {
                const bin = twosComplement(v, bits);
                return (
                  <tr
                    key={bits}
                    className="border-t border-line/60 first:border-0"
                  >
                    <td className="w-20 py-1.5 text-muted">{bits}-bit</td>
                    <td className="break-all py-1.5">
                      {bin ? (
                        <>
                          {groupDigits(bin, 4)}{' '}
                          <span className="text-muted">
                            (0x
                            {BigInt(`0b${bin}`)
                              .toString(16)
                              .toUpperCase()
                              .padStart(bits / 4, '0')}
                            )
                          </span>
                        </>
                      ) : (
                        <span className="text-muted">out of range</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const BasePage = () => (
  <ToolPage
    id="base"
    about={
      <>
        <h2>How positional bases work</h2>
        <p>
          In base <em>b</em>, each digit is multiplied by <em>b</em> raised to
          its position from the right. Binary uses 0–1, octal 0–7, decimal 0–9
          and hexadecimal 0–9 plus A–F. Bases above 10 continue with letters up
          to Z (base 36).
        </p>
        <pre>
          <code>{`parseInt('ff', 16)          // 255
(255).toString(2)           // "11111111"
BigInt('0x' + hex)          // arbitrary size
Convert.ToString(255, 16)   // C# → "ff"`}</code>
        </pre>
      </>
    }
  >
    <BaseTool />
  </ToolPage>
);

export default BasePage;
