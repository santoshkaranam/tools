import { ArrowsUpDownIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import {
  Badge,
  CodeArea,
  ErrorNote,
  Segmented,
  Stat,
  Toggle,
} from '@/components/ui';
import { base64Decode, base64Encode } from '@/lib/base64';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';
import { sizeBucket } from '@/lib/analytics';

type Mode = 'encode' | 'decode';

const SAMPLES: Record<Mode, string> = {
  encode: 'Hello, World! 👋 Ünïcödé works too.',
  decode: 'SGVsbG8sIFdvcmxkISDwn5GLIMOcbsOvY8O2ZMOpIHdvcmtzIHRvby4=',
};

const utf8Bytes = (s: string) => new TextEncoder().encode(s).length;

const Base64Tool = () => {
  const [mode, setMode] = useState<Mode>('encode');
  const [input, setInput] = useState('');
  const [urlSafe, setUrlSafe] = useState(false);

  useHandoff('base64', (v) => {
    const d = base64Decode(v);
    setMode(d.ok && !d.value.binary ? 'decode' : 'encode');
    setInput(v);
  });

  const result = useMemo(() => {
    if (!input) return { ok: true as const, text: '', binary: false, bytes: 0 };
    if (mode === 'encode') {
      const r = base64Encode(input, urlSafe);
      return r.ok
        ? {
            ok: true as const,
            text: r.value,
            binary: false,
            bytes: r.value.length,
          }
        : r;
    }
    const r = base64Decode(input);
    return r.ok ? { ok: true as const, ...r.value } : r;
  }, [input, mode, urlSafe]);

  const output = result.ok ? result.text : '';

  useToolEvent(
    `base64-${mode}`,
    input
      ? {
          ok: result.ok,
          size: sizeBucket(input.length),
          urlSafe: mode === 'encode' ? urlSafe : undefined,
          binary: result.ok ? result.binary : undefined,
        }
      : null
  );

  const swap = () => {
    // Hex dumps of binary data cannot be re-encoded meaningfully.
    if (result.ok && result.binary) return;
    setInput(output);
    setMode(mode === 'encode' ? 'decode' : 'encode');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Direction"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'encode', label: 'Encode' },
            { value: 'decode', label: 'Decode' },
          ]}
        />
        {mode === 'encode' ? (
          <Toggle checked={urlSafe} onChange={setUrlSafe}>
            URL-safe (<code className="font-mono text-fg">-_</code>, no padding)
          </Toggle>
        ) : (
          <span className="text-sm text-muted">
            Standard and URL-safe input both accepted
          </span>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <CodeArea
          id="b64-input"
          label={mode === 'encode' ? 'Text' : 'Base64'}
          placeholder={
            mode === 'encode' ? 'Type or paste any text…' : 'Paste Base64 here…'
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
          invalid={!result.ok}
          actions={
            <>
              <button
                type="button"
                className="btn"
                onClick={() => setInput(SAMPLES[mode])}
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
          footer={<Stat label="Size" value={`${utf8Bytes(input)} bytes`} />}
        />
        <CodeArea
          id="b64-output"
          label={mode === 'encode' ? 'Base64' : 'Decoded text'}
          readOnly
          placeholder="Result appears here as you type"
          value={output}
          actions={
            <>
              {result.ok && result.binary && (
                <Badge tone="yellow">Binary · hex view</Badge>
              )}
              <button
                type="button"
                className="btn"
                onClick={swap}
                disabled={!output || (result.ok && result.binary)}
                title="Use the result as input and flip direction"
              >
                <ArrowsUpDownIcon className="size-4" aria-hidden="true" />
                Swap
              </button>
              <CopyButton value={output} />
            </>
          }
          footer={
            result.ok ? (
              <Stat label="Size" value={`${result.bytes} bytes`} />
            ) : (
              <ErrorNote>{result.error}</ErrorNote>
            )
          }
        />
      </div>
      {result.ok && result.binary && (
        <p className="text-sm text-muted">
          The decoded bytes are not text (UTF-8), so they are shown as hex —
          likely an image, archive or encrypted data.
        </p>
      )}
    </div>
  );
};

const Base64Page = () => (
  <ToolPage
    id="base64"
    title="Base64 Encode / Decode online — UTF-8 safe"
    description="Free online Base64 encoder and decoder with full Unicode (UTF-8) support, URL-safe Base64 and binary detection. Runs entirely in your browser."
    about={
      <>
        <h2>What is Base64?</h2>
        <p>
          Base64 represents arbitrary bytes using 64 printable characters (
          <code>A–Z a–z 0–9 + /</code>). It is used to embed binary data in text
          formats: email attachments, data URLs, JSON payloads, HTTP Basic auth
          headers and JWTs. Every 3 bytes become 4 characters, so the output is
          about 33% larger.
        </p>
        <h2>Unicode text</h2>
        <p>
          The browser&apos;s built-in <code>btoa()</code> throws on any
          character outside Latin-1 (e.g. emoji). This tool first converts text
          to UTF-8 bytes, which is what other languages and servers expect.
        </p>
        <pre>
          <code>{`// UTF-8 safe in JavaScript
const bytes = new TextEncoder().encode('héllo ✓');
const b64 = btoa(String.fromCharCode(...bytes)); // "aMOpbGxvIOKckw=="`}</code>
        </pre>
        <h2>URL-safe Base64</h2>
        <p>
          The URL-safe variant (RFC 4648 §5) swaps <code>+</code> for{' '}
          <code>-</code> and <code>/</code> for <code>_</code>, and usually
          drops the <code>=</code> padding. JWTs use it. The decoder accepts
          both forms automatically.
        </p>
      </>
    }
  >
    <Base64Tool />
  </ToolPage>
);

export default Base64Page;
