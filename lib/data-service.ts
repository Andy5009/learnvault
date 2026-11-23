import { db, openDatabase, type LocalLoan, type LocalRepayment } from './db';
import { supabase } from './supabase';
import { formatDisplayDate } from './date-utils';

export const LATE_PAYMENT_DAYS = 40;

export interface LoanDisplay {
  id: string;
  borrower_id: string;
  principal_amount: number;
  interest_rate: number;
  duration_days: number;
  status: string;
  remaining_balance: number;
  borrower_name: string;
  accrued_interest: number;
  late_interest: number;
  total_repayment: number;
  days_elapsed: number;
  days_since_payment: number;
  created_at: string;
  date_label: string;
  amount_paid: number;
  balance_left: number;
  is_pending?: boolean;
  is_late?: boolean;
}

export interface BorrowerDisplay {
  id: string;
  full_name: string;
  phone_number?: string;
  created_at: string;
  date_label: string;
  is_pending?: boolean;
  total_borrowed: number;
  amount_paid: number;
  balance_left: number;
  active_loans: number;
}

export function computeLoanDisplay(
  loan: LocalLoan,
  borrowerName: string,
  repayments: LocalRepayment[]
): LoanDisplay {
  const p = Number(loan.principal_amount || 0);
  const rRate = Number(loan.interest_rate || 0);
  const dDays = Number(loan.duration_days || 30);

  const startDate = loan.created_at ? new Date(loan.created_at) : new Date();
  const today = new Date();
  const rawDays = Math.floor(
    Math.abs(today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  // Full interest applied when the loan is issued
  const contractInterest = p * (rRate / 100);
  const totalRepayment = p + contractInterest;

  const loanRepayments = repayments.filter(r => r.loan_id === loan.id);
  const amountPaid = loanRepayments.reduce((sum, r) => sum + r.amount_paid, 0);

  const lastPaymentDate = loanRepayments.length
    ? loanRepayments.reduce((latest, r) => {
        const t = new Date(r.created_at).getTime();
        return t > latest ? t : latest;
      }, 0)
    : startDate.getTime();

  const daysSincePayment = Math.floor(
    (today.getTime() - lastPaymentDate) / (1000 * 60 * 60 * 24)
  );

  // Base owed = principal + contract interest − payments
  const baseOwed = Math.max(0, totalRepayment - amountPaid);

  // After 40 days without payment, add another interest charge on the balance
  let lateInterest = 0;
  if (loan.status === 'Active' && baseOwed > 0 && daysSincePayment >= LATE_PAYMENT_DAYS) {
    lateInterest = Math.round(baseOwed * (rRate / 100));
  }

  const balanceLeft =
    loan.status === 'Settled' || baseOwed === 0 ? 0 : baseOwed + lateInterest;

  return {
    id: loan.id,
    borrower_id: loan.borrower_id,
    principal_amount: p,
    interest_rate: rRate,
    duration_days: dDays,
    status: balanceLeft === 0 ? 'Settled' : loan.status,
    remaining_balance: Math.round(balanceLeft),
    borrower_name: borrowerName,
    accrued_interest: Math.round(contractInterest),
    late_interest: lateInterest,
    total_repayment: Math.round(totalRepayment),
    days_elapsed: rawDays,
    days_since_payment: daysSincePayment,
    created_at: loan.created_at,
    date_label: formatDisplayDate(loan.created_at),
    amount_paid: Math.round(amountPaid),
    balance_left: Math.round(balanceLeft),
    is_pending: !loan.synced,
    is_late: daysSincePayment >= LATE_PAYMENT_DAYS && baseOwed > 0,
  };
}

async function cacheRemoteRepayments(remoteRepayments: Array<{
  loan_id: string | number;
  amount_paid: number | string;
  created_at?: string;
}>) {
  const syncedLocal = await db.repayments.filter(r => r.synced).toArray();

  for (const r of remoteRepayments) {
    const loanId = String(r.loan_id);
    const amount = Number(r.amount_paid);
    const createdAt = r.created_at || new Date().toISOString();

    const alreadyCached = syncedLocal.some(
      rep =>
        rep.loan_id === loanId &&
        rep.amount_paid === amount &&
        rep.created_at === createdAt
    );

    if (!alreadyCached) {
      await db.repayments.add({
        loan_id: loanId,
        amount_paid: amount,
        synced: true,
        created_at: createdAt,
      });
    }
  }
}

/** Pull latest Supabase data into Dexie so the installed PWA works offline. */
export async function refreshFromRemote() {
  if (!navigator.onLine) return;

  try {
    await openDatabase();
    const [{ data: bData }, { data: lData }, { data: rData }] = await Promise.all([
      supabase.from('borrowers').select('id, full_name, phone_number, created_at'),
      supabase.from('loans').select('*'),
      supabase.from('repayments').select('loan_id, amount_paid, created_at'),
    ]);

    if (bData && bData.length > 0) {
      await db.borrowers.bulkPut(
        bData.map(b => ({
          id: String(b.id),
          full_name: b.full_name,
          phone_number: b.phone_number || undefined,
          synced: true,
          created_at: b.created_at || new Date().toISOString(),
        }))
      );
    }

    if (lData && lData.length > 0) {
      await db.loans.bulkPut(
        lData.map(l => ({
          id: String(l.id),
          borrower_id: String(l.borrower_id),
          principal_amount: Number(l.principal_amount),
          interest_rate: Number(l.interest_rate),
          duration_days: Number(l.duration_days),
          remaining_balance: Number(l.remaining_balance),
          status: l.status,
          created_at: l.created_at || new Date().toISOString(),
          synced: true,
        }))
      );
    }

    if (rData && rData.length > 0) {
      await cacheRemoteRepayments(rData);
    }
  } catch (err) {
    console.error('Failed to refresh from Supabase:', err);
  }
}

export async function loadBorrowersWithLedger(): Promise<BorrowerDisplay[]> {
  await openDatabase();
  const [localBorrowers, localLoans, allRepayments] = await Promise.all([
    db.borrowers.toArray(),
    db.loans.toArray(),
    db.repayments.toArray(),
  ]);

  const loanDisplays = localLoans.map(l => {
    const borrower = localBorrowers.find(b => b.id === l.borrower_id);
    return computeLoanDisplay(l, borrower?.full_name ?? 'Unknown Client', allRepayments);
  });

  return localBorrowers.map(b => {
    const borrowerLoans = loanDisplays.filter(l => l.borrower_id === b.id);
    return {
      id: b.id,
      full_name: b.full_name,
      phone_number: b.phone_number,
      created_at: b.created_at,
      date_label: formatDisplayDate(b.created_at),
      is_pending: !b.synced,
      total_borrowed: borrowerLoans.reduce((sum, l) => sum + l.principal_amount, 0),
      amount_paid: borrowerLoans.reduce((sum, l) => sum + l.amount_paid, 0),
      balance_left: borrowerLoans
        .filter(l => l.status === 'Active')
        .reduce((sum, l) => sum + l.balance_left, 0),
      active_loans: borrowerLoans.filter(l => l.status === 'Active').length,
    };
  }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function loadLoanLedger(): Promise<{
  borrowers: Array<{ id: string; full_name: string }>;
  loans: LoanDisplay[];
}> {
  await openDatabase();
  const [localBorrowers, localLoans, allRepayments] = await Promise.all([
    db.borrowers.toArray(),
    db.loans.toArray(),
    db.repayments.toArray(),
  ]);

  const borrowers = localBorrowers.map(b => ({
    id: b.id,
    full_name: b.full_name,
  }));

  const loans = localLoans
    .map(l => {
      const borrower = localBorrowers.find(b => b.id === l.borrower_id);
      return computeLoanDisplay(l, borrower?.full_name ?? 'Unknown Client', allRepayments);
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return { borrowers, loans };
}

export async function saveBorrowerLocally(fullName: string, phone: string) {
  if (!navigator.onLine) {
    await db.borrowers.add({
      id: crypto.randomUUID(),
      full_name: fullName,
      phone_number: phone || undefined,
      synced: false,
      created_at: new Date().toISOString(),
    });
    return { offline: true };
  }

  const { data, error } = await supabase
    .from('borrowers')
    .insert([{ full_name: fullName, phone_number: phone || null }])
    .select()
    .single();

  if (error || !data) throw error ?? new Error('Failed to save borrower');

  await db.borrowers.put({
    id: String(data.id),
    full_name: data.full_name,
    phone_number: data.phone_number || undefined,
    synced: true,
    created_at: data.created_at || new Date().toISOString(),
  });

  return { offline: false };
}

export async function saveLoanLocally(params: {
  borrowerId: string;
  principal: number;
  rate: number;
  duration: number;
}) {
  const contractInterest = params.principal * (params.rate / 100);
  const totalOwed = params.principal + contractInterest;

  const newLoanData = {
    borrower_id: params.borrowerId,
    principal_amount: params.principal,
    interest_rate: params.rate,
    duration_days: params.duration,
    remaining_balance: totalOwed,
    status: 'Active',
    created_at: new Date().toISOString(),
  };

  if (!navigator.onLine) {
    await db.loans.add({
      id: crypto.randomUUID(),
      ...newLoanData,
      synced: false,
    });
    return { offline: true };
  }

  const { data, error } = await supabase.from('loans').insert([newLoanData]).select().single();
  if (error || !data) throw error ?? new Error('Failed to save loan');

  await db.loans.put({
    id: String(data.id),
    ...newLoanData,
    synced: true,
  });

  return { offline: false };
}

export async function savePaymentLocally(loan: LoanDisplay, amount: number) {
  const newAmountPaid = loan.amount_paid + amount;
  const baseOwed = Math.max(0, loan.total_repayment - newAmountPaid);
  const nextStatus = baseOwed <= 0 ? 'Settled' : 'Active';

  if (!navigator.onLine) {
    await db.repayments.add({
      loan_id: loan.id,
      amount_paid: amount,
      synced: false,
      created_at: new Date().toISOString(),
    });
    await db.loans.update(loan.id, {
      remaining_balance: baseOwed,
      status: nextStatus,
    });
    return { offline: true };
  }

  await supabase.from('repayments').insert([{ loan_id: loan.id, amount_paid: amount }]);
  await supabase
    .from('loans')
    .update({ remaining_balance: baseOwed, status: nextStatus })
    .eq('id', loan.id);

  await db.repayments.add({
    loan_id: loan.id,
    amount_paid: amount,
    synced: true,
    created_at: new Date().toISOString(),
  });
  await db.loans.update(loan.id, {
    remaining_balance: baseOwed,
    status: nextStatus,
  });

  return { offline: false };
}
