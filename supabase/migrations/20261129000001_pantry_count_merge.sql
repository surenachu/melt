-- =====================================================================
-- Melt KNK Inventory — Pantry + Stock Count merged (2026-11-29)
-- Run once in: Supabase dashboard > SQL Editor > New query > paste > Run
--
-- The Pantry tab now has three views: On hand | Count | History.
-- It needs two things from the database:
--   raw_materials.must_count  ingredients the weekly count must include
--   latest_stock_counts       each ingredient's most recent count
--                             (for "Last counted" and "Gap" on Pantry)
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. must_count: shown as "Must count" on the count sheet.
-- ---------------------------------------------------------------------
-- The owner asked for at least chicken, beef, buns and cheese every week.
-- Change the list later with:
--   update public.raw_materials set must_count = true where name = '...';
-- (Only the owner can update raw_materials: existing RLS policy.)
alter table public.raw_materials
  add column must_count boolean not null default false;

update public.raw_materials
  set must_count = true
  where name ilike 'chicken%'
     or name ilike 'beef%'
     or name ilike 'bun%'
     or name ilike 'cheese%';


-- ---------------------------------------------------------------------
-- 2. latest_stock_counts: one row per ingredient, its newest count.
-- ---------------------------------------------------------------------
-- "distinct on (raw_material_id)" keeps the first row of each ingredient
-- after sorting, i.e. the latest date (and, on the same date, the one
-- saved last).
--
-- security_invoker = true: the view runs with the permissions of the
-- person asking, so the RLS policies on stock_counts still apply.
-- Without it, a view runs as its owner and would skip RLS.
create view public.latest_stock_counts
with (security_invoker = true) as
  select distinct on (raw_material_id)
    raw_material_id,
    date,
    counted_quantity,
    expected_quantity,
    difference
  from public.stock_counts
  order by raw_material_id, date desc, created_at desc;

revoke all on public.latest_stock_counts from anon;
grant select on public.latest_stock_counts to authenticated;

commit;
