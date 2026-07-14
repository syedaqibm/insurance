import { expect, test } from 'vitest';
import { makeBill, makeLine } from './bills';

test('makeBill produces a valid itemized US bill by default', () => {
  const bill = makeBill();
  expect(bill.market).toBe('US');
  expect(bill.isItemized).toBe(true);
  expect(bill.lineItems.length).toBeGreaterThan(0);
  expect(new Set(bill.lineItems.map((l) => l.id)).size).toBe(bill.lineItems.length);
});

test('overrides win', () => {
  expect(makeLine({ amount: 500 }).amount).toBe(500);
  expect(makeBill({ isItemized: false }).isItemized).toBe(false);
});
