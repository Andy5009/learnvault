'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import { db } from '../../lib/db';
import { refreshFromRemote } from '../../lib/data-service';
import { useOfflineSync } from '../../lib/use-offline-sync';
import { StatCard, StatCardSkeleton } from '../components/ui/stat-card';
import { Card } from '../components/ui/card';
import { IconWallet, IconChart, IconUsers } from '../components/ui/icons';

export default function DashboardOverview() {
  const [totalLent, setTotalLent] = useState(0);
  const [totalProfit, setTotalProfit] = useState(0);
  const [activeLoansCount, setActiveLoansCount] = useState(0);
  const [borrowerCount, setBorrowerCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      await refreshFromRemote();

      const [localLoans, localBorrowers] = await Promise.all([
        db.loans.toArray(),
        db.borrowers.toArray(),
      ]);

      const activeLoans = localLoans.filter(l => l.status === 'Active');
      const runningPrincipal = activeLoans.reduce(
        (acc, loan) => acc + Number(loan.remaining_balance ?? loan.principal_amount ?? 0),
        0
      );
      const projectedInterest = activeLoans.reduce((acc, loan) => {
        const balance = Number(loan.remaining_balance ?? loan.principal_amount ?? 0);
        const rate = Number(loan.interest_rate || 0);
        return acc + balance * (rate / 100);
      }, 0);

      setTotalLent(runningPrincipal);
      setTotalProfit(projectedInterest);
      setActiveLoansCount(activeLoans.length);
      setBorrowerCount(localBorrowers.length);
    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useOfflineSync(fetchStats);

  return (
    <div className="space-y-8">
      <div className="animate-fade-in">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight theme-heading">Portfolio Overview</h1>
          <p className="theme-muted text-sm mt-1">Summary of your lending portfolio — works offline after first sync</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map(i => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Capital On Street"
            value={`E ${totalLent.toLocaleString()}`}
            icon={<IconWallet className="w-5 h-5" />}
            accent="indigo"
          />
          <StatCard
            label="Projected Margin"
            value={`E ${totalProfit.toLocaleString()}`}
            icon={<IconChart className="w-5 h-5" />}
            accent="emerald"
            delay={1}
          />
          <StatCard
            label="Active Loans"
            value={activeLoansCount}
            icon={<IconWallet className="w-5 h-5" />}
            accent="amber"
            delay={2}
          />
          <StatCard
            label="Total Borrowers"
            value={borrowerCount}
            icon={<IconUsers className="w-5 h-5" />}
            accent="rose"
            delay={3}
          />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in-delay-2">
        <Link href="/dashboard/loans" className="group">
          <Card className="hover:border-indigo-500/30 transition-all duration-300 cursor-pointer h-full">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400 group-hover:bg-indigo-500/20 transition-colors">
                <IconWallet className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold theme-heading group-hover:text-indigo-500 dark:group-hover:text-indigo-300 transition-colors">
                  Issue a Loan
                </h3>
                <p className="text-sm theme-muted mt-0.5">Release capital and track repayments</p>
              </div>
            </div>
          </Card>
        </Link>
        <Link href="/dashboard/borrowers" className="group">
          <Card className="hover:border-emerald-500/30 transition-all duration-300 cursor-pointer h-full">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400 group-hover:bg-emerald-500/20 transition-colors">
                <IconUsers className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold theme-heading group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors">
                  Add Borrower
                </h3>
                <p className="text-sm theme-muted mt-0.5">Register a new client profile</p>
              </div>
            </div>
          </Card>
        </Link>
      </div>
    </div>
  );
}
