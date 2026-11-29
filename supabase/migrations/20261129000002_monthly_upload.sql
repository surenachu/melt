-- =====================================================================
-- Melt KNK — Monthly upload + analytics (2026-11-29)
-- Run once in: Supabase dashboard > SQL Editor > New query > paste > Run
-- Run AFTER 20261129000001_pantry_count_merge.sql.
--
-- Each month the owner uploads two files in the app:
--   1. the monthly workbook (purchases, bill totals, supplier payments,
--      expenses, salaries, daily sales + the master lists)
--   2. Petpooja's order list (one row per order)
-- The browser reads the Excel files and sends their rows to the import
-- functions below, which save everything in ONE transaction: either the
-- whole file is saved, or nothing is.
--
-- Imports never change current stock (decided 2026-11-29): an old month's
-- purchases feed the reports only.
--
-- Creates:
--   imports            one row per uploaded file (undo = delete it)
--   suppliers, staff   master lists
--   purchase_bills / purchase_lines, supplier_payments,
--   expenses, salary_payments, sales_orders
--   import_workbook(), import_orders(), undo_import(), month_report()
-- Everything here is owner-only (the workbook has salaries), except
-- suppliers, which staff can read.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Ingredients: more units, a category and a buying pack
-- ---------------------------------------------------------------------
-- The bills use packs, bottles, boxes and cases as well as kg/L/pieces.
alter table public.raw_materials drop constraint raw_materials_unit_check;
alter table public.raw_materials add constraint raw_materials_unit_check
  check (unit in ('kg', 'pcs', 'slices', 'L', 'pack', 'bottle', 'box', 'case'));

