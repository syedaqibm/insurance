import { z } from 'zod';
import { toMinorUnits } from '../money';
import type { Market, NormalizedBill } from '../types';

export class ExtractionError extends Error {}

const rawLineItem = z.object({
  description: z.string().min(1),
  code: z.string().min(1).nullish(),
  quantity: z.number().positive().default(1),
  unitPrice: z.number().nonnegative().nullish(),
  amount: z.number().nonnegative(),
  serviceDate: z.string().nullish(),
});

const rawExtraction = z.object({
  docType: z.enum(['PROVIDER_BILL', 'EOB', 'SETTLEMENT_LETTER']),
  provider: z.string().nullish(),
  currency: z.enum(['USD', 'INR']),
  isItemized: z.boolean(),
  statedTotal: z.number().nonnegative().nullish(),
  patientResponsibility: z.number().nonnegative().nullish(),
  pages: z.number().int().positive().default(1),
  lineItems: z.array(rawLineItem),
});

function stripFences(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (fenced ? fenced[1] : raw).trim();
}

export function parseExtraction(raw: string, market: Market): NormalizedBill {
  let json: unknown;
  try {
    json = JSON.parse(stripFences(raw));
  } catch {
    throw new ExtractionError('Model output was not valid JSON');
  }
  const parsed = rawExtraction.safeParse(json);
  if (!parsed.success) {
    throw new ExtractionError(`Extraction failed validation: ${parsed.error.message}`);
  }
  const d = parsed.data;
  return {
    market,
    currency: d.currency,
    docType: d.docType,
    provider: d.provider ?? undefined,
    isItemized: d.isItemized,
    statedTotal: d.statedTotal != null ? toMinorUnits(d.statedTotal) : undefined,
    patientResponsibility:
      d.patientResponsibility != null ? toMinorUnits(d.patientResponsibility) : undefined,
    pages: d.pages,
    lineItems: d.lineItems.map((l, i) => ({
      id: `li-${i}`,
      description: l.description,
      code: l.code ?? undefined,
      quantity: l.quantity,
      unitPrice: l.unitPrice != null ? toMinorUnits(l.unitPrice) : undefined,
      amount: toMinorUnits(l.amount),
      serviceDate: l.serviceDate ?? undefined,
    })),
  };
}
