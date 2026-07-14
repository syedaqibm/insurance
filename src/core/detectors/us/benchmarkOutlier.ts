import type { Detector, Finding } from '../../types';

const FLAG_MULTIPLE = 3;
const HIGH_MULTIPLE = 10;

export const benchmarkOutlier: Detector = {
  id: 'us-benchmark-outlier',
  market: 'US',
  run(bill, ctx): Finding[] {
    const benchmarks = ctx.benchmarks;
    if (!benchmarks) return [];
    const findings: Finding[] = [];
    for (const line of bill.lineItems) {
      if (!line.code || line.unitPrice === undefined) continue;
      const benchmark = benchmarks[line.code];
      if (!benchmark || benchmark <= 0) continue;
      const multiple = line.unitPrice / benchmark;
      if (multiple <= FLAG_MULTIPLE) continue;
      const fairCeiling = benchmark * FLAG_MULTIPLE * line.quantity;
      findings.push({
        detectorId: this.id,
        severity: multiple > HIGH_MULTIPLE ? 'high' : 'warn',
        confidence: 'verify', // benchmark comparison is leverage, not a legal claim
        title: `${line.description}: ${multiple.toFixed(1)}× the typical rate`,
        explanation:
          `This charge is ${multiple.toFixed(1)}× above typical Medicare rates for code ${line.code}. ` +
          `That is strong grounds to request a review or negotiate — ask billing to justify the price.`,
        estimatedRecoverable: Math.max(0, line.amount - fairCeiling),
        currency: bill.currency,
        evidence: {
          ruleId: 'us-benchmark-outlier/v1',
          lineItemIds: [line.id],
          data: { code: line.code, benchmark, unitPrice: line.unitPrice, multiple: Number(multiple.toFixed(2)) },
        },
      });
    }
    return findings;
  },
};
