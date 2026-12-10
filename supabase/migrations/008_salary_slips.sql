-- 008: salary slips / payment vouchers (printed from the app)
-- Run once in the Supabase SQL editor (safe to re-run).
--
-- Every slip gets an auto-incrementing voucher number (shown as CGA-<n>).
-- One slip per person per month: printing the same month again re-uses the
-- same voucher number, so an older slip can be reprinted without burning a
-- new number. The sequence starts at 34 because CGA-33 is the last paper slip.

create table if not exists salary_slips (
  id            uuid primary key default gen_random_uuid(),
  voucher_no    bigint generated always as identity (start with 34) unique,
  person_kind   text not null check (person_kind in ('worker', 'employee')),
  person_id     text not null,
  person_name   text not null,
  slip_month    text not null check (slip_month ~ '^[0-9]{4}-[0-9]{2}$'),
  slip_date     date not null default current_date,
  amount        numeric(12, 2) not null check (amount >= 0),
  paid_by       text not null,
  paid_through  text not null check (paid_through in ('Cash', 'Online')),
  created_at    timestamptz not null default now(),
  unique (person_id, slip_month)
);

alter table salary_slips enable row level security;

drop policy if exists "salary_slips full access" on salary_slips;
create policy "salary_slips full access" on salary_slips
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');