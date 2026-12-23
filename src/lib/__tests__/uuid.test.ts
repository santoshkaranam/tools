/**
 * @jest-environment node
 */
import { detectTools } from '../detect';
import {
  DEFAULT_FORMAT,
  formatUuid,
  generate,
  inspectUuid,
  MAX,
  NAMESPACES,
  NIL,
  uuidV1,
  uuidV4,
  uuidV5,
  uuidV7,
} from '../uuid';

const RFC =
  /^[0-9a-f]{8}-[0-9a-f]{4}-([1-8])[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('generation', () => {
  it.each([
    ['v4', uuidV4, '4'],
    ['v7', () => uuidV7(), '7'],
    ['v1', () => uuidV1(), '1'],
  ])('%s has the right version and variant', (_, fn, v) => {
    for (let i = 0; i < 200; i += 1) {
      const u = fn();
      expect(u).toMatch(RFC);
      expect(u[14]).toBe(v);
    }
  });

  it('produces unique values in bulk', () => {
    (['v4', 'v7', 'v1'] as const).forEach((v) => {
      const list = generate(v, 1000);
      expect(new Set(list).size).toBe(1000);
    });
  });

  it('keeps v7 sorted even within the same millisecond', () => {
    const list = generate('v7', 1000);
    expect([...list].sort()).toEqual(list);
  });

  it('clamps the count and supports nil/max', () => {
    expect(generate('v4', 5000)).toHaveLength(1000);
    expect(generate('v4', 0)).toHaveLength(1);
    expect(generate('nil', 2)).toEqual([NIL, NIL]);
    expect(generate('max', 1)).toEqual([MAX]);
  });

  it('matches the RFC v5 test vector', async () => {
    await expect(uuidV5('www.example.com', NAMESPACES.DNS)).resolves.toBe(
      '2ed6657d-e927-568b-95e1-2665a8aea6a2'
    );
  });
});

describe('formatting', () => {
  const u = '123e4567-e89b-12d3-a456-426614174000';

  it('applies every option', () => {
    expect(formatUuid(u, DEFAULT_FORMAT)).toBe(u);
    expect(
      formatUuid(u, { ...DEFAULT_FORMAT, uppercase: true, braces: true })
    ).toBe('{123E4567-E89B-12D3-A456-426614174000}');
    expect(
      formatUuid(u, { ...DEFAULT_FORMAT, hyphens: false, quotes: 'double' })
    ).toBe('"123e4567e89b12d3a456426614174000"');
    expect(formatUuid(u, { ...DEFAULT_FORMAT, urn: true })).toBe(
      `urn:uuid:${u}`
    );
  });
});

describe('inspection', () => {
  it('reads the version, variant and v7 timestamp', () => {
    const t = Date.UTC(2024, 0, 2, 3, 4, 5, 678);
    const r = inspectUuid(uuidV7(t + 10_000_000));
    expect(r.ok && r.value.version).toBe(7);
    const fixed = inspectUuid('018cc251-f400-7000-8000-000000000000');
    expect(fixed.ok && fixed.value.timestamp?.toISOString()).toBe(
      '2024-01-01T00:00:00.000Z'
    );
    expect(fixed.ok && fixed.value.variant).toBe('RFC 9562 / RFC 4122');
    expect(t).toBeGreaterThan(0);
  });

  it('reads the v1 timestamp', () => {
    const r = inspectUuid('c232ab00-9414-11ec-b3c8-9f6bdeced846');
    expect(r.ok && r.value.version).toBe(1);
    expect(r.ok && r.value.timestamp?.toISOString()).toBe(
      '2022-02-22T19:22:22.000Z'
    );
  });

  it.each([
    '{123E4567-E89B-12D3-A456-426614174000}',
    'urn:uuid:123e4567-e89b-12d3-a456-426614174000',
    '"123e4567e89b12d3a456426614174000"',
  ])('accepts %s', (input) => {
    const r = inspectUuid(input);
    expect(r.ok && r.value.canonical).toBe(
      '123e4567-e89b-12d3-a456-426614174000'
    );
  });

  it('recognises nil, max and Microsoft variant GUIDs', () => {
    expect(inspectUuid(NIL)).toMatchObject({
      ok: true,
      value: { special: 'nil' },
    });
    expect(inspectUuid(MAX)).toMatchObject({
      ok: true,
      value: { special: 'max' },
    });
    const ms = inspectUuid('00000000-0000-0000-c000-000000000046');
    expect(ms.ok && ms.value.variant).toMatch(/Microsoft/);
  });

  it('explains invalid input', () => {
    expect(inspectUuid('123').ok).toBe(false);
    const r = inspectUuid('123e4567e-89b-12d3-a456-426614174000');
    expect(!r.ok && r.error).toMatch(/8-4-4-4-12/);
  });

  it('is suggested on the landing page', () => {
    expect(detectTools('{123E4567-E89B-12D3-A456-426614174000}')[0]).toBe(
      'uuid'
    );
  });
});
