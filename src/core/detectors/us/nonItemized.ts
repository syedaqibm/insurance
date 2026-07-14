import type { Detector, Finding } from '../../types';

export const REQUEST_ITEMIZED_SCRIPT =
  'Please send me a fully itemized statement listing every individual charge ' +
  'with its billing code (CPT/HCPCS), service date, and unit price. ' +
  'I will review the balance once I receive it.';

export const nonItemized: Detector = {
  id: 'us-non-itemized',
  market: 'US',
  run(bill): Finding[] {
    const itemized = bill.isItemized && bill.lineItems.length > 1;
    if (itemized) return [];
    return [
      {
        detectorId: this.id,
        severity: 'info',
        confidence: 'high',
        title: 'This bill is not itemized — demand the breakdown first',
        explanation:
          `Summary bills hide errors. Before paying anything, send this: "${REQUEST_ITEMIZED_SCRIPT}" ` +
          `Providers must supply an itemized statement on request, and totals often shrink once they do.`,
        currency: bill.currency,
        evidence: { ruleId: 'us-non-itemized/v1', lineItemIds: bill.lineItems.map((l) => l.id) },
      },
    ];
  },
};
