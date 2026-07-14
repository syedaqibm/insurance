import type { AnalyzeResult } from '../server/analyze';

let last: AnalyzeResult | null = null;

export function setResult(result: AnalyzeResult): void {
  last = result;
}

export function getResult(): AnalyzeResult | null {
  return last;
}
