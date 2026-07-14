import { describe, expect, test } from 'vitest';
import { makeBill } from './__fixtures__/bills';
import { runDetectors } from './engine';
import type { Detector, Finding } from './types';

const finding = (id: string, recoverable?: number): Finding => ({
  detectorId: id,
  severity: 'warn',
  confidence: 'high',
  title: id,
  explanation: 'x',
  estimatedRecoverable: recoverable,
  currency: 'USD',
  evidence: { ruleId: id, lineItemIds: [] },
});

const stub = (id: string, market: Detector['market'], out: Finding[]): Detector => ({
  id,
  market,
  run: () => out,
});

describe('runDetectors', () => {
  test('skips detectors from another market', () => {
    const res = runDetectors(
      [stub('in-only', 'IN', [finding('in-only')]), stub('us-only', 'US', [finding('us-only')])],
      makeBill(),
    );
    expect(res.map((f) => f.detectorId)).toEqual(['us-only']);
  });

  test('a throwing detector does not kill the scan', () => {
    const boom: Detector = { id: 'boom', market: 'ALL', run: () => { throw new Error('bad'); } };
    const res = runDetectors([boom, stub('ok', 'ALL', [finding('ok')])], makeBill());
    expect(res.map((f) => f.detectorId)).toEqual(['ok']);
  });

  test('sorts by estimatedRecoverable descending', () => {
    const res = runDetectors(
      [stub('a', 'ALL', [finding('small', 100)]), stub('b', 'ALL', [finding('big', 9900)])],
      makeBill(),
    );
    expect(res.map((f) => f.detectorId)).toEqual(['big', 'small']);
  });
});
