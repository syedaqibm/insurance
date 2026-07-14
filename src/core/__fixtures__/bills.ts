import type { LineItem, NormalizedBill } from '../types';

let lineCounter = 0;

export function makeLine(overrides: Partial<LineItem> = {}): LineItem {
  lineCounter += 1;
  return {
    id: `li-${lineCounter}`,
    description: 'Office visit, established patient',
    code: '99213',
    quantity: 1,
    unitPrice: 15000,
    amount: 15000,
    serviceDate: '2026-06-01',
    ...overrides,
  };
}

export function makeBill(overrides: Partial<NormalizedBill> = {}): NormalizedBill {
  const lineItems = overrides.lineItems ?? [
    makeLine(),
    makeLine({ description: 'Complete blood count', code: '85025', unitPrice: 4500, amount: 4500 }),
  ];
  const sum = lineItems.reduce((acc, l) => acc + l.amount, 0);
  return {
    market: 'US',
    currency: 'USD',
    docType: 'PROVIDER_BILL',
    provider: 'Example Hospital',
    isItemized: true,
    statedTotal: sum,
    pages: 1,
    ...overrides,
    lineItems,
  };
}
