import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { MEDICARE_SEED } from '../../benchmarks/medicareSeed';
import { benchmarkOutlier } from './benchmarkOutlier';

const ctx = { benchmarks: MEDICARE_SEED };

describe('us-benchmark-outlier', () => {
  test('flags a charge above 3x the benchmark', () => {
    // 85025 (CBC) benchmark is 1100 cents; charge 10x that
    const bill = makeBill({ lineItems: [makeLine({ code: '85025', quantity: 1, unitPrice: 11000, amount: 11000 })] });
    const findings = benchmarkOutlier.run(bill, ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0].severity).toBe('warn');
    expect(findings[0].explanation).toContain('above typical Medicare rates');
    expect(findings[0].evidence.data).toMatchObject({ multiple: 10 });
  });

  test('severity is high above 10x', () => {
    const bill = makeBill({ lineItems: [makeLine({ code: '85025', quantity: 1, unitPrice: 16500, amount: 16500 })] });
    expect(benchmarkOutlier.run(bill, ctx)[0].severity).toBe('high');
  });

  test('silent at or below 3x, for unknown codes, and with no benchmarks', () => {
    const cheap = makeBill({ lineItems: [makeLine({ code: '85025', quantity: 1, unitPrice: 3300, amount: 3300 })] });
    expect(benchmarkOutlier.run(cheap, ctx)).toHaveLength(0);
    const unknown = makeBill({ lineItems: [makeLine({ code: 'ZZZZZ' })] });
    expect(benchmarkOutlier.run(unknown, ctx)).toHaveLength(0);
    expect(benchmarkOutlier.run(cheap, {})).toHaveLength(0);
  });
});
