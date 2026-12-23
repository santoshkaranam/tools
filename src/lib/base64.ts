import type { Result } from './result';
import { fail, ok } from './result';

const bytesToBinary = (bytes: Uint8Array) => {
  let bin = '';
  // Chunked to avoid call-stack limits on large inputs.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return bin;
};

export function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  const b64 = btoa(bytesToBinary(bytes));
  return urlSafe
    ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    : b64;
}

/** Encodes text as UTF-8 then Base64 (unlike btoa, works with any Unicode). */
export function base64Encode(input: string, urlSafe = false): Result<string> {
  try {
    return ok(bytesToBase64(new TextEncoder().encode(input), urlSafe));
  } catch {
    return fail('Input contains an invalid Unicode character.');
  }
}

/** Accepts standard or URL-safe Base64, with or without padding/whitespace. */
export function base64ToBytes(input: string): Result<Uint8Array> {
  const clean = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const badChar = clean.match(/[^A-Za-z0-9+/=]/);
  if (badChar) {
    return fail(`"${badChar[0]}" is not a valid Base64 character.`);
  }
  const unpadded = clean.replace(/=+$/, '');
  if (unpadded.includes('=')) {
    return fail('Padding "=" may only appear at the end.');
  }
  if (unpadded.length % 4 === 1) {
    return fail('Invalid length — the input looks truncated.');
  }
  const padded = unpadded + '='.repeat((4 - (unpadded.length % 4)) % 4);
  try {
    return ok(Uint8Array.from(atob(padded), (c) => c.charCodeAt(0)));
  } catch {
    return fail('Not valid Base64.');
  }
}

export type DecodedText = { text: string; binary: boolean; bytes: number };

/**
 * Decodes Base64 to UTF-8 text. If the bytes are not valid UTF-8 (images,
 * compressed data…) a hex dump is returned instead of mojibake.
 */
export function base64Decode(input: string): Result<DecodedText> {
  const res = base64ToBytes(input);
  if (!res.ok) return res;
  const bytes = res.value;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return ok({ text, binary: false, bytes: bytes.length });
  } catch {
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
    const lines: string[] = [];
    for (let i = 0; i < hex.length; i += 16) {
      lines.push(hex.slice(i, i + 16).join(' '));
    }
    return ok({ text: lines.join('\n'), binary: true, bytes: bytes.length });
  }
}
