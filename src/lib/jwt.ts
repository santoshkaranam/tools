import { base64ToBytes } from './base64';
import type { Result } from './result';
import { fail, ok } from './result';

export type JsonObject = Record<string, unknown>;

export type DecodedJwt = {
  header: JsonObject;
  payload: JsonObject;
  signature: string;
  parts: [string, string, string];
};

export type JwtStatus =
  | { kind: 'valid'; expiresAt?: Date }
  | { kind: 'expired'; expiredAt: Date }
  | { kind: 'not-yet-valid'; validFrom: Date };

function decodeSegment(segment: string, name: string): Result<JsonObject> {
  const bytes = base64ToBytes(segment);
  if (!bytes.ok) return fail(`${name}: ${bytes.error}`);
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes.value);
  } catch {
    return fail(`${name} is not valid UTF-8.`);
  }
  try {
    const value = JSON.parse(text) as unknown;
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return fail(`${name} is not a JSON object.`);
    }
    return ok(value as JsonObject);
  } catch {
    return fail(`${name} is not valid JSON.`);
  }
}

export function decodeJwt(token: string): Result<DecodedJwt> {
  const clean = token.trim().replace(/^Bearer\s+/i, '');
  if (!clean) return fail('Paste a token to decode it.');
  const parts = clean.split('.');
  if (parts.length === 5) {
    return fail(
      'This is an encrypted JWE token — its payload cannot be read without the key.'
    );
  }
  if (parts.length !== 3) {
    return fail(
      `A JWT has 3 parts separated by "." — this one has ${parts.length}.`
    );
  }
  const [h, p, s] = parts as [string, string, string];
  const header = decodeSegment(h, 'Header');
  if (!header.ok) return header;
  const payload = decodeSegment(p, 'Payload');
  if (!payload.ok) return payload;
  return ok({
    header: header.value,
    payload: payload.value,
    signature: s,
    parts: [h, p, s],
  });
}

export const TIME_CLAIMS = ['exp', 'nbf', 'iat', 'auth_time'] as const;

export const CLAIM_NAMES: Record<string, string> = {
  iss: 'Issuer',
  sub: 'Subject',
  aud: 'Audience',
  exp: 'Expires',
  nbf: 'Not before',
  iat: 'Issued at',
  jti: 'JWT ID',
  auth_time: 'Authenticated at',
  scope: 'Scope',
  azp: 'Authorized party',
  name: 'Name',
  email: 'Email',
  alg: 'Algorithm',
  typ: 'Type',
  kid: 'Key ID',
};

export function claimDate(value: unknown): Date | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? new Date(value * 1000)
    : undefined;
}

export function jwtStatus(payload: JsonObject, now = new Date()): JwtStatus {
  const exp = claimDate(payload.exp);
  const nbf = claimDate(payload.nbf);
  if (exp && exp <= now) return { kind: 'expired', expiredAt: exp };
  if (nbf && nbf > now) return { kind: 'not-yet-valid', validFrom: nbf };
  return { kind: 'valid', expiresAt: exp };
}
