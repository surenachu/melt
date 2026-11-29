// What the two file readers produce, and what the database import
// functions (import_workbook / import_orders) receive.

export const PAYMENT_MODES = ['Cash', 'UPI', 'Credit', 'Bank transfer', 'Not stated'] as const;
export const EXPENSE_CATEGORIES = ['Rent', 'Electricity', 'Internet', 'Staff food', 'Staff rent', 'Marketing', 'Consultant',
  'GST payment', 'Miscellaneous', 'Repairs & equipment', 'Other'] as const;
export const STAFF_TEAMS = ['KNK', 'Central kitchen', 'Other'] as const;
export const INGREDIENT_UNITS = ['kg', 'pcs', 'slices', 'L', 'pack', 'bottle', 'box', 'case'] as const;

/** A problem found while reading a file. Errors block the import; warnings don't. */
export interface ImportIssue {
  level: 'error' | 'warning';
  tab: string;
  row: number | null; // spreadsheet row number, as Excel shows it
  message: string;
}

export interface PurchaseLine {
  item_name: string;
  ingredient: string;
  qty: number;
  unit: string;
  rate: number;
  gst_rate: number; // 0.05 = 5%
  payment_mode: string;
  notes: string | null;
}

export interface PurchaseBill {
  supplier: string;
  bill_no: string;
  date: string;
  total_on_bill: number | null;
  notes: string | null;
  lines: PurchaseLine[];
  lines_total: number; // worked out here too, for the preview
}

export interface WorkbookPayload {
  file_name: string;
  period: string; // 'YYYY-MM-01'
  ingredients: { name: string; category: string | null; unit: string; pack_name: string | null;
                 pack_size: number | null; pack_unit: string | null; must_count: boolean }[];
  suppliers: { name: string; supplies: string | null; bill_type: string | null; usual_payment: string | null; notes: string | null }[];
  staff: { name: string; team: string; role: string | null; monthly_salary: number }[];
  bills: PurchaseBill[];
  payments: { date: string; supplier: string; amount: number; mode: string; reference: string | null; notes: string | null }[];
  expenses: { paid_on: string | null; for_month: string; category: string; description: string | null; amount: number;
              mode: string; paid_to: string | null; notes: string | null }[];
  salaries: { month: string; staff: string; paid_amount: number; paid_on: string | null; mode: string; notes: string | null }[];
  daily_sales: { date: string; net_sales: number; bills: number }[];
}

export interface WorkbookResult {
  payload: WorkbookPayload | null; // null when the file can't be used at all
  issues: ImportIssue[];
  totals: { purchases: number; expenses: number; salaries: number; payments: number; sales: number; lines: number };
}

export interface SalesOrder {
  order_no: number;
  ordered_at: string; // 'YYYY-MM-DD HH:MM:SS', shop time
  business_date: string; // trading day
  channel: string;
  order_type: string | null;
  items: string | null;
  my_amount: number;
  discount: number;
  delivery_charge: number;
  container_charge: number;
  tax: number;
  round_off: number;
  grand_total: number;
  payment_type: string | null;
  status: string;
}

export interface OrdersPayload {
  file_name: string;
  period: string;
  orders: SalesOrder[];
}

export interface OrdersResult {
  payload: OrdersPayload | null;
  issues: ImportIssue[];
  summary: {
    orders: number;
    cancelled: number;
    grandTotal: number; // non-cancelled
    firstOrder: string | null;
    lastOrder: string | null;
    channels: { channel: string; orders: number; grandTotal: number }[];
  };
}
