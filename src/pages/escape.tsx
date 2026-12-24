import { ArrowsUpDownIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { CodeArea, ErrorNote, Segmented, Stat } from '@/components/ui';
import type { EscapeMode } from '@/lib/escape';
import { ESCAPE_MODES, escapeString, unescapeString } from '@/lib/escape';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

type Direction = 'escape' | 'unescape';

const SAMPLE = `He said "it's done" — path: C:\\temp\\new
Tab:\there, emoji: 😀`;

const EscapeTool = () => {
  const [mode, setMode] = useState<EscapeMode>('json');
  const [dir, setDir] = useState<Direction>('escape');
  const [input, setInput] = useState('');
  useHandoff('escape', (v) => {
    setInput(v);
    if (/\\[nrt"'\\u]/.test(v)) setDir('unescape');
  });

  const result = useMemo(() => {
    if (!input) return { ok: true as const, value: '' };
    return dir === 'escape'
      ? { ok: true as const, value: escapeString(input, mode) }
      : unescapeString(input, mode);
  }, [input, mode, dir]);
  const output = result.ok ? result.value : '';
  const info = ESCAPE_MODES.find((m) => m.id === mode)!;

  useToolEvent(`escape-${dir}`, input ? { ok: result.ok, mode } : null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="escape-mode" className="label">
          Language / format
        </label>
        <select
          id="escape-mode"
          value={mode}
          onChange={(e) => setMode(e.target.value as EscapeMode)}
          className="field w-auto py-1.5 font-sans"
        >
          {ESCAPE_MODES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <Segmented
          label="Direction"
          value={dir}
          onChange={setDir}
          options={[
            { value: 'escape', label: 'Escape' },
            { value: 'unescape', label: 'Unescape' },
          ]}
        />
        <span className="font-mono text-xs text-muted">{info.hint}</span>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <CodeArea
          id="escape-input"
          label={dir === 'escape' ? 'Raw text' : 'Escaped text'}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          invalid={!result.ok}
          placeholder={
            dir === 'escape'
              ? 'Paste text with quotes, backslashes, newlines…'
              : 'Paste an escaped string, e.g. He said \\"hi\\"\\n'
          }
          actions={
            <>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  setInput(
                    dir === 'escape' ? SAMPLE : escapeString(SAMPLE, mode)
                  )
                }
              >
                Sample
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setInput('')}
                disabled={!input}
                aria-label="Clear input"
              >
                <TrashIcon className="size-4" aria-hidden="true" />
              </button>
            </>
          }
          footer={<Stat label="Length" value={input.length} />}
        />
        <CodeArea
          id="escape-output"
          label={dir === 'escape' ? 'Escaped' : 'Unescaped'}
          readOnly
          value={output}
          placeholder="Result appears as you type"
          actions={
            <>
              <button
                type="button"
                className="btn"
                disabled={!output}
                onClick={() => {
                  setInput(output);
                  setDir(dir === 'escape' ? 'unescape' : 'escape');
                }}
              >
                <ArrowsUpDownIcon className="size-4" aria-hidden="true" /> Swap
              </button>
              <CopyButton value={output} />
            </>
          }
          footer={
            result.ok ? (
              <Stat label="Length" value={output.length} />
            ) : (
              <ErrorNote>{result.error}</ErrorNote>
            )
          }
        />
      </div>
    </div>
  );
};

const EscapePage = () => (
  <ToolPage
    id="escape"
    about={
      <>
        <h2>Common escape sequences</h2>
        <ul>
          <li>
            <code>\&quot;</code> double quote · <code>\&apos;</code> single
            quote · <code>\\</code> backslash
          </li>
          <li>
            <code>\n</code> newline · <code>\r</code> carriage return ·{' '}
            <code>\t</code> tab · <code>\0</code> null
          </li>
          <li>
            <code>\u00E9</code> Unicode code unit · <code>\u{'{1F600}'}</code>{' '}
            code point (JS) · <code>\x41</code> hex byte
          </li>
        </ul>
        <h2>Beyond backslashes</h2>
        <p>
          SQL doubles single quotes (<code>O&apos;&apos;Reilly</code>), CSV
          wraps fields in double quotes and doubles inner ones, shell arguments
          are safest in single quotes, and HTML uses entities such as{' '}
          <code>&amp;amp;</code> and <code>&amp;quot;</code>. For SQL, prefer
          parameterised queries over escaping.
        </p>
      </>
    }
  >
    <EscapeTool />
  </ToolPage>
);

export default EscapePage;
