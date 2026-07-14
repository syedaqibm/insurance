import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { unbundling } from './unbundling';

describe('us-unbundling', () => {
  test('flags a component billed alongside its panel on the same date', () => {
    const bill = makeBill({
      lineItems: [
        makeLine({ code: '80053', serviceDate: '2026-06-01' }), // CMP panel
        makeLine({ code: '82947', serviceDate: '2026-06-01', amount: 550, unitPrice: 550 }), // glucose, part of CMP
      ],
    });
    const findings = unbundling.run(bill, {});
    expect(findings).toHaveLength(1);
    expect(findings[0].estimatedRecoverable).toBe(550);
  });

  test('silent when dates differ or only one code present', () => {
    const differentDates = makeBill({
      lineItems: [
        makeLine({ code: '80053', serviceDate: '2026-06-01' }),
        makeLine({ code: '82947', serviceDate: '2026-06-02' }),
      ],
    });
    expect(unbundling.run(differentDates, {})).toHaveLength(0);
    expect(unbundling.run(makeBill({ lineItems: [makeLine({ code: '80053' })] }), {})).toHaveLength(0);
  });
});
