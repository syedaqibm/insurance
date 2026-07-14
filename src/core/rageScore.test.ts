import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from './__fixtures__/bills';
import { MEDICARE_SEED } from './benchmarks/medicareSeed';
import { CORPUS_SEED_MULTIPLES } from './benchmarks/corpusSeed';
import { computeRageScore } from './rageScore';

const ctx = { benchmarks: MEDICARE_SEED, corpusMultiples: CORPUS_SEED_MULTIPLES };

describe('computeRageScore', () => {
  test('reports the worst benchmark multiple with a percentile headline', () => {
    const bill = makeBill({
      lineItems: [
        makeLine({ code: '85025', quantity: 1, unitPrice: 12100, amount: 12100 }), // 11x
        makeLine({ code: '99213', quantity: 1, unitPrice: 9200, amount: 9200 }), // 1x
      ],
    });
    const score = computeRageScore(bill, ctx);
    expect(score.multiple).toBe(11);
    expect(score.percentile).toBeGreaterThan(50);
    expect(score.headline).toContain('11.0×');
    expect(score.headline).toContain('Medicare');
  });

  test('handles bills with no benchmark matches', () => {
    const bill = makeBill({ lineItems: [makeLine({ code: undefined })] });
    const score = computeRageScore(bill, ctx);
    expect(score.multiple).toBeNull();
    expect(score.percentile).toBeNull();
    expect(score.headline).toContain('No benchmark match');
  });
});
