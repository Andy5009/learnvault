'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '../../../lib/supabase';
import { IconChart, IconUsers, IconWallet, IconLogout, IconMenu, IconClose } from '../ui/icons';
import { Button } from '../ui/button';
import { ThemeToggle } from '../theme-toggle';

const navItems = [
  { href: '/dashboard', label: 'Overview', icon: IconChart, exact: true },
  { href: '/dashboard/borrowers', label: 'Borrowers', icon: IconUsers, exact: false },
  { href: '/dashboard/loans', label: 'Debt Ledger', icon: IconWallet, exact: false },
];

function isActive(pathname: string, href: string, exact: boolean) {
  return exact ? pathname === href : pathname.startsWith(href);
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const NavLinks = ({ onNavigate }: { onNavigate?: () => void }) => (
    <>
      {navItems.map(({ href, label, icon: Icon, exact }) => {
        const active = isActive(pathname, href, exact);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
              active
                ? 'bg-indigo-600/15 text-indigo-500 dark:text-indigo-300 border border-indigo-500/25 shadow-sm shadow-indigo-500/10'
                : 'theme-muted hover:theme-heading theme-surface-hover border border-transparent'
            }`}
          >
            <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-indigo-500 dark:text-indigo-400' : ''}`} />
            {label}
          </Link>
        );
      })}
    </>
  );

  return (
    <div className="min-h-screen app-gradient-bg theme-body flex">
      <aside className="hidden lg:flex w-64 flex-col fixed inset-y-0 left-0 border-r theme-border backdrop-blur-xl" style={{ background: 'var(--sidebar)' }}>
        <div className="p-6 border-b theme-border">
          <Link href="/dashboard" className="block">
            <h1 className="text-lg font-bold bg-gradient-to-r from-indigo-500 to-emerald-500 bg-clip-text text-transparent">
              Shylock Capital
            </h1>
            <p className="text-xs theme-muted mt-0.5">Lending portfolio manager</p>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          <NavLinks />
        </nav>

        <div className="p-4 border-t theme-border space-y-2">
          <ThemeToggle className="w-full justify-center" />
          <Button variant="ghost" size="sm" className="w-full justify-start text-red-500 dark:text-red-400 hover:text-red-400 hover:bg-red-500/10" onClick={handleSignOut}>
            <IconLogout className="w-4 h-4" />
            Sign Out
          </Button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r theme-border flex flex-col animate-fade-in" style={{ background: 'var(--surface)' }}>
            <div className="p-5 flex items-center justify-between border-b theme-border">
              <h1 className="text-base font-bold bg-gradient-to-r from-indigo-500 to-emerald-500 bg-clip-text text-transparent">
                Shylock Capital
              </h1>
              <button onClick={() => setMobileOpen(false)} className="p-2 rounded-lg theme-muted hover:theme-heading theme-surface-hover">
                <IconClose />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              <NavLinks onNavigate={() => setMobileOpen(false)} />
            </nav>
            <div className="p-4 border-t theme-border space-y-2">
              <ThemeToggle className="w-full justify-center" />
              <Button variant="ghost" size="sm" className="w-full justify-start text-red-500 dark:text-red-400" onClick={handleSignOut}>
                <IconLogout className="w-4 h-4" />
                Sign Out
              </Button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b theme-border backdrop-blur-xl" style={{ background: 'var(--sidebar)' }}>
          <button onClick={() => setMobileOpen(true)} className="p-2 rounded-lg theme-muted hover:theme-heading theme-surface-hover">
            <IconMenu />
          </button>
          <span className="text-sm font-semibold bg-gradient-to-r from-indigo-500 to-emerald-500 bg-clip-text text-transparent">
            Shylock Capital
          </span>
          <ThemeToggle />
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
