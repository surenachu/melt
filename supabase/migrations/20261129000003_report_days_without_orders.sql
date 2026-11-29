-- =====================================================================
-- Melt KNK — Reports: flag days with no Petpooja orders (2026-11-29)
-- Run once in: Supabase dashboard > SQL Editor > New query > paste > Run
-- Run AFTER 20261129000002_monthly_upload.sql.
--
-- When a month's sales come from the order list, a day missing from that
-- list (e.g. the order list was downloaded before the last trading day
-- ended) has no sales in the totals, while its purchases are counted.
-- month_report() now returns:
--   days[].source         'orders' | 'daily_sales' | null
--   days_without_orders   days with Daily Sales but no orders
-- so the Reports screen can warn about it. Everything else is unchanged.
-- =====================================================================

begin;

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

commit;
