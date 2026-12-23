import { ShieldCheckIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { Badge, CodeArea, ErrorNote, ValueRow } from '@/components/ui';
import { relativeTime } from '@/lib/epoch';
import type { JsonObject } from '@/lib/jwt';
import {
  CLAIM_NAMES,
  claimDate,
  decodeJwt,
  jwtStatus,
  TIME_CLAIMS,
} from '@/lib/jwt';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';
import { sizeBucket } from '@/lib/analytics';

/** Builds a demo token that expires in one hour, so the sample looks real. */
function sampleToken() {
  const enc = (o: object) =>
    btoa(JSON.stringify(o))
      .replace(/=+$/, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  const now = Math.floor(Date.now() / 1000);
  return [
    enc({ alg: 'HS256', typ: 'JWT', kid: 'neon-2024' }),
    enc({
      sub: '1234567890',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      roles: ['admin', 'dev'],
      iss: 'https://auth.example.com',
      aud: 'decode-tools',
      iat: now - 300,
      exp: now + 3600,
    }),
    'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
  ].join('.');
}

function JsonPanel({
  title,
  data,
  color,
  border,
}: {
  title: string;
  data: JsonObject;
  color: string;
  border: string;
}) {
  const text = JSON.stringify(data, null, 2);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className={`label ${color}`}>{title}</h2>
        <CopyButton value={text} />
      </div>
      <pre
        className={`field overflow-x-auto whitespace-pre-wrap break-words border-l-4 ${border}`}
      >
        {text}
      </pre>
    </div>
  );
}

function formatClaim(key: string, value: unknown) {
  const date = (TIME_CLAIMS as readonly string[]).includes(key)
    ? claimDate(value)
    : undefined;
  if (date) {
    return (
      <span>
        {String(value)}{' '}
        <span className="text-muted">
          → {date.toUTCString()} ({relativeTime(date)})
        </span>
      </span>
    );
  }
  return typeof value === 'string' ? value : JSON.stringify(value);
}

const JwtTool = () => {
  const [token, setToken] = useState('');
  useHandoff('jwt', setToken);
  const decoded = useMemo(
    () => (token.trim() ? decodeJwt(token) : undefined),
    [token]
  );
  const status = decoded?.ok ? jwtStatus(decoded.value.payload) : undefined;
  const alg = decoded?.ok ? String(decoded.value.header.alg ?? '') : '';

  useToolEvent(
    'jwt-decode',
    decoded
      ? {
          ok: decoded.ok,
          alg: alg || undefined,
          status: status?.kind,
          claims: decoded.ok
            ? Object.keys(decoded.value.payload).length
            : undefined,
          size: sizeBucket(token.length),
        }
      : null
  );

  return (
    <div className="space-y-6">
      <CodeArea
        id="jwt-input"
        label="Encoded token"
        placeholder="Paste a JWT (eyJ…) — a leading “Bearer ” is fine"
        value={token}
        onChange={(e) => setToken(e.target.value)}
        invalid={decoded ? !decoded.ok : false}
        className="min-h-32"
        actions={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setToken(sampleToken())}
            >
              Sample
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setToken('')}
              disabled={!token}
              aria-label="Clear token"
            >
              <TrashIcon className="size-4" aria-hidden="true" />
            </button>
          </>
        }
        footer={
          decoded && !decoded.ok ? <ErrorNote>{decoded.error}</ErrorNote> : null
        }
      />

      {decoded?.ok && (
        <div className="animate-fade-up space-y-6">
          {/* Colour-coded token, matching the panels below */}
          <p className="break-all rounded-xl border border-line bg-raised/50 p-3 font-mono text-xs leading-relaxed">
            <span className="text-neon-pink">{decoded.value.parts[0]}</span>
            <span className="text-muted">.</span>
            <span className="text-neon-cyan">{decoded.value.parts[1]}</span>
            <span className="text-muted">.</span>
            <span className="text-neon-lime">{decoded.value.parts[2]}</span>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {status?.kind === 'valid' && (
              <Badge tone="lime">
                {status.expiresAt
                  ? `Active · expires ${relativeTime(status.expiresAt)}`
                  : 'Active · no expiry (exp) set'}
              </Badge>
            )}
            {status?.kind === 'expired' && (
              <Badge tone="danger">
                Expired {relativeTime(status.expiredAt)}
              </Badge>
            )}
            {status?.kind === 'not-yet-valid' && (
              <Badge tone="yellow">
                Not valid until {relativeTime(status.validFrom)}
              </Badge>
            )}
            {alg && <Badge tone="pink">alg: {alg}</Badge>}
            {alg.toLowerCase() === 'none' && (
              <Badge tone="danger">Unsigned token (alg: none)</Badge>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <JsonPanel
              title="Header"
              data={decoded.value.header}
              color="text-neon-pink"
              border="border-l-neon-pink"
            />
            <JsonPanel
              title="Payload"
              data={decoded.value.payload}
              color="text-neon-cyan"
              border="border-l-neon-cyan"
            />
          </div>

          <div className="rounded-xl border border-line bg-raised/40 p-4">
            <h2 className="label mb-2">Claims</h2>
            {Object.entries(decoded.value.payload).map(([k, v]) => (
              <ValueRow
                key={k}
                label={
                  <span>
                    <span className="font-mono text-neon-cyan">{k}</span>
                    {CLAIM_NAMES[k] && (
                      <span className="ml-2 text-muted">{CLAIM_NAMES[k]}</span>
                    )}
                  </span>
                }
                value={formatClaim(k, v)}
              />
            ))}
          </div>

          <p className="flex items-start gap-2 text-sm text-muted">
            <ShieldCheckIcon
              className="mt-0.5 size-4 shrink-0 text-neon-lime"
              aria-hidden="true"
            />
            <span>
              Signature{' '}
              <span className="font-mono text-neon-lime">
                {decoded.value.signature.slice(0, 12)}…
              </span>{' '}
              is shown but <strong className="text-fg">not verified</strong> —
              decoding only reveals contents. Never trust a token&apos;s claims
              without verifying it server-side.
            </span>
          </p>
        </div>
      )}
    </div>
  );
};

const JwtPage = () => (
  <ToolPage
    id="jwt"
    title="JWT Decoder — decode JSON Web Tokens online"
    description="Free online JWT decoder. See the header, payload and claims of a JSON Web Token with human-readable expiry. Tokens never leave your browser."
    about={
      <>
        <h2>Anatomy of a JWT</h2>
        <p>
          A JSON Web Token (RFC 7519) is three Base64URL strings joined by dots:
          the <span className="text-neon-pink">header</span> (algorithm and
          type), the <span className="text-neon-cyan">payload</span> (claims
          about the user/session) and the{' '}
          <span className="text-neon-lime">signature</span>, which proves the
          token was issued by someone holding the key.
        </p>
        <h2>Common claims</h2>
        <ul>
          <li>
            <code>exp</code> / <code>nbf</code> / <code>iat</code> — expiry,
            not-before and issued-at, as Unix seconds (converted above).
          </li>
          <li>
            <code>iss</code> — who issued the token; <code>aud</code> — who it
            is meant for; <code>sub</code> — the user/subject ID.
          </li>
        </ul>
        <h2>Is it safe to paste tokens here?</h2>
        <p>
          Decoding happens entirely in this page&apos;s JavaScript — the token
          is never sent anywhere. Still, treat production tokens like passwords:
          anyone holding a valid token can use it until it expires.
        </p>
      </>
    }
  >
    <JwtTool />
  </ToolPage>
);

export default JwtPage;
