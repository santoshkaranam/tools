import type { Result } from './result';
import { fail, ok } from './result';

/**
 * component: encodes everything except A-Z a-z 0-9 - _ . ! ~ * ' ( )
 *            (use for a single query value / path segment)
 * full:      keeps URL structure characters like : / ? & = #
 */
export type UrlMode = 'component' | 'full';

export function urlEncode(input: string, mode: UrlMode = 'component') {
  try {
    return ok(mode === 'full' ? encodeURI(input) : encodeURIComponent(input));
  } catch {
    // Only lone UTF-16 surrogates can make the encoders throw.
    return fail<string>('Input contains an invalid Unicode character.');
  }
}

/** Finds the first percent sequence that is not followed by two hex digits. */
function findBadEscape(input: string): string | undefined {
  const m = input.match(/%(?![0-9a-fA-F]{2})[^%]{0,2}/);
  return m?.[0];
}

export function urlDecode(input: string, plusAsSpace = false): Result<string> {
  const text = plusAsSpace ? input.replace(/\+/g, ' ') : input;
  try {
    return ok(decodeURIComponent(text));
  } catch {
    const bad = findBadEscape(text);
    return fail(
      bad
        ? `Malformed escape sequence "${bad}" — % must be followed by two hex digits.`
        : 'Percent-encoded bytes do not form valid UTF-8.'
    );
  }
}

function decodeURIComponentSafe(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export type UrlParts = {
  protocol: string;
  host: string;
  pathname: string;
  hash: string;
  params: [string, string][];
};

/** Breaks a URL into parts if the text is an absolute URL. */
export function parseUrl(input: string): UrlParts | undefined {
  const text = input.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return undefined;
  try {
    const u = new URL(text);
    return {
      protocol: u.protocol.replace(/:$/, ''),
      host: u.host,
      pathname: decodeURIComponentSafe(u.pathname),
      hash: decodeURIComponentSafe(u.hash.replace(/^#/, '')),
      params: Array.from(u.searchParams.entries()),
    };
  } catch {
    return undefined;
  }
}
