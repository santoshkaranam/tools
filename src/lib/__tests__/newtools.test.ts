/**
 * @jest-environment node
 */
import jsQR from 'jsqr';

import { convertCase, splitWords } from '../caseConvert';
import { describeCron, nextRuns, parseCron } from '../cron';
import { detectFormat, parseData, stringifyData } from '../dataFormats';
import { ESCAPE_MODES, escapeString, unescapeString } from '../escape';
import {
  groupDigits,
  parseInBase,
  toBase,
  twosComplement,
} from '../numberBase';
import { emailPayload, makeQr, vcardPayload, wifiPayload } from '../qr';
import {
  codeSnippets,
  explainRegex,
  findMatches,
  PRESETS,
  splitLiteral,
  validateRegex,
} from '../regex';
import { fromRoman, MAX_ROMAN, toRoman } from '../roman';
import SEO from '../../data/seo.json';
import { GROUPS, toolsInGroup } from '../tools';
import { detectTools } from '../detect';

describe('JSON / YAML / TOML', () => {
  it('detects formats', () => {
    expect(detectFormat('{"a":1}')).toBe('json');
    expect(detectFormat('a: 1\nb:\n  - x')).toBe('yaml');
    expect(detectFormat('title = "x"\n[owner]\nname = "y"')).toBe('toml');
    expect(detectFormat('[package]\nname = "x"')).toBe('toml');
    // Incomplete or ambiguous input keeps the page's own format.
    expect(detectFormat('a = ', 'toml')).toBe('toml');
    expect(detectFormat('hello', 'yaml')).toBe('yaml');
    expect(detectFormat('hello', 'toml')).toBe('toml');
  });

  it('converts YAML → JSON → TOML → YAML', async () => {
    const y = await parseData(
      'name: demo\nreplicas: 3\ntags: [a, b]\n',
      'yaml'
    );
    expect(y).toEqual({
      ok: true,
      value: { name: 'demo', replicas: 3, tags: ['a', 'b'] },
    });
    const toml = await stringifyData(y.ok ? y.value : null, 'toml', {
      indent: 2,
    });
    expect(toml.ok && toml.value).toContain('name = "demo"');
    const back = await parseData(toml.ok ? toml.value : '', 'toml');
    const yaml = await stringifyData(back.ok ? back.value : null, 'yaml', {
      indent: 2,
    });
    expect(yaml.ok && yaml.value).toBe(
      'name: demo\nreplicas: 3\ntags:\n  - a\n  - b\n'
    );
  });

  it('reports YAML and TOML errors with line and column', async () => {
    const y = await parseData('a:\n\tb: 1\n', 'yaml');
    expect(y.ok).toBe(false);
    expect(!y.ok && y.at).toMatchObject({ line: 2, column: 1 });
    expect(!y.ok && y.error).toBe('Tabs are not allowed as indentation');
    const t = await parseData('a = 1\nb = \n', 'toml');
    expect(t.ok).toBe(false);
    expect(!t.ok && t.at?.line).toBe(2);
  });

  it('explains why JSON cannot become TOML', async () => {
    const nul = await stringifyData({ a: null }, 'toml', { indent: 2 });
    expect(!nul.ok && nul.error).toMatch(/no null value \(found at \$\.a\)/);
    const arr = await stringifyData([1, 2], 'toml', { indent: 2 });
    expect(!arr.ok && arr.error).toMatch(/table \(object\) at the top level/);
  });

  it('turns multi-document YAML into an array', async () => {
    const r = await parseData('a: 1\n---\nb: 2\n', 'yaml');
    expect(r).toEqual({ ok: true, value: [{ a: 1 }, { b: 2 }] });
  });
});

