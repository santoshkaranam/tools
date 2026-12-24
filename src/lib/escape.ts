/**
 * Escaping and unescaping strings for languages and formats: quotes,
 * backslashes, newlines and control characters.
 */
import type { Result } from './result';
import { fail, ok } from './result';

export type EscapeMode =
  | 'json'
  | 'js'
  | 'csharp'
  | 'csharp-verbatim'
  | 'java'
  | 'python'
  | 'sql'
  | 'csv'
  | 'shell'
  | 'html'
  | 'xml'
  | 'regex'
  | 'unicode';

export const ESCAPE_MODES: { id: EscapeMode; label: string; hint: string }[] = [
  { id: 'json', label: 'JSON string', hint: '\\" \\\\ \\n \\t \\uXXXX' },
  {
    id: 'js',
    label: 'JavaScript / TypeScript',
    hint: '\\\' \\" \\n \\t \\xHH \\u{…}',
  },
  { id: 'csharp', label: 'C# string', hint: '\\" \\\\ \\n \\t \\0 \\uXXXX' },
  { id: 'csharp-verbatim', label: 'C# verbatim @"…"', hint: '"" for a quote' },
  {
    id: 'java',
    label: 'Java / Kotlin string',
    hint: '\\" \\\\ \\n \\t \\uXXXX',
  },
  { id: 'python', label: 'Python string', hint: '\\\' \\" \\n \\t \\xHH \\U…' },
  { id: 'sql', label: 'SQL string', hint: "' → ''" },
  { id: 'csv', label: 'CSV field', hint: 'wrap in "…", " → ""' },
  {
    id: 'shell',
    label: 'Shell (bash / sh)',
    hint: "'…' with '\\'' for quotes",
  },
  { id: 'html', label: 'HTML entities', hint: '&amp; &lt; &gt; &quot; &#39;' },
  { id: 'xml', label: 'XML entities', hint: '&amp; &lt; &gt; &quot; &apos;' },
  { id: 'regex', label: 'Regex literal', hint: '\\. \\* \\( \\[ …' },
  { id: 'unicode', label: 'Unicode \\uXXXX', hint: 'non-ASCII → \\uXXXX' },
];

const hex = (n: number, w: number) =>
  n.toString(16).toUpperCase().padStart(w, '0');

/** Backslash-escaping shared by C-family languages. */
function cEscape(
  s: string,
  opts: {
    quotes: string;
    v: boolean;
    x: boolean;
    nul: string;
    unicode: 'u4' | 'braces' | 'none';
  }
): string {
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    switch (ch) {
      case '\\':
        out += '\\\\';
        break;
      case '\n':
        out += '\\n';
        break;
      case '\r':
        out += '\\r';
        break;
      case '\t':
        out += '\\t';
        break;
      case '\b':
        out += '\\b';
        break;
      case '\f':
        out += '\\f';
        break;
      case '\v':
        out += opts.v ? '\\v' : '\\u000B';
        break;
      case '\0':
        out += opts.nul;
        break;
      default:
        if (opts.quotes.includes(ch)) out += `\\${ch}`;
        else if (cp < 0x20 || cp === 0x7f)
          out += opts.x ? `\\x${hex(cp, 2)}` : `\\u${hex(cp, 4)}`;
        else if (cp === 0x2028 || cp === 0x2029) out += `\\u${hex(cp, 4)}`;
        else if (opts.unicode !== 'none' && cp > 0x7e) {
          if (cp > 0xffff && opts.unicode === 'braces')
            out += `\\u{${hex(cp, 4)}}`;
          else {
            for (let i = 0; i < ch.length; i += 1)
              out += `\\u${hex(ch.charCodeAt(i), 4)}`;
          }
        } else out += ch;
    }
  }
  return out;
}

const SIMPLE: Record<string, string> = {
  n: '\n',
  r: '\r',
  t: '\t',
  b: '\b',
  f: '\f',
  v: '\v',
  a: '\u0007',
  e: '\u001b',
  '0': '\0',
  '\\': '\\',
  "'": "'",
  '"': '"',
  '`': '`',
  '/': '/',
  '?': '?',
};

/* eslint-disable no-continue, no-cond-assign -- hand-written scanner: matching
   inside the conditions keeps each escape rule on one readable line. */
/** Generic backslash unescape: \n \t \xHH \uHHHH \u{H+} \UHHHHHHHH \ooo. */
export function backslashUnescape(s: string, strict = false): Result<string> {
  let out = '';
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i]!;
    if (c !== '\\') {
      out += c;
      continue;
    }
    const n = s[i + 1];
    if (n === undefined) return fail('The text ends with a lone backslash.');
    const rest = s.slice(i + 2);
    let m: RegExpMatchArray | null;
    if (n === 'x' && (m = rest.match(/^[0-9a-fA-F]{2}/))) {
      out += String.fromCharCode(parseInt(m[0], 16));
      i += 3;
    } else if (n === 'u' && (m = rest.match(/^\{([0-9a-fA-F]{1,6})\}/))) {
      out += String.fromCodePoint(parseInt(m[1]!, 16));
      i += 1 + m[0].length;
    } else if (n === 'u' && (m = rest.match(/^[0-9a-fA-F]{4}/))) {
      out += String.fromCharCode(parseInt(m[0], 16));
      i += 5;
    } else if (n === 'U' && (m = rest.match(/^[0-9a-fA-F]{8}/))) {
      const cp = parseInt(m[0], 16);
      if (cp > 0x10ffff) return fail(`\\U${m[0]} is beyond the Unicode range.`);
      out += String.fromCodePoint(cp);
      i += 9;
    } else if (
      /[0-7]/.test(n) &&
      (m = s.slice(i + 1).match(/^[0-7]{1,3}/)) &&
      m[0] !== '0'
    ) {
      out += String.fromCharCode(parseInt(m[0], 8));
      i += m[0].length;
    } else if (n in SIMPLE) {
      out += SIMPLE[n];
      i += 1;
    } else if (n === '\n') {
      i += 1; // line continuation
    } else if (strict) {
      return fail(`Unknown escape sequence "\\${n}" at position ${i + 1}.`);
    } else {
      out += n;
      i += 1;
    }
  }
  return ok(out);
}
/* eslint-enable no-continue, no-cond-assign */

