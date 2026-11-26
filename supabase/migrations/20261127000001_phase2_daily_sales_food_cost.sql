-- =====================================================================
-- Melt KNK Inventory — Phase 2: daily sales + food cost report
-- Run once in: Supabase dashboard > SQL Editor > New query > paste > Run
--
-- Decided 2026-11-27 with the shop owner: no gram-by-gram recipes.
-- Food cost is measured in total, over a week or month:
--   used        = opening stock + bought - closing stock
--   food cost % = cost of what was used / net sales
--
-- Creates:
--   daily_sales        one row per day: net sales + bill count, typed in
--                      from Petpooja's Day End Summary
--   food_cost_report() per-ingredient usage and cost for a date range
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. daily_sales
-- ---------------------------------------------------------------------
create table public.daily_sales (
  id         bigint generated always as identity primary key,
  -- unique: one entry per day, so a day can't be counted twice.
  date       date not null unique,
  net_sales  numeric(12,2) not null check (net_sales >= 0),  -- Day End Summary "Net Sales"
  bill_count integer not null check (bill_count >= 0),       -- Day End Summary "Count"
  entered_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.daily_sales enable row level security;

-- Same rules as the other entry tables: owner and staff view and add,
-- only the owner edits or deletes.
create policy "Owner and staff can view daily sales"
  on public.daily_sales for select to authenticated
  using ((select private.get_my_role()) in ('owner', 'staff'));
create policy "Owner and staff can add daily sales"
  on public.daily_sales for insert to authenticated
  with check ((select private.get_my_role()) in ('owner', 'staff') and entered_by = auth.uid());
create policy "Owner can update daily sales"
  on public.daily_sales for update to authenticated
  using ((select private.get_my_role()) = 'owner')
  with check ((select private.get_my_role()) = 'owner');
create policy "Owner can delete daily sales"
  on public.daily_sales for delete to authenticated
  using ((select private.get_my_role()) = 'owner');


-- ---------------------------------------------------------------------
-- 2. food_cost_report(p_start, p_end)
-- ---------------------------------------------------------------------
-- Called from the app with supabase.rpc('food_cost_report', {...}).
-- Returns one row per ingredient for the trading days p_start..p_end.
--
-- Stock counts are treated as END-OF-DAY counts (done at closing time):
--   opening = latest count dated BEFORE p_start   (e.g. last Sunday night)
--   closing = latest count dated p_start..p_end   (e.g. this Sunday night)
--   bought  = deliveries after the opening count, up to the closing count
--   used    = opening + bought - closing   (includes waste, on purpose)
-- If an ingredient is missing either count, its usage can't be measured,
-- so the report falls back to "what was spent on it in the period" and
-- marks the row as an estimate (the owner's old monthly method).
--
-- The value of what was used = used quantity x the average price paid in
-- that window (falls back to the latest cost per unit if nothing was bought).
--
-- "security invoker" (the default): the function runs with the caller's
-- rights, so RLS still applies to every table it reads. The final WHERE
-- makes it return nothing unless the caller is the owner.
create function public.food_cost_report(p_start date, p_end date)
returns table (
  raw_material_id bigint,
  name            text,
  unit            text,
  opening_date    date,
  opening_qty     numeric,
  closing_date    date,
  closing_qty     numeric,
  bought_qty      numeric,
  bought_cost     numeric,
  used_qty        numeric,  -- null when not counted
  used_cost       numeric,
  is_estimate     boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with opening as (
    -- "distinct on" keeps the first row per ingredient = the latest count.
    select distinct on (sc.raw_material_id) sc.raw_material_id, sc.date, sc.counted_quantity
      from public.stock_counts sc
     where sc.date < p_start
     order by sc.raw_material_id, sc.date desc, sc.created_at desc
  ),
  closing as (
    select distinct on (sc.raw_material_id) sc.raw_material_id, sc.date, sc.counted_quantity
      from public.stock_counts sc
     where sc.date between p_start and p_end
     order by sc.raw_material_id, sc.date desc, sc.created_at desc
  ),
  windows as (
    select m.id, m.name, m.unit, m.cost_per_unit, m.is_active,
           o.date as opening_date, o.counted_quantity as opening_qty,
           c.date as closing_date, c.counted_quantity as closing_qty,
           (o.raw_material_id is not null and c.raw_material_id is not null) as counted
      from public.raw_materials m
      left join opening o on o.raw_material_id = m.id
      left join closing c on c.raw_material_id = m.id
  ),
  bought as (
    select w.*, b.qty as bought_qty, b.cost as bought_cost
      from windows w
      -- "lateral" lets this subquery use the columns of each windows row.
      cross join lateral (
        select coalesce(sum(s.quantity), 0) as qty, coalesce(sum(s.cost), 0) as cost
          from public.stock_in s
         where s.raw_material_id = w.id
           and s.date > case when w.counted then w.opening_date else p_start - 1 end
           and s.date <= case when w.counted then w.closing_date else p_end end
      ) b
  )
  select id, name, unit,
         opening_date, opening_qty, closing_date, closing_qty,
         bought_qty, bought_cost,
         case when counted then opening_qty + bought_qty - closing_qty end as used_qty,
         case
           when not counted then bought_cost
           else round(
             (opening_qty + bought_qty - closing_qty)
             * case when bought_qty > 0 then bought_cost / bought_qty else cost_per_unit end,
             2)
         end as used_cost,
         not counted as is_estimate
    from bought
   where (select private.get_my_role()) = 'owner'
     and (is_active or counted or bought_qty > 0)
   order by name;
$$;

-- Supabase lets everyone (even logged-out visitors) call new functions by
-- default. Only logged-in users need it.
revoke execute on function public.food_cost_report(date, date) from public, anon;
grant execute on function public.food_cost_report(date, date) to authenticated;

commit;
