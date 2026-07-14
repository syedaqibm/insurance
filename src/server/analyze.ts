import { runDetectors } from '../core/engine';
import { EXTRACTION_PROMPT } from '../core/extraction/prompt';
import { parseExtraction } from '../core/extraction/schema';
import { MEDICARE_SEED } from '../core/benchmarks/medicareSeed';
import { CORPUS_SEED_MULTIPLES } from '../core/benchmarks/corpusSeed';
import { usPack } from '../core/packs';
import { computeRageScore, type RageScore } from '../core/rageScore';
import type { Finding, Market, NormalizedBill } from '../core/types';

export interface ScanImage {
  base64: string;
  mediaType: 'image/jpeg' | 'image/png';
}

export type CallModel = (prompt: string, images: ScanImage[]) => Promise<string>;

export interface AnalyzeResult {
  bill: NormalizedBill;
  findings: Finding[];
  rageScore: RageScore;
}

/** Thrown when the model response was cut off before completing its JSON output. */
export class TruncationError extends Error {}

export async function analyzeBill(
  images: ScanImage[],
  market: Market,
  callModel: CallModel,
): Promise<AnalyzeResult> {
  const raw = await callModel(EXTRACTION_PROMPT, images);
  const bill = parseExtraction(raw, market);
  const ctx = {
    benchmarks: market === 'US' ? MEDICARE_SEED : undefined,
    corpusMultiples: market === 'US' ? CORPUS_SEED_MULTIPLES : undefined,
  };
  const findings = runDetectors(usPack, bill, ctx);
  const rageScore = computeRageScore(bill, ctx);
  return { bill, findings, rageScore };
}
