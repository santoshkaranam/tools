/**
 * @jest-environment node
 */
import { base64Decode, base64Encode } from '../base64';
import { detectTools } from '../detect';
import { detectUnit, parseTime, relativeTime } from '../epoch';
import {
  formatLength,
  metersPerDegreeLat,
  metersPerDegreeLon,
  parseDegrees,
} from '../geo';
import { formatJson, jsonStats, minifyJson, parseJson } from '../json';
import { decodeJwt, jwtStatus } from '../jwt';
import { formatDuration, textStats, topWords } from '../textStats';
import { parseUrl, urlDecode, urlEncode } from '../url';

const b64url = (o: object) =>
  Buffer.from(JSON.stringify(o)).toString('base64url');

describe('url', () => {
  it('encodes components and full URLs', () => {
    expect(urlEncode('a b&c/é')).toEqual({
      ok: true,
      value: 'a%20b%26c%2F%C3%A9',
    });
    expect(urlEncode('https://x.com/a b?q=é', 'full')).toEqual({
      ok: true,
      value: 'https://x.com/a%20b?q=%C3%A9',
    });
  });

  it('decodes, optionally treating + as space', () => {
    expect(urlDecode('caf%C3%A9+bar')).toEqual({ ok: true, value: 'café+bar' });
    expect(urlDecode('caf%C3%A9+bar', true)).toEqual({
      ok: true,
      value: 'café bar',
    });
  });

  it('reports malformed escapes instead of throwing', () => {
    const r = urlDecode('%E0%A4%A');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/Malformed escape/);
  });

  it('keeps encoded & inside a query value', () => {
    const parts = parseUrl('https://x.com/p?q=a%20%26%20b&n=1#frag');
    expect(parts?.params).toEqual([
      ['q', 'a & b'],
      ['n', '1'],
    ]);
    expect(parts?.hash).toBe('frag');
    expect(parseUrl('not a url')).toBeUndefined();
  });
});

describe('base64', () => {
  it('round-trips unicode (btoa alone throws on this)', () => {
    const enc = base64Encode('héllo ✓ 👋');
    expect(enc.ok).toBe(true);
    const dec = base64Decode(enc.ok ? enc.value : '');
    expect(dec.ok && dec.value.text).toBe('héllo ✓ 👋');
  });

  it('supports URL-safe output and input', () => {
    const enc = base64Encode('??>>', true);
    expect(enc).toEqual({ ok: true, value: 'Pz8-Pg' });
    const dec = base64Decode('Pz8-Pg');
    expect(dec.ok && dec.value.text).toBe('??>>');
  });

  it('explains invalid input', () => {
    const r = base64Decode('not*base64');
    expect(!r.ok && r.error).toMatch(/"\*" is not a valid Base64 character/);
    expect(base64Decode('abcde').ok).toBe(false);
  });

  it('shows binary data as hex', () => {
    const r = base64Decode('iVBORw0KGgo=');
    expect(r.ok && r.value.binary).toBe(true);
    expect(r.ok && r.value.text).toBe('89 50 4e 47 0d 0a 1a 0a');
  });
});

describe('jwt', () => {
  const header = b64url({ alg: 'HS256', typ: 'JWT' });

  it('decodes base64url segments with - and _', () => {
    const token = `${header}.${b64url({ sub: '???>>>', name: 'Joë' })}.sig`;
    expect(token).toMatch(/[-_]/);
    const r = decodeJwt(`Bearer ${token}`);
    expect(r.ok && r.value.payload).toEqual({ sub: '???>>>', name: 'Joë' });
    expect(r.ok && r.value.header.alg).toBe('HS256');
  });

  it('rejects malformed tokens with a reason', () => {
    expect(decodeJwt('a.b')).toEqual({
      ok: false,
      error: 'A JWT has 3 parts separated by "." — this one has 2.',
    });
    expect(decodeJwt('a.b.c.d.e').ok).toBe(false);
  });

  it('computes expiry status', () => {
    const now = new Date('2024-01-01T00:00:00Z');
    const t = now.getTime() / 1000;
    expect(jwtStatus({ exp: t - 1 }, now).kind).toBe('expired');
    expect(jwtStatus({ exp: t + 60 }, now).kind).toBe('valid');
    expect(jwtStatus({ nbf: t + 60 }, now).kind).toBe('not-yet-valid');
  });
});

describe('json', () => {
  it('formats, minifies and sorts', () => {
    expect(formatJson('{"b":1,"a":[1]}', 2, true)).toEqual({
      ok: true,
      value: '{\n  "a": [\n    1\n  ],\n  "b": 1\n}',
    });
    expect(formatJson('{"a":1}', 'tab')).toEqual({
      ok: true,
      value: '{\n\t"a": 1\n}',
    });
    expect(minifyJson('{ "a" : [ 1 , 2 ] }')).toEqual({
      ok: true,
      value: '{"a":[1,2]}',
    });
  });

  it.each([
    ['{"a": 1,}', 'Trailing comma before "}"', 1, 9],
    ['{\n  "a": 1,\n  "b": [1, 2,],\n}', 'Trailing comma before "]"', 3, 14],
    ["{'a': 1}", 'double quotes', 1, 2],
    ['{a: 1}', 'property names must be in double quotes', 1, 2],
    ['{"a" 1}', 'Expected ":"', 1, 6],
    ['[1 2]', 'Expected "," or "]"', 1, 4],
    ['{"a": tru}', 'expected a value', 1, 7],
    ['{"a": "x', 'Unterminated string', 1, 9],
    ['{"a":1} x', 'after the end of the JSON value', 1, 9],
  ])('locates the error in %j', (input, message, line, column) => {
    const r = parseJson(input);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain(message);
    expect(r.at).toMatchObject({ line, column });
  });

  it('computes stats', () => {
    expect(jsonStats({ a: { b: [1, { c: 2 }] } })).toEqual({
      keys: 3,
      depth: 4,
      kind: 'object',
    });
    expect(jsonStats(null).kind).toBe('null');
  });
});

