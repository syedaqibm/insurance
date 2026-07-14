import type { Detector, Finding } from '../../types';

const TOLERANCE_MINOR = 100; // $1.00 — printed totals often round

export const mathError: Detector = {
  id: 'us-math-error',
  market: 'US',
  run(bill): Finding[] {
    if (bill.statedTotal === undefined || bill.lineItems.length === 0) return [];
    const sum = bill.lineItems.reduce((acc, l) => acc + l.amount, 0);
    const overcharge = bill.statedTotal - sum;
    if (overcharge <= TOLERANCE_MINOR) return [];
    return [
      {
        detectorId: this.id,
        severity: overcharge >= 10000 ? 'high' : 'warn',
        confidence: 'high',
        title: 'Total does not match the line items',
        explanation:
          `The bill's stated total exceeds the sum of its own line items. ` +
          `Ask billing to explain the difference or correct the total.`,
        estimatedRecoverable: overcharge,
        currency: bill.currency,
        evidence: {
          ruleId: 'us-math-error/v1',
          lineItemIds: bill.lineItems.map((l) => l.id),
          data: { statedTotal: bill.statedTotal, lineItemSum: sum },
        },
      },
    ];
  },
};
