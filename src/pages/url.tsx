import { ArrowsUpDownIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import {
  CodeArea,
  ErrorNote,
  Segmented,
  Stat,
  Toggle,
  ValueRow,
} from '@/components/ui';
import { parseUrl, urlDecode, urlEncode } from '@/lib/url';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';
import { sizeBucket } from '@/lib/analytics';

type Mode = 'decode' | 'encode';

const SAMPLES: Record<Mode, string> = {
  decode:
    'https://example.com/search?q=neon%20lights%20%26%20caf%C3%A9&lang=en-US&redirect=https%3A%2F%2Fapp.example.com%2Fhome%3Ftab%3D2',
  encode: 'name=Zoë & friends / 50% off?',
};

const UrlTool = () => {
  const [mode, setMode] = useState<Mode>('decode');
  const [input, setInput] = useState('');
  const [plusAsSpace, setPlusAsSpace] = useState(false);
  const [fullUrl, setFullUrl] = useState(false);

  useHandoff('url', (v) => {
    setMode(/%[0-9A-Fa-f]{2}|\+/.test(v) ? 'decode' : 'encode');
    setInput(v);
  });

  const result = useMemo(() => {
    if (!input) return { ok: true as const, value: '' };
    return mode === 'decode'
      ? urlDecode(input, plusAsSpace)
      : urlEncode(input, fullUrl ? 'full' : 'component');
  }, [input, mode, plusAsSpace, fullUrl]);

  const output = result.ok ? result.value : '';
  // Parse the still-encoded URL so escaped & = inside values don't split
  // params; fall back to the output when the whole URL was encoded
  // (https%3A%2F%2F…).
  const parts = useMemo(
    () => parseUrl(input) ?? (mode === 'decode' ? parseUrl(output) : undefined),
    [mode, input, output]
  );

  useToolEvent(
    `url-${mode}`,
    input
      ? {
          ok: result.ok,
          size: sizeBucket(input.length),
          plusAsSpace: mode === 'decode' ? plusAsSpace : undefined,
          wholeUrl: mode === 'encode' ? fullUrl : undefined,
          isUrl: !!parts,
          params: parts?.params.length,
        }
      : null
  );

  const swap = () => {
    setInput(output);
    setMode(mode === 'decode' ? 'encode' : 'decode');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Direction"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'decode', label: 'Decode' },
            { value: 'encode', label: 'Encode' },
          ]}
        />
        {mode === 'decode' ? (
          <Toggle checked={plusAsSpace} onChange={setPlusAsSpace}>
            Treat <code className="font-mono text-fg">+</code> as space (form
            data)
          </Toggle>
        ) : (
          <Toggle checked={fullUrl} onChange={setFullUrl}>
            Whole URL (keep{' '}
            <code className="font-mono text-fg">: / ? &amp; =</code>)
          </Toggle>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <CodeArea
          id="url-input"
          label={mode === 'decode' ? 'Encoded text' : 'Plain text'}
          placeholder={
            mode === 'decode'
              ? 'Paste a URL or text with %20-style escapes…'
              : 'Type or paste text to encode…'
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
          footer={<Stat label="Characters" value={input.length} />}
        />
        <CodeArea
          id="url-output"
          label={mode === 'decode' ? 'Decoded' : 'Encoded'}
          readOnly
          placeholder="Result appears here as you type"
          value={output}
          actions={
            <>
              <button
                type="button"
                className="btn"
                onClick={swap}
                disabled={!output}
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
              <Stat label="Characters" value={output.length} />
            ) : (
              <ErrorNote>{result.error}</ErrorNote>
            )
          }
        />
      </div>

      {parts && (
        <div className="animate-fade-up rounded-xl border border-line bg-raised/40 p-4">
          <h2 className="label mb-2">URL breakdown</h2>
          <ValueRow label="Protocol" value={parts.protocol} />
          <ValueRow label="Host" value={parts.host} />
          <ValueRow label="Path" value={parts.pathname || '/'} />
          {parts.hash && <ValueRow label="Fragment" value={parts.hash} />}
          {parts.params.length > 0 && (
            <>
              <h3 className="label mb-1 mt-4">
                Query parameters ({parts.params.length})
              </h3>
              {parts.params.map(([k, v], i) => (
                <ValueRow
                  // eslint-disable-next-line react/no-array-index-key
                  key={`${k}-${i}`}
                  label={<span className="font-mono text-neon-cyan">{k}</span>}
                  value={v || <span className="text-muted">(empty)</span>}
                  action={<CopyButton value={v} label="" />}
                />
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};

const UrlPage = () => (
  <ToolPage
    id="url"
    title="URL Encode / Decode online — percent-encoding tool"
    description="Free online URL decoder and encoder. Decode %20-style escapes, inspect every query parameter, or encode text for use in links. Runs in your browser."
    about={
      <>
        <h2>What is URL encoding?</h2>
        <p>
          URLs may only contain a limited set of ASCII characters. Everything
          else — spaces, accents, emoji, and characters with special meaning
          such as <code>&amp;</code> or <code>?</code> — is written as{' '}
          <code>%</code> followed by two hex digits for each UTF-8 byte. A space
          becomes <code>%20</code>, <code>é</code> becomes <code>%C3%A9</code>.
        </p>
        <h2>Component vs. whole URL</h2>
        <ul>
          <li>
            <strong>Default</strong> uses <code>encodeURIComponent</code>: safe
            for a single query value or path segment — it also escapes{' '}
            <code>/ ? &amp; =</code>.
          </li>
          <li>
            <strong>Whole URL</strong> uses <code>encodeURI</code>: keeps the
            structure of a full link intact and only escapes unsafe characters.
          </li>
        </ul>
        <h2>Why is there a “+ as space” option?</h2>
        <p>
          HTML forms submit spaces as <code>+</code> (
          <code>application/x-www-form-urlencoded</code>). Turn the option on
          when decoding form bodies or query strings produced by forms.
        </p>
        <pre>
          <code>{`encodeURIComponent('a b&c')  // "a%20b%26c"
decodeURIComponent('caf%C3%A9') // "café"`}</code>
        </pre>
      </>
    }
  >
    <UrlTool />
  </ToolPage>
);

export default UrlPage;
