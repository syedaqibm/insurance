import { formatMoney } from '../core/money';
import type { Finding } from '../core/types';

const BADGES = { high: '🔴 HIGH', warn: '🟡 CHECK', info: 'ℹ️ TIP' } as const;

export function presentFinding(finding: Finding): { badge: string; amountLabel: string | null } {
  return {
    badge: BADGES[finding.severity],
    amountLabel:
      finding.estimatedRecoverable !== undefined && finding.estimatedRecoverable > 0
        ? formatMoney(finding.estimatedRecoverable, finding.currency)
        : null,
  };
}
