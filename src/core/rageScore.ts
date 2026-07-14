import type { DetectorContext, NormalizedBill } from './types';

export interface RageScore {
  multiple: number | null;
  percentile: number | null;
  headline: string;
}

export function computeRageScore(bill: NormalizedBill, ctx: DetectorContext): RageScore {
  const benchmarks = ctx.benchmarks ?? {};
  let worst: number | null = null;
  for (const line of bill.lineItems) {
    if (!line.code || line.unitPrice === undefined) continue;
    const benchmark = benchmarks[line.code];
    if (!benchmark || benchmark <= 0) continue;
    const multiple = line.unitPrice / benchmark;
    if (worst === null || multiple > worst) worst = multiple;
  }

  if (worst === null) {
    return {
      multiple: null,
      percentile: null,
      headline: 'No benchmark match for these charges — see the findings below.',
    };
  }

  const corpus = ctx.corpusMultiples ?? [];
  let percentile: number | null = null;
  if (corpus.length > 0) {
    const below = corpus.filter((m) => m < worst).length;
    percentile = Math.round((below / corpus.length) * 100);
  }

  const pctText = percentile !== null ? ` — more overpriced than ${percentile}% of bills we've scanned` : '';
  return {
    multiple: worst,
    percentile,
    headline: `This bill is ${worst.toFixed(1)}× the Medicare rate${pctText}.`,
  };
}
