import { useEffect, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import type { DeviceReport, Info } from '@/lib/device';
import { collect, collectExtras, reportJson, reportText } from '@/lib/device';
import { useToolEvent } from '@/lib/useToolEvent';

const DeviceTool = () => {
  const [report, setReport] = useState<DeviceReport | null>(null);
  const [extras, setExtras] = useState<Info[]>([]);

  useEffect(() => {
    setReport(collect());
    collectExtras().then(setExtras);
    // Keep display values (viewport, orientation…) live.
    let raf = 0;
    const refresh = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setReport(collect()));
    };
    window.addEventListener('resize', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      window.removeEventListener('resize', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, []);

  useToolEvent(
    'device-view',
    report
      ? { device: report.summary.device, engine: report.summary.engine }
      : null,
    2000
  );

  if (!report) {
    return <p className="text-muted">Reading your device information…</p>;
  }
  const s = report.summary;
  const osHint = extras.find((e) => e.label === 'OS (Client Hints)')?.value;

  return (
    <div className="space-y-6" data-track="off">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neon-cyan/40 bg-neon-cyan/5 p-5">
        <div>
          <p className="label">You are using</p>
          <p className="mt-1 text-2xl font-bold" data-testid="device-summary">
            <span className="text-neon-cyan">
              {s.browser} {s.version.split('.')[0]}
            </span>{' '}
            on <span className="text-neon-pink">{osHint ?? s.os}</span>
          </p>
          <p className="mt-1 text-sm text-muted">
            {s.device} · {s.engine} engine · viewport{' '}
            <span className="font-mono text-fg" data-testid="device-viewport">
              {typeof window !== 'undefined'
                ? `${window.innerWidth} × ${window.innerHeight}`
                : ''}
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <CopyButton value={reportText(report, extras)} label="Copy as text" />
          <CopyButton value={reportJson(report, extras)} label="Copy JSON" />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {report.sections.map((sec) => (
          <section
            key={sec.id}
            aria-labelledby={`dev-${sec.id}`}
            className="rounded-xl border border-line bg-raised/40 p-4"
          >
            <h2 id={`dev-${sec.id}`} className="label mb-2">
              {sec.title}
            </h2>
            <dl
              className="divide-y divide-line/60 text-sm"
              data-testid={`device-${sec.id}`}
            >
              {[...sec.items, ...(sec.id === 'os' ? extras : [])].map((i) => (
                <div
                  key={i.label}
                  className="grid grid-cols-[10rem_1fr] gap-3 py-1.5"
                >
                  <dt className="text-muted">{i.label}</dt>
                  <dd className="min-w-0 break-words font-mono text-xs leading-5 text-fg">
                    {i.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
};

const DevicePage = () => (
  <ToolPage
    id="device"
    about={
      <>
        <h2>Why this is useful</h2>
        <p>
          Support teams and bug trackers often ask for your browser, OS and
          screen size. Copy the report above and paste it into the ticket — it
          contains exactly what a developer needs to reproduce a problem.
        </p>
        <h2>Privacy</h2>
        <p>
          All values are read by JavaScript in your browser and never sent
          anywhere. Websites can read the same information, which is why
          privacy-focused browsers reduce or blur some of it (for example memory
          and the GPU name).
        </p>
      </>
    }
  >
    <DeviceTool />
  </ToolPage>
);

export default DevicePage;
