import { describe, expect, test } from 'vitest';
import { analyzeBill } from './analyze';

const rawModelOutput = {
  docType: 'PROVIDER_BILL',
  provider: 'St. Example',
  currency: 'USD',
  isItemized: true,
  statedTotal: 231.0,
  patientResponsibility: null,
  pages: 1,
  lineItems: [
    { description: 'CBC blood test', code: '85025', quantity: 1, unitPrice: 110.0, amount: 110.0, serviceDate: '2026-06-01' },
    { description: 'CBC blood test', code: '85025', quantity: 1, unitPrice: 110.0, amount: 110.0, serviceDate: '2026-06-01' },
    { description: 'Urinalysis', code: '81001', quantity: 1, unitPrice: 11.0, amount: 11.0, serviceDate: '2026-06-01' },
  ],
};

const modelOutput = JSON.stringify(rawModelOutput);
const modelOutputIN = JSON.stringify({ ...rawModelOutput, currency: 'INR' });

const images = [{ base64: 'ZmFrZQ==', mediaType: 'image/jpeg' as const }];

describe('analyzeBill', () => {
  test('runs extraction, detectors, and rage score end to end', async () => {
    const result = await analyzeBill(images, 'US', async () => modelOutput);
    expect(result.bill.lineItems).toHaveLength(3);
    // duplicate CBC ($110 = 10x benchmark) must be caught by both detectors
    const ids = result.findings.map((f) => f.detectorId);
    expect(ids).toContain('us-duplicate-lines');
    expect(ids).toContain('us-benchmark-outlier');
    expect(result.rageScore.multiple).toBe(10);
  });

  test('propagates ExtractionError for garbage model output', async () => {
    await expect(analyzeBill(images, 'US', async () => 'garbage')).rejects.toThrow(
      'Model output was not valid JSON',
    );
  });

  test('IN market gets no US benchmarks and no us-* findings', async () => {
    const result = await analyzeBill(images, 'IN', async () => modelOutputIN);
    expect(result.bill.currency).toBe('INR');
    expect(result.rageScore.multiple).toBeNull();
    const ids = result.findings.map((f) => f.detectorId);
    expect(ids.every((id) => !id.startsWith('us-'))).toBe(true);
  });
});
