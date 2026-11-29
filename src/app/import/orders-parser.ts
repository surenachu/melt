import { SheetRows, columns, mostCommon, num, text } from './excel-cells';
import { ImportIssue, OrdersResult, SalesOrder } from './import-types';

// Reads Petpooja's "Order Report" (Order_Listing_*.xlsx): a few title
// rows, then a header row starting with "Order No.", then one row per order.
// Customer name, phone, address and delivery boy columns are NOT read.

/** The shop trades past midnight: an order before this hour counts for the day before. */
export const DAY_ENDS_AT_HOUR = 4;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** "31 Oct 2026 00:50:43" -> { at: '2026-10-31 00:50:43', businessDate: '2026-10-30' } */
export function parseCreated(v: unknown): { at: string; businessDate: string } | null {
  const m = text(v).match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4}) (\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2].toLowerCase());
  if (month < 0) return null;
  const [y, d, h, min, s] = [+m[3], +m[1], +m[4], +m[5], +(m[6] ?? 0)];
  const at = `${y}-${pad(month + 1)}-${pad(d)} ${pad(h)}:${pad(min)}:${pad(s)}`;
  // Calendar maths on a UTC date so time zones can't shift the day.
  const day = new Date(Date.UTC(y, month, d));
  if (h < DAY_ENDS_AT_HOUR) day.setUTCDate(day.getUTCDate() - 1);
  const businessDate = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
  return { at, businessDate };
}

export function parseOrders(sheets: SheetRows, fileName: string): OrdersResult {
  const issues: ImportIssue[] = [];
  const summary: OrdersResult['summary'] = {
    orders: 0, cancelled: 0, grandTotal: 0, firstOrder: null, lastOrder: null, channels: []
  };
  const rows = Object.values(sheets)[0] ?? [];
  const headerIndex = rows.findIndex(r => text(r?.[0]).toLowerCase() === 'order no.');
  if (headerIndex < 0) {
    issues.push({ level: 'error', tab: 'File', row: null,
                  message: 'This is not a Petpooja order list: no "Order No." header row was found.' });
    return { payload: null, issues, summary };
  }
  const col = columns(rows[headerIndex]);
  const needed = ['Order No.', 'Grand Total', 'Status', 'Created'];
  const missing = needed.filter(h => !col.has(h));
  if (missing.length) {
    issues.push({ level: 'error', tab: 'File', row: headerIndex + 1, message: `Missing column(s): ${missing.join(', ')}.` });
    return { payload: null, issues, summary };
  }

  const orders: SalesOrder[] = [];
  const seen = new Set<number>();
  const channels = new Map<string, { orders: number; grandTotal: number }>();
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const orderNo = num(col.get(r, 'Order No.'));
    if (orderNo === null) continue; // blank or footer row
    const created = parseCreated(col.get(r, 'Created'));
    if (!created) {
      issues.push({ level: 'error', tab: 'Orders', row: i + 1, message: `Order ${orderNo}: "Created" is not a date and time.` });
      continue;
    }
    if (seen.has(orderNo)) {
      issues.push({ level: 'warning', tab: 'Orders', row: i + 1, message: `Order ${orderNo} appears twice; the second is skipped.` });
      continue;
    }
    seen.add(orderNo);
    const orderType = text(col.get(r, 'Order Type'));
    const channel = text(col.get(r, 'Sub Order Type')) || orderType.replace(/\s*\(.*\)$/, '') || 'Unknown';
    const status = text(col.get(r, 'Status')) || 'Unknown';
    const order: SalesOrder = {
      order_no: orderNo,
      ordered_at: created.at,
      business_date: created.businessDate,
      channel,
      order_type: orderType || null,
      items: text(col.get(r, 'Items')) || null,
      my_amount: num(col.get(r, 'My Amount')) ?? 0,
      discount: num(col.get(r, 'Total Discount')) ?? 0,
      delivery_charge: num(col.get(r, 'Delivery Charge')) ?? 0,
      container_charge: num(col.get(r, 'Container Charge')) ?? 0,
      tax: num(col.get(r, 'Total Tax')) ?? 0,
      round_off: num(col.get(r, 'Round Off')) ?? 0,
      grand_total: num(col.get(r, 'Grand Total')) ?? 0,
      payment_type: text(col.get(r, 'Payment Type')) || null,
      status
    };
    orders.push(order);

    if (status.toLowerCase() === 'cancelled') {
      summary.cancelled++;
      continue;
    }
    summary.orders++;
    summary.grandTotal += order.grand_total;
    const c = channels.get(channel) ?? { orders: 0, grandTotal: 0 };
    c.orders++;
    c.grandTotal += order.grand_total;
    channels.set(channel, c);
  }

  if (orders.length === 0) {
    issues.push({ level: 'error', tab: 'Orders', row: null, message: 'No orders found in the file.' });
    return { payload: null, issues, summary };
  }

  const times = orders.map(o => o.ordered_at).sort();
  summary.firstOrder = times[0];
  summary.lastOrder = times[times.length - 1];
  summary.grandTotal = Math.round(summary.grandTotal * 100) / 100;
  summary.channels = [...channels.entries()]
    .map(([channel, v]) => ({ channel, orders: v.orders, grandTotal: Math.round(v.grandTotal * 100) / 100 }))
    .sort((a, b) => b.grandTotal - a.grandTotal);

  const period = mostCommon(orders.map(o => o.business_date.slice(0, 8) + '01'))!;
  const outside = orders.filter(o => !o.business_date.startsWith(period.slice(0, 7))).length;
  if (outside > 0) {
    issues.push({ level: 'warning', tab: 'Orders', row: null,
                  message: `${outside} order(s) belong to a trading day in another month; they are saved and counted in that month.` });
  }
  // The last trading day is complete only if the file runs past its closing time.
  const lastDay = orders.map(o => o.business_date).sort().pop()!;
  const monthEnd = new Date(Date.UTC(+period.slice(0, 4), +period.slice(5, 7), 0)).getUTCDate();
  if (lastDay < `${period.slice(0, 8)}${pad(monthEnd)}`) {
    issues.push({ level: 'warning', tab: 'Orders', row: null,
                  message: `The file ends on ${summary.lastOrder}, before the month's last trading day. Download it again up to the 1st of next month to include the last day.` });
  }

  return { payload: { file_name: fileName, period, orders }, issues, summary };
}
