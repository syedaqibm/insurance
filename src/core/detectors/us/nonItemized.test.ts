import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { nonItemized } from './nonItemized';

describe('us-non-itemized', () => {
  test('flags a non-itemized bill with the request script', () => {
    const bill = makeBill({ isItemized: false, lineItems: [makeLine({ description: 'Balance due' })] });
    const findings = nonItemized.run(bill, {});
    expect(findings).toHaveLength(1);
    expect(findings[0].severity).toBe('info');
    expect(findings[0].explanation).toContain('itemized statement');
  });

  test('silent on itemized bills', () => {
    expect(nonItemized.run(makeBill(), {})).toHaveLength(0);
  });
});