alter table public.raw_materials
  add column category  text,          -- Meat, Bread, Dairy, ... (see the workbook's Lists tab)
  add column pack_name text,          -- how it is bought: tin, pack, bottle ...
  add column pack_size numeric(12,3), -- e.g. 2.27 (a cheese loaf is 2.27 kg)
  add column pack_unit text;          -- unit of pack_size, e.g. kg


-- ---------------------------------------------------------------------
-- 1. imports: one row per uploaded file
-- ---------------------------------------------------------------------
create table public.imports (
  id          bigint generated always as identity primary key,
  kind        text not null check (kind in ('workbook', 'orders')),
  file_name   text not null,
  period      date not null,                 -- first day of the month the file is for
  counts      jsonb not null default '{}',   -- what was added / skipped
  uploaded_by uuid not null default auth.uid() references public.profiles (id),
  uploaded_at timestamptz not null default now()
);

alter table public.imports enable row level security;


-- ---------------------------------------------------------------------
-- 2. Master lists
-- ---------------------------------------------------------------------
create table public.suppliers (
  id            bigint generated always as identity primary key,
  name          text not null unique,
  supplies      text,
  bill_type     text,
  usual_payment text,
  notes         text,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

create table public.staff (
  id             bigint generated always as identity primary key,
  name           text not null unique,
  team           text not null default 'KNK' check (team in ('KNK', 'Central kitchen', 'Other')),
  role           text,
  monthly_salary numeric(12,2) not null default 0 check (monthly_salary >= 0),
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

alter table public.suppliers enable row level security;
alter table public.staff enable row level security;


-- ---------------------------------------------------------------------
-- 3. Money tables. Every imported row remembers its import (import_id),
--    so undoing an import removes exactly its rows (on delete cascade).
-- ---------------------------------------------------------------------
create table public.purchase_bills (
  id            bigint generated always as identity primary key,
  import_id     bigint references public.imports (id) on delete cascade,
  supplier_id   bigint not null references public.suppliers (id),
  bill_no       text not null,
  date          date not null,
  total_on_bill numeric(12,2),    -- as written on the paper bill (null = no bill)
  notes         text,
  entered_by    uuid not null default auth.uid() references public.profiles (id),
  created_at    timestamptz not null default now(),
  -- the same bill can't be saved twice
  unique (supplier_id, bill_no)
);

create table public.purchase_lines (
  id              bigint generated always as identity primary key,
  bill_id         bigint not null references public.purchase_bills (id) on delete cascade,
  raw_material_id bigint not null references public.raw_materials (id),
  item_name       text,                        -- as written on the bill
  qty             numeric(12,3) not null check (qty > 0),
  unit            text not null,
  rate            numeric(12,3) not null check (rate >= 0),     -- before GST
  gst_rate        numeric(5,4) not null default 0 check (gst_rate between 0 and 0.28),
  -- Calculated by Postgres, the same way as the workbook's grey columns:
  -- amount = qty x rate, GST rounded to paise, line total rounded.
  line_total      numeric(12,2) generated always as
                    (round(qty * rate + round(qty * rate * gst_rate, 2), 2)) stored,
  payment_mode    text not null default 'Not stated'
                    check (payment_mode in ('Cash', 'UPI', 'Credit', 'Bank transfer', 'Not stated')),
  notes           text
);

create index purchase_bills_date_idx on public.purchase_bills (date);
create index purchase_lines_bill_id_idx on public.purchase_lines (bill_id);
create index purchase_lines_raw_material_id_idx on public.purchase_lines (raw_material_id);

create table public.supplier_payments (
  id          bigint generated always as identity primary key,
  import_id   bigint references public.imports (id) on delete cascade,
  supplier_id bigint not null references public.suppliers (id),
  date        date not null,
  amount      numeric(12,2) not null check (amount > 0),
  mode        text not null default 'Not stated'
                check (mode in ('Cash', 'UPI', 'Credit', 'Bank transfer', 'Not stated')),
  reference   text,
  notes       text,
  created_at  timestamptz not null default now()
);

create table public.expenses (
  id          bigint generated always as identity primary key,
  import_id   bigint references public.imports (id) on delete cascade,
  paid_on     date,                  -- null when the payment date is unknown
  for_month   date not null,         -- first day of the month the cost belongs to
  category    text not null check (category in ('Rent', 'Electricity', 'Internet', 'Staff food', 'Staff rent',
                'Marketing', 'Consultant', 'GST payment', 'Miscellaneous', 'Repairs & equipment', 'Other')),
  description text,
  amount      numeric(12,2) not null check (amount >= 0),
  mode        text not null default 'Not stated'
                check (mode in ('Cash', 'UPI', 'Credit', 'Bank transfer', 'Not stated')),
  paid_to     text,
  notes       text,
  created_at  timestamptz not null default now()
);

create index expenses_for_month_idx on public.expenses (for_month);

create table public.salary_payments (
  id          bigint generated always as identity primary key,
  import_id   bigint references public.imports (id) on delete cascade,
  staff_id    bigint not null references public.staff (id),
  month       date not null,         -- first day of the month worked
  paid_amount numeric(12,2) not null check (paid_amount >= 0),
  paid_on     date,
  mode        text not null default 'Not stated'
                check (mode in ('Cash', 'UPI', 'Credit', 'Bank transfer', 'Not stated')),
  notes       text,
  created_at  timestamptz not null default now()
);

-- Petpooja orders. Customer name, phone and address are deliberately NOT
-- stored: the reports don't need them.
create table public.sales_orders (
  id               bigint generated always as identity primary key,
  import_id        bigint references public.imports (id) on delete cascade,
  order_no         bigint not null unique,       -- Petpooja "Order No."
  ordered_at       timestamp not null,           -- Petpooja "Created" (shop time)
  business_date    date not null,                -- trading day (orders before 4 am count for the day before)
  channel          text not null,                -- Dine In, Pick Up, Swiggy, Zomato, ...
  order_type       text,                         -- Dine In (table no.), Delivery, Pick Up
  items            text,
  my_amount        numeric(12,2) not null default 0,
  discount         numeric(12,2) not null default 0,
  delivery_charge  numeric(12,2) not null default 0,
  container_charge numeric(12,2) not null default 0,
  tax              numeric(12,2) not null default 0,
  round_off        numeric(12,2) not null default 0,
  grand_total      numeric(12,2) not null default 0,
  payment_type     text,
  status           text not null                 -- Printed, Cancelled, ...
);

create index sales_orders_business_date_idx on public.sales_orders (business_date);

alter table public.purchase_bills enable row level security;
alter table public.purchase_lines enable row level security;
alter table public.supplier_payments enable row level security;
alter table public.expenses enable row level security;
alter table public.salary_payments enable row level security;
alter table public.sales_orders enable row level security;


-- ---------------------------------------------------------------------
-- 4. Policies: owner only (staff may read suppliers)
-- ---------------------------------------------------------------------
-- "for all" covers select, insert, update and delete in one policy.
create policy "Owner manages imports" on public.imports for all to authenticated
  using ((select private.get_my_role()) = 'owner') with check ((select private.get_my_role()) = 'owner');
create policy "Owner manages staff" on public.staff for all to authenticated
  using ((select private.get_my_role()) = 'owner') with check ((select private.get_my_role()) = 'owner');
create policy "Owner manages purchase bills" on public.purchase_bills for all to authenticated
  using ((select private.get_my_role()) = 'owner') with check ((select private.get_my_role()) = 'owner');
create policy "Owner manages purchase lines" on public.purchase_lines for all to authenticated
  using ((select private.get_my_role()) = 'owner') with check ((select private.get_my_role()) = 'owner');
create policy "Owner manages supplier payments" on public.supplier_payments for all to authenticated
  using ((select private.get_my_role()) = 'owner') with check ((select private.get_my_role()) = 'owner');
create policy "Owner manages expenses" on public.expenses for all to authenticated
  using ((select private.get_my_role()) = 'owner') with check ((select private.get_my_role()) = 'owner');
create policy "Owner manages salary payments" on public.salary_payments for all to authenticated
  using ((select private.get_my_role()) = 'owner') with check ((select private.get_my_role()) = 'owner');
create policy "Owner manages sales orders" on public.sales_orders for all to authenticated
  using ((select private.get_my_role()) = 'owner') with check ((select private.get_my_role()) = 'owner');

create policy "Owner and staff can view suppliers" on public.suppliers for select to authenticated
  using ((select private.get_my_role()) in ('owner', 'staff'));
create policy "Owner can add suppliers" on public.suppliers for insert to authenticated
  with check ((select private.get_my_role()) = 'owner');
create policy "Owner can update suppliers" on public.suppliers for update to authenticated
  using ((select private.get_my_role()) = 'owner') with check ((select private.get_my_role()) = 'owner');
create policy "Owner can delete suppliers" on public.suppliers for delete to authenticated
  using ((select private.get_my_role()) = 'owner');


-- ---------------------------------------------------------------------
-- 5. import_workbook(payload): save one monthly workbook
-- ---------------------------------------------------------------------
-- Called with supabase.rpc('import_workbook', { p_payload: {...} }).
-- The payload is built in the browser from the workbook's tabs
-- (see src/app/import/workbook-parser.ts). Steps:
--   1. masters (ingredients, suppliers, staff): added if the name is new
--   2. bills + lines: a bill already saved (same supplier + bill no.) is skipped
--   3. supplier payments, expenses, salaries, daily sales
-- One workbook per month: to replace it, undo the old import first,
-- otherwise expenses and salaries would be counted twice.
-- "security invoker": runs with the owner's own rights, so RLS applies.
create function public.import_workbook(p_payload jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_period    date := (p_payload ->> 'period')::date;
  v_import    bigint;
  v_bill      jsonb;
  v_line      jsonb;
  v_row       jsonb;
  v_bill_id   bigint;
  v_n         integer;
  v_counts    jsonb := '{}';
  c_ing integer := 0; c_sup integer := 0; c_staff integer := 0; c_bills integer := 0; c_skipped integer := 0;
  c_lines integer := 0; c_pay integer := 0; c_exp integer := 0; c_sal integer := 0; c_days integer := 0;
begin
  if (select private.get_my_role()) is distinct from 'owner' then
    raise exception 'Only the owner can import files.';
  end if;

  if exists (select 1 from public.imports where kind = 'workbook' and period = v_period) then
    raise exception 'A workbook for % is already imported. Undo that import first, then upload again.',
      to_char(v_period, 'FMMonth YYYY');
  end if;

  insert into public.imports (kind, file_name, period)
  values ('workbook', p_payload ->> 'file_name', v_period)
  returning id into v_import;

  -- 1. Masters (matched by name, ignoring upper/lower case)
  for v_row in select * from jsonb_array_elements(coalesce(p_payload -> 'ingredients', '[]')) loop
    if not exists (select 1 from public.raw_materials where lower(name) = lower(v_row ->> 'name')) then
      insert into public.raw_materials (name, unit, category, pack_name, pack_size, pack_unit, must_count)
      values (v_row ->> 'name', v_row ->> 'unit', v_row ->> 'category', v_row ->> 'pack_name',
              (v_row ->> 'pack_size')::numeric, v_row ->> 'pack_unit', coalesce((v_row ->> 'must_count')::boolean, false));
      c_ing := c_ing + 1;
    else
      -- keep the existing ingredient, but fill in a missing category / pack
      update public.raw_materials
         set category  = coalesce(category, v_row ->> 'category'),
             pack_name = coalesce(pack_name, v_row ->> 'pack_name'),
             pack_size = coalesce(pack_size, (v_row ->> 'pack_size')::numeric),
             pack_unit = coalesce(pack_unit, v_row ->> 'pack_unit')
       where lower(name) = lower(v_row ->> 'name');
    end if;
  end loop;

  for v_row in select * from jsonb_array_elements(coalesce(p_payload -> 'suppliers', '[]')) loop
    insert into public.suppliers (name, supplies, bill_type, usual_payment, notes)
    select v_row ->> 'name', v_row ->> 'supplies', v_row ->> 'bill_type', v_row ->> 'usual_payment', v_row ->> 'notes'
     where not exists (select 1 from public.suppliers where lower(name) = lower(v_row ->> 'name'));
    get diagnostics v_n = row_count;
    c_sup := c_sup + v_n;
  end loop;

  for v_row in select * from jsonb_array_elements(coalesce(p_payload -> 'staff', '[]')) loop
    insert into public.staff (name, team, role, monthly_salary)
    select v_row ->> 'name', coalesce(v_row ->> 'team', 'KNK'), v_row ->> 'role', coalesce((v_row ->> 'monthly_salary')::numeric, 0)
     where not exists (select 1 from public.staff where lower(name) = lower(v_row ->> 'name'));
    get diagnostics v_n = row_count;
    c_staff := c_staff + v_n;
  end loop;

  -- 2. Bills and their lines
  for v_bill in select * from jsonb_array_elements(coalesce(p_payload -> 'bills', '[]')) loop
    v_bill_id := null;  -- "returning into" leaves the old value when nothing is inserted
    insert into public.purchase_bills (import_id, supplier_id, bill_no, date, total_on_bill, notes)
    select v_import, s.id, v_bill ->> 'bill_no', (v_bill ->> 'date')::date,
           (v_bill ->> 'total_on_bill')::numeric, v_bill ->> 'notes'
      from public.suppliers s
     where lower(s.name) = lower(v_bill ->> 'supplier')
    on conflict (supplier_id, bill_no) do nothing
    returning id into v_bill_id;

    if v_bill_id is null then
      if not exists (select 1 from public.suppliers where lower(name) = lower(v_bill ->> 'supplier')) then
        raise exception 'Unknown supplier "%" (bill %). Add it to the Suppliers tab.', v_bill ->> 'supplier', v_bill ->> 'bill_no';
      end if;
      c_skipped := c_skipped + 1;   -- already saved earlier
      continue;
    end if;
    c_bills := c_bills + 1;

    for v_line in select * from jsonb_array_elements(v_bill -> 'lines') loop
      insert into public.purchase_lines (bill_id, raw_material_id, item_name, qty, unit, rate, gst_rate, payment_mode, notes)
      select v_bill_id, m.id, v_line ->> 'item_name', (v_line ->> 'qty')::numeric, v_line ->> 'unit',
             (v_line ->> 'rate')::numeric, coalesce((v_line ->> 'gst_rate')::numeric, 0),
             coalesce(v_line ->> 'payment_mode', 'Not stated'), v_line ->> 'notes'
        from public.raw_materials m
       where lower(m.name) = lower(v_line ->> 'ingredient');
      get diagnostics v_n = row_count;
      if v_n = 0 then
        raise exception 'Unknown ingredient "%" (bill %). Add it to the Ingredients tab.', v_line ->> 'ingredient', v_bill ->> 'bill_no';
      end if;
      c_lines := c_lines + 1;
    end loop;
  end loop;

  -- 3. Payments, expenses, salaries, daily sales
  for v_row in select * from jsonb_array_elements(coalesce(p_payload -> 'payments', '[]')) loop
    insert into public.supplier_payments (import_id, supplier_id, date, amount, mode, reference, notes)
    select v_import, s.id, (v_row ->> 'date')::date, (v_row ->> 'amount')::numeric,
           coalesce(v_row ->> 'mode', 'Not stated'), v_row ->> 'reference', v_row ->> 'notes'
      from public.suppliers s where lower(s.name) = lower(v_row ->> 'supplier');
    get diagnostics v_n = row_count;
    if v_n = 0 then
      raise exception 'Unknown supplier "%" in Supplier Payments.', v_row ->> 'supplier';
    end if;
    c_pay := c_pay + 1;
  end loop;

  insert into public.expenses (import_id, paid_on, for_month, category, description, amount, mode, paid_to, notes)
  select v_import, (e ->> 'paid_on')::date, (e ->> 'for_month')::date, e ->> 'category', e ->> 'description',
         (e ->> 'amount')::numeric, coalesce(e ->> 'mode', 'Not stated'), e ->> 'paid_to', e ->> 'notes'
    from jsonb_array_elements(coalesce(p_payload -> 'expenses', '[]')) e;
  get diagnostics c_exp = row_count;

  for v_row in select * from jsonb_array_elements(coalesce(p_payload -> 'salaries', '[]')) loop
    insert into public.salary_payments (import_id, staff_id, month, paid_amount, paid_on, mode, notes)
    select v_import, st.id, (v_row ->> 'month')::date, (v_row ->> 'paid_amount')::numeric,
           (v_row ->> 'paid_on')::date, coalesce(v_row ->> 'mode', 'Not stated'), v_row ->> 'notes'
      from public.staff st where lower(st.name) = lower(v_row ->> 'staff');
    get diagnostics v_n = row_count;
    if v_n = 0 then
      raise exception 'Unknown staff member "%" in Salaries. Add them to the Staff tab.', v_row ->> 'staff';
    end if;
    c_sal := c_sal + 1;
  end loop;

  -- Daily sales: a day already entered in the app is left as it is.
  insert into public.daily_sales (date, net_sales, bill_count)
  select (d ->> 'date')::date, (d ->> 'net_sales')::numeric, coalesce((d ->> 'bills')::integer, 0)
    from jsonb_array_elements(coalesce(p_payload -> 'daily_sales', '[]')) d
  on conflict (date) do nothing;
  get diagnostics c_days = row_count;

  v_counts := jsonb_build_object(
    'ingredients_added', c_ing, 'suppliers_added', c_sup, 'staff_added', c_staff,
    'bills_added', c_bills, 'bills_skipped', c_skipped, 'lines_added', c_lines,
    'payments_added', c_pay, 'expenses_added', c_exp, 'salaries_added', c_sal, 'sales_days_added', c_days);
  update public.imports set counts = v_counts where id = v_import;

  return v_counts || jsonb_build_object('import_id', v_import);
end;
$$;


-- ---------------------------------------------------------------------
-- 6. import_orders(payload): save Petpooja's order list
-- ---------------------------------------------------------------------
-- Orders already saved (same Petpooja order no.) are skipped, so a
-- re-downloaded list with a few more days only adds the new orders.
create function public.import_orders(p_payload jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_import  bigint;
  v_total   integer := jsonb_array_length(coalesce(p_payload -> 'orders', '[]'));
  v_added   integer;
  v_counts  jsonb;
begin
  if (select private.get_my_role()) is distinct from 'owner' then
    raise exception 'Only the owner can import files.';
  end if;

  insert into public.imports (kind, file_name, period)
  values ('orders', p_payload ->> 'file_name', (p_payload ->> 'period')::date)
  returning id into v_import;

  insert into public.sales_orders (import_id, order_no, ordered_at, business_date, channel, order_type, items,
                                   my_amount, discount, delivery_charge, container_charge, tax, round_off,
                                   grand_total, payment_type, status)
  select v_import, (o ->> 'order_no')::bigint, (o ->> 'ordered_at')::timestamp, (o ->> 'business_date')::date,
         o ->> 'channel', o ->> 'order_type', o ->> 'items',
         coalesce((o ->> 'my_amount')::numeric, 0), coalesce((o ->> 'discount')::numeric, 0),
         coalesce((o ->> 'delivery_charge')::numeric, 0), coalesce((o ->> 'container_charge')::numeric, 0),
         coalesce((o ->> 'tax')::numeric, 0), coalesce((o ->> 'round_off')::numeric, 0),
         coalesce((o ->> 'grand_total')::numeric, 0), o ->> 'payment_type', o ->> 'status'
    from jsonb_array_elements(coalesce(p_payload -> 'orders', '[]')) o
  on conflict (order_no) do nothing;
  get diagnostics v_added = row_count;

  v_counts := jsonb_build_object('orders_added', v_added, 'orders_skipped', v_total - v_added);
  update public.imports set counts = v_counts where id = v_import;
  return v_counts || jsonb_build_object('import_id', v_import);
end;
$$;


-- ---------------------------------------------------------------------
-- 7. undo_import(id): remove one upload and everything it added
-- ---------------------------------------------------------------------
-- Rows point to their import with "on delete cascade", so deleting the
-- import row deletes them too. Master lists (ingredients, suppliers,
-- staff) are kept: other months may use them.
create function public.undo_import(p_import_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select private.get_my_role()) is distinct from 'owner' then
    raise exception 'Only the owner can undo imports.';
  end if;
  delete from public.imports where id = p_import_id;
  if not found then
    raise exception 'Import % not found.', p_import_id;
  end if;
end;
$$;


-- ---------------------------------------------------------------------
-- 8. month_report(month): everything the Reports screen shows
-- ---------------------------------------------------------------------
-- Returns one JSON object for the month that contains p_month.
-- Sales come from the Petpooja orders (cancelled orders left out); if a
-- month has no orders, from Daily Sales. Spend = purchases (by bill date)
-- + expenses (by the month they belong to) + salaries (by month worked).
--   net sales (before GST) = item amount - discount + delivery + container charges
--   profit                 = net sales - spend, leaving out the GST payment
--                            (GST is collected from customers and paid on)
-- Swiggy / Zomato commission is not known yet, so profit is before it.
create function public.month_report(p_month date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
with
  period as (
    select date_trunc('month', p_month)::date as start_date,
           (date_trunc('month', p_month) + interval '1 month - 1 day')::date as end_date
  ),
  orders as (
    select o.* from public.sales_orders o, period p
     where o.business_date between p.start_date and p.end_date
  ),
  ok_orders as (select * from orders where status <> 'Cancelled'),
  lines as (
    select b.id as bill_id, b.date, b.bill_no, b.total_on_bill, s.name as supplier,
           l.qty, l.unit, l.rate, l.line_total, l.payment_mode,
           m.name as ingredient, coalesce(m.category, 'Other') as category
      from public.purchase_bills b
      join period p on b.date between p.start_date and p.end_date
      join public.suppliers s on s.id = b.supplier_id
      join public.purchase_lines l on l.bill_id = b.id
      join public.raw_materials m on m.id = l.raw_material_id
  ),
  bills as (
    select b.id, b.date, b.bill_no, b.total_on_bill, s.name as supplier,
           coalesce((select sum(l.line_total) from public.purchase_lines l where l.bill_id = b.id), 0) as lines_total
      from public.purchase_bills b
      join period p on b.date between p.start_date and p.end_date
      join public.suppliers s on s.id = b.supplier_id
  ),
  exps as (
    select e.* from public.expenses e, period p where e.for_month = p.start_date
  ),
  sal as (
    select sp.paid_amount, st.team from public.salary_payments sp
      join public.staff st on st.id = sp.staff_id, period p
     where sp.month = p.start_date
  ),
  daily as (
    select d.date, d.net_sales, d.bill_count from public.daily_sales d, period p
     where d.date between p.start_date and p.end_date
  ),
  totals as (
    select
      (select count(*) from ok_orders) as orders,
      (select coalesce(sum(grand_total), 0) from ok_orders) as gross_sales,
      (select coalesce(sum(my_amount - discount + delivery_charge + container_charge), 0) from ok_orders) as order_net_sales,
      (select coalesce(sum(tax), 0) from ok_orders) as tax,
      (select coalesce(sum(discount), 0) from ok_orders) as discount,
      (select coalesce(sum(net_sales), 0) from daily) as daily_net_sales,
      (select coalesce(sum(bill_count), 0) from daily) as daily_bills,
      (select coalesce(sum(line_total), 0) from lines) as purchases,
      (select coalesce(sum(line_total), 0) from lines
        where category not in ('Packaging', 'Supplies & Cleaning', 'Delivery charges')) as food_purchases,
      (select coalesce(sum(amount), 0) from exps) as expenses,
      (select coalesce(sum(amount), 0) from exps where category = 'GST payment') as gst_paid,
      (select coalesce(sum(paid_amount), 0) from sal) as salaries
  ),
  t as (
    select *,
           case when orders > 0 then 'orders' when daily_net_sales > 0 then 'daily_sales' else 'none' end as sales_source,
           case when orders > 0 then order_net_sales else daily_net_sales end as net_sales,
           case when orders > 0 then orders else daily_bills end as bills,
           purchases + expenses + salaries as total_spend
      from totals
  )
select case when (select private.get_my_role()) = 'owner' then
  jsonb_build_object(
    'start_date', (select start_date from period),
    'end_date', (select end_date from period),
    'sales_source', t.sales_source,
    'orders', t.bills,
    'gross_sales', case when t.sales_source = 'orders' then t.gross_sales else null end,
    'net_sales', t.net_sales,
    'tax_collected', t.tax,
    'discounts', t.discount,
    'purchases', t.purchases,
    'food_purchases', t.food_purchases,
    'expenses', t.expenses,
    'gst_paid', t.gst_paid,
    'salaries', t.salaries,
    'total_spend', t.total_spend,
    'profit_before_commission', case when t.net_sales > 0 then t.net_sales - (t.total_spend - t.gst_paid) else null end,
    'channels', (select coalesce(jsonb_agg(c order by c.gross desc), '[]') from (
        select channel, count(*) as orders, sum(grand_total) as gross,
               sum(my_amount - discount + delivery_charge + container_charge) as net, sum(discount) as discount
          from ok_orders group by channel) c),
    'payments', (select coalesce(jsonb_agg(x order by x.orders desc), '[]') from (
        select coalesce(payment_type, 'Unknown') as payment_type, count(*) as orders, sum(grand_total) as gross
          from ok_orders group by payment_type) x),
    'cancelled', (select jsonb_build_object('orders', count(*), 'value', coalesce(sum(grand_total), 0))
                    from orders where status = 'Cancelled'),
    'hours', (select coalesce(jsonb_agg(h order by h.hour), '[]') from (
        select extract(hour from ordered_at)::int as hour, count(*) as orders from ok_orders group by 1) h),
    'days', (select coalesce(jsonb_agg(d order by d.date), '[]') from (
        select g.day::date as date,
               coalesce((select sum(grand_total) from ok_orders o where o.business_date = g.day::date),
                        (select sum(net_sales) from daily dd where dd.date = g.day::date), 0) as sales,
               coalesce((select count(*) from ok_orders o where o.business_date = g.day::date), 0) as orders,
               coalesce((select sum(line_total) from lines l where l.date = g.day::date), 0) as purchases
          from period p, generate_series(p.start_date, p.end_date, interval '1 day') g(day)) d),
    'spend_by_category', (select coalesce(jsonb_agg(c order by c.total desc), '[]') from (
        select category as name, 'Purchases' as kind, sum(line_total) as total from lines group by category
        union all
        select category, 'Expenses', sum(amount) from exps group by category
        union all
        select 'Salaries (' || team || ')', 'Salaries', sum(paid_amount) from sal group by team) c),
    'suppliers', (select coalesce(jsonb_agg(s order by s.billed desc), '[]') from (
        select b.supplier, count(*) as bills, sum(b.lines_total) as billed,
               coalesce((select sum(sp.amount) from public.supplier_payments sp
                           join public.suppliers su on su.id = sp.supplier_id, period p
                          where su.name = b.supplier and sp.date between p.start_date and p.end_date), 0) as paid
          from bills b group by b.supplier) s),
    'bill_checks', (select coalesce(jsonb_agg(b order by b.date), '[]') from (
        select date, supplier, bill_no, total_on_bill, lines_total,
               case when total_on_bill is null then 'No bill' else 'Total differs' end as problem
          from bills
         where total_on_bill is null or abs(total_on_bill - lines_total) > 1) b),
    'prices', (select coalesce(jsonb_agg(x order by (x.max_rate - x.min_rate) / nullif(x.min_rate, 0) desc nulls last), '[]') from (
        select ingredient, unit, min(rate) as min_rate, max(rate) as max_rate,
               (array_agg(rate order by date, bill_id))[1] as first_rate,
               (array_agg(rate order by date desc, bill_id desc))[1] as last_rate,
               count(*) as times_bought
          from lines where rate > 0 and category not in ('Grocery', 'Drinks', 'Delivery charges')
         group by ingredient, unit having max(rate) > min(rate)) x),
    'usage', (select coalesce(jsonb_agg(u order by u.spend desc), '[]') from (
        select ingredient, category, unit, sum(qty) as qty, sum(line_total) as spend
          from lines group by ingredient, category, unit) u)
  )
end
from t;
$$;

-- Only logged-in users may call these (each one also checks for the owner).
revoke execute on function public.import_workbook(jsonb), public.import_orders(jsonb),
  public.undo_import(bigint), public.month_report(date) from public, anon;
grant execute on function public.import_workbook(jsonb), public.import_orders(jsonb),
  public.undo_import(bigint), public.month_report(date) to authenticated;

commit;
