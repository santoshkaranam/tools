import type { Result } from './result';
import { fail, ok } from './result';

export type RegexPreset = {
  id: string;
  name: string;
  pattern: string;
  flags: string;
  sample: string;
  note?: string;
};

/** Practical, tested patterns (not RFC-perfect — see notes). */
export const PRESETS: RegexPreset[] = [
  {
    id: 'email',
    name: 'Email address',
    pattern: String.raw`[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}`,
    flags: 'g',
    sample:
      'Contact ada@example.com or support@decode-tools.dev — not ada@ or @example.com',
    note: 'Covers real-world addresses; no regex fully implements RFC 5322.',
  },
  {
    id: 'url',
    name: 'URL (http/https)',
    pattern: String.raw`https?:\/\/(?:www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b[-a-zA-Z0-9()@:%_+.~#?&/=]*`,
    flags: 'g',
    sample:
      'Docs: https://decode-tools.dev/regex?x=1 and http://example.com/a/b#top, not ftp://x.y',
  },
  {
    id: 'ipv4',
    name: 'IPv4 address',
    pattern: String.raw`\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b`,
    flags: 'g',
    sample:
      'Server 192.168.1.10, gateway 10.0.0.1, invalid 256.1.1.1 and 1.2.3',
  },
  {
    id: 'ipv6',
    name: 'IPv6 address (full or compressed)',
    pattern: String.raw`(?:[A-Fa-f0-9]{1,4}:){7}[A-Fa-f0-9]{1,4}|(?:[A-Fa-f0-9]{1,4}:){1,7}:|(?:[A-Fa-f0-9]{1,4}:){1,6}:[A-Fa-f0-9]{1,4}|::(?:[A-Fa-f0-9]{1,4}:){0,5}[A-Fa-f0-9]{1,4}|::`,
    flags: 'g',
    sample: '2001:0db8:85a3:0000:0000:8a2e:0370:7334 and fe80::1 and ::1',
  },
  {
    id: 'uuid',
    name: 'UUID / GUID',
    pattern: String.raw`\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b`,
    flags: 'gi',
    sample:
      'id=123e4567-e89b-12d3-a456-426614174000, bad=123e4567-e89b-02d3-a456-42661417400',
  },
  {
    id: 'hex',
    name: 'Hex color',
    pattern: String.raw`#(?:[0-9a-fA-F]{3}){1,2}\b`,
    flags: 'g',
    sample: 'color: #ff2ec4; background: #0f0; border: #12345 (invalid)',
  },
  {
    id: 'date',
    name: 'Date (YYYY-MM-DD)',
    pattern: String.raw`\b\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b`,
    flags: 'g',
    sample: 'Released 2024-03-01, patched 2024-12-31, typo 2024-13-01',
  },
  {
    id: 'time',
    name: 'Time (HH:MM or HH:MM:SS, 24h)',
    pattern: String.raw`\b(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\b`,
    flags: 'g',
    sample: 'Meetings at 09:30, 14:05:59 and 23:59 — not 24:00',
  },
  {
    id: 'iso',
    name: 'ISO 8601 date-time',
    pattern: String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})`,
    flags: 'g',
    sample:
      'created 2024-03-01T12:00:00Z, updated 2024-03-02T08:15:30.123+05:30',
  },
  {
    id: 'phone',
    name: 'Phone number (E.164)',
    pattern: String.raw`\+[1-9]\d{6,14}\b`,
    flags: 'g',
    sample: 'Call +14155552671 or +447911123456, not 0044 1234',
  },
  {
    id: 'password',
    name: 'Strong password (8+, upper, lower, digit, symbol)',
    pattern: String.raw`^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$`,
    flags: 'gm',
    sample: 'Passw0rd!\nweakpass\nN0Symbols1\nS3cure#Key',
  },
  {
    id: 'username',
    name: 'Username (3–16, letters, digits, _ -)',
    pattern: String.raw`^[a-zA-Z0-9_-]{3,16}$`,
    flags: 'gm',
    sample: 'ada_lovelace\nab\nthis-name-is-way-too-long\nneo-42',
  },
  {
    id: 'slug',
    name: 'URL slug',
    pattern: String.raw`^[a-z0-9]+(?:-[a-z0-9]+)*$`,
    flags: 'gm',
    sample: 'hello-world\nHello World\nregex-tester-2024\n-bad-',
  },
  {
    id: 'semver',
    name: 'Semantic version',
    pattern: String.raw`\bv?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\da-z-]+(?:\.[\da-z-]+)*))?(?:\+([\da-z-]+(?:\.[\da-z-]+)*))?\b`,
    flags: 'gi',
    sample: 'Upgrade from v1.2.3 to 2.0.0-rc.1+build.5 (not 1.02.3)',
  },
  {
    id: 'number',
    name: 'Number (integer or decimal, optional sign)',
    pattern: String.raw`[-+]?\d+(?:\.\d+)?`,
    flags: 'g',
    sample: 'Totals: 42, -7, +3.14 and 1000.5',
  },
  {
    id: 'card',
    name: 'Credit card number (13–19 digits)',
    pattern: String.raw`\b(?:\d[ -]?){12,18}\d\b`,
    flags: 'g',
    sample: 'Visa 4111 1111 1111 1111, Amex 3782-822463-10005',
    note: 'Checks the shape only — use the Luhn checksum to validate.',
  },
  {
    id: 'zip',
    name: 'US ZIP code',
    pattern: String.raw`\b\d{5}(?:-\d{4})?\b`,
    flags: 'g',
    sample: 'Ship to 94105 or 10001-1234',
  },
  {
    id: 'mac',
    name: 'MAC address',
    pattern: String.raw`\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b`,
    flags: 'g',
    sample: 'eth0 00:1A:2B:3C:4D:5E, wlan0 00-1a-2b-3c-4d-5f',
  },
  {
    id: 'html',
    name: 'HTML tag',
    pattern: String.raw`<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*>`,
    flags: 'g',
    sample: '<p class="x">Hello <b>world</b></p><br/>',
  },
  {
    id: 'jwt',
    name: 'JWT token',
    pattern: String.raw`eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*`,
    flags: 'g',
    sample: 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc123',
  },
  {
    id: 'dupwords',
    name: 'Duplicate words',
    pattern: String.raw`\b(\w+)\s+\1\b`,
    flags: 'gi',
    sample: 'This is is a test of the the regex tester.',
  },
  {
    id: 'trim',
    name: 'Leading / trailing whitespace',
    pattern: String.raw`^\s+|\s+$`,
    flags: 'gm',
    sample: '   padded line   \nclean line',
  },
];

const FLAG_ORDER = 'dgimsuvy';

export function normalizeFlags(flags: string): string {
  return [...new Set(flags.split(''))]
    .filter((f) => FLAG_ORDER.includes(f))
    .sort((a, b) => FLAG_ORDER.indexOf(a) - FLAG_ORDER.indexOf(b))
    .join('');
}

/** Accepts "/pattern/flags" or a bare pattern. */
export function splitLiteral(input: string): {
  pattern: string;
  flags?: string;
} {
  const m = input.match(/^\/(.+)\/([a-z]*)$/s);
  return m ? { pattern: m[1]!, flags: m[2] } : { pattern: input };
}

export function validateRegex(pattern: string, flags: string): Result<RegExp> {
  if (!pattern) return fail('Enter a pattern.');
  const bad = flags.replace(/[dgimsuvy]/g, '');
  if (bad)
    return fail(`Unknown flag "${bad[0]}". Valid flags: d g i m s u v y.`);
  try {
    return ok(new RegExp(pattern, flags));
  } catch (e) {
    const msg = (e as Error).message.replace(
      /^Invalid regular expression: \/.*\/[a-z]*: /,
      ''
    );
    return fail(msg.charAt(0).toUpperCase() + msg.slice(1));
  }
}

export type RegexMatch = {
  index: number;
  end: number;
  text: string;
  groups: (string | undefined)[];
  named?: Record<string, string | undefined>;
};

/** All matches (or the first when not global), capped for safety. */
export function findMatches(
  re: RegExp,
  text: string,
  limit = 1000
): RegexMatch[] {
  const out: RegexMatch[] = [];
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const g = new RegExp(re.source, flags);
  let m: RegExpExecArray | null;
  // eslint-disable-next-line no-cond-assign
  while ((m = g.exec(text)) && out.length < limit) {
    out.push({
      index: m.index,
      end: m.index + m[0].length,
      text: m[0],
      groups: m.slice(1),
      named: m.groups ? { ...m.groups } : undefined,
    });
    if (m[0] === '') g.lastIndex += 1; // avoid infinite loop on empty matches
    if (!re.flags.includes('g')) break;
  }
  return out;
}

export type Token = { token: string; description: string };

const ESCAPES: Record<string, string> = {
  d: 'a digit (0–9)',
  D: 'a non-digit',
  w: 'a word character (letter, digit or _)',
  W: 'a non-word character',
  s: 'a whitespace character',
  S: 'a non-whitespace character',
  b: 'a word boundary',
  B: 'a non-word boundary',
  n: 'a newline',
  r: 'a carriage return',
  t: 'a tab',
  f: 'a form feed',
  v: 'a vertical tab',
  '0': 'a null character',
};

function quantifier(q: string): string {
  const lazy = q.endsWith('?') && q.length > 1 ? ' (as few as possible)' : '';
  const base = lazy ? q.slice(0, -1) : q;
  if (base === '*') return `zero or more times${lazy}`;
  if (base === '+') return `one or more times${lazy}`;
  if (base === '?') return 'optional (zero or one time)';
  const m = base.match(/^\{(\d+)(,(\d*))?\}$/);
  if (!m) return base;
  if (!m[2]) return `exactly ${m[1]} times`;
  if (!m[3]) return `at least ${m[1]} times${lazy}`;
  return `between ${m[1]} and ${m[3]} times${lazy}`;
}

/** Token-by-token explanation of a pattern (common syntax). */
export function explainRegex(pattern: string): Token[] {
  const tokens: Token[] = [];
  let group = 0;
  let i = 0;
  let literal = '';
  const flush = () => {
    if (literal) {
      tokens.push({ token: literal, description: `the text "${literal}"` });
      literal = '';
    }
  };
  while (i < pattern.length) {
    const c = pattern[i]!;
    const rest = pattern.slice(i);
    const q = rest.slice(1).match(/^(\*\??|\+\??|\?|\{\d+(,\d*)?\}\??)/)?.[0];
    if (c === '\\') {
      flush();
      const n = pattern[i + 1] ?? '';
      let tok = `\\${n}`;
      let desc = ESCAPES[n] ?? `the character "${n}"`;
      const hex = rest.match(
        /^\\x[0-9a-fA-F]{2}|^\\u\{[0-9a-fA-F]+\}|^\\u[0-9a-fA-F]{4}/
      );
      const prop = rest.match(/^\\[pP]\{[^}]+\}/);
      const named = rest.match(/^\\k<([^>]+)>/);
      if (hex) {
        [tok] = hex;
        desc = `the character U+${tok
          .replace(/^\\[xu]\{?|\}$/g, '')
          .toUpperCase()}`;
      } else if (prop) {
        [tok] = prop;
        desc = `${tok[1] === 'P' ? 'not ' : ''}a Unicode ${tok.slice(
          3,
          -1
        )} character`;
      } else if (named) {
        [tok] = named;
        desc = `the same text as group "${named[1]}"`;
      } else if (/[1-9]/.test(n)) {
        desc = `the same text as group ${n}`;
      }
      i += tok.length;
      const after = pattern
        .slice(i)
        .match(/^(\*\??|\+\??|\?|\{\d+(,\d*)?\}\??)/)?.[0];
      if (after) {
        tokens.push({
          token: tok + after,
          description: `${desc}, ${quantifier(after)}`,
        });
        i += after.length;
      } else tokens.push({ token: tok, description: desc });
    } else if (c === '[') {
      flush();
      let j = i + 1;
      if (pattern[j] === '^') j += 1;
      if (pattern[j] === ']') j += 1;
      while (j < pattern.length && pattern[j] !== ']')
        j += pattern[j] === '\\' ? 2 : 1;
      const cls = pattern.slice(i, j + 1);
      const neg = cls[1] === '^';
      const body = cls.slice(neg ? 2 : 1, -1);
      let desc = `${neg ? 'any character except' : 'one of'}: ${body}`;
      i = j + 1;
      const after = pattern
        .slice(i)
        .match(/^(\*\??|\+\??|\?|\{\d+(,\d*)?\}\??)/)?.[0];
      if (after) {
        desc += `, ${quantifier(after)}`;
        i += after.length;
        tokens.push({ token: cls + after, description: desc });
      } else tokens.push({ token: cls, description: desc });
    } else if (c === '(') {
      flush();
      let tok = '(';
      let desc: string;
      if (rest.startsWith('(?:')) {
        tok = '(?:';
        desc = 'start of a non-capturing group';
      } else if (rest.startsWith('(?=')) {
        tok = '(?=';
        desc = 'start of a lookahead (must be followed by…)';
      } else if (rest.startsWith('(?!')) {
        tok = '(?!';
        desc = 'start of a negative lookahead (must not be followed by…)';
      } else if (rest.startsWith('(?<=')) {
        tok = '(?<=';
        desc = 'start of a lookbehind (must be preceded by…)';
      } else if (rest.startsWith('(?<!')) {
        tok = '(?<!';
        desc = 'start of a negative lookbehind (must not be preceded by…)';
      } else if (/^\(\?<[A-Za-z_]/.test(rest)) {
        group += 1;
        [tok] = rest.match(/^\(\?<[^>]+>/)!;
        desc = `start of capture group ${group} named "${tok.slice(3, -1)}"`;
      } else {
        group += 1;
        desc = `start of capture group ${group}`;
      }
      tokens.push({ token: tok, description: desc });
      i += tok.length;
    } else if (c === ')') {
      flush();
      if (q) {
        tokens.push({
          token: `)${q}`,
          description: `end of group — repeat the group ${quantifier(q)}`,
        });
        i += 1 + q.length;
      } else {
        tokens.push({ token: ')', description: 'end of group' });
        i += 1;
      }
    } else if (c === '|') {
      flush();
      tokens.push({ token: '|', description: 'or' });
      i += 1;
    } else if (c === '^' || c === '$') {
      flush();
      tokens.push({
        token: c,
        description:
          c === '^'
            ? 'start of the string (or line with m)'
            : 'end of the string (or line with m)',
      });
      i += 1;
    } else if (c === '.') {
      flush();
      const desc = 'any character except newline (any with s)';
      if (q) {
        tokens.push({
          token: `.${q}`,
          description: `${desc}, ${quantifier(q)}`,
        });
        i += 1 + q.length;
      } else {
        tokens.push({ token: '.', description: desc });
        i += 1;
      }
    } else if (q) {
      flush();
      tokens.push({
        token: c + q,
        description: `the character "${c}", ${quantifier(q)}`,
      });
      i += 1 + q.length;
    } else {
      literal += c;
      i += 1;
    }
  }
  flush();
  return tokens;
}

/** Ready-to-paste code for several languages. */
export function codeSnippets(
  pattern: string,
  flags: string
): { lang: string; code: string }[] {
  const g = flags.includes('g');
  const i = flags.includes('i');
  const m = flags.includes('m');
  const s = flags.includes('s');
  const jsLiteral = `/${pattern.replace(/(?<!\\)\//g, '\\/')}/${flags}`;
  const dq = pattern.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const pyFlags = [i && 're.IGNORECASE', m && 're.MULTILINE', s && 're.DOTALL']
    .filter(Boolean)
    .join(' | ');
  const csOpts = [
    i && 'RegexOptions.IgnoreCase',
    m && 'RegexOptions.Multiline',
    s && 'RegexOptions.Singleline',
  ]
    .filter(Boolean)
    .join(' | ');
  const javaFlags = [
    i && 'Pattern.CASE_INSENSITIVE',
    m && 'Pattern.MULTILINE',
    s && 'Pattern.DOTALL',
  ]
    .filter(Boolean)
    .join(' | ');
  const goInline = [i && 'i', m && 'm', s && 's'].filter(Boolean).join('');
  return [
    {
      lang: 'JavaScript',
      code: g
        ? `const re = ${jsLiteral};\nconst matches = [...text.matchAll(re)].map((m) => m[0]);`
        : `const re = ${jsLiteral};\nconst match = text.match(re);`,
    },
    {
      lang: 'Python',
      code: `import re\n\npattern = re.compile(r"${pattern.replace(
        /"/g,
        '\\"'
      )}"${pyFlags ? `, ${pyFlags}` : ''})\n${
        g ? 'matches = pattern.findall(text)' : 'match = pattern.search(text)'
      }`,
    },
    {
      lang: 'C#',
      code: `using System.Text.RegularExpressions;\n\nvar regex = new Regex(@"${pattern.replace(
        /"/g,
        '""'
      )}"${csOpts ? `, ${csOpts}` : ''});\n${
        g
          ? 'var matches = regex.Matches(text);'
          : 'var match = regex.Match(text);'
      }`,
    },
    {
      lang: 'Java',
      code: `import java.util.regex.*;\n\nPattern p = Pattern.compile("${dq}"${
        javaFlags ? `, ${javaFlags}` : ''
      });\nMatcher m = p.matcher(text);\nwhile (m.find()) { System.out.println(m.group()); }`,
    },
    {
      lang: 'Go',
      code: `import "regexp"\n\nre := regexp.MustCompile(\`${
        goInline ? `(?${goInline})` : ''
      }${pattern}\`)\n${
        g
          ? 'matches := re.FindAllString(text, -1)'
          : 'match := re.FindString(text)'
      }`,
    },
    {
      lang: 'PHP',
      code: `${g ? 'preg_match_all' : 'preg_match'}('/${pattern
        .replace(/'/g, "\\'")
        .replace(/(?<!\\)\//g, '\\/')}/${flags.replace(
        /[gyd]/g,
        ''
      )}', $text, $matches);`,
    },
  ];
}