describe('epoch', () => {
  it('auto-detects units by digit count', () => {
    expect(detectUnit(10)).toBe('seconds');
    expect(detectUnit(13)).toBe('milliseconds');
    expect(detectUnit(16)).toBe('microseconds');
    expect(detectUnit(19)).toBe('nanoseconds');
  });

  it.each([
    ['1700000000', 'seconds'],
    ['1700000000000', 'milliseconds'],
    ['1700000000000000', 'microseconds'],
    ['1700000000000000000', 'nanoseconds'],
    ['2023-11-14T22:13:20Z', 'date'],
  ])('parses %s', (input, source) => {
    const r = parseTime(input);
    expect(r.ok && r.value.source).toBe(source);
    expect(r.ok && r.value.date.toISOString()).toBe('2023-11-14T22:13:20.000Z');
  });

  it('honours an explicit unit and rejects junk', () => {
    const r = parseTime('1700000000', 'milliseconds');
    expect(r.ok && r.value.date.toISOString()).toBe('1970-01-20T16:13:20.000Z');
    expect(parseTime('abc').ok).toBe(false);
    expect(parseTime('99999999999999999999999').ok).toBe(false);
  });

  it('formats relative times', () => {
    const now = new Date('2024-01-01T00:00:00Z');
    expect(relativeTime(new Date('2024-01-01T02:00:00Z'), now)).toBe(
      'in 2 hours'
    );
    expect(relativeTime(new Date('2023-12-29T00:00:00Z'), now)).toBe(
      '3 days ago'
    );
  });
});

describe('geo', () => {
  it('matches known WGS84 lengths', () => {
    expect(metersPerDegreeLat(0)).toBeCloseTo(110574, -1);
    expect(metersPerDegreeLon(0)).toBeCloseTo(111320, -1);
    expect(metersPerDegreeLon(60)).toBeCloseTo(55800, -2);
    expect(metersPerDegreeLon(90)).toBeLessThan(1);
  });

  it('parses decimal and DMS', () => {
    expect(parseDegrees('-33.5')).toBe(-33.5);
    expect(parseDegrees(`48°12'30"N`)).toBeCloseTo(48.208333, 5);
    expect(parseDegrees(`48°12'30"S`)).toBeCloseTo(-48.208333, 5);
    expect(parseDegrees('12 30 0 W')).toBe(-12.5);
    expect(parseDegrees('north')).toBeUndefined();
  });

  it('formats lengths with sensible units', () => {
    expect(formatLength(0.005)).toBe('5 mm');
    expect(formatLength(0.5)).toBe('50 cm');
    expect(formatLength(111.139)).toBe('111.14 m');
    expect(formatLength(55800)).toBe('55.8 km');
  });
});

describe('detectTools', () => {
  it.each([
    [`${b64url({ alg: 'HS256' })}.${b64url({ a: 1 })}.sig`, 'jwt'],
    ['{"a":1}', 'json'],
    ['1700000000', 'epoch'],
    ['https://x.com/?q=a%20b', 'url'],
    ['SGVsbG8gd29ybGQ=', 'base64'],
    ['48.2082', 'deg2m'],
    ['The quick brown fox jumps', 'count'],
  ])('suggests the right tool for %s', (input, tool) => {
    expect(detectTools(input)[0]).toBe(tool);
  });
});

describe('textStats', () => {
  it('counts characters, words, sentences, paragraphs and lines', () => {
    const s = textStats("Hello world. Don't panic!\n\nSecond paragraph here.");
    expect(s.words).toBe(7);
    expect(s.sentences).toBe(3);
    expect(s.paragraphs).toBe(2);
    expect(s.lines).toBe(3);
    expect(s.characters).toBe(49);
    expect(s.charactersNoSpaces).toBe(42);
  });

  it('counts emoji and accents as single characters but multiple bytes', () => {
    const s = textStats('café 👨‍👩‍👧');
    expect(s.characters).toBe(6);
    expect(s.bytes).toBe(24);
    expect(s.words).toBe(1);
  });

  it('handles empty text', () => {
    expect(textStats('')).toMatchObject({
      characters: 0,
      words: 0,
      lines: 0,
      sentences: 0,
    });
  });

  it('estimates reading time and lists frequent words', () => {
    const text = 'neon '.repeat(238);
    expect(textStats(text).readingSeconds).toBe(60);
    expect(formatDuration(60)).toBe('1 min');
    expect(formatDuration(80)).toBe('1 min 20 sec');
    expect(topWords('the cat and the cat and a dog')).toEqual([
      ['cat', 2],
      ['dog', 1],
    ]);
  });
});
