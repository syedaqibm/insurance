import { expect, test } from 'vitest';
import type { Finding } from '../core/types';
import { presentFinding } from './findingPresenter';

const base: Finding = {
  detectorId: 'us-math-error',
  severity: 'high',
  confidence: 'high',
  title: 't',
  explanation: 'e',
  estimatedRecoverable: 2500,
  currency: 'USD',
  evidence: { ruleId: 'r', lineItemIds: [] },
};

test('presents severity badge and money label', () => {
  expect(presentFinding(base)).toEqual({ badge: '🔴 HIGH', amountLabel: '$25.00' });
  expect(presentFinding({ ...base, severity: 'info', estimatedRecoverable: undefined })).toEqual({
    badge: 'ℹ️ TIP',
    amountLabel: null,
  });
  expect(presentFinding({ ...base, severity: 'warn' }).badge).toBe('🟡 CHECK');
});
