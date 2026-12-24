import { TrashIcon } from '@heroicons/react/24/outline';
import { useEffect, useRef, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { CodeArea, Segmented, Stat, Toggle } from '@/components/ui';
import { sizeBucket } from '@/lib/analytics';
import {
  cleanHtml,
  plainTextToHtml,
  prettyHtml,
  stripDangerous,
} from '@/lib/htmlClean';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

type Mode = 'rich' | 'markdown' | 'plain';

const INPUT_LABEL: Record<Mode, string> = {
  rich: 'Paste formatted text here',
  markdown: 'Markdown',
  plain: 'Plain text',
};

const RICH_SAMPLE = `<h2 style="font-family:Calibri;color:#1F3864">Quarterly <span style="font-weight:700">update</span></h2>
<p class="MsoNormal" style="margin:0;font-size:11pt">We shipped <span style="font-style:italic">three</span> new tools and fixed <b>12 bugs</b>.<o:p></o:p></p>
<p class="MsoListParagraph" style="mso-list:l0 level1 lfo1">· Faster JSON formatter</p>
<p class="MsoListParagraph" style="mso-list:l0 level1 lfo1">· New <a href="https://tools-8jae3n.amplify.app/qr/">QR code generator</a></p>
<p class="MsoNormal">&nbsp;</p>
<p>Thanks for reading! <span style="color:red" onclick="alert(1)">Unsafe handlers are removed.</span></p>`;

const MD_SAMPLE = `# Release notes

We shipped **three** new tools and fixed _12 bugs_.

- Faster JSON formatter
- New [QR code generator](https://tools-8jae3n.amplify.app/qr/)

| Tool | Status |
| ---- | ------ |
| Regex | ✅ |

\`\`\`js
console.log('hello');
\`\`\``;

const PLAIN_SAMPLE = `Dear team,

Thanks for the release. Line one
and line two stay in one paragraph.

Cheers, Ada <ada@example.com>`;

const HtmlTool = () => {
  const [mode, setMode] = useState<Mode>('rich');
  const [rich, setRich] = useState('');
  const [md, setMd] = useState('');
  const [plain, setPlain] = useState('');
  const [keepLinks, setKeepLinks] = useState(true);
  const [keepImages, setKeepImages] = useState(true);
  const [removeEmpty, setRemoveEmpty] = useState(true);
  const [pretty, setPretty] = useState(true);
  const [html, setHtml] = useState('');
  const [view, setView] = useState<'code' | 'preview'>('code');
  const editorRef = useRef<HTMLDivElement>(null);
  useHandoff('html', (v) => {
    setMode('markdown');
    setMd(v);
  });

  useEffect(() => {
    let stale = false;
    const opts = { keepLinks, keepImages, removeEmpty };
    (async () => {
      let out = '';
      if (mode === 'rich') out = rich ? cleanHtml(rich, opts) : '';
      else if (mode === 'plain') out = plainTextToHtml(plain);
      else if (md.trim()) {
        const { marked } = await import('marked');
        // marked output is sanitised by the same allow-list.
        out = cleanHtml(
          await marked.parse(md, { gfm: true, breaks: false }),
          opts
        );
      }
      if (!stale) setHtml(pretty && out ? prettyHtml(out) : out);
    })();
    return () => {
      stale = true;
    };
  }, [mode, rich, md, plain, keepLinks, keepImages, removeEmpty, pretty]);

  const SOURCES: Record<Mode, string> = { rich, markdown: md, plain };
  const source = SOURCES[mode];
  useToolEvent(
    'html-convert',
    source
      ? { mode, size: sizeBucket(source.length), keepLinks, keepImages }
      : null,
    2000
  );

  const loadSample = () => {
    if (mode === 'rich') {
      if (editorRef.current) editorRef.current.innerHTML = RICH_SAMPLE;
      setRich(RICH_SAMPLE);
    } else if (mode === 'markdown') setMd(MD_SAMPLE);
    else setPlain(PLAIN_SAMPLE);
  };
  const clear = () => {
    if (mode === 'rich') {
      if (editorRef.current) editorRef.current.innerHTML = '';
      setRich('');
    } else if (mode === 'markdown') setMd('');
    else setPlain('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Input type"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'rich', label: 'Rich text (Word, Docs)' },
            { value: 'markdown', label: 'Markdown' },
            { value: 'plain', label: 'Plain text' },
          ]}
        />
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <Toggle checked={keepLinks} onChange={setKeepLinks}>
            Links
          </Toggle>
          <Toggle checked={keepImages} onChange={setKeepImages}>
            Images
          </Toggle>
          <Toggle checked={removeEmpty} onChange={setRemoveEmpty}>
            Drop empty paragraphs
          </Toggle>
          <Toggle checked={pretty} onChange={setPretty}>
            Pretty print
          </Toggle>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2" data-track="off">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex min-h-9 items-center justify-between gap-2">
            <span className="label" id="html-input-label">
              {INPUT_LABEL[mode]}
            </span>
            <div className="flex gap-2">
              <button type="button" className="btn" onClick={loadSample}>
                Sample
              </button>
              <button
                type="button"
                className="btn"
                onClick={clear}
                disabled={!source}
                aria-label="Clear input"
              >
                <TrashIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          {mode === 'rich' ? (
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-labelledby="html-input-label"
              tabIndex={0}
              onInput={(e) => setRich(e.currentTarget.innerHTML)}
              onPaste={(e) => {
                // Insert a defused copy of the clipboard HTML so nothing in it
                // can run inside the editor (handlers, javascript: links…).
                const pasted = e.clipboardData.getData('text/html');
                if (!pasted) return;
                e.preventDefault();
                document.execCommand(
                  'insertHTML',
                  false,
                  stripDangerous(pasted)
                );
                setRich(e.currentTarget.innerHTML);
              }}
              data-placeholder="Copy from Word, Google Docs or a web page and paste here…"
              data-testid="html-rich"
              className="field prose-tool min-h-80 overflow-auto font-sans text-fg empty:before:text-muted/70 empty:before:content-[attr(data-placeholder)]"
            />
          ) : (
            <textarea
              aria-labelledby="html-input-label"
              value={mode === 'markdown' ? md : plain}
              onChange={(e) =>
                mode === 'markdown'
                  ? setMd(e.target.value)
                  : setPlain(e.target.value)
              }
              spellCheck={false}
              className="field min-h-80 resize-y"
              placeholder={
                mode === 'markdown'
                  ? '# Heading\n\n**bold**, _italic_, [link](https://…)'
                  : 'Paste plain text…'
              }
              data-testid="html-text"
            />
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex min-h-9 items-center justify-between gap-2">
            <Segmented
              label="Output view"
              value={view}
              onChange={setView}
              options={[
                { value: 'code', label: 'HTML' },
                { value: 'preview', label: 'Preview' },
              ]}
            />
            <CopyButton value={html} label="Copy HTML" />
          </div>
          {view === 'code' ? (
            <CodeArea
              id="html-output"
              label="Clean HTML"
              readOnly
              value={html}
              className="min-h-80"
              placeholder="Clean HTML appears here"
            />
          ) : (
            <div
              className="field prose-tool min-h-80 overflow-auto font-sans text-fg"
              data-testid="html-preview"
              // Safe: `html` only contains allow-listed tags/attributes.
              // eslint-disable-next-line react/no-danger
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )}
          <Stat
            label="Size"
            value={`${new TextEncoder().encode(html).length} bytes`}
          />
        </div>
      </div>
    </div>
  );
};

const HtmlPage = () => (
  <ToolPage
    id="html"
    about={
      <>
        <h2>What gets cleaned</h2>
        <ul>
          <li>Inline styles, fonts, colors, classes and ids are removed.</li>
          <li>
            Bold, italic and underline set via styles (Google Docs, Word) become{' '}
            <code>&lt;strong&gt;</code>, <code>&lt;em&gt;</code> and{' '}
            <code>&lt;u&gt;</code>.
          </li>
          <li>
            Word bullet paragraphs become real <code>&lt;ul&gt;</code> lists;
            Office tags are dropped.
          </li>
          <li>
            Scripts, iframes, forms, event handlers and <code>javascript:</code>{' '}
            links are removed, so the output is safe to publish.
          </li>
        </ul>
        <p>
          Kept: headings, paragraphs, line breaks, lists, links, images, tables,
          quotes, code and preformatted text.
        </p>
      </>
    }
  >
    <HtmlTool />
  </ToolPage>
);

export default HtmlPage;
