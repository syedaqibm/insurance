import { describe, expect, test } from 'vitest';
import { formatMoney, toMinorUnits } from './money';

describe('toMinorUnits', () => {
  test('converts dollars to cents with rounding', () => {
    expect(toMinorUnits(12.34)).toBe(1234);
    expect(toMinorUnits(0.1 + 0.2)).toBe(30); // float noise must round away
  });
});

describe('formatMoney', () => {
  test('formats USD and INR', () => {
    expect(formatMoney(123456, 'USD')).toBe('$1,234.56');
    expect(formatMoney(14900, 'INR')).toBe('₹149.00');
  });
});
