-- =====================================================================
-- Melt KNK — Reports phase 1: report headings, drill-down, comparison
-- (2026-12-02). Run once in: Supabase dashboard > SQL Editor > New query
-- > paste > Run. Run AFTER 20261129000003_report_days_without_orders.sql.
--
-- 1. raw_materials.report_head: the heading an ingredient's purchases are
--    reported under (Chicken, Beef, Buns, Groceries, Packaging ...), like
--    the lines of the owner's monthly expense sheet. Seeded below; the
--    owner can change it in the Ingredients form.
-- 2. month_report() also returns: heads (totals per heading with bill
--    counts, suppliers and bill status), channel_days (orders per day and
--    channel) and coverage (what data the month has).
-- 3. month_transactions(month): every purchase line, expense and salary of
--    the month, for "click a heading to see its bills" and the Bills view.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Report headings
-- ---------------------------------------------------------------------
alter table public.raw_materials add column report_head text;

-- Starting values, by ingredient name first, then by its category.
-- Anything not matched stays empty and is reported under its category.
update public.raw_materials set report_head = case
    when lower(name) in ('chicken', 'chicken boneless', 'chicken wings') then 'Chicken'
    when lower(name) in ('beef', 'beef mince') then 'Beef'
    when lower(name) = 'chicken sausages' then 'Sausages'
    when lower(name) in ('buns', 'brioche bun', 'mini bun') then 'Buns'
    when lower(name) = 'focaccia' then 'Focaccia'
    when lower(name) in ('cheese', 'cheese loaf', 'mozzarella (shredded)', 'paneer', 'milk') then 'Dairy & cheese'
    when lower(name) in ('fries', 'french fries 9mm', 'onion rings') then 'Fries & frozen'
    when lower(name) in ('eggs', 'onion', 'sugar', 'garlic', 'grocery (mixed)') then 'Groceries'
    when category = 'Oil' or lower(name) = 'oil' then 'Oil'
    when category = 'Vegetables' then 'Vegetables'
    when category = 'Sauces & Spices' then 'Sauces & spices'
    when category = 'Drinks' then 'Drinks'
    when category = 'Drink syrups' then 'Drink syrups'
    when category = 'Packaging' then 'Packaging'
    when category = 'Supplies & Cleaning' then 'Supplies & cleaning'
    when category = 'Delivery charges' then 'Delivery charges'
  end;


