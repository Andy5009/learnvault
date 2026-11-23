import { db, openDatabase } from './db';
import { supabase } from './supabase';

export async function syncOfflineData() {
  if (!navigator.onLine) return;

  try {
    await openDatabase();
    // 1. Sync Unsynced Borrowers
    const unsyncedBorrowers = await db.borrowers.filter(b => !b.synced).toArray();

    for (const borrower of unsyncedBorrowers) {
      const tempId = borrower.id;

      const { data, error } = await supabase
        .from('borrowers')
        .insert([{
          full_name: borrower.full_name,
          phone_number: borrower.phone_number || null,
        }])
        .select()
        .single();

      if (!error && data) {
        const realId = String(data.id);

        // Update any offline loans created for this temporary borrower ID
        const pendingLoans = await db.loans.filter(l => l.borrower_id === tempId).toArray();
        for (const loan of pendingLoans) {
          await db.loans.update(loan.id, { borrower_id: realId });
        }

        // Replace temporary local record with real Supabase ID in Dexie
        await db.borrowers.delete(tempId);
        await db.borrowers.put({
          ...borrower,
          id: realId,
          synced: true,
        });
      }
    }

    // 2. Sync Unsynced Loans
    const unsyncedLoans = await db.loans.filter(l => !l.synced).toArray();

    for (const loan of unsyncedLoans) {
      const tempId = loan.id;

      const { data, error } = await supabase
        .from('loans')
        .insert([{
          borrower_id: loan.borrower_id,
          principal_amount: loan.principal_amount,
          interest_rate: loan.interest_rate,
          duration_days: loan.duration_days,
          remaining_balance: loan.remaining_balance,
          status: loan.status,
          created_at: loan.created_at,
        }])
        .select()
        .single();

      if (!error && data) {
        const realId = String(data.id);

        // Update any offline repayments created for this temporary loan ID
        const pendingRepayments = await db.repayments.filter(r => r.loan_id === tempId).toArray();
        for (const repayment of pendingRepayments) {
          if (repayment.id) {
            await db.repayments.update(repayment.id, { loan_id: realId });
          }
        }

        // Replace temporary local record with real Supabase ID in Dexie
        await db.loans.delete(tempId);
        await db.loans.put({
          ...loan,
          id: realId,
          synced: true,
        });
      }
    }

    // 3. Sync Unsynced Repayments
    const unsyncedRepayments = await db.repayments.filter(r => !r.synced).toArray();

    for (const payment of unsyncedRepayments) {
      const { error: payError } = await supabase
        .from('repayments')
        .insert([{
          loan_id: payment.loan_id,
          amount_paid: payment.amount_paid,
        }]);

      if (!payError) {
        // Fetch current remote balance from Supabase
        const { data: loan } = await supabase
          .from('loans')
          .select('remaining_balance, principal_amount')
          .eq('id', payment.loan_id)
          .single();

        if (loan) {
          const currentBal = loan.remaining_balance ?? loan.principal_amount;
          const nextBal = Math.max(0, currentBal - payment.amount_paid);
          const nextStatus = nextBal <= 0 ? 'Settled' : 'Active';

          await supabase
            .from('loans')
            .update({
              remaining_balance: nextBal,
              status: nextStatus,
            })
            .eq('id', payment.loan_id);

          await db.loans.update(payment.loan_id, {
            remaining_balance: nextBal,
            status: nextStatus,
          });
        }

        if (payment.id) {
          await db.repayments.update(payment.id, { synced: true });
        }
      }
    }
  } catch (err) {
    console.error('Offline sync error:', err);
  }
}