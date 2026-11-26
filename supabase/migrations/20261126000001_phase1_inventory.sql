-- =====================================================================
-- Melt KNK Inventory — Phase 1 database setup
-- Run once in: Supabase dashboard > SQL Editor > New query > paste > Run
--
-- Creates:
--   profiles      one row per login, holds the role (owner / staff)
--   raw_materials ingredients and their live stock level
--   stock_in      deliveries (cost = TOTAL paid for the delivery)
--   waste_log     wasted stock
--   stock_counts  physical counts; a count resets current stock
-- Plus triggers that keep raw_materials.current_stock up to date,
-- and RLS policies for every table.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Private schema for helper functions
-- ---------------------------------------------------------------------
-- The "public" schema is exposed through the Data API, so anything in it
-- can be called from the browser. Helper functions live in "private",
-- which is NOT exposed, so they can only be used inside the database
-- (by policies and triggers).
create schema if not exists private;
grant usage on schema private to authenticated;


-- ---------------------------------------------------------------------
-- 1. profiles: who is owner and who is staff
-- ---------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text,
  role       text not null default 'staff' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Returns the role of the logged-in user ('owner', 'staff' or null).
-- "security definer" = runs with the function owner's rights, so it can
-- read profiles without being blocked by profiles' own RLS (otherwise the
-- policies below would call themselves in a loop).
-- "set search_path = ''" = a standard safety rule for security definer
-- functions: every table name must be written in full (public.profiles).
create function private.get_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

grant execute on function private.get_my_role() to authenticated;

-- Automatically create a profile (role = staff) whenever a user is
-- added in Supabase Auth.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Create profiles for any users that already exist.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- Policies. "(select ...)" around the function makes Postgres call it
-- once per query instead of once per row (faster).
create policy "Users see own profile; owner sees all"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or (select private.get_my_role()) = 'owner');

create policy "Only owner can change profiles (e.g. roles)"
  on public.profiles for update
  to authenticated
  using ((select private.get_my_role()) = 'owner')
  with check ((select private.get_my_role()) = 'owner');
-- No insert policy (the trigger creates profiles) and no delete policy
-- (profiles are removed automatically when the auth user is deleted).
-- Staff therefore cannot promote themselves to owner.


-- ---------------------------------------------------------------------
-- 2. raw_materials
-- ---------------------------------------------------------------------
create table public.raw_materials (
  id                  bigint generated always as identity primary key,
  name                text not null unique,
  unit                text not null check (unit in ('kg', 'pcs', 'slices', 'L')),
  -- numeric(12,3) = exact decimals, 3 places (e.g. 2.750 kg).
  -- No ">= 0" rule on purpose: negative stock means an entry was missed.
  current_stock       numeric(12,3) not null default 0,
  low_stock_threshold numeric(12,3) not null default 0 check (low_stock_threshold >= 0),
  -- Set automatically from the latest delivery: total cost / quantity.
  cost_per_unit       numeric(12,2) not null default 0 check (cost_per_unit >= 0),
  -- Old materials are switched off instead of deleted, because deleting
  -- would break the history in stock_in / waste_log / stock_counts.
  is_active           boolean not null default true,
  created_at          timestamptz not null default now()
);

alter table public.raw_materials enable row level security;

create policy "Owner and staff can view raw materials"
  on public.raw_materials for select
  to authenticated
  using ((select private.get_my_role()) in ('owner', 'staff'));

create policy "Owner can add raw materials"
  on public.raw_materials for insert
  to authenticated
  with check ((select private.get_my_role()) = 'owner');

create policy "Owner can update raw materials"
  on public.raw_materials for update
  to authenticated
  using ((select private.get_my_role()) = 'owner')
  with check ((select private.get_my_role()) = 'owner');

create policy "Owner can delete raw materials"
  on public.raw_materials for delete
  to authenticated
  using ((select private.get_my_role()) = 'owner');


