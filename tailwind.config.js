/** @type {import('tailwindcss').Config} */

// Colours are CSS variables (see src/styles/global.css) so one class works in
// both themes: neon on dark, deeper readable variants on light.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        raised: v('raised'),
        fg: v('fg'),
        muted: v('muted'),
        line: v('line'),
        neon: {
          cyan: v('neon-cyan'),
          pink: v('neon-pink'),
          lime: v('neon-lime'),
          violet: v('neon-violet'),
          yellow: v('neon-yellow'),
          orange: v('neon-orange'),
          blue: v('neon-blue'),
        },
        danger: v('danger'),
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'glow-cyan': '0 0 24px -4px rgb(var(--neon-cyan) / var(--glow))',
        'glow-pink': '0 0 24px -4px rgb(var(--neon-pink) / var(--glow))',
        'glow-lime': '0 0 24px -4px rgb(var(--neon-lime) / var(--glow))',
        'glow-violet': '0 0 24px -4px rgb(var(--neon-violet) / var(--glow))',
        'glow-yellow': '0 0 24px -4px rgb(var(--neon-yellow) / var(--glow))',
        'glow-orange': '0 0 24px -4px rgb(var(--neon-orange) / var(--glow))',
        'glow-blue': '0 0 24px -4px rgb(var(--neon-blue) / var(--glow))',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.25s ease-out both',
      },
    },
  },
  plugins: [],
};
