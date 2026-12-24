import { TrashIcon } from '@heroicons/react/24/outline';
import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { CodeArea, Stat } from '@/components/ui';
import type { CaseId } from '@/lib/caseConvert';
import { CASES, convertCase } from '@/lib/caseConvert';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

const SAMPLE =
  'the QUICK brown fox jumps over the lazy dog. parseHTTPResponse_v2 is ready!';
const QUICK: CaseId[] = ['upper', 'lower', 'title', 'sentence', 'invert'];

const CaseTool = () => {
  const [text, setText] = useState('');
  const [last, setLast] = useState<CaseId | null>(null);
  useHandoff('case', setText);
  const results = useMemo(
    () =>
      CASES.map((c) => ({ ...c, value: text ? convertCase(text, c.id) : '' })),
    [text]
  );
  useToolEvent('case-convert', last ? { applied: last } : null, 500);

  return (
    <div className="space-y-6">
      <CodeArea
        id="case-input"
        label="Your text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type or paste text — every case appears below"
        className="min-h-40 font-sans text-base"
        actions={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setText(SAMPLE)}
            >
              Sample
            </button>
            <CopyButton value={text} />
            <button
              type="button"
              className="btn"
              onClick={() => setText('')}
              disabled={!text}
              aria-label="Clear"
            >
              <TrashIcon className="size-4" aria-hidden="true" />
            </button>
          </>
        }
        footer={<Stat label="Characters" value={text.length} />}
      />
      <div className="flex flex-wrap items-center gap-2">
        <span className="label mr-1">Convert in place</span>
        {QUICK.map((id) => {
          const c = CASES.find((x) => x.id === id)!;
          return (
            <button
              key={id}
              type="button"
              className="btn"
              disabled={!text}
              onClick={() => {
                setText(convertCase(text, id));
                setLast(id);
              }}
              data-testid={`case-apply-${id}`}
            >
              {c.label}
            </button>
          );
        })}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2" data-testid="case-results">
        {results.map((r) => (
          <li
            key={r.id}
            className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-raised/40 p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{r.label}</span>
              <CopyButton value={r.value} label="" />
            </div>
            <p
              className={`min-h-6 whitespace-pre-wrap break-words text-sm ${
                r.value ? 'text-fg' : 'text-muted'
              } ${
                [
                  'camel',
                  'pascal',
                  'snake',
                  'kebab',
                  'constant',
                  'dot',
                  'path',
                  'header',
                ].includes(r.id)
                  ? 'font-mono'
                  : ''
              }`}
              data-testid={`case-${r.id}`}
            >
              {r.value || r.example}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
};

const CasePage = () => (
  <ToolPage
    id="case"
    about={
      <>
        <h2>Which case to use</h2>
        <ul>
          <li>
            <strong>camelCase</strong> — JavaScript/Java variables and JSON
            keys.
          </li>
          <li>
            <strong>PascalCase</strong> — class and type names, C# methods and
            properties.
          </li>
          <li>
            <strong>snake_case</strong> — Python, Ruby, SQL columns;{' '}
            <strong>CONSTANT_CASE</strong> for constants and environment
            variables.
          </li>
          <li>
            <strong>kebab-case</strong> — URLs, CSS classes, file names;{' '}
            <strong>Header-Case</strong> for HTTP headers.
          </li>
        </ul>
      </>
    }
  >
    <CaseTool />
  </ToolPage>
);

export default CasePage;
