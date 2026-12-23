import { TrashIcon } from '@heroicons/react/24/outline';
import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { Badge, CodeArea } from '@/components/ui';
import { formatDuration, LIMITS, textStats, topWords } from '@/lib/textStats';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';
import { sizeBucket } from '@/lib/analytics';

const SAMPLE = `Decode Tools is a free toolbox for developers. Every tool runs in your browser, so nothing you paste is ever uploaded.

This counter shows characters with and without spaces, words, sentences, paragraphs and lines. It also estimates reading and speaking time — handy for blog posts, talks and video scripts! 🚀`;

const fmt = (n: number) => n.toLocaleString('en');

function BigStat({
  label,
  value,
  testId,
}: {
  label: string;
  value: number;
  testId: string;
}) {
  return (
    <div className="rounded-xl border border-neon-blue/40 bg-neon-blue/5 p-4">
      <p className="label">{label}</p>
      <p
        className="mt-1 font-mono text-4xl font-bold tabular-nums text-neon-blue"
        data-testid={testId}
      >
        {fmt(value)}
      </p>
    </div>
  );
}

function SmallStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-raised/40 px-3 py-2.5">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-mono text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

const CountTool = () => {
  const [text, setText] = useState('');
  const [selection, setSelection] = useState<[number, number]>([0, 0]);
  useHandoff('count', setText);

  const selected =
    selection[1] > selection[0] ? text.slice(selection[0], selection[1]) : '';
  const target = selected || text;
  const stats = useMemo(() => textStats(target), [target]);
  const top = useMemo(() => topWords(text), [text]);

  useToolEvent(
    'count-text',
    text
      ? {
          words: sizeBucket(stats.words),
          chars: sizeBucket(stats.characters),
          selection: !!selected,
        }
      : null,
    2000
  );

  const onSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    setSelection([el.selectionStart, el.selectionEnd]);
  };

  return (
    <div className="space-y-6">
      <CodeArea
        id="count-input"
        label="Your text"
        placeholder="Type or paste text to count characters and words…"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSelection([0, 0]);
        }}
        onSelect={onSelect}
        className="min-h-64 font-sans text-base"
        actions={
          <>
            {selected && <Badge tone="cyan">Counting selection</Badge>}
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
              aria-label="Clear text"
            >
              <TrashIcon className="size-4" aria-hidden="true" />
            </button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <BigStat
          label="Characters"
          value={stats.characters}
          testId="count-chars"
        />
        <BigStat label="Words" value={stats.words} testId="count-words" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <SmallStat
          label="Characters (no spaces)"
          value={fmt(stats.charactersNoSpaces)}
        />
        <SmallStat label="Sentences" value={fmt(stats.sentences)} />
        <SmallStat label="Paragraphs" value={fmt(stats.paragraphs)} />
        <SmallStat label="Lines" value={fmt(stats.lines)} />
        <SmallStat label="Bytes (UTF-8)" value={fmt(stats.bytes)} />
        <SmallStat label="Unique words" value={fmt(stats.uniqueWords)} />
        <SmallStat
          label="Avg. word length"
          value={stats.avgWordLength.toFixed(1)}
        />
        <SmallStat
          label="Reading time"
          value={formatDuration(stats.readingSeconds)}
        />
        <SmallStat
          label="Speaking time"
          value={formatDuration(stats.speakingSeconds)}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-raised/40 p-4">
          <h2 className="label">Length limits</h2>
          <ul className="mt-3 space-y-3">
            {LIMITS.map((l) => {
              const used = stats.characters;
              const over = used > l.max;
              const pct = Math.min(100, (used / l.max) * 100);
              return (
                <li key={l.label}>
                  <div className="flex justify-between text-sm">
                    <span>{l.label}</span>
                    <span
                      className={`font-mono ${
                        over ? 'text-danger' : 'text-muted'
                      }`}
                    >
                      {fmt(used)} / {fmt(l.max)}
                      {over && ` (+${fmt(used - l.max)})`}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line/60">
                    <div
                      className={`h-full rounded-full transition-all ${
                        over ? 'bg-danger' : 'bg-neon-blue'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-xl border border-line bg-raised/40 p-4">
          <h2 className="label">Most used words</h2>
          {top.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {top.map(([word, n]) => (
                <li
                  key={word}
                  className="rounded-full border border-line bg-surface px-3 py-1 text-sm"
                >
                  {word} <span className="font-mono text-neon-blue">×{n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">
              Start typing to see keyword frequency.
            </p>
          )}
          <p className="mt-4 text-xs text-muted">
            Tip: select part of your text to count just the selection.
          </p>
        </div>
      </div>
    </div>
  );
};

const CountPage = () => (
  <ToolPage
    id="count"
    title="Character Counter & Word Counter online"
    description="Free online character and word counter. Count characters with and without spaces, words, sentences, lines and bytes, estimate reading time and check X/Twitter, SMS and SEO limits."
    about={
      <>
        <h2>How characters are counted</h2>
        <p>
          Characters are counted the way people see them: an emoji like 👨‍👩‍👧 or an
          accented letter like <code>é</code> counts as one character, even
          though it is stored as several code units. Byte count shows the UTF-8
          size — what databases and APIs usually limit.
        </p>
        <h2>How words are counted</h2>
        <p>
          Words are detected with the browser&apos;s language-aware segmenter,
          so contractions (<code>don&apos;t</code>) count as one word and
          languages written without spaces, such as Chinese or Japanese, are
          still split into words.
        </p>
        <h2>Reading and speaking time</h2>
        <p>
          Estimates use 238 words per minute for silent reading and 150 words
          per minute for speaking — useful for blog posts, presentations and
          video scripts.
        </p>
      </>
    }
  >
    <CountTool />
  </ToolPage>
);

export default CountPage;
