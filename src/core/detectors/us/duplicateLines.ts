import type { Detector, Finding, LineItem } from '../../types';

function keyOf(line: LineItem): string {
  const ident = line.code ?? line.description.trim().toLowerCase();
  return `${ident}|${line.serviceDate ?? ''}|${line.amount}`;
}

export const duplicateLines: Detector = {
  id: 'us-duplicate-lines',
  market: 'US',
  run(bill): Finding[] {
    const groups = new Map<string, LineItem[]>();
    for (const line of bill.lineItems) {
      const key = keyOf(line);
      groups.set(key, [...(groups.get(key) ?? []), line]);
    }
    const findings: Finding[] = [];
    for (const lines of groups.values()) {
      if (lines.length < 2) continue;
      const extraCopies = lines.length - 1;
      const recoverable = extraCopies * lines[0].amount;
      findings.push({
        detectorId: this.id,
        severity: recoverable >= 10000 ? 'high' : 'warn',
        confidence: 'medium', // repeats can be legitimate (e.g. two identical labs)
        title: `Possible duplicate charge: ${lines[0].description}`,
        explanation:
          `This charge appears ${lines.length} times with the same code, date, and amount. ` +
          `Ask the billing office to confirm each occurrence was a distinct service.`,
        estimatedRecoverable: recoverable,
        currency: bill.currency,
        evidence: { ruleId: 'us-duplicate-lines/v1', lineItemIds: lines.map((l) => l.id) },
      });
    }
    return findings;
  },
};
