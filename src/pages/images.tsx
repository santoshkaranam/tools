import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
  DocumentArrowUpIcon,
  ExclamationCircleIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useCallback, useMemo, useRef, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { useToast } from '@/components/Toast';
import { ToolPage } from '@/components/ToolPage';
import { Badge, ErrorNote, Segmented, Toggle } from '@/components/ui';
import { track } from '@/lib/analytics';
import type { ParsedCsv } from '@/lib/csv';
import { findUrlColumn, parseCsv, suggestUrlColumn, urlCount } from '@/lib/csv';
import type { DownloadItem } from '@/lib/imageDownload';
import {
  buildFileName,
  chunk,
  dedupe,
  extractUrls,
  fetchImage,
  formatBytes,
  saveBlob,
  sleep,
} from '@/lib/imageDownload';
import { useHandoff } from '@/lib/useHandoff';
import type { ZipEntry } from '@/lib/zip';
import { createZip } from '@/lib/zip';

type Source = 'list' | 'csv';
type SaveMode = 'files' | 'zip-batch' | 'zip-all';

const SAMPLE_LIST = [
  '/og/jwt.png',
  '/og/json.png',
  '/og/color.png',
  '/og/uuid.png',
  '/icon-512.png',
  '/profile.jpg',
];

const LIST_LIMIT = 1000; // rows rendered in the status list

const STATUS_TONE = {
  queued: 'text-muted',
  downloading: 'text-neon-cyan',
  done: 'text-neon-lime',
  failed: 'text-danger',
} as const;

function itemsFromUrls(
  urls: { url: string; name?: string }[],
  skipDuplicates: boolean
) {
  const list = skipDuplicates ? dedupe(urls, (u) => u.url).unique : urls;
  return list.map<DownloadItem>((u, id) => ({
    id,
    url: u.url,
    name: u.name,
    status: 'queued',
  }));
}

