import { expect, test } from 'vitest';
import { getResult, setResult } from './resultStore';
import type { AnalyzeResult } from '../server/analyze';

test('stores and returns the last analysis result', () => {
  expect(getResult()).toBeNull();
  const fake = { bill: {}, findings: [], rageScore: { multiple: null, percentile: null, headline: '' } } as unknown as AnalyzeResult;
  setResult(fake);
  expect(getResult()).toBe(fake);
});
