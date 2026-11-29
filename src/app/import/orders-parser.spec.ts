import { parseCreated, parseOrders } from './orders-parser';

const HEADER = ['Order No.', 'Client OrderID', 'Order Type', 'Sub Order Type', 'Customer Name', 'Customer Phone', 'GSTIN',
  'Customer Address', 'Delivery Boy', 'Delivery Boy Number', 'Items', 'My Amount (₹)', 'Total Discount (₹)',
  'Delivery Charge (₹)', 'Container Charge (₹)', 'Total Tax (₹)', 'Round Off (₹)', 'Grand Total (₹)', 'Payment Type',
  'Payment Description', 'Status', 'Created', 'Sequence Name'];

function order(no: number, channel: string, total: number, created: string, status = 'Printed'): unknown[] {
  const type = channel === 'Swiggy' || channel === 'Zomato' ? 'Delivery' : channel;
  return [no, null, type, channel, 'Asha', '98400 00000', null, 'Some street', null, null, 'Simple Smash Burger (Regular)',
          total, 0, 0, 0, 0, 0, total, 'UPI', null, status, created, null];
}

function file(...orders: unknown[][]) {
  return { Sheet1: [['Name:', 'Order Report'], ['Restaurant Name:', 'MELT (KNN)'], [], [], HEADER, ...orders] };
}

describe('parseOrders', () => {
  it('counts orders before 4 am for the previous trading day', () => {
    expect(parseCreated('31 Oct 2026 00:50:43')).toEqual({ at: '2026-10-31 00:50:43', businessDate: '2026-10-30' });
    expect(parseCreated('30 Oct 2026 19:05:00')).toEqual({ at: '2026-10-30 19:05:00', businessDate: '2026-10-30' });
    expect(parseCreated('1 Nov 2026 02:10:00')!.businessDate).toBe('2026-10-31');
  });

  it('reads orders, leaves out customer details and totals by channel', () => {
    const r = parseOrders(file(
      order(3, 'Dine In', 500, '30 Oct 2026 20:00:00'),
      order(2, 'Swiggy', 400, '30 Oct 2026 21:00:00'),
      order(1, 'Dine In', 300, '30 Oct 2026 22:00:00', 'Cancelled')
    ), 'orders.xlsx');
    expect(r.payload!.orders.length).toBe(3);
    expect(r.summary.orders).toBe(2);
    expect(r.summary.cancelled).toBe(1);
    expect(r.summary.grandTotal).toBe(900);
    expect(r.summary.channels[0]).toEqual({ channel: 'Dine In', orders: 1, grandTotal: 500 });
    const keys = Object.keys(r.payload!.orders[0]).join(' ');
    expect(keys).not.toMatch(/customer|phone|address/i);
  });

  it('warns when the file stops before the month ends', () => {
    const r = parseOrders(file(order(1, 'Dine In', 500, '30 Oct 2026 20:00:00')), 'orders.xlsx');
    expect(r.issues.some(i => i.message.includes('last trading day'))).toBeTrue();
  });

  it('skips an order that appears twice', () => {
    const r = parseOrders(file(order(1, 'Dine In', 500, '30 Oct 2026 20:00:00'), order(1, 'Dine In', 500, '30 Oct 2026 20:00:00')), 'o.xlsx');
    expect(r.payload!.orders.length).toBe(1);
    expect(r.issues.some(i => i.message.includes('appears twice'))).toBeTrue();
  });

  it('refuses a file without the order header', () => {
    const r = parseOrders({ Purchases: [['Date', 'Supplier']] }, 'wb.xlsx');
    expect(r.payload).toBeNull();
    expect(r.issues[0].message).toContain('not a Petpooja order list');
  });
});
