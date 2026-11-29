// What public.month_report(p_month) returns (see migration 20261129000002).
// Postgres numeric values arrive as numbers in JSON.
export interface MonthReport {
  start_date: string;
  end_date: string;
  sales_source: 'orders' | 'daily_sales' | 'none';
  orders: number;
  gross_sales: number | null; // incl. GST (orders only)
  net_sales: number; // before GST
  tax_collected: number;
  discounts: number;
  purchases: number;
  food_purchases: number; // purchases without packaging, supplies, delivery charges
  expenses: number;
  gst_paid: number;
  salaries: number;
  total_spend: number;
  profit_before_commission: number | null;
  channels: { channel: string; orders: number; gross: number; net: number; discount: number }[];
  payments: { payment_type: string; orders: number; gross: number }[];
  cancelled: { orders: number; value: number };
  hours: { hour: number; orders: number }[];
  days: { date: string; sales: number; orders: number; purchases: number; source: 'orders' | 'daily_sales' | null }[];
  // Days with Daily Sales but no orders, when sales come from orders: NOT in net_sales / profit.
  // Missing (undefined) until migration 20261129000003 is run.
  days_without_orders?: { date: string; sales: number }[];
  spend_by_category: { name: string; kind: 'Purchases' | 'Expenses' | 'Salaries'; total: number }[];
  suppliers: { supplier: string; bills: number; billed: number; paid: number }[];
  bill_checks: { date: string; supplier: string; bill_no: string; total_on_bill: number | null; lines_total: number;
                 problem: 'No bill' | 'Total differs' }[];
  prices: { ingredient: string; unit: string; min_rate: number; max_rate: number; first_rate: number;
            last_rate: number; times_bought: number }[];
  usage: { ingredient: string; category: string; unit: string; qty: number; spend: number }[];
}
