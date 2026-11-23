'use client';

import { useState, useCallback, useMemo } from 'react';
import {
  loadLoanLedger,
  saveLoanLocally,
  savePaymentLocally,
  type LoanDisplay,
} from '../../../lib/data-service';
import { useOfflineSync } from '../../../lib/use-offline-sync';
import { groupByMonth, formatDayLabel, matchesDateSearch } from '../../../lib/date-utils';
import { Card, CardHeader } from '../../components/ui/card';
import { Field, Input, Select } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Modal, ModalActions } from '../../components/ui/modal';
import { IconWallet } from '../../components/ui/icons';

function LoanRow({ loan, onPay }: { loan: LoanDisplay; onPay: (l: LoanDisplay) => void }) {
  return (
    <tr className="theme-surface-hover transition-colors">
      <td className="px-4 sm:px-6 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-full bg-indigo-500/15 flex items-center justify-center text-xs font-bold text-indigo-500 dark:text-indigo-300 shrink-0">
            {loan.borrower_name.charAt(0)}
          </div>
          <div className="min-w-0">
            <p className="font-medium theme-heading truncate">{loan.borrower_name}</p>
            <p className="text-xs theme-muted">{formatDayLabel(loan.created_at)}</p>
          </div>
        </div>
      </td>
      <td className="px-4 sm:px-6 py-3.5 theme-heading font-medium whitespace-nowrap">
        E {loan.principal_amount.toLocaleString()}
      </td>
      <td className="px-4 sm:px-6 py-3.5 text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap">
        E {loan.amount_paid.toLocaleString()}
      </td>
      <td className="px-4 sm:px-6 py-3.5 text-amber-600 dark:text-amber-400 font-bold whitespace-nowrap">
        E {loan.balance_left.toLocaleString()}
      </td>
      <td className="px-4 sm:px-6 py-3.5 text-right whitespace-nowrap">
        {loan.status === 'Active' ? (
          <Button variant="primary" size="sm" onClick={() => onPay(loan)}>Pay</Button>
        ) : (
          <Badge variant="success">Settled</Badge>
        )}
      </td>
    </tr>
  );
}

