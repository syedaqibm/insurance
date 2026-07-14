import type { Detector, DetectorContext, Finding, NormalizedBill } from './types';

export function runDetectors(
  detectors: Detector[],
  bill: NormalizedBill,
  ctx: DetectorContext = {},
): Finding[] {
  const findings: Finding[] = [];
  for (const detector of detectors) {
    if (detector.market !== 'ALL' && detector.market !== bill.market) continue;
    try {
      findings.push(...detector.run(bill, ctx));
    } catch (error) {
      // One broken rule must never take down the whole scan.
      console.error(`[engine] detector ${detector.id} failed`, error);
    }
  }
  return findings.sort(
    (a, b) => (b.estimatedRecoverable ?? 0) - (a.estimatedRecoverable ?? 0),
  );
}