describe('regex', () => {
  it.each(PRESETS.map((p) => [p.id, p] as const))(
    '%s preset is valid and matches its sample',
    (_, p) => {
      const re = validateRegex(p.pattern, p.flags);
      expect(re.ok).toBe(true);
      expect(re.ok && findMatches(re.value, p.sample).length).toBeGreaterThan(
        0
      );
    }
  );

  it('matches exactly the valid emails and IPs', () => {
    const email = PRESETS.find((p) => p.id === 'email')!;
    const re = validateRegex(email.pattern, email.flags);
    expect(
      re.ok && findMatches(re.value, email.sample).map((m) => m.text)
    ).toEqual(['ada@example.com', 'support@decode-tools.dev']);
    const ip = PRESETS.find((p) => p.id === 'ipv4')!;
    const ipRe = validateRegex(ip.pattern, ip.flags);
    expect(
      ipRe.ok && findMatches(ipRe.value, ip.sample).map((m) => m.text)
    ).toEqual(['192.168.1.10', '10.0.0.1']);
  });

  it('explains errors and tokens', () => {
    const bad = validateRegex('(abc', 'g');
    expect(!bad.ok && bad.error).toMatch(/Unterminated group/i);
    expect(validateRegex('a', 'gx').ok).toBe(false);
    const tokens = explainRegex('^(?<year>\\d{4})-\\d+[a-z]?$');
    expect(tokens.map((t) => t.token)).toEqual([
      '^',
      '(?<year>',
      '\\d{4}',
      ')',
      '-',
      '\\d+',
      '[a-z]?',
      '$',
    ]);
    expect(tokens[1]!.description).toContain('named "year"');
    expect(tokens[2]!.description).toContain('exactly 4 times');
  });

  it('captures groups and handles empty matches', () => {
    const re = validateRegex('(\\w)(\\d)?', 'g');
    const m = re.ok ? findMatches(re.value, 'a1 b') : [];
    expect(m.map((x) => x.groups)).toEqual([
      ['a', '1'],
      ['b', undefined],
    ]);
    const empty = validateRegex('x*', 'g');
    expect(empty.ok && findMatches(empty.value, 'abc').length).toBe(4);
  });

  it('splits literals and generates code', () => {
    expect(splitLiteral('/ab+c/gi')).toEqual({ pattern: 'ab+c', flags: 'gi' });
    const code = codeSnippets('a"b', 'gi');
    expect(code.find((c) => c.lang === 'Python')!.code).toContain(
      're.IGNORECASE'
    );
    expect(code.find((c) => c.lang === 'C#')!.code).toContain('@"a""b"');
  });
});

describe('cron', () => {
  it('validates with precise messages', () => {
    expect(parseCron('*/5 * * * *').ok).toBe(true);
    expect(parseCron('0 9 * * MON-FRI').ok).toBe(true);
    expect(parseCron('@daily').ok).toBe(true);
    const cases: [string, RegExp][] = [
      ['60 * * * *', /Minute: 60 is out of range 0–59/],
      ['* 24 * * *', /Hour: 24 is out of range/],
      ['* * * *', /Expected 5 fields/],
      ['0 * * * * *', /6 fields/],
      ['*/0 * * * *', /invalid step/],
      ['0 0 ? * MON', /Quartz/],
      ['0 0 * * FUN', /"FUN" is not a number or a name/],
      ['5-1 * * * *', /goes backwards/],
    ];
    cases.forEach(([expr, msg]) => {
      const r = parseCron(expr);
      expect(r.ok).toBe(false);
      expect(!r.ok && r.error).toMatch(msg);
    });
  });

  it.each([
    ['* * * * *', 'Every minute'],
    ['*/5 * * * *', 'Every 5 minutes'],
    ['0 * * * *', 'Every hour'],
    ['30 9 * * *', 'At 09:30'],
    ['0 9 * * 1-5', 'At 09:00, on Monday through Friday'],
    ['0 9,17 * * *', 'At 09:00 and 17:00'],
    ['0 0 1 * *', 'At 00:00, on day 1 of the month'],
    ['0 0 1 1 *', 'At 00:00, on day 1 of the month, in January'],
    ['15 */6 * * *', 'At minute 15 every 6 hours'],
  ])('describes %s', (expr, text) => {
    const r = parseCron(expr);
    expect(r.ok && describeCron(r.value)).toBe(text);
  });

  it('computes next runs (UTC), including the day-of-month OR weekday rule', () => {
    const from = new Date(Date.UTC(2026, 0, 1, 10, 0)); // Thursday
    const weekdays = parseCron('0 9 * * 1-5');
    expect(
      weekdays.ok &&
        nextRuns(weekdays.value, from, 3, 'utc').map((d) => d.toISOString())
    ).toEqual([
      '2026-01-02T09:00:00.000Z',
      '2026-01-05T09:00:00.000Z',
      '2026-01-06T09:00:00.000Z',
    ]);
    const either = parseCron('0 0 13 * 5'); // the 13th OR any Friday
    expect(
      either.ok &&
        nextRuns(either.value, from, 3, 'utc').map((d) =>
          d.toISOString().slice(0, 10)
        )
    ).toEqual(['2026-01-02', '2026-01-09', '2026-01-13']);
    const leap = parseCron('0 0 29 2 *');
    expect(
      leap.ok &&
        nextRuns(leap.value, from, 1, 'utc')[0]!.toISOString().slice(0, 10)
    ).toBe('2028-02-29');
    const never = parseCron('0 0 31 2 *');
    expect(never.ok && nextRuns(never.value, from, 1, 'utc')).toEqual([]);
  });
});

