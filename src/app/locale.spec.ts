import { formatCurrency, formatNumber, registerLocaleData } from '@angular/common';
import localeEnIn from '@angular/common/locales/en-IN';

describe('Indian number format (en-IN, set in app.config)', () => {
  beforeAll(() => registerLocaleData(localeEnIn));

  it('groups digits in lakhs and crores', () => {
    expect(formatNumber(10000, 'en-IN')).toBe('10,000');
    expect(formatNumber(3042237, 'en-IN')).toBe('30,42,237');
    expect(formatNumber(123456789, 'en-IN')).toBe('12,34,56,789');
  });

  it('formats rupees with the ₹ sign', () => {
    expect(formatCurrency(3042237, 'en-IN', '₹', 'INR', '1.0-0')).toBe('₹30,42,237');
  });
});