const HTML_NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  copy: '©',
  reg: '®',
  trade: '™',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  euro: '€',
  pound: '£',
  yen: '¥',
  cent: '¢',
  sect: '§',
  deg: '°',
  plusmn: '±',
  times: '×',
  divide: '÷',
  laquo: '«',
  raquo: '»',
  bull: '•',
  middot: '·',
  para: '¶',
  iexcl: '¡',
  iquest: '¿',
  shy: '\u00ad',
};

export function decodeEntities(s: string): string {
  // In the browser, let the HTML parser decode every named entity.
  // A <textarea> never executes or renders markup, so this is safe.
  if (typeof document !== 'undefined') {
    const ta = document.createElement('textarea');
    ta.innerHTML = s;
    return ta.value;
  }
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, body: string) => {
    if (body[0] === '#') {
      const cp =
        body[1] === 'x' || body[1] === 'X'
          ? parseInt(body.slice(2), 16)
          : parseInt(body.slice(1), 10);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    return HTML_NAMED[body] ?? HTML_NAMED[body.toLowerCase()] ?? m;
  });
}

const stripQuotes = (s: string, q: string) =>
  s.length >= 2 && s.startsWith(q) && s.endsWith(q) ? s.slice(1, -1) : s;

export function escapeString(s: string, mode: EscapeMode): string {
  switch (mode) {
    case 'json':
      return JSON.stringify(s).slice(1, -1);
    case 'js':
      return cEscape(s, {
        quotes: '\'"`',
        v: true,
        x: true,
        nul: '\\0',
        unicode: 'none',
      });
    case 'csharp':
      return cEscape(s, {
        quotes: '"\'',
        v: true,
        x: false,
        nul: '\\0',
        unicode: 'none',
      });
    case 'csharp-verbatim':
      return s.replace(/"/g, '""');
    case 'java':
      return cEscape(s, {
        quotes: '"\'',
        v: false,
        x: false,
        nul: '\\0',
        unicode: 'none',
      });
    case 'python':
      return cEscape(s, {
        quotes: '\'"',
        v: true,
        x: true,
        nul: '\\x00',
        unicode: 'none',
      });
    case 'sql':
      return s.replace(/'/g, "''");
    case 'csv':
      return /[",\r\n]/.test(s) || /^\s|\s$/.test(s)
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    case 'shell':
      return `'${s.replace(/'/g, "'\\''")}'`;
    case 'html':
      return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    case 'xml':
      return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
    case 'regex':
      return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    case 'unicode':
      return cEscape(s, {
        quotes: '',
        v: true,
        x: false,
        nul: '\\u0000',
        unicode: 'u4',
      });
    default:
      return s;
  }
}

export function unescapeString(s: string, mode: EscapeMode): Result<string> {
  switch (mode) {
    case 'json': {
      const body = stripQuotes(s, '"');
      try {
        return ok(
          JSON.parse(
            `"${body
              .replace(/\n/g, '\\n')
              .replace(/\r/g, '\\r')
              .replace(/\t/g, '\\t')}"`
          ) as string
        );
      } catch {
        // Report the first invalid escape precisely.
        const strict = backslashUnescape(body, true);
        if (!strict.ok) return strict;
        if (/(?<!\\)(?:\\\\)*"/.test(body))
          return fail(
            'Unescaped double quote inside a JSON string — write it as \\".'
          );
        return fail('Not a valid JSON string.');
      }
    }
    case 'js':
    case 'csharp':
    case 'java':
    case 'python':
    case 'unicode':
      return backslashUnescape(stripQuotes(stripQuotes(s, '"'), "'"));
    case 'csharp-verbatim':
      return ok(stripQuotes(s.replace(/^@/, ''), '"').replace(/""/g, '"'));
    case 'sql':
      return ok(stripQuotes(s, "'").replace(/''/g, "'"));
    case 'csv':
      return ok(stripQuotes(s, '"').replace(/""/g, '"'));
    case 'shell': {
      // Undo '…' quoting with '\'' joins, plus simple backslash escapes.
      let out = '';
      let i = 0;
      while (i < s.length) {
        const c = s[i]!;
        if (c === "'") {
          const end = s.indexOf("'", i + 1);
          if (end < 0) return fail('Unterminated single-quoted string.');
          out += s.slice(i + 1, end);
          i = end + 1;
        } else if (c === '\\' && i + 1 < s.length) {
          out += s[i + 1];
          i += 2;
        } else if (c === '"') {
          const end = s.indexOf('"', i + 1);
          if (end < 0) return fail('Unterminated double-quoted string.');
          out += s.slice(i + 1, end).replace(/\\([$`"\\])/g, '$1');
          i = end + 1;
        } else {
          out += c;
          i += 1;
        }
      }
      return ok(out);
    }
    case 'html':
    case 'xml':
      return ok(decodeEntities(s));
    case 'regex':
      return ok(s.replace(/\\([.*+?^${}()|[\]\\/])/g, '$1'));
    default:
      return ok(s);
  }
}
