import {
  ArrowDownTrayIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { ErrorNote, Segmented, Toggle } from '@/components/ui';
import { track } from '@/lib/analytics';
import { contrastRatio, hexToRgb, luminance } from '@/lib/color';
import { saveBlob } from '@/lib/imageDownload';
import type { Ecl } from '@/lib/qr';
import {
  emailPayload,
  makeQr,
  phonePayload,
  smsPayload,
  toPngBlob,
  toSvg,
  vcardPayload,
  wifiPayload,
} from '@/lib/qr';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

type Kind = 'text' | 'wifi' | 'email' | 'phone' | 'sms' | 'vcard';

const HEX = /^#[0-9a-fA-F]{6}$/;
const safeColor = (c: string, fallback: string) => (HEX.test(c) ? c : fallback);

function Field({
  id,
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label htmlFor={id} className="block space-y-1">
      <span className="label">{label}</span>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="field font-sans"
        autoComplete="off"
      />
    </label>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="label w-24">{label}</span>
      <input
        type="color"
        value={safeColor(value, '#000000')}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent"
        aria-label={`${label} picker`}
      />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} hex`}
        className={`field w-28 py-1 ${HEX.test(value) ? '' : 'border-danger'}`}
      />
    </label>
  );
}

const QrTool = () => {
  const [kind, setKind] = useState<Kind>('text');
  const [text, setText] = useState('https://tools-8jae3n.amplify.app/qr/');
  const [wifi, setWifi] = useState({
    ssid: '',
    password: '',
    security: 'WPA' as 'WPA' | 'WEP' | 'nopass',
    hidden: false,
  });
  const [email, setEmail] = useState({ to: '', subject: '', body: '' });
  const [phone, setPhone] = useState('');
  const [sms, setSms] = useState({ phone: '', message: '' });
  const [card, setCard] = useState({
    first: '',
    last: '',
    org: '',
    title: '',
    phone: '',
    email: '',
    url: '',
  });
  const [ecl, setEcl] = useState<Ecl>('M');
  const [fg, setFg] = useState('#000000');
  const [bg, setBg] = useState('#ffffff');
  const [transparent, setTransparent] = useState(false);
  const [margin, setMargin] = useState(4);
  const [pngSize, setPngSize] = useState(1024);
  useHandoff('qr', (v) => {
    setKind('text');
    setText(v);
  });

  const payload = useMemo(() => {
    switch (kind) {
      case 'wifi':
        return wifi.ssid ? wifiPayload(wifi) : '';
      case 'email':
        return email.to ? emailPayload(email) : '';
      case 'phone':
        return phone.trim() ? phonePayload(phone) : '';
      case 'sms':
        return sms.phone.trim() ? smsPayload(sms) : '';
      case 'vcard':
        return card.first || card.last ? vcardPayload(card) : '';
      default:
        return text;
    }
  }, [kind, text, wifi, email, phone, sms, card]);

  const qr = useMemo(
    () => (payload ? makeQr(payload, ecl) : undefined),
    [payload, ecl]
  );
  const colors = {
    fg: safeColor(fg, '#000000'),
    bg: safeColor(bg, '#ffffff'),
    margin,
    transparent,
  };
  const contrast = contrastRatio(hexToRgb(colors.fg), hexToRgb(colors.bg));
  const inverted =
    luminance(hexToRgb(colors.fg)) > luminance(hexToRgb(colors.bg));

  useToolEvent(
    'qr-generate',
    qr
      ? { ok: qr.ok, kind, ecl, version: qr.ok ? qr.value.version : undefined }
      : null,
    1500
  );

  // Preview as real SVG elements (no innerHTML).
  const pathD = useMemo(() => {
    if (!qr?.ok) return '';
    let d = '';
    qr.value.modules.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        if (row[x]) {
          const start = x;
          while (x < row.length && row[x]) x += 1;
          d += `M${start + margin} ${y + margin}h${x - start}v1h-${x - start}z`;
        } else {
          x += 1;
        }
      }
    });
    return d;
  }, [qr, margin]);
  const dim = qr?.ok ? qr.value.size + margin * 2 : 1;

  const download = async (type: 'svg' | 'png') => {
    if (!qr?.ok) return;
    const blob =
      type === 'svg'
        ? new Blob([toSvg(qr.value, colors, 1024)], { type: 'image/svg+xml' })
        : await toPngBlob(qr.value, colors, pngSize);
    saveBlob(blob, `qr-code.${type}`);
    track('qr-download', {
      type,
      kind,
      size: type === 'png' ? pngSize : undefined,
    });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-5" data-track="off">
        <div className="max-w-full overflow-x-auto">
          <Segmented
            label="QR content type"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'text', label: 'Text / URL' },
              { value: 'wifi', label: 'Wi-Fi' },
              { value: 'email', label: 'Email' },
              { value: 'phone', label: 'Phone' },
              { value: 'sms', label: 'SMS' },
              { value: 'vcard', label: 'Contact' },
            ]}
          />
        </div>

        {kind === 'text' && (
          <label htmlFor="qr-text" className="block space-y-1">
            <span className="label">Text or link</span>
            <textarea
              id="qr-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              className="field resize-y font-sans"
              placeholder="https://example.com or any text"
            />
          </label>
        )}
        {kind === 'wifi' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              id="qr-ssid"
              label="Network name (SSID)"
              value={wifi.ssid}
              onChange={(v) => setWifi({ ...wifi, ssid: v })}
            />
            <Field
              id="qr-pass"
              label="Password"
              value={wifi.password}
              onChange={(v) => setWifi({ ...wifi, password: v })}
            />
            <label className="block space-y-1">
              <span className="label">Security</span>
              <select
                value={wifi.security}
                onChange={(e) =>
                  setWifi({ ...wifi, security: e.target.value as 'WPA' })
                }
                className="field font-sans"
              >
                <option value="WPA">WPA / WPA2 / WPA3</option>
                <option value="WEP">WEP</option>
                <option value="nopass">None (open)</option>
              </select>
            </label>
            <div className="flex items-end pb-2">
              <Toggle
                checked={wifi.hidden}
                onChange={(h) => setWifi({ ...wifi, hidden: h })}
              >
                Hidden network
              </Toggle>
            </div>
          </div>
        )}
        {kind === 'email' && (
          <div className="grid gap-3">
            <Field
              id="qr-to"
              label="To"
              type="email"
              value={email.to}
              onChange={(v) => setEmail({ ...email, to: v })}
            />
            <Field
              id="qr-subject"
              label="Subject"
              value={email.subject}
              onChange={(v) => setEmail({ ...email, subject: v })}
            />
            <Field
              id="qr-body"
              label="Message"
              value={email.body}
              onChange={(v) => setEmail({ ...email, body: v })}
            />
          </div>
        )}
        {kind === 'phone' && (
          <Field
            id="qr-phone"
            label="Phone number"
            type="tel"
            value={phone}
            onChange={setPhone}
            placeholder="+1 415 555 2671"
          />
        )}
        {kind === 'sms' && (
          <div className="grid gap-3">
            <Field
              id="qr-sms-phone"
              label="Phone number"
              type="tel"
              value={sms.phone}
              onChange={(v) => setSms({ ...sms, phone: v })}
            />
            <Field
              id="qr-sms-msg"
              label="Message"
              value={sms.message}
              onChange={(v) => setSms({ ...sms, message: v })}
            />
          </div>
        )}
        {kind === 'vcard' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              id="qr-first"
              label="First name"
              value={card.first}
              onChange={(v) => setCard({ ...card, first: v })}
            />
            <Field
              id="qr-last"
              label="Last name"
              value={card.last}
              onChange={(v) => setCard({ ...card, last: v })}
            />
            <Field
              id="qr-org"
              label="Company"
              value={card.org}
              onChange={(v) => setCard({ ...card, org: v })}
            />
            <Field
              id="qr-title"
              label="Job title"
              value={card.title}
              onChange={(v) => setCard({ ...card, title: v })}
            />
            <Field
              id="qr-cphone"
              label="Phone"
              type="tel"
              value={card.phone}
              onChange={(v) => setCard({ ...card, phone: v })}
            />
            <Field
              id="qr-cemail"
              label="Email"
              type="email"
              value={card.email}
              onChange={(v) => setCard({ ...card, email: v })}
            />
            <Field
              id="qr-url"
              label="Website"
              value={card.url}
              onChange={(v) => setCard({ ...card, url: v })}
            />
          </div>
        )}

        <div className="space-y-3 rounded-xl border border-line bg-raised/40 p-4">
          <h2 className="label">Style</h2>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <ColorField label="Foreground" value={fg} onChange={setFg} />
            <ColorField label="Background" value={bg} onChange={setBg} />
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <label className="flex items-center gap-2 text-sm">
              <span className="label">Error correction</span>
              <select
                value={ecl}
                onChange={(e) => setEcl(e.target.value as Ecl)}
                className="field w-auto py-1 font-sans"
                data-testid="qr-ecl"
              >
                <option value="L">L — 7%</option>
                <option value="M">M — 15%</option>
                <option value="Q">Q — 25%</option>
                <option value="H">H — 30%</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <span className="label">Margin</span>
              <input
                type="number"
                min={0}
                max={10}
                value={margin}
                onChange={(e) =>
                  setMargin(
                    Math.max(0, Math.min(10, Number(e.target.value) || 0))
                  )
                }
                className="field w-16 py-1"
              />
            </label>
            <Toggle checked={transparent} onChange={setTransparent}>
              Transparent background
            </Toggle>
          </div>
          {(contrast < 3 || inverted) && !transparent && (
            <p className="flex items-start gap-1.5 text-xs text-neon-yellow">
              <ExclamationTriangleIcon
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              {contrast < 3
                ? `Low contrast (${contrast.toFixed(
                    1
                  )}:1) — many phones won't scan it. Use a dark code on a light background.`
                : 'Light code on a dark background — some scanners can’t read inverted QR codes.'}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div
          className="mx-auto flex aspect-square w-full max-w-[22rem] items-center justify-center rounded-2xl border border-line p-3"
          style={{
            background: transparent
              ? 'repeating-conic-gradient(#8884 0 25%, transparent 0 50%) 50% / 16px 16px'
              : colors.bg,
          }}
        >
          {qr?.ok ? (
            <svg
              viewBox={`0 0 ${dim} ${dim}`}
              className="size-full"
              shapeRendering="crispEdges"
              role="img"
              aria-label="QR code preview"
              data-testid="qr-preview"
            >
              {!transparent && (
                <rect width={dim} height={dim} fill={colors.bg} />
              )}
              <path d={pathD} fill={colors.fg} />
            </svg>
          ) : (
            <p className="px-6 text-center text-sm text-muted">
              {qr ? '' : 'Enter content to generate a QR code'}
            </p>
          )}
        </div>
        {qr && !qr.ok && <ErrorNote>{qr.error}</ErrorNote>}
        {qr?.ok && (
          <>
            <p className="text-center text-xs text-muted" data-testid="qr-info">
              Version {qr.value.version} · {qr.value.size}×{qr.value.size}{' '}
              modules · {new TextEncoder().encode(payload).length} bytes · level{' '}
              {ecl}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="btn-primary"
                onClick={() => download('svg')}
                data-testid="qr-svg"
              >
                <ArrowDownTrayIcon className="size-4" aria-hidden="true" /> SVG
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => download('png')}
                data-testid="qr-png"
              >
                <ArrowDownTrayIcon className="size-4" aria-hidden="true" /> PNG
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm text-muted">
                PNG size
                <select
                  value={pngSize}
                  onChange={(e) => setPngSize(Number(e.target.value))}
                  className="field w-auto py-1 font-sans"
                >
                  {[256, 512, 1024, 2048].map((s) => (
                    <option key={s} value={s}>
                      {s} px
                    </option>
                  ))}
                </select>
              </label>
              <CopyButton value={toSvg(qr.value, colors)} label="Copy SVG" />
            </div>
            {kind !== 'text' && (
              <details className="text-xs text-muted">
                <summary className="cursor-pointer">Encoded data</summary>
                <pre
                  className="field mt-1 whitespace-pre-wrap break-all text-xs"
                  data-testid="qr-payload"
                >
                  {payload}
                </pre>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const QrPage = () => (
  <ToolPage
    id="qr"
    about={
      <>
        <h2>Static QR codes — free forever</h2>
        <p>
          The QR codes made here are <strong>static</strong>: your text or link
          is stored inside the code itself. There is no redirect service, no
          tracking and no expiry date — the code keeps working as long as the
          link it contains does.
        </p>
        <h2>Tips for reliable scanning</h2>
        <ul>
          <li>Keep a dark code on a light background with strong contrast.</li>
          <li>Keep the quiet zone (margin) at 4 modules for printed codes.</li>
          <li>
            Print at least 2 × 2 cm; use SVG so it stays sharp at any size.
          </li>
          <li>Shorter content makes a less dense, easier-to-scan code.</li>
        </ul>
      </>
    }
  >
    <QrTool />
  </ToolPage>
);

export default QrPage;
