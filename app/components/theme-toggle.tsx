'use client';

import { useTheme } from './theme-provider';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-colors theme-border theme-muted hover:theme-surface-hover ${className}`}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {theme === 'dark' ? (
        <>
          <span aria-hidden>☀️</span>
          Light
        </>
      ) : (
        <>
          <span aria-hidden>🌙</span>
          Dark
        </>
      )}
    </button>
  );
}
