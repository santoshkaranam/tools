/**
 * @jest-environment node
 */
import {
  contrastRatio,
  formatHsl,
  formatOklch,
  formatRgb,
  harmony,
  hexToRgb,
  hslToRgb,
  nearestCssName,
  nearestTailwind,
  PALETTES,
  parseColor,
  rgbToHsl,
  shades,
  toCssVars,
  toHex,
  wcagRating,
} from '../color';
import { detectTools } from '../detect';

const hexOf = (input: string) => {
  const r = parseColor(input);
  return r.ok ? toHex(r.value) : r.error;
};

describe('parseColor', () => {
  it.each([
    ['#ff2ec4', '#ff2ec4'],
    ['FF2EC4', '#ff2ec4'],
    ['#f0c', '#ff00cc'],
    ['#ff2ec480', '#ff2ec4'],
    ['rgb(255, 46, 196)', '#ff2ec4'],
    ['rgba(255 46 196 / 50%)', '#ff2ec4'],
    ['255, 46, 196', '#ff2ec4'],
    ['rgb(100%, 0%, 0%)', '#ff0000'],
    ['hsl(120, 100%, 50%)', '#00ff00'],
    ['hsl(240deg 100% 50%)', '#0000ff'],
    ['hotpink', '#ff69b4'],
    ['Rebecca Purple', '#663399'],
  ])('%s → %s', (input, expected) => {
    expect(hexOf(input)).toBe(expected);
  });

  it('rejects junk with a helpful message', () => {
    const r = parseColor('not a color');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/Try #ff2ec4/);
    expect(parseColor('').ok).toBe(false);
  });
});

describe('conversions', () => {
  it('round-trips HSL', () => {
    const rgb = hexToRgb('#3498db');
    expect(toHex(hslToRgb(rgbToHsl(rgb)))).toBe('#3498db');
  });

  it('formats every notation', () => {
    const rgb = hexToRgb('#ff0000');
    expect(formatRgb(rgb)).toBe('rgb(255, 0, 0)');
    expect(formatHsl(rgb)).toBe('hsl(0, 100%, 50%)');
    expect(formatOklch(rgb)).toBe('oklch(62.8% 0.258 29.2)');
  });
});

describe('contrast', () => {
  it('matches WCAG reference values', () => {
    const white = hexToRgb('#ffffff');
    expect(contrastRatio(hexToRgb('#000000'), white)).toBeCloseTo(21, 5);
    expect(contrastRatio(hexToRgb('#777777'), white)).toBeCloseTo(4.48, 2);
    expect(wcagRating(21)).toBe('AAA');
    expect(wcagRating(4.6)).toBe('AA');
    expect(wcagRating(3.2)).toBe('AA Large');
    expect(wcagRating(2)).toBe('Fail');
  });
});

describe('generated palettes', () => {
  it('builds 11 shades with the color at 500', () => {
    const s = shades(hexToRgb('#3b82f6'));
    expect(s).toHaveLength(11);
    expect(s[5]).toEqual({ name: '500', hex: '#3b82f6' });
    expect(toCssVars(s.slice(0, 1), 'brand')).toBe(
      ':root {\n  --brand-50: #f5f9ff;\n}'
    );
  });

  it('rotates hues for harmonies', () => {
    expect(
      harmony(hexToRgb('#ff0000'), 'complementary').map((s) => s.hex)
    ).toEqual(['#ff0000', '#00ffff']);
    expect(harmony(hexToRgb('#ff0000'), 'triadic')).toHaveLength(3);
    expect(harmony(hexToRgb('#ff0000'), 'monochromatic')).toHaveLength(6);
  });

  it('ships the expected palettes', () => {
    const count = (id: string) =>
      PALETTES.find((p) => p.id === id)!.groups.reduce(
        (n, g) => n + g.swatches.length,
        0
      );
    expect(count('tailwind')).toBe(22 * 11);
    expect(count('css')).toBe(148);
    expect(count('websafe')).toBe(216);
  });
});

describe('nearest names', () => {
  it('finds exact and approximate matches', () => {
    expect(nearestTailwind(hexToRgb('#3b82f6'))).toMatchObject({
      name: 'blue-500',
      distance: 0,
    });
    expect(nearestCssName(hexToRgb('#ff69b4')).name).toBe('hotpink');
    expect(nearestCssName(hexToRgb('#fe0000')).name).toBe('red');
  });

  it('is suggested on the landing page for color values', () => {
    expect(detectTools('#ff2ec4')[0]).toBe('color');
    expect(detectTools('rgb(1, 2, 3)')[0]).toBe('color');
  });
});