-- ---------------------------------------------------------------------
-- 3. stock_in (deliveries)
-- ---------------------------------------------------------------------
create table public.stock_in (
  id              bigint generated always as identity primary key,
  raw_material_id bigint not null references public.raw_materials (id),
  quantity        numeric(12,3) not null check (quantity > 0),
  cost            numeric(12,2) not null check (cost >= 0),  -- TOTAL paid
  supplier        text,
  date            date not null default current_date,
  -- Filled in automatically with the logged-in user's id.
  entered_by      uuid not null default auth.uid() references public.profiles (id),
  created_at      timestamptz not null default now()
);

create index stock_in_raw_material_id_idx on public.stock_in (raw_material_id);

alter table public.stock_in enable row level security;


-- ---------------------------------------------------------------------
-- 4. waste_log
-- ---------------------------------------------------------------------
create table public.waste_log (
  id              bigint generated always as identity primary key,
  raw_material_id bigint not null references public.raw_materials (id),
  quantity        numeric(12,3) not null check (quantity > 0),
  reason          text not null,
  date            date not null default current_date,
  entered_by      uuid not null default auth.uid() references public.profiles (id),
  created_at      timestamptz not null default now()
);

create index waste_log_raw_material_id_idx on public.waste_log (raw_material_id);

alter table public.waste_log enable row level security;


-- ---------------------------------------------------------------------
-- 5. stock_counts (physical counts)
-- ---------------------------------------------------------------------
create table public.stock_counts (
  id                bigint generated always as identity primary key,
  raw_material_id   bigint not null references public.raw_materials (id),
  counted_quantity  numeric(12,3) not null check (counted_quantity >= 0),
  -- What the app expected just before the count. Set by the trigger;
  -- anything the app sends here is ignored.
  expected_quantity numeric(12,3) not null,
  -- Calculated by Postgres: negative = stock missing, positive = extra.
  difference        numeric(12,3) generated always as (counted_quantity - expected_quantity) stored,
  date              date not null default current_date,
  entered_by        uuid not null default auth.uid() references public.profiles (id),
  created_at        timestamptz not null default now()
);

create index stock_counts_raw_material_id_idx on public.stock_counts (raw_material_id);

alter table public.stock_counts enable row level security;


-- ---------------------------------------------------------------------
-- 6. Policies shared by stock_in, waste_log, stock_counts
-- ---------------------------------------------------------------------
-- Owner and staff: view and add. Only the owner: edit and delete.
-- "entered_by = auth.uid()" stops anyone recording an entry in someone
-- else's name.
create policy "Owner and staff can view stock in"
  on public.stock_in for select to authenticated
  using ((select private.get_my_role()) in ('owner', 'staff'));
create policy "Owner and staff can add stock in"
  on public.stock_in for insert to authenticated
  with check ((select private.get_my_role()) in ('owner', 'staff') and entered_by = auth.uid());
create policy "Owner can update stock in"
  on public.stock_in for update to authenticated
  using ((select private.get_my_role()) = 'owner')
  with check ((select private.get_my_role()) = 'owner');
create policy "Owner can delete stock in"
  on public.stock_in for delete to authenticated
  using ((select private.get_my_role()) = 'owner');

create policy "Owner and staff can view waste"
  on public.waste_log for select to authenticated
  using ((select private.get_my_role()) in ('owner', 'staff'));
create policy "Owner and staff can add waste"
  on public.waste_log for insert to authenticated
  with check ((select private.get_my_role()) in ('owner', 'staff') and entered_by = auth.uid());
create policy "Owner can update waste"
  on public.waste_log for update to authenticated
  using ((select private.get_my_role()) = 'owner')
  with check ((select private.get_my_role()) = 'owner');
create policy "Owner can delete waste"
  on public.waste_log for delete to authenticated
  using ((select private.get_my_role()) = 'owner');

create policy "Owner and staff can view stock counts"
  on public.stock_counts for select to authenticated
  using ((select private.get_my_role()) in ('owner', 'staff'));
create policy "Owner and staff can add stock counts"
  on public.stock_counts for insert to authenticated
  with check ((select private.get_my_role()) in ('owner', 'staff') and entered_by = auth.uid());
