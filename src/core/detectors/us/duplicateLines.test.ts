import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { duplicateLines } from './duplicateLines';

describe('us-duplicate-lines', () => {
  test('flags identical code+date+amount appearing twice', () => {
    const dup = { code: '85025', serviceDate: '2026-06-01', amount: 4500, unitPrice: 4500 };
    const bill = makeBill({ lineItems: [makeLine(dup), makeLine(dup), makeLine({ code: '99213' })] });
    const findings = duplicateLines.run(bill, {});
    expect(findings).toHaveLength(1);
    expect(findings[0].estimatedRecoverable).toBe(4500); // one extra copy
    expect(findings[0].evidence.lineItemIds).toHaveLength(2);
  });

  test('does not flag same code on different dates', () => {
    const bill = makeBill({
      lineItems: [
        makeLine({ code: '85025', serviceDate: '2026-06-01' }),
        makeLine({ code: '85025', serviceDate: '2026-06-02' }),
      ],
    });
    expect(duplicateLines.run(bill, {})).toHaveLength(0);
  });
});
