import {
  CheckIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import { useEffect, useMemo, useRef, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { Badge, CodeArea, ErrorNote, Segmented } from '@/components/ui';
import { sizeBucket } from '@/lib/analytics';
import type { RegexMatch } from '@/lib/regex';
import {
  codeSnippets,
  explainRegex,
  findMatches,
  normalizeFlags,
  PRESETS,
  splitLiteral,
  validateRegex,
} from '@/lib/regex';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

const FLAGS: { f: string; title: string }[] = [
  { f: 'g', title: 'global — find all matches' },
  { f: 'i', title: 'ignore case' },
  { f: 'm', title: 'multiline — ^ and $ match at line breaks' },
  { f: 's', title: 'dotAll — . matches newlines' },
  { f: 'u', title: 'unicode' },
  { f: 'y', title: 'sticky — match only at lastIndex' },
];

/**
 * Matching runs in a Web Worker with a time limit, so a pattern with
 * catastrophic backtracking (e.g. (a+)+$) can't freeze the page.
 */
const WORKER_SRC = `self.onmessage = (e) => {
  const { id, pattern, flags, text, replace, limit } = e.data;
  try {
    const g = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
    const matches = [];
    let m;
    while ((m = g.exec(text)) && matches.length < limit) {
      matches.push({ index: m.index, end: m.index + m[0].length, text: m[0], groups: m.slice(1), named: m.groups ? { ...m.groups } : undefined });
      if (m[0] === '') g.lastIndex++;
      if (!flags.includes('g')) break;
    }
    const replaced = replace === null ? null : text.replace(new RegExp(pattern, flags), replace);
    self.postMessage({ id, ok: true, matches, replaced });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.message) });
  }
};`;

type RunState = {
  matches: RegexMatch[];
  replaced: string | null;
  timedOut?: boolean;
};

function useRegexRun(
  pattern: string,
  flags: string,
  text: string,
  replace: string | null,
  valid: boolean
) {
  const [state, setState] = useState<RunState>({ matches: [], replaced: null });
  const workerRef = useRef<Worker | null>(null);
  const idRef = useRef(0);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
    },
    []
  );

  useEffect(() => {
    if (!valid || !pattern) {
      setState({ matches: [], replaced: null });
      return undefined;
    }
    // No Worker (tests / very old browsers): run directly.
    if (typeof Worker === 'undefined') {
      const re = new RegExp(pattern, flags);
      setState({
        matches: findMatches(re, text),
        replaced: replace === null ? null : text.replace(re, replace),
      });
      return undefined;
    }
    idRef.current += 1;
    const id = idRef.current;
    const timer = setTimeout(() => {
      // Still running after 1.5 s → assume catastrophic backtracking.
      workerRef.current?.terminate();
      workerRef.current = null;
      setState({ matches: [], replaced: null, timedOut: true });
    }, 1500);
    const debounce = setTimeout(() => {
      if (!workerRef.current) {
        const url = URL.createObjectURL(
          new Blob([WORKER_SRC], { type: 'text/javascript' })
        );
        workerRef.current = new Worker(url);
        URL.revokeObjectURL(url);
      }
      workerRef.current.onmessage = (e: MessageEvent) => {
        if (e.data.id !== idRef.current) return;
        clearTimeout(timer);
        setState(
          e.data.ok
            ? { matches: e.data.matches, replaced: e.data.replaced }
            : { matches: [], replaced: null }
        );
      };
      workerRef.current.postMessage({
        id,
        pattern,
        flags,
        text,
        replace,
        limit: 1000,
      });
    }, 120);
    return () => {
      clearTimeout(debounce);
      clearTimeout(timer);
    };
  }, [pattern, flags, text, replace, valid]);

  return state;
}

const HIGHLIGHT_LIMIT = 20000;

function Highlighted({
  text,
  matches,
}: {
  text: string;
  matches: RegexMatch[];
}) {
  const shown = text.slice(0, HIGHLIGHT_LIMIT);
  const parts: React.ReactNode[] = [];
  let pos = 0;
  matches.forEach((m, i) => {
    if (m.index >= shown.length) return;
    if (m.index > pos) parts.push(shown.slice(pos, m.index));
    parts.push(
      <mark
        // eslint-disable-next-line react/no-array-index-key
        key={i}
        className={`rounded px-0.5 text-fg ${
          i % 2 ? 'bg-neon-cyan/30' : 'bg-neon-pink/30'
        } ${m.text === '' ? 'border-l-2 border-neon-yellow' : ''}`}
        title={`Match ${i + 1} at ${m.index}`}
      >
        {shown.slice(m.index, Math.min(m.end, shown.length))}
      </mark>
    );
    pos = Math.max(pos, m.end);
  });
  if (pos < shown.length) parts.push(shown.slice(pos));
  return (
    <pre
      className="field max-h-72 min-h-24 overflow-auto whitespace-pre-wrap break-words"
      data-testid="regex-highlight"
    >
      {parts}
      {text.length > HIGHLIGHT_LIMIT && (
        <span className="text-muted">… (preview truncated)</span>
      )}
    </pre>
  );
}