describe('roman numerals', () => {
  it('round-trips every number to 3,999 and spot-checks large ones', () => {
    for (let n = 1; n < 4000; n += 1) {
      const r = toRoman(n);
      const back = r.ok ? fromRoman(r.value.roman) : r;
      expect(back.ok && back.value.value).toBe(n);
    }
    [4000, 12345, 999999, MAX_ROMAN].forEach((n) => {
      const r = toRoman(n);
      const back = r.ok ? fromRoman(r.value.roman) : r;
      expect(back.ok && back.value.value).toBe(n);
    });
  });

  it('converts known values and rejects non-standard forms', () => {
    expect(toRoman(2026)).toMatchObject({
      ok: true,
      value: { roman: 'MMXXVI' },
    });
    expect(toRoman(1994)).toMatchObject({
      ok: true,
      value: { roman: 'MCMXCIV' },
    });
    expect(fromRoman('mcmxciv')).toMatchObject({
      ok: true,
      value: { value: 1994 },
    });
    const iiii = fromRoman('IIII');
    expect(!iiii.ok && iiii.error).toMatch(/did you mean IV \(4\)/);
    expect(fromRoman('VX').ok).toBe(false);
    expect(fromRoman('ABC').ok).toBe(false);
    expect(toRoman(0).ok).toBe(false);
    expect(toRoman(MAX_ROMAN + 1).ok).toBe(false);
  });
});

describe('number bases', () => {
  it('parses prefixes and bases, including huge numbers', () => {
    expect(parseInBase('0xFF', 'auto')).toEqual({
      ok: true,
      value: { value: 255n, base: 16 },
    });
    expect(parseInBase('0b1010_1010', 'auto')).toEqual({
      ok: true,
      value: { value: 170n, base: 2 },
    });
    expect(parseInBase('-777', 8)).toEqual({
      ok: true,
      value: { value: -511n, base: 8 },
    });
    expect(parseInBase('zz', 36)).toEqual({
      ok: true,
      value: { value: 1295n, base: 36 },
    });
    const big = parseInBase('123456789012345678901234567890', 10);
    expect(big.ok && toBase(big.value.value, 16)).toBe(
      '18ee90ff6c373e0ee4e3f0ad2'
    );
    const bad = parseInBase('129', 8);
    expect(!bad.ok && bad.error).toMatch(/"9" is not a valid digit in base 8/);
  });

  it('formats two’s complement and groups digits', () => {
    expect(twosComplement(-1n, 8)).toBe('11111111');
    expect(twosComplement(-128n, 8)).toBe('10000000');
    expect(twosComplement(255n, 8)).toBe('11111111');
    expect(twosComplement(256n, 8)).toBeUndefined();
    expect(groupDigits('101010101', 4)).toBe('1 0101 0101');
  });
});

describe('case conversion', () => {
  it('splits identifiers', () => {
    expect(splitWords('parseHTTPResponse_v2-final')).toEqual([
      'parse',
      'HTTP',
      'Response',
      'v2',
      'final',
    ]);
  });

  it.each([
    ['upper', 'hello World', 'HELLO WORLD'],
    ['lower', 'HELLO World', 'hello world'],
    ['title', 'the lord of the rings', 'The Lord of the Rings'],
    ['sentence', 'HELLO THERE. how ARE you?', 'Hello there. How are you?'],
    ['camel', 'Hello big World', 'helloBigWorld'],
    ['pascal', 'hello_big_world', 'HelloBigWorld'],
    ['snake', 'helloBigWorld', 'hello_big_world'],
    ['kebab', 'Hello Big World', 'hello-big-world'],
    ['constant', 'hello big world', 'HELLO_BIG_WORLD'],
    ['header', 'content type', 'Content-Type'],
    ['invert', 'Hello', 'hELLO'],
    ['alternating', 'hello', 'hElLo'],
    ['upper', 'straße', 'STRASSE'],
  ] as const)('%s', (id, input, expected) => {
    expect(convertCase(input, id)).toBe(expected);
  });
});

