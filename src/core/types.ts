export type Market = 'US' | 'IN';
export type Currency = 'USD' | 'INR';
export type Severity = 'info' | 'warn' | 'high';
export type Confidence = 'high' | 'medium' | 'verify';

export interface LineItem {
  id: string; // stable within a bill, e.g. "li-0"
  description: string;
  code?: string; // CPT/HCPCS when printed on the bill
  quantity: number;
  unitPrice?: number; // minor units
  amount: number; // line total, minor units
  serviceDate?: string; // ISO yyyy-mm-dd
}

export interface NormalizedBill {
  market: Market;
  currency: Currency;
  docType: 'PROVIDER_BILL' | 'EOB' | 'SETTLEMENT_LETTER';
  provider?: string;
  isItemized: boolean;
  lineItems: LineItem[];
  statedTotal?: number; // minor units, as printed
  patientResponsibility?: number; // minor units
  pages: number;
}

export interface FindingEvidence {
  ruleId: string;
  lineItemIds: string[];
  data?: Record<string, unknown>;
}

export interface Finding {
  detectorId: string;
  severity: Severity;
  confidence: Confidence;
  title: string;
  explanation: string;
  estimatedRecoverable?: number; // minor units
  currency: Currency;
  evidence: FindingEvidence;
}

export interface DetectorContext {
  benchmarks?: Record<string, number>; // code -> benchmark unit rate, minor units
  corpusMultiples?: number[]; // sorted ascending, for Rage Score percentile
}

export interface Detector {
  id: string;
  market: Market | 'ALL';
  run(bill: NormalizedBill, ctx: DetectorContext): Finding[];
}
