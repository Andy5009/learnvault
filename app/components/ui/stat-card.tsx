import { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  accent: 'indigo' | 'emerald' | 'amber' | 'rose';
  delay?: number;
}

const accents = {
  indigo: 'from-indigo-500/20 to-indigo-600/5 text-indigo-400 border-indigo-500/20',
  emerald: 'from-emerald-500/20 to-emerald-600/5 text-emerald-400 border-emerald-500/20',
  amber: 'from-amber-500/20 to-amber-600/5 text-amber-400 border-amber-500/20',
  rose: 'from-rose-500/20 to-rose-600/5 text-rose-400 border-rose-500/20',
};

export function StatCard({ label, value, icon, accent, delay = 0 }: StatCardProps) {
  const delayClass = delay === 1 ? 'animate-fade-in-delay-1' : delay === 2 ? 'animate-fade-in-delay-2' : delay === 3 ? 'animate-fade-in-delay-3' : 'animate-fade-in';

  return (
    <div className={`glass-panel rounded-2xl p-6 border bg-gradient-to-br ${accents[accent]} ${delayClass}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium theme-muted uppercase tracking-wider">{label}</p>
          <p className={`text-3xl font-bold mt-2 tracking-tight ${accents[accent].split(' ').find(c => c.startsWith('text-'))}`}>
            {value}
          </p>
        </div>
        <div className={`p-2.5 rounded-xl ${accents[accent].split(' ').find(c => c.startsWith('text-'))}`} style={{ background: 'var(--surface-raised)' }}>
          {icon}
        </div>
      </div>
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="glass-panel rounded-2xl p-6">
      <div className="skeleton h-3 w-24 rounded mb-4" />
      <div className="skeleton h-9 w-32 rounded" />
    </div>
  );
}
