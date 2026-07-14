import { describe, expect, test } from 'vitest';
import { ExtractionError, parseExtraction } from './schema';

const valid = JSON.stringify({
  docType: 'PROVIDER_BILL',
  provider: 'St. Example Medical Center',
  currency: 'USD',
  isItemized: true,
  statedTotal: 235.5,
  patientResponsibility: null,
  pages: 1,
  lineItems: [
    { description: 'CBC blood test', code: '85025', quantity: 1, unitPrice: 110.5, amount: 110.5, serviceDate: '2026-06-01' },
    { description: 'Office visit', code: '99213', quantity: 1, unitPrice: 125.0, amount: 125.0, serviceDate: '2026-06-01' },
  ],
});

describe('parseExtraction', () => {
  test('parses valid JSON into minor units with generated ids', () => {
    const bill = parseExtraction(valid, 'US');
    expect(bill.market).toBe('US');
    expect(bill.statedTotal).toBe(23550);
    expect(bill.lineItems[0]).toMatchObject({ id: 'li-0', amount: 11050, unitPrice: 11050 });
  });

  test('unwraps markdown fences', () => {
    const fenced = '```json\n' + valid + '\n```';
    expect(parseExtraction(fenced, 'US').lineItems).toHaveLength(2);
  });

  test('rejects invalid payloads with ExtractionError', () => {
    expect(() => parseExtraction('not json at all', 'US')).toThrow(ExtractionError);
    expect(() => parseExtraction(JSON.stringify({ docType: 'PROVIDER_BILL' }), 'US')).toThrow(ExtractionError);
  });
});