function LoanCard({ loan, onPay }: { loan: LoanDisplay; onPay: (l: LoanDisplay) => void }) {
  return (
    <div className="px-4 py-3.5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-indigo-500/15 flex items-center justify-center text-sm font-bold text-indigo-500 dark:text-indigo-300 shrink-0">
            {loan.borrower_name.charAt(0)}
          </div>
          <div className="min-w-0">
            <p className="font-medium theme-heading truncate">{loan.borrower_name}</p>
            <p className="text-xs theme-muted">{formatDayLabel(loan.created_at)}</p>
          </div>
        </div>
        {loan.status === 'Settled' && <Badge variant="success">Settled</Badge>}
      </div>
      <div className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <p className="text-[10px] uppercase tracking-wide theme-muted">Principal</p>
          <p className="theme-heading font-medium">E {loan.principal_amount.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide theme-muted">Paid</p>
          <p className="text-emerald-600 dark:text-emerald-400 font-semibold">E {loan.amount_paid.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide theme-muted">Balance</p>
          <p className="text-amber-600 dark:text-amber-400 font-bold">E {loan.balance_left.toLocaleString()}</p>
        </div>
      </div>
      {loan.status === 'Active' && (
        <Button variant="primary" size="sm" className="w-full" onClick={() => onPay(loan)}>Record Payment</Button>
      )}
    </div>
  );
}

export default function LoansPage() {
  const [borrowers, setBorrowers] = useState<Array<{ id: string; full_name: string }>>([]);
  const [loans, setLoans] = useState<LoanDisplay[]>([]);
  const [selectedLoan, setSelectedLoan] = useState<LoanDisplay | null>(null);
  const [installmentAmount, setInstallmentAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [borrowerId, setBorrowerId] = useState('');
  const [principal, setPrincipal] = useState('');
  const [rate, setRate] = useState('30');
  const [duration, setDuration] = useState('30');

  const fetchLedger = useCallback(async () => {
    setLoading(true);
    const { borrowers: b, loans: l } = await loadLoanLedger();
    setBorrowers(b);
    setLoans(l);
    setLoading(false);
  }, []);

  useOfflineSync(fetchLedger);

  const filteredLoans = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return loans;
    return loans.filter(l =>
      l.borrower_name.toLowerCase().includes(q) || matchesDateSearch(l.created_at, q)
    );
  }, [loans, search]);

  const groupedLoans = useMemo(() => groupByMonth(filteredLoans), [filteredLoans]);

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrowerId || !principal) return;
    try {
      const result = await saveLoanLocally({
        borrowerId,
        principal: parseFloat(principal),
        rate: parseFloat(rate),
        duration: parseInt(duration),
      });
      setPrincipal('');
      await fetchLedger();
      if (result.offline) alert('Loan saved on this device. It will sync when you are back online.');
    } catch {
      alert('Could not issue loan. Check your connection and try again.');
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan || !installmentAmount) return;
    try {
      const result = await savePaymentLocally(selectedLoan, parseFloat(installmentAmount));
      setSelectedLoan(null);
      setInstallmentAmount('');
      await fetchLedger();
      if (result.offline) alert('Payment saved on this device. It will sync when you are back online.');
    } catch {
      alert('Could not record payment. Try again.');
    }
  };

  const activeCount = loans.filter(l => l.status === 'Active').length;
  const totalOutstanding = loans.filter(l => l.status === 'Active').reduce((acc, l) => acc + l.balance_left, 0);
  const totalPaid = loans.reduce((acc, l) => acc + l.amount_paid, 0);

  return (
    <div className="space-y-6 md:space-y-8" suppressHydrationWarning>
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight theme-heading">Debt & Capital Ledger</h1>
        <p className="theme-muted text-sm mt-1">Issue loans and track repayments</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
        <div className="glass-panel rounded-2xl p-4 md:p-5 border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 to-transparent">
          <p className="text-xs font-medium theme-muted uppercase tracking-wider">Active Loans</p>
          <p className="text-xl md:text-2xl font-bold text-indigo-500 dark:text-indigo-400 mt-1">{activeCount}</p>
        </div>
        <div className="glass-panel rounded-2xl p-4 md:p-5 border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 to-transparent">
          <p className="text-xs font-medium theme-muted uppercase tracking-wider">Total Paid In</p>
          <p className="text-xl md:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">E {totalPaid.toLocaleString()}</p>
        </div>
        <div className="glass-panel rounded-2xl p-4 md:p-5 border border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-transparent">
          <p className="text-xs font-medium theme-muted uppercase tracking-wider">Balance Left</p>
          <p className="text-xl md:text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">E {totalOutstanding.toLocaleString()}</p>
        </div>
      </div>

      <Card className="animate-fade-in-delay-1">
        <CardHeader title="Issue New Loan" description="Select a borrower and set loan terms" />
        <form onSubmit={handleCreateLoan} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <Field label="Select Client" className="md:col-span-2">
            <Select required value={borrowerId} onChange={e => setBorrowerId(e.target.value)}>
              <option value="">Choose profile...</option>
              {borrowers.map(b => <option key={b.id} value={b.id}>{b.full_name}</option>)}
            </Select>
          </Field>
          <Field label="Principal (E)">
            <Input type="number" required placeholder="Amount" value={principal} onChange={e => setPrincipal(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Rate %">
              <Input type="number" required value={rate} onChange={e => setRate(e.target.value)} className="text-center" />
            </Field>
            <Field label="Days">
              <Input type="number" required value={duration} onChange={e => setDuration(e.target.value)} className="text-center" />
            </Field>
          </div>
          <Button type="submit" variant="success" className="w-full h-[42px]">Release Capital</Button>
        </form>
      </Card>

      <Card padding="none" className="animate-fade-in-delay-2 overflow-hidden">
        <div className="p-4 md:p-6 border-b theme-border flex flex-col sm:flex-row sm:items-center gap-3">
          <h2 className="text-base font-semibold theme-heading shrink-0">Loan Ledger</h2>
          <Input
            type="search"
            placeholder="Search..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="sm:max-w-xs sm:ml-auto w-full"
          />
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2].map(i => <div key={i} className="skeleton h-14 rounded-xl" />)}
          </div>
        ) : loans.length === 0 ? (
          <div className="p-10 md:p-12 text-center">
            <div className="inline-flex p-4 rounded-2xl theme-muted mb-4" style={{ background: 'var(--surface-raised)' }}>
              <IconWallet className="w-8 h-8" />
            </div>
            <p className="theme-muted text-sm">No loans issued yet.</p>
          </div>
        ) : filteredLoans.length === 0 ? (
          <div className="p-10 text-center">
            <p className="theme-muted text-sm">No results for &ldquo;{search}&rdquo;</p>
          </div>
        ) : (
          <div className="divide-y theme-border">
            {groupedLoans.map(month => (
              <section key={month.key}>
                <div
                  className="px-4 md:px-6 py-2.5 border-b theme-border sticky top-0 z-10"
                  style={{ background: 'var(--surface-raised)' }}
                >
                  <h3 className="text-sm font-semibold theme-heading">{month.label}</h3>
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b theme-border theme-muted text-[11px] uppercase tracking-wider">
                        <th className="px-6 py-2.5 font-semibold">Borrower</th>
                        <th className="px-6 py-2.5 font-semibold">Principal</th>
                        <th className="px-6 py-2.5 font-semibold">Paid</th>
                        <th className="px-6 py-2.5 font-semibold">Balance</th>
                        <th className="px-6 py-2.5 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y theme-border">
                      {month.items.map(l => (
                        <LoanRow key={l.id} loan={l} onPay={setSelectedLoan} />
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y theme-border">
                  {month.items.map(l => (
                    <LoanCard key={l.id} loan={l} onPay={setSelectedLoan} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={!!selectedLoan}
        onClose={() => { setSelectedLoan(null); setInstallmentAmount(''); }}
        title="Record Payment"
        description={
          selectedLoan
            ? `${selectedLoan.borrower_name} · Balance E ${selectedLoan.balance_left.toLocaleString()}`
            : undefined
        }
      >
        <form onSubmit={handlePayment}>
          <Field label="Payment Amount (E)">
            <Input type="number" required step="0.01" autoFocus placeholder="Enter amount" value={installmentAmount} onChange={e => setInstallmentAmount(e.target.value)} />
          </Field>
          <ModalActions onCancel={() => { setSelectedLoan(null); setInstallmentAmount(''); }} submitLabel="Save Payment" />
        </form>
      </Modal>
    </div>
  );
}