-- ---------------------------------------------------------------------
-- 2. month_report() with headings, orders per channel per day, coverage
-- ---------------------------------------------------------------------
create or replace function public.month_report(p_month date)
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
           m.name as ingredient, coalesce(m.category, 'Other') as category,
           coalesce(m.report_head, m.category, 'Other') as head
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
    select sp.paid_amount, st.team, st.name from public.salary_payments sp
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
               coalesce((select sum(line_total) from lines l where l.date = g.day::date), 0) as purchases,
               case when exists (select 1 from ok_orders o where o.business_date = g.day::date) then 'orders'
                    when exists (select 1 from daily dd where dd.date = g.day::date) then 'daily_sales' end as source
          from period p, generate_series(p.start_date, p.end_date, interval '1 day') g(day)) d),
    -- Days that have Daily Sales but no Petpooja orders, in a month whose
    -- sales come from the orders: their sales are NOT in net_sales / profit.
    'days_without_orders', (select coalesce(jsonb_agg(x order by x.date), '[]') from (
        select dd.date, dd.net_sales as sales from daily dd
         where t.sales_source = 'orders'
           and not exists (select 1 from ok_orders o where o.business_date = dd.date)) x),
    -- Report headings (the owner's book of accounts): purchases by the
    -- ingredient's report_head, expenses by category, salaries by team.
    'heads', (select coalesce(jsonb_agg(h order by h.total desc), '[]') from (
        select head, 'Purchases' as kind, sum(line_total) as total, count(*) as transactions,
               count(distinct bill_id) as bills,
               to_jsonb(array_agg(distinct supplier order by supplier)) as vendors,
               count(distinct bill_id) filter (where total_on_bill is null) as missing_bills,
               count(distinct bill_id) filter (where bill_id in (select id from bills
                 where total_on_bill is not null and abs(total_on_bill - lines_total) > 1)) as review_bills
          from lines group by head
        union all
        select category, 'Expenses', sum(amount), count(*), 0,
               coalesce(to_jsonb(array_agg(distinct paid_to order by paid_to) filter (where paid_to is not null)), '[]'), 0, 0
          from exps group by category
        union all
        select 'Salaries (' || team || ')', 'Salaries', sum(paid_amount), count(*), 0,
               to_jsonb(array_agg(distinct name order by name)), 0, 0
          from sal group by team) h),
    -- Orders per trading day and channel (cancelled orders left out).
    'channel_days', (select coalesce(jsonb_agg(c order by c.date, c.channel), '[]') from (
        select business_date as date, channel, count(*) as orders, sum(grand_total) as gross
          from ok_orders group by business_date, channel) c),
    -- How much of each kind of data the month has, so "nothing imported"
    -- can be told apart from a real zero.
    'coverage', jsonb_build_object(
        'purchase_lines', (select count(*) from lines),
        'expenses', (select count(*) from exps),
        'salaries', (select count(*) from sal),
        'orders', (select count(*) from orders),
        'daily_sales', (select count(*) from daily)),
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


-- ---------------------------------------------------------------------
-- 3. month_transactions(month): the entries behind every total
-- ---------------------------------------------------------------------
-- One row per purchase line, expense and salary payment of the month
-- (purchases by bill date, expenses by the month they belong to,
-- salaries by the month worked), with the file it was imported from.
-- bill_status (purchases only): 'Matches' (paper total = items),
-- 'Needs review' (they differ) or 'No bill' (no paper bill recorded).
-- security invoker: these tables are owner-only, so staff get no rows.
create function public.month_transactions(p_month date)
returns table (
  kind        text,      -- Purchase | Expense | Salary
  head        text,
  date        date,
  party       text,      -- supplier, payee or staff member
  ref         text,      -- bill number
  description text,
  qty         numeric,
  unit        text,
  amount      numeric,
  payment     text,
  bill_status text,
  notes       text,
  source      text       -- uploaded file name
)
language sql
stable
security invoker
set search_path = ''
as $$
  with period as (
    select date_trunc('month', p_month)::date as start_date,
           (date_trunc('month', p_month) + interval '1 month - 1 day')::date as end_date
  ),
  bill_totals as (
    select bill_id, sum(line_total) as lines_total from public.purchase_lines group by bill_id
  )
  select 'Purchase', coalesce(m.report_head, m.category, 'Other'), b.date, s.name, b.bill_no,
         coalesce(l.item_name, m.name), l.qty, l.unit, l.line_total, l.payment_mode,
         case when b.total_on_bill is null then 'No bill'
              when abs(b.total_on_bill - bt.lines_total) > 1 then 'Needs review'
              else 'Matches' end,
         coalesce(l.notes, b.notes), i.file_name
    from public.purchase_bills b
    join period p on b.date between p.start_date and p.end_date
    join public.suppliers s on s.id = b.supplier_id
    join public.purchase_lines l on l.bill_id = b.id
    join public.raw_materials m on m.id = l.raw_material_id
    join bill_totals bt on bt.bill_id = b.id
    left join public.imports i on i.id = b.import_id
  union all
  select 'Expense', e.category, coalesce(e.paid_on, e.for_month), e.paid_to, null,
         e.description, null, null, e.amount, e.mode, null, e.notes, i.file_name
    from public.expenses e
    join period p on e.for_month = p.start_date
    left join public.imports i on i.id = e.import_id
  union all
  select 'Salary', 'Salaries (' || st.team || ')', coalesce(sp.paid_on, sp.month), st.name, null,
         'Salary', null, null, sp.paid_amount, sp.mode, null, sp.notes, i.file_name
    from public.salary_payments sp
    join period p on sp.month = p.start_date
    join public.staff st on st.id = sp.staff_id
    left join public.imports i on i.id = sp.import_id
$$;

revoke execute on function public.month_transactions(date) from public, anon;
grant execute on function public.month_transactions(date) to authenticated;

commit;
