import type { Currency } from './types';

export function toMinorUnits(major: number): number {
  return Math.round(major * 100);
}

export function formatMoney(minor: number, currency: Currency): string {
  const symbol = currency === 'USD' ? '$' : '₹';
  const major = minor / 100;
  const formatted = major.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${symbol}${formatted}`;
}
