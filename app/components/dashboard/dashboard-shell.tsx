import Link from 'next/link';
import { ThemeToggle } from '../theme-toggle';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen app-gradient-bg theme-body flex flex-col">
      <header className="border-b theme-border backdrop-blur-xl" style={{ background: 'var(--sidebar)' }}>
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 md:px-8">
          <Link href="/dashboard" className="text-lg font-bold bg-gradient-to-r from-indigo-500 to-emerald-500 bg-clip-text text-transparent">
            LearnVault
          </Link>
          <nav className="flex items-center gap-3">
            <Link href="/" className="text-sm theme-muted hover:theme-heading transition-colors">
              Explore library
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 py-8 md:p-8">
          {children}
      </main>
    </div>
  );
}
