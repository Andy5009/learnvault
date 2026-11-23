# Shylock App — Setup Guide

## What you need (one-time)

1. **Supabase project** — free at [supabase.com](https://supabase.com)
2. **These tables** in Supabase SQL Editor:

```sql
create table borrowers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone_number text,
  created_at timestamptz default now()
);

create table loans (
  id uuid primary key default gen_random_uuid(),
  borrower_id uuid references borrowers(id) on delete cascade,
  principal_amount numeric not null,
  interest_rate numeric not null default 30,
  duration_days integer not null default 30,
  remaining_balance numeric not null,
  status text not null default 'Active',
  created_at timestamptz default now()
);

create table repayments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid references loans(id) on delete cascade,
  amount_paid numeric not null,
  created_at timestamptz default now()
);

-- Allow the app to read/write (adjust for production auth)
alter table borrowers enable row level security;
alter table loans enable row level security;
alter table repayments enable row level security;

create policy "Allow all on borrowers" on borrowers for all using (true) with check (true);
create policy "Allow all on loans" on loans for all using (true) with check (true);
create policy "Allow all on repayments" on repayments for all using (true) with check (true);
```

3. **Environment file** — copy `.env.example` to `.env.local` and fill in your Supabase URL and anon key from **Project Settings → API**.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000, sign in, and use the dashboard.

## Use offline (installed PWA)

The app stores data on your device (IndexedDB). You do **not** need Supabase open in a browser tab.

**Important — do this once while online:**

1. Open the app in Chrome/Edge (not the installed icon yet).
2. Sign in and visit **Dashboard**, **Borrowers**, and **Loans** so data downloads to your device.
3. Wait a few seconds on each page for numbers to appear.
4. Install the app: browser menu → **Install Shylock** (or **Add to Home screen** on phone).

After that:

- Open the installed app **offline** — your borrowers, loans, and balances still show.
- Add borrowers, issue loans, and record payments offline — they save locally.
- When internet returns, changes sync to Supabase automatically.

## Production deploy

```bash
npm run build
npm start
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in your hosting provider (Vercel, etc.) before building.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| No numbers in installed app | Open app **online** first and visit all dashboard pages to cache data |
| Blank after install | Re-open in browser while online, then reopen installed app |
| Changes not syncing | Check internet; open app once online to trigger sync |
| Missing env error | Create `.env.local` with Supabase keys |
