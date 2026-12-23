import { MoonIcon, SunIcon } from '@heroicons/react/24/outline';

import { setTheme, useTheme } from '@/lib/theme';

export function ThemeToggle() {
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className="inline-flex size-9 items-center justify-center rounded-lg border border-line bg-raised text-fg transition hover:border-neon-yellow hover:text-neon-yellow"
      aria-label={theme ? `Switch to ${next} mode` : 'Toggle colour theme'}
      title={theme ? `Switch to ${next} mode` : undefined}
      data-testid="theme-toggle"
    >
      {/* Render both icons and let CSS pick, so SSR markup is stable. */}
      <SunIcon className="hidden size-5 dark:block" aria-hidden="true" />
      <MoonIcon className="size-5 dark:hidden" aria-hidden="true" />
    </button>
  );
}