const RegexTool = () => {
  const [presetId, setPresetId] = useState('');
  const [pattern, setPattern] = useState(PRESETS[0]!.pattern);
  const [flags, setFlags] = useState(PRESETS[0]!.flags);
  const [text, setText] = useState(PRESETS[0]!.sample);
  const [replaceOn, setReplaceOn] = useState(false);
  const [replacement, setReplacement] = useState('[$&]');
  const [lang, setLang] = useState('JavaScript');

  useHandoff('regex', (v) => {
    const lit = splitLiteral(v.trim());
    setPattern(lit.pattern);
    if (lit.flags !== undefined) setFlags(lit.flags);
  });

  const validated = useMemo(
    () => validateRegex(pattern, flags),
    [pattern, flags]
  );
  const run = useRegexRun(
    pattern,
    flags,
    text,
    replaceOn ? replacement : null,
    validated.ok
  );
  const tokens = useMemo(
    () => (validated.ok ? explainRegex(pattern) : []),
    [validated.ok, pattern]
  );
  const snippets = useMemo(
    () => codeSnippets(pattern, flags),
    [pattern, flags]
  );
  const groupCount = validated.ok
    ? new RegExp(`${pattern}|`, flags.replace(/[gy]/g, '')).exec('')!.length - 1
    : 0;
  const preset = PRESETS.find((p) => p.id === presetId);

  useToolEvent(
    'regex-test',
    pattern
      ? {
          ok: validated.ok,
          preset: presetId || undefined,
          flags,
          matches: sizeBucket(run.matches.length),
          timedOut: run.timedOut || undefined,
        }
      : null,
    1500
  );

  const toggleFlag = (f: string) =>
    setFlags((cur) =>
      normalizeFlags(cur.includes(f) ? cur.replace(f, '') : cur + f)
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="regex-preset" className="label">
          Pattern library
        </label>
        <select
          id="regex-preset"
          value={presetId}
          onChange={(e) => {
            const p = PRESETS.find((x) => x.id === e.target.value);
            setPresetId(e.target.value);
            if (p) {
              setPattern(p.pattern);
              setFlags(p.flags);
              setText(p.sample);
            }
          }}
          className="field w-auto min-w-64 py-1.5 font-sans"
        >
          <option value="">Choose a ready-made regex…</option>
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {preset?.note && (
          <span className="text-xs text-muted">{preset.note}</span>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="regex-pattern" className="label">
            Regular expression
          </label>
          <div className="flex items-center gap-2">
            {validated.ok ? (
              <Badge tone="lime">
                <CheckIcon className="size-3.5" aria-hidden="true" /> Valid ·{' '}
                {groupCount} group
                {groupCount === 1 ? '' : 's'}
              </Badge>
            ) : (
              pattern && <Badge tone="danger">Invalid</Badge>
            )}
            <CopyButton value={`/${pattern}/${flags}`} label="Copy" />
          </div>
        </div>
        <div className="flex items-stretch gap-2">
          <div
            className={`field flex flex-1 items-center gap-1 p-0 pl-3 ${
              validated.ok || !pattern ? '' : 'border-danger'
            }`}
          >
            <span className="text-lg text-muted">/</span>
            <input
              id="regex-pattern"
              value={pattern}
              onChange={(e) => {
                const lit = splitLiteral(e.target.value);
                setPattern(lit.pattern);
                if (lit.flags !== undefined)
                  setFlags(normalizeFlags(lit.flags));
                setPresetId('');
              }}
              spellCheck={false}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent py-2.5 font-mono text-sm text-fg focus:outline-none"
              placeholder="[A-Za-z]+"
            />
            <span className="text-lg text-muted">/</span>
            <span
              className="pr-3 font-mono text-sm text-neon-pink"
              data-testid="regex-flags"
            >
              {flags}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Flags">
          {FLAGS.map(({ f, title }) => (
            <button
              key={f}
              type="button"
              aria-pressed={flags.includes(f)}
              title={title}
              onClick={() => toggleFlag(f)}
              className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                flags.includes(f)
                  ? 'border-neon-pink bg-neon-pink/10 text-neon-pink'
                  : 'border-line text-muted hover:text-fg'
              }`}
            >
              {f}{' '}
              <span className="font-sans font-normal">
                {title.split(' —')[0]}
              </span>
            </button>
          ))}
        </div>
        {!validated.ok && pattern && <ErrorNote>{validated.error}</ErrorNote>}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <CodeArea
          id="regex-text"
          label="Test string"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste text to test against…"
          className="min-h-48"
        />
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex min-h-9 items-center justify-between gap-2">
            <span className="label">Matches</span>
            <Badge tone={run.matches.length ? 'pink' : 'cyan'}>
              <span data-testid="regex-count">{run.matches.length}</span>
              &nbsp;match
              {run.matches.length === 1 ? '' : 'es'}
            </Badge>
          </div>
          {run.timedOut ? (
            <ErrorNote>
              <ExclamationTriangleIcon
                className="mr-1 inline size-4"
                aria-hidden="true"
              />
              Matching took longer than 1.5 s and was stopped — the pattern
              likely has catastrophic backtracking (nested quantifiers such as
              (a+)+). Make it more specific.
            </ErrorNote>
          ) : (
            <Highlighted text={text} matches={run.matches} />
          )}
        </div>
      </div>

      {run.matches.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line bg-raised/40">
          <table
            className="w-full min-w-[32rem] text-left text-sm"
            data-testid="regex-matches"
          >
            <thead className="text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Index</th>
                <th className="px-3 py-2">Match</th>
                {groupCount > 0 && <th className="px-3 py-2">Groups</th>}
              </tr>
            </thead>
            <tbody className="font-mono">
              {run.matches.slice(0, 100).map((m, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <tr key={i} className="border-t border-line/60 align-top">
                  <td className="px-3 py-1.5 text-muted">{i + 1}</td>
                  <td className="px-3 py-1.5 text-muted">{m.index}</td>
                  <td className="break-all px-3 py-1.5 text-neon-pink">
                    {m.text || <em className="text-muted">(empty)</em>}
                  </td>
                  {groupCount > 0 && (
                    <td className="px-3 py-1.5">
                      {m.groups.map((g, gi) => {
                        const name =
                          m.named &&
                          Object.entries(m.named).find(([, v]) => v === g)?.[0];
                        return (
                          // eslint-disable-next-line react/no-array-index-key
                          <span key={gi} className="mr-2 inline-block">
                            <span className="text-muted">
                              {name ?? gi + 1}:
                            </span>{' '}
                            {g === undefined ? (
                              <em className="text-muted">—</em>
                            ) : (
                              g
                            )}
                          </span>
                        );
                      })}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {run.matches.length > 100 && (
            <p className="px-3 py-2 text-xs text-muted">
              Showing the first 100 matches.
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={replaceOn}
            onChange={(e) => setReplaceOn(e.target.checked)}
          />
          <span className="label">Replace with</span>
        </label>
        {replaceOn && (
          <div className="grid gap-3 lg:grid-cols-2">
            <input
              aria-label="Replacement"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              className="field"
              placeholder="$1, $<name>, $& …"
            />
            <div className="flex gap-2">
              <pre
                className="field min-h-10 flex-1 overflow-auto whitespace-pre-wrap"
                data-testid="regex-replaced"
              >
                {run.replaced ?? ''}
              </pre>
              <CopyButton value={run.replaced ?? ''} label="" />
            </div>
          </div>
        )}
      </div>

      {tokens.length > 0 && (
        <div className="rounded-xl border border-line bg-raised/40 p-4">
          <h2 className="label mb-2">Explanation</h2>
          <ul className="space-y-1 text-sm" data-testid="regex-explain">
            {tokens.map((t, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i} className="flex gap-3">
                <code className="w-40 shrink-0 break-all font-mono text-neon-pink">
                  {t.token}
                </code>
                <span className="text-muted">{t.description}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="label">Use it in code</h2>
          <div className="max-w-full overflow-x-auto">
            <Segmented
              label="Language"
              value={lang}
              onChange={setLang}
              options={snippets.map((s) => ({ value: s.lang, label: s.lang }))}
            />
          </div>
        </div>
        <div className="flex gap-2">
          <pre
            className="field flex-1 overflow-x-auto whitespace-pre"
            data-testid="regex-code"
          >
            {snippets.find((s) => s.lang === lang)?.code}
          </pre>
          <CopyButton
            value={snippets.find((s) => s.lang === lang)?.code ?? ''}
            label=""
          />
        </div>
      </div>
    </div>
  );
};

const RegexPage = () => (
  <ToolPage
    id="regex"
    about={
      <>
        <h2>Regex quick reference</h2>
        <ul>
          <li>
            <code>.</code> any character · <code>\d</code> digit ·{' '}
            <code>\w</code> word character · <code>\s</code> whitespace
          </li>
          <li>
            <code>*</code> 0+ · <code>+</code> 1+ · <code>?</code> optional ·{' '}
            <code>{'{2,5}'}</code> 2 to 5 times · add <code>?</code> for lazy
          </li>
          <li>
            <code>^</code> start · <code>$</code> end · <code>\b</code> word
            boundary
          </li>
          <li>
            <code>(…)</code> capture · <code>(?:…)</code> group only ·{' '}
            <code>(?&lt;name&gt;…)</code> named · <code>(?=…)</code> lookahead
          </li>
          <li>
            <code>[abc]</code> one of · <code>[^abc]</code> none of ·{' '}
            <code>a|b</code> either
          </li>
        </ul>
        <h2>Catastrophic backtracking</h2>
        <p>
          Patterns with nested quantifiers like <code>(a+)+$</code> can take
          exponential time on non-matching input. This tester runs matching in a
          background thread and stops it after 1.5 seconds, so your browser
          never freezes.
        </p>
      </>
    }
  >
    <RegexTool />
  </ToolPage>
);

export default RegexPage;
