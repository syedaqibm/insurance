import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { mathError } from './mathError';

describe('us-math-error', () => {
  test('flags stated total above the line-item sum beyond $1 tolerance', () => {
    const bill = makeBill({
      lineItems: [makeLine({ amount: 10000 })],
      statedTotal: 12500,
    });
    const findings = mathError.run(bill, {});
    expect(findings).toHaveLength(1);
    expect(findings[0].estimatedRecoverable).toBe(2500);
  });

  test('ignores differences within tolerance and undercharges', () => {
    expect(mathError.run(makeBill({ lineItems: [makeLine({ amount: 10000 })], statedTotal: 10050 }), {})).toHaveLength(0);
    expect(mathError.run(makeBill({ lineItems: [makeLine({ amount: 10000 })], statedTotal: 9000 }), {})).toHaveLength(0);
  });

  test('skips bills without a stated total or without items', () => {
    expect(mathError.run(makeBill({ statedTotal: undefined }), {})).toHaveLength(0);
  });
});
