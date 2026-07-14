import { BUNDLE_PAIRS } from '../../benchmarks/bundlePairs';
import type { Detector, Finding } from '../../types';

export const unbundling: Detector = {
  id: 'us-unbundling',
  market: 'US',
  run(bill): Finding[] {
    const findings: Finding[] = [];
    for (const pair of BUNDLE_PAIRS) {
      const panels = bill.lineItems.filter((l) => l.code === pair.panel);
      const components = bill.lineItems.filter((l) => l.code === pair.component);
      for (const panel of panels) {
        for (const component of components) {
          if (panel.serviceDate !== component.serviceDate) continue;
          findings.push({
            detectorId: this.id,
            severity: 'warn',
            confidence: 'medium',
            title: `Possible unbundled charge: ${component.description}`,
            explanation:
              `${pair.label}. Billing it separately on the same date usually double-charges you. ` +
              `Ask billing why code ${pair.component} was charged in addition to panel ${pair.panel}.`,
            estimatedRecoverable: component.amount,
            currency: bill.currency,
            evidence: {
              ruleId: 'us-unbundling/v1',
              lineItemIds: [panel.id, component.id],
              data: { panel: pair.panel, component: pair.component },
            },
          });
        }
      }
    }
    return findings;
  },
};
