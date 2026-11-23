'use client';

import { useState, useCallback, useMemo } from 'react';
import { loadBorrowersWithLedger, saveBorrowerLocally } from '../../../lib/data-service';
import { useOfflineSync } from '../../../lib/use-offline-sync';
import { groupByMonth, formatDayLabel } from '../../../lib/date-utils';
import { Card, CardHeader } from '../../components/ui/card';
import { Field, Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { IconPlus, IconPhone, IconUsers } from '../../components/ui/icons';
import { StatCard } from '../../components/ui/stat-card';

export default function BorrowersPage() {
  const [borrowers, setBorrowers] = useState<Awaited<ReturnType<typeof loadBorrowersWithLedger>>>([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchBorrowers = useCallback(async () => {
    setLoading(true);
    const data = await loadBorrowersWithLedger();
    setBorrowers(data);
    setLoading(false);
  }, []);

  useOfflineSync(fetchBorrowers);

  const grouped = useMemo(() => groupByMonth(borrowers), [borrowers]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName) return;

    try {
      const result = await saveBorrowerLocally(fullName, phone);
      setMsg(
        result.offline
          ? `Saved on this device. "${fullName}" will sync when you're back online.`
          : `Added profile for "${fullName}"!`
      );
      setFullName('');
      setPhone('');
      await fetchBorrowers();
      setTimeout(() => setMsg(''), 4000);
    } catch {
      setMsg('Could not save borrower. Check your connection and try again.');
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const withPhone = borrowers.filter(b => b.phone_number).length;
  const totalOutstanding = borrowers.reduce((sum, b) => sum + b.balance_left, 0);
  const totalPaid = borrowers.reduce((sum, b) => sum + b.amount_paid, 0);

  return (
    <div className="space-y-8">
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight theme-heading">Borrower Management</h1>
        <p className="theme-muted text-sm mt-1">Records grouped by month and registration date</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Borrowers" value={borrowers.length} icon={<IconUsers className="w-5 h-5" />} accent="indigo" />
        <StatCard label="With Contact Info" value={withPhone} icon={<IconPhone className="w-5 h-5" />} accent="emerald" delay={1} />
        <StatCard label="Total Paid In" value={`E ${totalPaid.toLocaleString()}`} icon={<IconUsers className="w-5 h-5" />} accent="amber" delay={2} />
        <StatCard label="Still Owed" value={`E ${totalOutstanding.toLocaleString()}`} icon={<IconUsers className="w-5 h-5" />} accent="rose" delay={3} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="h-fit animate-fade-in-delay-1">
          <CardHeader title="Register New Profile" description="Saved with today's date" />
          {msg && (
            <div className="mb-4 p-3 rounded-xl text-sm font-medium border bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400">
              {msg}
            </div>
          )}
          <form onSubmit={handleRegister} className="space-y-4">
            <Field label="Full Name">
              <Input type="text" required placeholder="John Doe" value={fullName} onChange={e => setFullName(e.target.value)} />
            </Field>
            <Field label="Phone Number">
              <Input type="text" placeholder="+268 7xxx xxxx" value={phone} onChange={e => setPhone(e.target.value)} />
            </Field>
            <Button type="submit" variant="primary" className="w-full">
              <IconPlus className="w-4 h-4" />
              Save Profile
            </Button>
          </form>
        </Card>

        <Card padding="none" className="lg:col-span-2 animate-fade-in-delay-2">
          <div className="p-6 border-b theme-border">
            <CardHeader title="Borrower Records" description={`${borrowers.length} registered · sorted by date`} />
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2].map(i => <div key={i} className="skeleton h-14 rounded-xl" />)}
            </div>
          ) : borrowers.length === 0 ? (
            <div className="p-12 text-center">
              <div className="inline-flex p-4 rounded-2xl theme-muted mb-4" style={{ background: 'var(--surface-raised)' }}>
                <IconUsers className="w-8 h-8" />
              </div>
              <p className="theme-muted text-sm">No borrowers yet. Register your first profile to get started.</p>
            </div>
          ) : (
            <div className="divide-y theme-border">
              {grouped.map(month => (
                <section key={month.key}>
                  <div className="px-6 py-3 sticky top-0 z-10 border-b theme-border" style={{ background: 'var(--surface-raised)' }}>
                    <h3 className="text-sm font-bold theme-heading">{month.label}</h3>
                    <p className="text-xs theme-muted">{month.items.length} record{month.items.length !== 1 ? 's' : ''}</p>
                  </div>

                  <div className="divide-y theme-border">
                    {month.items.map(b => (
                      <div key={b.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 theme-surface-hover transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500/30 to-emerald-500/20 flex items-center justify-center text-sm font-bold text-indigo-500 dark:text-indigo-300 shrink-0">
                            {b.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium theme-heading truncate">{b.full_name}</p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs theme-muted mt-0.5">
                              <span className="font-medium text-indigo-500 dark:text-indigo-400">{formatDayLabel(b.created_at)}</span>
                              <span className="flex items-center gap-1">
                                <IconPhone className="w-3 h-3" />
                                {b.phone_number || 'No phone'}
                              </span>
                              {b.active_loans > 0 && (
                                <span className="text-amber-600 dark:text-amber-400">{b.active_loans} active loan{b.active_loans !== 1 ? 's' : ''}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4 sm:gap-6 text-right shrink-0">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider theme-muted">Borrowed</p>
                            <p className="text-sm font-semibold theme-heading">E {b.total_borrowed.toLocaleString()}</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider theme-muted">Paid</p>
                            <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">E {b.amount_paid.toLocaleString()}</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider theme-muted">Balance</p>
                            <p className="text-sm font-bold text-amber-600 dark:text-amber-400">E {b.balance_left.toLocaleString()}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