create policy "Owner can update stock counts"
  on public.stock_counts for update to authenticated
  using ((select private.get_my_role()) = 'owner')
  with check ((select private.get_my_role()) = 'owner');
create policy "Owner can delete stock counts"
  on public.stock_counts for delete to authenticated
  using ((select private.get_my_role()) = 'owner');


-- ---------------------------------------------------------------------
-- 7. Triggers that keep current_stock correct
-- ---------------------------------------------------------------------
-- A trigger is a function Postgres runs automatically when a row is
-- inserted / updated / deleted. These are "security definer" because
-- staff have no permission to update raw_materials directly, but their
-- entries still need to change the stock level.

-- stock_in: add the delivery; undo it if the owner edits or deletes it.
create function private.apply_stock_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.raw_materials
       set current_stock = current_stock - old.quantity
     where id = old.raw_material_id;
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    update public.raw_materials
       set current_stock = current_stock + new.quantity
     where id = new.raw_material_id;
  end if;

  -- Latest purchase price per unit, from the total paid.
  if tg_op = 'INSERT' then
    update public.raw_materials
       set cost_per_unit = round(new.cost / new.quantity, 2)
     where id = new.raw_material_id;
  end if;

  return null;  -- return value is ignored for AFTER triggers
end;
$$;

create trigger stock_in_updates_stock
  after insert or update or delete on public.stock_in
  for each row execute function private.apply_stock_in();

-- waste_log: subtract the waste; undo it if edited or deleted.
create function private.apply_waste()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.raw_materials
       set current_stock = current_stock + old.quantity
     where id = old.raw_material_id;
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    update public.raw_materials
       set current_stock = current_stock - new.quantity
     where id = new.raw_material_id;
  end if;

  return null;
end;
$$;

create trigger waste_log_updates_stock
  after insert or update or delete on public.waste_log
  for each row execute function private.apply_waste();

-- stock_counts: record what was expected, then reset stock to the count.
-- Runs BEFORE the row is saved so it can fill in expected_quantity.
create function private.apply_stock_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current numeric(12,3);
begin
  if tg_op = 'INSERT' then
    -- "for update" locks the material row so two counts at the same
    -- moment can't both read the same old value.
    select current_stock into v_current
      from public.raw_materials
     where id = new.raw_material_id
       for update;

    if not found then
      raise exception 'Raw material % does not exist', new.raw_material_id;
    end if;

    new.expected_quantity := v_current;

    update public.raw_materials
       set current_stock = new.counted_quantity
     where id = new.raw_material_id;

    return new;

  elsif tg_op = 'UPDATE' then
    -- Owner corrects a count: shift stock by the correction only.
    if new.raw_material_id <> old.raw_material_id then
      raise exception 'Cannot move a stock count to a different raw material; delete it and add a new one';
    end if;

    new.expected_quantity := old.expected_quantity;

    update public.raw_materials
       set current_stock = current_stock + (new.counted_quantity - old.counted_quantity)
     where id = new.raw_material_id;

    return new;

  else  -- DELETE: undo the reset
    update public.raw_materials
       set current_stock = current_stock + (old.expected_quantity - old.counted_quantity)
     where id = old.raw_material_id;

    return old;
  end if;
end;
$$;

create trigger stock_counts_resets_stock
  before insert or update or delete on public.stock_counts
  for each row execute function private.apply_stock_count();


-- ---------------------------------------------------------------------
-- 8. Initial raw materials
-- ---------------------------------------------------------------------
-- Opening stock, thresholds and costs are 0 until the shop owner
-- provides them. Sauces are added one per sauce once names are known.
insert into public.raw_materials (name, unit) values
  ('Chicken',  'kg'),
  ('Beef',     'kg'),
  ('Buns',     'pcs'),
  ('Focaccia', 'pcs'),
  ('Cheese',   'slices'),
  ('Fries',    'kg'),
  ('Oil',      'L');

commit;
