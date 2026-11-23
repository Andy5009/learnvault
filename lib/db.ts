import Dexie, { Table } from 'dexie';

export interface LocalBorrower {
  id: string;
  full_name: string;
  phone_number?: string;
  synced: boolean;
  created_at: string;
}

export interface LocalLoan {
  id: string;
  borrower_id: string;
  principal_amount: number;
  interest_rate: number;
  duration_days: number;
  remaining_balance: number;
  status: string;
  created_at: string;
  synced: boolean;
}

export interface LocalRepayment {
  id?: number;
  loan_id: string;
  amount_paid: number;
  synced: boolean;
  created_at: string;
}

const DB_NAME = 'ShylockOfflineDB_v3';

export class OfflineDatabase extends Dexie {
  borrowers!: Table<LocalBorrower>;
  loans!: Table<LocalLoan>;
  repayments!: Table<LocalRepayment>;

  constructor() {
    super(DB_NAME);

    // Fresh schema — string UUID keys for Supabase sync
    this.version(1).stores({
      borrowers: 'id, synced, created_at',
      loans: 'id, borrower_id, status, synced',
      repayments: '++id, loan_id, synced, created_at',
    });
  }
}

export const db = new OfflineDatabase();

/** Remove legacy DBs that fail migration (v1 auto-increment → v2 string id). */
export async function migrateLegacyDatabases() {
  if (typeof indexedDB === 'undefined') return;

  for (const legacyName of ['ShylockOfflineDB', 'ShylockOfflineDB_v2']) {
    try {
      await Dexie.delete(legacyName);
    } catch {
      // ignore — database may not exist
    }
  }
}

export async function openDatabase() {
  await migrateLegacyDatabases();
  return db.open();
}

if (typeof window !== 'undefined') {
  void openDatabase().catch(err => {
    console.error('Failed to open offline database:', err);
  });
}