function csvUrls(csv: ParsedCsv, urlCol: number, nameCol: number) {
  return csv.rows
    .map((r) => ({
      url: (r[urlCol] ?? '').trim(),
      name: nameCol >= 0 ? r[nameCol] : undefined,
    }))
    .filter((r) => /^https?:\/\//i.test(r.url));
}

const ImagesTool = () => {
  const [source, setSource] = useState<Source>('list');
  const [listText, setListText] = useState('');
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [csvName, setCsvName] = useState('');
  const [csvError, setCsvError] = useState('');
  const [urlCol, setUrlCol] = useState(-1);
  const [nameCol, setNameCol] = useState(-1);
  const [autoDetected, setAutoDetected] = useState(false);
  const [dragging, setDragging] = useState(false);

  const [batchSize, setBatchSize] = useState(10);
  const [pauseSec, setPauseSec] = useState(1);
  const [mode, setMode] = useState<SaveMode>('files');
  const [numbered, setNumbered] = useState(false);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const [items, setItems] = useState<DownloadItem[]>([]);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [batch, setBatch] = useState({ current: 0, total: 0 });
  const [showFailedOnly, setShowFailedOnly] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const pausedRef = useRef(false);
  const usedNames = useRef(new Map<string, number>());
  const toast = useToast();

  useHandoff('images', (v) => {
    setSource('list');
    setListText(v);
  });

  // What would be downloaded with the current input.
  const pending = useMemo(() => {
    if (source === 'list') {
      const urls = extractUrls(listText).map((url) => ({ url }));
      return { urls, raw: urls.length };
    }
    if (!csv || urlCol < 0) return { urls: [], raw: 0 };
    const urls = csvUrls(csv, urlCol, nameCol);
    return { urls, raw: urls.length };
  }, [source, listText, csv, urlCol, nameCol]);
  const pendingUnique = skipDuplicates
    ? dedupe(pending.urls, (u) => u.url).unique.length
    : pending.urls.length;

  const updateItems = (
    ids: Set<number>,
    patch: (it: DownloadItem) => Partial<DownloadItem>
  ) =>
    setItems((prev) =>
      prev.map((it) => (ids.has(it.id) ? { ...it, ...patch(it) } : it))
    );

  const run = useCallback(
    async (queue: DownloadItem[], totalForNames: number) => {
      if (!queue.length) return;
      const controller = new AbortController();
      abortRef.current = controller;
      const { signal } = controller;
      pausedRef.current = false;
      setPaused(false);
      setRunning(true);
      const batches = chunk(queue, Math.max(1, batchSize));
      setBatch({ current: 0, total: batches.length });
      const zipAll: ZipEntry[] = [];
      let ok = 0;
      let failed = 0;

      for (let b = 0; b < batches.length; b += 1) {
        // Wait while paused (between batches).
        // eslint-disable-next-line no-await-in-loop
        while (pausedRef.current && !signal.aborted) await sleep(200);
        if (signal.aborted) break;
        const group = batches[b]!;
        setBatch({ current: b + 1, total: batches.length });
        updateItems(new Set(group.map((i) => i.id)), () => ({
          status: 'downloading',
          error: undefined,
        }));

        // eslint-disable-next-line no-await-in-loop
        const results = await Promise.all(
          group.map(async (item) => {
            try {
              const img = await fetchImage(item.url, signal);
              const fileName = buildFileName(item, img.type, {
                numbered,
                total: totalForNames,
                used: usedNames.current,
              });
              return { item, img, fileName };
            } catch (e) {
              return { item, error: (e as Error).message };
            }
          })
        );

        const good = results.filter((r) => 'img' in r && r.img) as {
          item: DownloadItem;
          img: { data: Uint8Array; type: string };
          fileName: string;
        }[];
        if (!signal.aborted) {
          if (mode === 'files') {
            for (const g of good) {
              saveBlob(
                new Blob([g.img.data as BlobPart], {
                  type: g.img.type || 'application/octet-stream',
                }),
                g.fileName
              );
              // eslint-disable-next-line no-await-in-loop
              await sleep(150);
            }
          } else if (mode === 'zip-batch' && good.length) {
            saveBlob(
              createZip(
                good.map((g) => ({ name: g.fileName, data: g.img.data }))
              ),
              batches.length === 1
                ? 'images.zip'
                : `images-batch-${String(b + 1).padStart(2, '0')}.zip`
            );
          } else if (mode === 'zip-all') {
            zipAll.push(
              ...good.map((g) => ({ name: g.fileName, data: g.img.data }))
            );
          }
        }

        ok += good.length;
        failed += results.length - good.length;
        setItems((prev) =>
          prev.map((it) => {
            const r = results.find((x) => x.item.id === it.id);
            if (!r) return it;
            if ('img' in r && r.img) {
              return {
                ...it,
                status: 'done',
                fileName: r.fileName,
                bytes: r.img.data.length,
              };
            }
            return {
              ...it,
              status: 'failed',
              error: (r as { error: string }).error,
            };
          })
        );

        if (b < batches.length - 1) {
          // eslint-disable-next-line no-await-in-loop
          await sleep(pauseSec * 1000, signal);
        }
      }

      if (mode === 'zip-all' && zipAll.length && !signal.aborted) {
        saveBlob(createZip(zipAll), 'images.zip');
      }
      if (signal.aborted) {
        setItems((prev) =>
          prev.map((it) =>
            it.status === 'downloading' ? { ...it, status: 'queued' } : it
          )
        );
      }
      setRunning(false);
      abortRef.current = null;
      toast.show(
        signal.aborted
          ? `Stopped — ${ok} downloaded`
          : `Done — ${ok} downloaded${failed ? `, ${failed} failed` : ''}`
      );
      track('images-download', {
        source,
        batchSize,
        mode,
        total: queue.length,
        ok,
        failed,
        cancelled: signal.aborted,
      });
    },
    [batchSize, pauseSec, mode, numbered, source, toast]
  );

  const startWith = (urls: { url: string; name?: string }[]) => {
    const list = itemsFromUrls(urls, skipDuplicates);
    usedNames.current = new Map();
    setItems(list);
    setShowFailedOnly(false);
    run(list, list.length);
  };

  const onCsvText = (text: string, fileName: string) => {
    setCsvError('');
    const parsed = parseCsv(text);
    if (!parsed.rows.length) {
      setCsv(null);
      setCsvError('This file has no data rows.');
      return;
    }
    setCsv(parsed);
    setCsvName(fileName);
    setNameCol(-1);
    const found = findUrlColumn(parsed);
    if (found >= 0 && urlCount(parsed, found) > 0) {
      setUrlCol(found);
      setAutoDetected(true);
      track('images-csv', { detected: true, rows: parsed.rows.length });
      // A column named *url* was found: start right away.
      startWith(csvUrls(parsed, found, -1));
    } else {
      setUrlCol(suggestUrlColumn(parsed));
      setAutoDetected(false);
      track('images-csv', { detected: false, rows: parsed.rows.length });
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setCsvError('File is larger than 50 MB.');
      return;
    }
    setSource('csv');
    onCsvText(await file.text(), file.name);
  };

  const failedItems = items.filter((i) => i.status === 'failed');
  const done = items.filter((i) => i.status === 'done');
  const finished = done.length + failedItems.length;
  const totalBytes = done.reduce((n, i) => n + (i.bytes ?? 0), 0);
  const visible = (showFailedOnly ? failedItems : items).slice(0, LIST_LIMIT);

  return (
    <div className="space-y-8">
      {toast.node}

      {/* 1 — input */}
      <section
        aria-labelledby="img-step1"
        className="space-y-4"
        data-track="off"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="img-step1" className="text-lg font-semibold">
            1. Add image URLs
          </h2>
          <Segmented
            label="Source"
            value={source}
            onChange={setSource}
            options={[
              { value: 'list', label: 'Paste URLs' },
              { value: 'csv', label: 'Upload CSV' },
            ]}
          />
        </div>

        {source === 'list' ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="img-urls" className="label">
                Image URLs — one per line (or separated by commas/spaces)
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setListText(
                      SAMPLE_LIST.map(
                        (p) => `${window.location.origin}${p}`
                      ).join('\n')
                    )
                  }
                >
                  Sample
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setListText('')}
                  disabled={!listText}
                  aria-label="Clear URLs"
                >
                  <TrashIcon className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <textarea
              id="img-urls"
              value={listText}
              onChange={(e) => setListText(e.target.value)}
              spellCheck={false}
              placeholder={
                'https://example.com/photos/cat.jpg\nhttps://example.com/photos/dog.png'
              }
              className="field min-h-40 resize-y"
            />
          </div>
        ) : (
          <div className="space-y-4">
            <label
              htmlFor="img-csv"
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                onFile(e.dataTransfer.files[0]);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
                dragging
                  ? 'border-neon-lime bg-neon-lime/10'
                  : 'border-line hover:border-neon-lime/60'
              }`}
            >
              <DocumentArrowUpIcon
                className="size-8 text-neon-lime"
                aria-hidden="true"
              />
              <span className="font-semibold">
                {csvName
                  ? `Loaded ${csvName}`
                  : 'Drop a CSV here or click to choose'}
              </span>
              <span className="text-sm text-muted">
                CSV, TSV or TXT · a column whose name contains “url” starts
                downloading automatically
              </span>
              <input
                id="img-csv"
                type="file"
                accept=".csv,.tsv,.txt,text/csv,text/plain"
                className="sr-only"
                onChange={(e) => {
                  onFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
                data-testid="csv-input"
              />
            </label>
            {csvError && <ErrorNote>{csvError}</ErrorNote>}

            {csv && (
              <div className="space-y-3 rounded-xl border border-line bg-raised/40 p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>
                    {csv.rows.length} rows · {csv.headers.length} columns ·
                    delimiter{' '}
                    <code className="font-mono text-fg">
                      {csv.delimiter === '\t' ? 'tab' : csv.delimiter}
                    </code>
                  </span>
                  {autoDetected ? (
                    <Badge tone="lime">URL column auto-detected</Badge>
                  ) : (
                    <Badge tone="yellow">
                      No column named “url” — choose one
                    </Badge>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span className="label">Column with image URLs</span>
                    <select
                      value={urlCol}
                      onChange={(e) => {
                        setUrlCol(Number(e.target.value));
                        setAutoDetected(false);
                      }}
                      className="field font-sans"
                      data-testid="url-column"
                    >
                      {csv.headers.map((h, i) => (
                        // eslint-disable-next-line react/no-array-index-key
                        <option key={i} value={i}>
                          {h} ({urlCount(csv, i)} URLs)
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm">
                    <span className="label">
                      File names from column (optional)
                    </span>
                    <select
                      value={nameCol}
                      onChange={(e) => setNameCol(Number(e.target.value))}
                      className="field font-sans"
                      data-testid="name-column"
                    >
                      <option value={-1}>— Use name from URL —</option>
                      {csv.headers.map((h, i) => (
                        // eslint-disable-next-line react/no-array-index-key
                        <option key={i} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-96 text-left text-xs">
                    <thead className="text-muted">
                      <tr>
                        {csv.headers.map((h, i) => (
                          <th
                            // eslint-disable-next-line react/no-array-index-key
                            key={i}
                            className={`whitespace-nowrap px-2 py-1 font-semibold ${
                              i === urlCol ? 'text-neon-lime' : ''
                            }`}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="font-mono">
                      {csv.rows.slice(0, 4).map((r, ri) => (
                        // eslint-disable-next-line react/no-array-index-key
                        <tr key={ri} className="border-t border-line/60">
                          {r.map((c, ci) => (
                            <td
                              // eslint-disable-next-line react/no-array-index-key
                              key={ci}
                              className={`max-w-64 truncate px-2 py-1 ${
                                ci === urlCol ? 'text-neon-lime' : ''
                              }`}
                            >
                              {c}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
        <p className="text-sm text-muted" data-testid="pending-count">
          {pendingUnique} image URL{pendingUnique === 1 ? '' : 's'} ready
          {skipDuplicates && pending.urls.length > pendingUnique
            ? ` (${pending.urls.length - pendingUnique} duplicates skipped)`
            : ''}
        </p>
      </section>

      {/* 2 — options */}
      <section aria-labelledby="img-step2" className="space-y-4">
        <h2 id="img-step2" className="text-lg font-semibold">
          2. Options
        </h2>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="space-y-1">
            <label htmlFor="batch-size" className="label block">
              Batch size
            </label>
            <div className="flex items-center gap-2">
              <input
                id="batch-size"
                type="number"
                min={1}
                max={50}
                value={batchSize}
                disabled={running}
                onChange={(e) =>
                  setBatchSize(
                    Math.max(1, Math.min(50, Number(e.target.value) || 1))
                  )
                }
                className="field w-20 py-1.5"
              />
              {[5, 10, 20, 50].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={running}
                  onClick={() => setBatchSize(n)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    batchSize === n
                      ? 'border-neon-lime text-neon-lime'
                      : 'border-line text-muted hover:text-fg'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="batch-pause" className="label block">
              Pause between batches (s)
            </label>
            <input
              id="batch-pause"
              type="number"
              min={0}
              max={30}
              step={0.5}
              value={pauseSec}
              disabled={running}
              onChange={(e) =>
                setPauseSec(
                  Math.max(0, Math.min(30, Number(e.target.value) || 0))
                )
              }
              className="field w-24 py-1.5"
            />
          </div>
          <div className="space-y-1">
            <span className="label block">Save as</span>
            <Segmented
              label="Save as"
              value={mode}
              onChange={(m) => !running && setMode(m)}
              options={[
                { value: 'files', label: 'Separate files' },
                { value: 'zip-batch', label: 'ZIP per batch' },
                { value: 'zip-all', label: 'One ZIP' },
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Toggle checked={numbered} onChange={setNumbered}>
            Number files (001-…)
          </Toggle>
          <Toggle checked={skipDuplicates} onChange={setSkipDuplicates}>
            Skip duplicate URLs
          </Toggle>
        </div>
        {mode === 'files' && (
          <p className="text-xs text-muted">
            Tip: your browser may ask to “allow multiple downloads” the first
            time — choose Allow, or use ZIP to get a single file.
          </p>
        )}
      </section>

      {/* 3 — download */}
      <section aria-labelledby="img-step3" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="img-step3" className="text-lg font-semibold">
            3. Download
          </h2>
          <div className="flex flex-wrap gap-2">
            {!running && (
              <button
                type="button"
                className="btn-primary"
                disabled={!pendingUnique}
                onClick={() => startWith(pending.urls)}
                data-testid="start"
              >
                <PlayIcon className="size-4" aria-hidden="true" />
                Start download
              </button>
            )}
            {running && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  pausedRef.current = !paused;
                  setPaused(!paused);
                }}
                data-testid="pause"
              >
                {paused ? (
                  <PlayIcon className="size-4" aria-hidden="true" />
                ) : (
                  <PauseIcon className="size-4" aria-hidden="true" />
                )}
                {paused ? 'Resume' : 'Pause'}
              </button>
            )}
            {running && (
              <button
                type="button"
                className="btn hover:border-danger hover:text-danger"
                onClick={() => abortRef.current?.abort()}
                data-testid="cancel"
              >
                <StopIcon className="size-4" aria-hidden="true" />
                Cancel
              </button>
            )}
            {!running && failedItems.length > 0 && (
              <button
                type="button"
                className="btn"
                onClick={() => run(failedItems, items.length)}
                data-testid="retry"
              >
                <ArrowPathIcon className="size-4" aria-hidden="true" />
                Retry {failedItems.length} failed
              </button>
            )}
          </div>
        </div>

        {items.length > 0 && (
          <div className="space-y-3" data-track="off">
            <div
              className="h-2 overflow-hidden rounded-full bg-line/60"
              role="progressbar"
              aria-label="Download progress"
              aria-valuemin={0}
              aria-valuemax={items.length}
              aria-valuenow={finished}
            >
              <div
                className="h-full rounded-full bg-neon-lime transition-all"
                style={{ width: `${(finished / items.length) * 100}%` }}
              />
            </div>
            <div
              className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm"
              data-testid="progress"
            >
              <span>
                <span className="font-mono text-fg">{finished}</span>
                <span className="text-muted"> / {items.length} processed</span>
              </span>
              <span className="text-neon-lime">{done.length} downloaded</span>
              {failedItems.length > 0 && (
                <span className="text-danger">{failedItems.length} failed</span>
              )}
              <span className="text-muted">{formatBytes(totalBytes)}</span>
              {running && (
                <span className="text-muted">
                  Batch {batch.current} of {batch.total}
                  {paused ? ' · paused' : ''}
                </span>
              )}
              <span className="ml-auto flex gap-2">
                {failedItems.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="btn py-1 text-xs"
                      onClick={() => setShowFailedOnly(!showFailedOnly)}
                    >
                      {showFailedOnly ? 'Show all' : 'Show failed'}
                    </button>
                    <CopyButton
                      value={failedItems.map((i) => i.url).join('\n')}
                      label="Copy failed URLs"
                      className="py-1 text-xs"
                    />
                  </>
                )}
              </span>
            </div>

            <ol
              className="max-h-[28rem] overflow-y-auto rounded-xl border border-line bg-raised/40"
              data-testid="image-list"
            >
              {visible.map((it) => (
                <li
                  key={it.id}
                  data-status={it.status}
                  className="flex items-center gap-3 border-b border-line/50 px-3 py-2 last:border-0"
                >
                  <span className="w-10 shrink-0 text-right font-mono text-xs text-muted">
                    {it.id + 1}
                  </span>
                  {/* No remote thumbnail: it would download every image a second time. */}
                  <span
                    aria-hidden="true"
                    className={`inline-flex size-10 shrink-0 items-center justify-center rounded-md border bg-surface font-mono text-[10px] font-bold uppercase ${
                      it.status === 'done'
                        ? 'border-neon-lime/50 text-neon-lime'
                        : 'border-line text-muted'
                    }`}
                  >
                    {(it.fileName ?? it.url)
                      .split(/[?#]/)[0]!
                      .split('.')
                      .pop()
                      ?.slice(0, 4) || 'img'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className="block truncate font-mono text-sm"
                      title={it.url}
                    >
                      {it.fileName ?? it.url}
                    </span>
                    <span
                      className={`block truncate text-xs ${
                        STATUS_TONE[it.status]
                      }`}
                    >
                      {it.status === 'done' && (
                        <CheckCircleIcon
                          className="mr-1 inline size-3.5"
                          aria-hidden="true"
                        />
                      )}
                      {it.status === 'failed' && (
                        <ExclamationCircleIcon
                          className="mr-1 inline size-3.5"
                          aria-hidden="true"
                        />
                      )}
                      {it.status === 'done'
                        ? formatBytes(it.bytes ?? 0)
                        : it.error ?? it.status}
                    </span>
                  </span>
                  <a
                    href={it.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 rounded-lg p-1.5 text-muted hover:text-neon-cyan"
                    aria-label="Open image in a new tab"
                    title="Open"
                  >
                    <ArrowTopRightOnSquareIcon
                      className="size-4"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ol>
            {(showFailedOnly ? failedItems : items).length > LIST_LIMIT && (
              <p className="text-xs text-muted">
                Showing the first {LIST_LIMIT} items.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
};

const ImagesPage = () => (
  <ToolPage
    id="images"
    about={
      <>
        <h2>CSV format</h2>
        <p>
          Any CSV, TSV or semicolon-separated export works. The first row is
          treated as headers unless it already contains links. A column whose
          name contains <code>url</code> — <code>url</code>, <code>Urls</code>,{' '}
          <code>ImageUrl</code>, <code>image_url</code>… — is picked
          automatically and downloading starts right away. Otherwise choose the
          column from the dropdown; the one with the most links is pre-selected.
        </p>
        <pre>
          <code>{`sku,name,ImageUrl
A-100,Red mug,https://cdn.example.com/a100.jpg
A-101,Blue mug,https://cdn.example.com/a101.jpg`}</code>
        </pre>
        <h2>Why some images can’t be downloaded</h2>
        <p>
          For security, browsers only let a web page read an image from another
          site if that server allows it (CORS). Many CDNs do; some don’t. Those
          images are listed as blocked with an <em>Open</em> link so you can
          save them manually.
        </p>
      </>
    }
  >
    <ImagesTool />
  </ToolPage>
);

export default ImagesPage;
