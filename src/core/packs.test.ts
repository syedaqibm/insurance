import { expect, test } from 'vitest';
import { usPack } from './packs';

test('usPack contains the five US detectors with unique ids', () => {
  const ids = usPack.map((d) => d.id).sort();
  expect(ids).toEqual([
    'us-benchmark-outlier',
    'us-duplicate-lines',
    'us-math-error',
    'us-non-itemized',
    'us-unbundling',
  ]);
});