describe('escape / unescape', () => {
  const nasty = `He said "it's" C:\\path\n\ttab — café 😀`;

  it.each(ESCAPE_MODES.map((m) => m.id))('%s round-trips', (mode) => {
    const back = unescapeString(escapeString(nasty, mode), mode);
    expect(back).toEqual({ ok: true, value: nasty });
  });

  it('produces the expected literals', () => {
    expect(escapeString('a"b\\c\n', 'json')).toBe('a\\"b\\\\c\\n');
    expect(escapeString("O'Reilly", 'sql')).toBe("O''Reilly");
    expect(escapeString("it's", 'shell')).toBe("'it'\\''s'");
    expect(escapeString('a,b', 'csv')).toBe('"a,b"');
    expect(escapeString('<a href="x">', 'html')).toBe(
      '&lt;a href=&quot;x&quot;&gt;'
    );
    expect(escapeString('1+1=2?', 'regex')).toBe('1\\+1=2\\?');
    expect(escapeString('say "hi"', 'csharp-verbatim')).toBe('say ""hi""');
    expect(unescapeString('caf\\u00e9 \\u{1F600} \\x41', 'js')).toEqual({
      ok: true,
      value: 'café 😀 A',
    });
    expect(unescapeString('&eacute;&#233;&#xE9;&amp;', 'html')).toEqual({
      ok: true,
      // Node has no DOM: unknown named entities stay as-is (browsers decode all).
      value: '&eacute;éé&',
    });
    const bad = unescapeString('bad \\q', 'json');
    expect(!bad.ok && bad.error).toMatch(/Unknown escape sequence "\\q"/);
  });
});

describe('QR codes', () => {
  /** Rasterise the matrix and decode it with an independent decoder. */
  const decode = (text: string, ecl: 'L' | 'M' | 'Q' | 'H' = 'M') => {
    const qr = makeQr(text, ecl);
    if (!qr.ok) throw new Error(qr.error);
    const scale = 4;
    const margin = 4;
    const dim = (qr.value.size + margin * 2) * scale;
    const data = new Uint8ClampedArray(dim * dim * 4).fill(255);
    qr.value.modules.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (!dark) return;
        for (let dy = 0; dy < scale; dy += 1)
          for (let dx = 0; dx < scale; dx += 1) {
            const i =
              (((y + margin) * scale + dy) * dim + (x + margin) * scale + dx) *
              4;
            data[i] = 0;
            data[i + 1] = 0;
            data[i + 2] = 0;
          }
      })
    );
    return jsQR(data, dim, dim)?.data;
  };

  it.each([
    'https://tools-8jae3n.amplify.app/qr/',
    'Héllo wörld — 你好 😀',
    wifiPayload({
      ssid: 'Neon;Net',
      password: 'p@ss:word',
      security: 'WPA',
      hidden: false,
    }),
    vcardPayload({
      first: 'Ada',
      last: 'Lovelace',
      org: 'Engines',
      title: '',
      phone: '+441234',
      email: 'ada@x.dev',
      url: '',
    }),
  ])('encodes and decodes %s', (text) => {
    expect(decode(text, 'H')).toBe(text);
  });

  it('builds payloads and rejects oversized input', () => {
    expect(
      wifiPayload({
        ssid: 'Neon;Net',
        password: 'p@ss:word',
        security: 'WPA',
        hidden: true,
      })
    ).toBe('WIFI:T:WPA;S:Neon\\;Net;P:p@ss\\:word;H:true;;');
    expect(emailPayload({ to: 'a@b.c', subject: 'Hi there', body: '' })).toBe(
      'mailto:a@b.c?subject=Hi%20there'
    );
    const big = makeQr('x'.repeat(5000), 'H');
    expect(!big.ok && big.error).toMatch(/Too much data/);
  });
});

describe('groups', () => {
  it('seo.json group tool lists match tools.ts', () => {
    const seo = SEO as Record<string, { toolKeys?: string[] }>;
    GROUPS.forEach((g) => {
      expect(seo[g.id]!.toolKeys).toEqual(toolsInGroup(g.id).map((t) => t.id));
    });
  });
});

describe('detectTools for new tools', () => {
  it.each([
    ['*/5 * * * *', 'cron'],
    ['0 9 * * MON-FRI', 'cron'],
    ['@daily', 'cron'],
    ['/^\\d{3}-\\d{4}$/gi', 'regex'],
    ['0xFF', 'base'],
    ['MMXXVI', 'roman'],
    ['name: demo\nreplicas: 3', 'yaml'],
    ['[package]\nname = "x"', 'toml'],
    ['He said \\"hi\\"\\n', 'escape'],
  ])('%j → %s', (input, tool) => {
    expect(detectTools(input)[0]).toBe(tool);
  });

  it('does not mistake prose for cron', () => {
    expect(detectTools('The quick brown fox jumps')).not.toContain('cron');
  });
});
