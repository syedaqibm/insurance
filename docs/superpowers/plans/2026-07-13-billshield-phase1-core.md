# BillShield Phase 1 — Core Scan/Detect/Shock Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working Expo app where the user photographs a US medical bill, a server route extracts it with Claude vision, deterministic detectors flag errors, and a "shock screen" shows findings + Rage Score.

**Architecture:** Pure-TypeScript core (`src/core`) holds all detection logic — no React, no I/O — tested with vitest. An Expo Router API route (`app/api/analyze+api.ts`) is the only server code: it calls Claude for extraction, then runs the core pipeline. Screens are thin: camera → POST → render result. Supabase/auth/paywall/India pack come in later plans.

**Tech Stack:** Expo SDK 53+ (Expo Router, TypeScript), vitest, zod, @anthropic-ai/sdk, expo-image-picker.

## Global Constraints

- All money values are **integers in minor units** (cents/paise). Never floats of dollars.
- Detectors are **pure deterministic functions**; the LLM never creates a finding. Every finding carries `evidence.ruleId` and `evidence.lineItemIds`.
- Market type is `'US' | 'IN'`; this plan implements the US pack only, but every signature takes the market.
- Copy rules: benchmark findings say **"above typical Medicare rates"** — never "fraud", "illegal", "scam".
- Claude model id: `claude-sonnet-5`. API key lives in server-side `.env` as `ANTHROPIC_API_KEY` (no `EXPO_PUBLIC_` prefix — must never reach the client bundle).
- Node ≥ 20. Every task ends with a commit.

---

### Task 1: Project scaffold with test runner

**Files:**
- Create: Expo project at repo root (`/Users/office/billshield`), `vitest.config.ts`, `.env.example`, `.gitignore` additions
- Test: `src/core/smoke.test.ts` (temporary, deleted in Task 2)

**Interfaces:**
- Produces: repo layout `app/` (Expo Router screens), `src/core/` (pure logic), `src/server/` (API-route logic), `npm test` running vitest.

- [ ] **Step 1: Scaffold Expo app into the existing repo**

```bash
cd /Users/office/billshield
npx create-expo-app@latest . --template default --yes
npx expo install expo-image-picker
npm i zod @anthropic-ai/sdk
npm i -D vitest
```

Note: `create-expo-app .` works in a non-empty dir that only contains `docs/` and `.git/`; if it refuses, scaffold to `/tmp/bs-scaffold` and `rsync -a /tmp/bs-scaffold/ .` excluding `.git`.

- [ ] **Step 2: Reset the example screens**

```bash
npm run reset-project -- --no-example 2>/dev/null || true
```

If the script isn't present, manually delete `app/(tabs)` and create a minimal `app/index.tsx`:

```tsx
import { Text, View } from 'react-native';

export default function Home() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>BillShield</Text>
    </View>
  );
}
```

- [ ] **Step 3: Configure vitest for the pure core**

Create `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
```

Add to `package.json` scripts: `"test": "vitest run", "test:watch": "vitest"`.

- [ ] **Step 4: Write a smoke test**

Create `src/core/smoke.test.ts`:

```ts
import { expect, test } from 'vitest';

test('vitest runs', () => {
  expect(1 + 1).toBe(2);
});
```

- [ ] **Step 5: Run tests and boot the app**

Run: `npm test` → Expected: `1 passed`.
Run: `npx expo start` → Expected: QR code, app renders "BillShield" in Expo Go. Ctrl-C after confirming.

- [ ] **Step 6: Env hygiene + commit**

Create `.env.example` with `ANTHROPIC_API_KEY=sk-ant-...` and `EXPO_PUBLIC_API_ORIGIN=http://192.168.x.x:8081`. Ensure `.gitignore` contains `.env*` (keep `.env.example` with `!.env.example`).

```bash
git add -A
git commit -m "chore: scaffold Expo app with vitest, zod, anthropic sdk"
```

---

### Task 2: Money helpers and core domain types

**Files:**
- Create: `src/core/types.ts`, `src/core/money.ts`
- Test: `src/core/money.test.ts`
- Delete: `src/core/smoke.test.ts`

**Interfaces:**
- Produces (used by every later task):
  - `types.ts`: `Market`, `Currency`, `LineItem`, `NormalizedBill`, `Finding`, `Detector`, `DetectorContext`, `Severity`, `Confidence`
  - `money.ts`: `toMinorUnits(major: number): number`, `formatMoney(minor: number, currency: Currency): string`

- [ ] **Step 1: Write the failing test**

Create `src/core/money.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { formatMoney, toMinorUnits } from './money';

describe('toMinorUnits', () => {
  test('converts dollars to cents with rounding', () => {
    expect(toMinorUnits(12.34)).toBe(1234);
    expect(toMinorUnits(0.1 + 0.2)).toBe(30); // float noise must round away
  });
});

describe('formatMoney', () => {
  test('formats USD and INR', () => {
    expect(formatMoney(123456, 'USD')).toBe('$1,234.56');
    expect(formatMoney(14900, 'INR')).toBe('₹149.00');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` → Expected: FAIL, `Cannot find module './money'`.

- [ ] **Step 3: Write the implementation**

Create `src/core/types.ts`:

```ts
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
```

Create `src/core/money.ts`:

```ts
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
```

Delete `src/core/smoke.test.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test` → Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(core): domain types and integer money helpers"
```

---

### Task 3: Bill fixtures builder

**Files:**
- Create: `src/core/__fixtures__/bills.ts`
- Test: `src/core/__fixtures__/bills.test.ts`

**Interfaces:**
- Produces: `makeLine(overrides?: Partial<LineItem>): LineItem`, `makeBill(overrides?: Partial<NormalizedBill>): NormalizedBill` — every detector test uses these.

- [ ] **Step 1: Write the failing test**

Create `src/core/__fixtures__/bills.test.ts`:

```ts
import { expect, test } from 'vitest';
import { makeBill, makeLine } from './bills';

test('makeBill produces a valid itemized US bill by default', () => {
  const bill = makeBill();
  expect(bill.market).toBe('US');
  expect(bill.isItemized).toBe(true);
  expect(bill.lineItems.length).toBeGreaterThan(0);
  expect(new Set(bill.lineItems.map((l) => l.id)).size).toBe(bill.lineItems.length);
});

test('overrides win', () => {
  expect(makeLine({ amount: 500 }).amount).toBe(500);
  expect(makeBill({ isItemized: false }).isItemized).toBe(false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` → Expected: FAIL, `Cannot find module './bills'`.

- [ ] **Step 3: Write the implementation**

Create `src/core/__fixtures__/bills.ts`:

```ts
import type { LineItem, NormalizedBill } from '../types';

let lineCounter = 0;

export function makeLine(overrides: Partial<LineItem> = {}): LineItem {
  lineCounter += 1;
  return {
    id: `li-${lineCounter}`,
    description: 'Office visit, established patient',
    code: '99213',
    quantity: 1,
    unitPrice: 15000,
    amount: 15000,
    serviceDate: '2026-06-01',
    ...overrides,
  };
}

export function makeBill(overrides: Partial<NormalizedBill> = {}): NormalizedBill {
  const lineItems = overrides.lineItems ?? [
    makeLine(),
    makeLine({ description: 'Complete blood count', code: '85025', unitPrice: 4500, amount: 4500 }),
  ];
  const sum = lineItems.reduce((acc, l) => acc + l.amount, 0);
  return {
    market: 'US',
    currency: 'USD',
    docType: 'PROVIDER_BILL',
    provider: 'Example Hospital',
    isItemized: true,
    statedTotal: sum,
    pages: 1,
    ...overrides,
    lineItems,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "test(core): bill fixture builders"
```

---

### Task 4: Detector engine

**Files:**
- Create: `src/core/engine.ts`
- Test: `src/core/engine.test.ts`

**Interfaces:**
- Consumes: `Detector`, `NormalizedBill`, `DetectorContext`, `Finding` from `types.ts`; `makeBill` fixture.
- Produces: `runDetectors(detectors: Detector[], bill: NormalizedBill, ctx?: DetectorContext): Finding[]` — filters by market, isolates detector crashes, sorts findings by `estimatedRecoverable` descending.

- [ ] **Step 1: Write the failing test**

Create `src/core/engine.test.ts`:

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` → Expected: FAIL, `Cannot find module './engine'`.

- [ ] **Step 3: Write the implementation**

Create `src/core/engine.ts`:

```ts
import type { Detector, DetectorContext, Finding, NormalizedBill } from './types';

export function runDetectors(
  detectors: Detector[],
  bill: NormalizedBill,
  ctx: DetectorContext = {},
): Finding[] {
  const findings: Finding[] = [];
  for (const detector of detectors) {
    if (detector.market !== 'ALL' && detector.market !== bill.market) continue;
    try {
      findings.push(...detector.run(bill, ctx));
    } catch (error) {
      // One broken rule must never take down the whole scan.
      console.error(`[engine] detector ${detector.id} failed`, error);
    }
  }
  return findings.sort(
    (a, b) => (b.estimatedRecoverable ?? 0) - (a.estimatedRecoverable ?? 0),
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(core): detector engine with market filter and crash isolation"
```

---

### Task 5: Duplicate-lines detector

**Files:**
- Create: `src/core/detectors/us/duplicateLines.ts`
- Test: `src/core/detectors/us/duplicateLines.test.ts`

**Interfaces:**
- Produces: `duplicateLines: Detector` with `id: 'us-duplicate-lines'`. Registered in Task 9's `usPack`.

- [ ] **Step 1: Write the failing test**

Create `src/core/detectors/us/duplicateLines.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { duplicateLines } from './duplicateLines';

describe('us-duplicate-lines', () => {
  test('flags identical code+date+amount appearing twice', () => {
    const dup = { code: '85025', serviceDate: '2026-06-01', amount: 4500, unitPrice: 4500 };
    const bill = makeBill({ lineItems: [makeLine(dup), makeLine(dup), makeLine({ code: '99213' })] });
    const findings = duplicateLines.run(bill, {});
    expect(findings).toHaveLength(1);
    expect(findings[0].estimatedRecoverable).toBe(4500); // one extra copy
    expect(findings[0].evidence.lineItemIds).toHaveLength(2);
  });

  test('does not flag same code on different dates', () => {
    const bill = makeBill({
      lineItems: [
        makeLine({ code: '85025', serviceDate: '2026-06-01' }),
        makeLine({ code: '85025', serviceDate: '2026-06-02' }),
      ],
    });
    expect(duplicateLines.run(bill, {})).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` → Expected: FAIL, `Cannot find module './duplicateLines'`.

- [ ] **Step 3: Write the implementation**

Create `src/core/detectors/us/duplicateLines.ts`:

```ts
import type { Detector, Finding, LineItem } from '../../types';

function keyOf(line: LineItem): string {
  const ident = line.code ?? line.description.trim().toLowerCase();
  return `${ident}|${line.serviceDate ?? ''}|${line.amount}`;
}

export const duplicateLines: Detector = {
  id: 'us-duplicate-lines',
  market: 'US',
  run(bill): Finding[] {
    const groups = new Map<string, LineItem[]>();
    for (const line of bill.lineItems) {
      const key = keyOf(line);
      groups.set(key, [...(groups.get(key) ?? []), line]);
    }
    const findings: Finding[] = [];
    for (const lines of groups.values()) {
      if (lines.length < 2) continue;
      const extraCopies = lines.length - 1;
      const recoverable = extraCopies * lines[0].amount;
      findings.push({
        detectorId: this.id,
        severity: recoverable >= 10000 ? 'high' : 'warn',
        confidence: 'medium', // repeats can be legitimate (e.g. two identical labs)
        title: `Possible duplicate charge: ${lines[0].description}`,
        explanation:
          `This charge appears ${lines.length} times with the same code, date, and amount. ` +
          `Ask the billing office to confirm each occurrence was a distinct service.`,
        estimatedRecoverable: recoverable,
        currency: bill.currency,
        evidence: { ruleId: 'us-duplicate-lines/v1', lineItemIds: lines.map((l) => l.id) },
      });
    }
    return findings;
  },
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(core): duplicate line-item detector"
```

---

### Task 6: Math-error and non-itemized detectors

**Files:**
- Create: `src/core/detectors/us/mathError.ts`, `src/core/detectors/us/nonItemized.ts`
- Test: `src/core/detectors/us/mathError.test.ts`, `src/core/detectors/us/nonItemized.test.ts`

**Interfaces:**
- Produces: `mathError: Detector` (`id: 'us-math-error'`), `nonItemized: Detector` (`id: 'us-non-itemized'`).

- [ ] **Step 1: Write the failing tests**

Create `src/core/detectors/us/mathError.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { mathError } from './mathError';

describe('us-math-error', () => {
  test('flags stated total above the line-item sum beyond $1 tolerance', () => {
    const bill = makeBill({
      lineItems: [makeLine({ amount: 10000 })],
      statedTotal: 12500,
    });
    const findings = mathError.run(bill, {});
    expect(findings).toHaveLength(1);
    expect(findings[0].estimatedRecoverable).toBe(2500);
  });

  test('ignores differences within tolerance and undercharges', () => {
    expect(mathError.run(makeBill({ lineItems: [makeLine({ amount: 10000 })], statedTotal: 10050 }), {})).toHaveLength(0);
    expect(mathError.run(makeBill({ lineItems: [makeLine({ amount: 10000 })], statedTotal: 9000 }), {})).toHaveLength(0);
  });

  test('skips bills without a stated total or without items', () => {
    expect(mathError.run(makeBill({ statedTotal: undefined }), {})).toHaveLength(0);
  });
});
```

Create `src/core/detectors/us/nonItemized.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { nonItemized } from './nonItemized';

describe('us-non-itemized', () => {
  test('flags a non-itemized bill with the request script', () => {
    const bill = makeBill({ isItemized: false, lineItems: [makeLine({ description: 'Balance due' })] });
    const findings = nonItemized.run(bill, {});
    expect(findings).toHaveLength(1);
    expect(findings[0].severity).toBe('info');
    expect(findings[0].explanation).toContain('itemized statement');
  });

  test('silent on itemized bills', () => {
    expect(nonItemized.run(makeBill(), {})).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test` → Expected: FAIL on both new files (modules not found).

- [ ] **Step 3: Write the implementations**

Create `src/core/detectors/us/mathError.ts`:

```ts
import type { Detector, Finding } from '../../types';

const TOLERANCE_MINOR = 100; // $1.00 — printed totals often round

export const mathError: Detector = {
  id: 'us-math-error',
  market: 'US',
  run(bill): Finding[] {
    if (bill.statedTotal === undefined || bill.lineItems.length === 0) return [];
    const sum = bill.lineItems.reduce((acc, l) => acc + l.amount, 0);
    const overcharge = bill.statedTotal - sum;
    if (overcharge <= TOLERANCE_MINOR) return [];
    return [
      {
        detectorId: this.id,
        severity: overcharge >= 10000 ? 'high' : 'warn',
        confidence: 'high',
        title: 'Total does not match the line items',
        explanation:
          `The bill's stated total exceeds the sum of its own line items. ` +
          `Ask billing to explain the difference or correct the total.`,
        estimatedRecoverable: overcharge,
        currency: bill.currency,
        evidence: {
          ruleId: 'us-math-error/v1',
          lineItemIds: bill.lineItems.map((l) => l.id),
          data: { statedTotal: bill.statedTotal, lineItemSum: sum },
        },
      },
    ];
  },
};
```

Create `src/core/detectors/us/nonItemized.ts`:

```ts
import type { Detector, Finding } from '../../types';

export const REQUEST_ITEMIZED_SCRIPT =
  'Please send me a fully itemized statement listing every individual charge ' +
  'with its billing code (CPT/HCPCS), service date, and unit price. ' +
  'I will review the balance once I receive it.';

export const nonItemized: Detector = {
  id: 'us-non-itemized',
  market: 'US',
  run(bill): Finding[] {
    const itemized = bill.isItemized && bill.lineItems.length > 1;
    if (itemized) return [];
    return [
      {
        detectorId: this.id,
        severity: 'info',
        confidence: 'high',
        title: 'This bill is not itemized — demand the breakdown first',
        explanation:
          `Summary bills hide errors. Before paying anything, send this: "${REQUEST_ITEMIZED_SCRIPT}" ` +
          `Providers must supply an itemized statement on request, and totals often shrink once they do.`,
        currency: bill.currency,
        evidence: { ruleId: 'us-non-itemized/v1', lineItemIds: bill.lineItems.map((l) => l.id) },
      },
    ];
  },
};
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(core): math-error and non-itemized detectors"
```

---

### Task 7: Medicare benchmark seed + outlier detector

**Files:**
- Create: `src/core/benchmarks/medicareSeed.ts`, `src/core/detectors/us/benchmarkOutlier.ts`
- Test: `src/core/detectors/us/benchmarkOutlier.test.ts`

**Interfaces:**
- Produces: `MEDICARE_SEED: Record<string, number>` (CPT/HCPCS → benchmark unit rate in **cents**), `benchmarkOutlier: Detector` (`id: 'us-benchmark-outlier'`, fires at > 3× benchmark).
- Note: seed values are approximate 2025 national Medicare rates for common codes — good enough for "×N above typical" copy; refine with real fee-schedule data before launch (tracked in Plan 2).

- [ ] **Step 1: Write the failing test**

Create `src/core/detectors/us/benchmarkOutlier.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { MEDICARE_SEED } from '../../benchmarks/medicareSeed';
import { benchmarkOutlier } from './benchmarkOutlier';

const ctx = { benchmarks: MEDICARE_SEED };

describe('us-benchmark-outlier', () => {
  test('flags a charge above 3x the benchmark', () => {
    // 85025 (CBC) benchmark is 1100 cents; charge 10x that
    const bill = makeBill({ lineItems: [makeLine({ code: '85025', quantity: 1, unitPrice: 11000, amount: 11000 })] });
    const findings = benchmarkOutlier.run(bill, ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0].severity).toBe('warn');
    expect(findings[0].explanation).toContain('above typical Medicare rates');
    expect(findings[0].evidence.data).toMatchObject({ multiple: 10 });
  });

  test('severity is high above 10x', () => {
    const bill = makeBill({ lineItems: [makeLine({ code: '85025', quantity: 1, unitPrice: 16500, amount: 16500 })] });
    expect(benchmarkOutlier.run(bill, ctx)[0].severity).toBe('high');
  });

  test('silent at or below 3x, for unknown codes, and with no benchmarks', () => {
    const cheap = makeBill({ lineItems: [makeLine({ code: '85025', quantity: 1, unitPrice: 3300, amount: 3300 })] });
    expect(benchmarkOutlier.run(cheap, ctx)).toHaveLength(0);
    const unknown = makeBill({ lineItems: [makeLine({ code: 'ZZZZZ' })] });
    expect(benchmarkOutlier.run(unknown, ctx)).toHaveLength(0);
    expect(benchmarkOutlier.run(cheap, {})).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` → Expected: FAIL (modules not found).

- [ ] **Step 3: Write the implementations**

Create `src/core/benchmarks/medicareSeed.ts`:

```ts
/**
 * Approximate national Medicare rates, minor units (cents), for common codes.
 * Source: CMS physician/clinical-lab fee schedules (rounded). Replace with a
 * generated table from real CMS data before public launch.
 */
export const MEDICARE_SEED: Record<string, number> = {
  '99213': 9200, // office visit, established, level 3
  '99214': 13000, // office visit, established, level 4
  '99283': 8700, // ER visit, level 3
  '99285': 25000, // ER visit, level 5
  '85025': 1100, // complete blood count (CBC), automated
  '80053': 1450, // comprehensive metabolic panel
  '80061': 1900, // lipid panel
  '81001': 400, // urinalysis, automated with microscopy
  '82947': 550, // glucose, quantitative
  '84443': 2300, // TSH
  '71046': 3100, // chest x-ray, 2 views
  '72148': 24000, // MRI lumbar spine w/o contrast
  '70450': 12000, // CT head w/o contrast
  '76700': 12500, // ultrasound, abdominal, complete
  '93000': 1700, // ECG with interpretation
  '90471': 2600, // immunization administration
  'J1200': 300, // diphenhydramine injection (Benadryl)
  'A0428': 27000, // ambulance, BLS non-emergency
};
```

Create `src/core/detectors/us/benchmarkOutlier.ts`:

```ts
import type { Detector, Finding } from '../../types';

const FLAG_MULTIPLE = 3;
const HIGH_MULTIPLE = 10;

export const benchmarkOutlier: Detector = {
  id: 'us-benchmark-outlier',
  market: 'US',
  run(bill, ctx): Finding[] {
    const benchmarks = ctx.benchmarks;
    if (!benchmarks) return [];
    const findings: Finding[] = [];
    for (const line of bill.lineItems) {
      if (!line.code || line.unitPrice === undefined) continue;
      const benchmark = benchmarks[line.code];
      if (!benchmark || benchmark <= 0) continue;
      const multiple = line.unitPrice / benchmark;
      if (multiple <= FLAG_MULTIPLE) continue;
      const fairCeiling = benchmark * FLAG_MULTIPLE * line.quantity;
      findings.push({
        detectorId: this.id,
        severity: multiple > HIGH_MULTIPLE ? 'high' : 'warn',
        confidence: 'verify', // benchmark comparison is leverage, not a legal claim
        title: `${line.description}: ${multiple.toFixed(1)}× the typical rate`,
        explanation:
          `This charge is ${multiple.toFixed(1)}× above typical Medicare rates for code ${line.code}. ` +
          `That is strong grounds to request a review or negotiate — ask billing to justify the price.`,
        estimatedRecoverable: Math.max(0, line.amount - fairCeiling),
        currency: bill.currency,
        evidence: {
          ruleId: 'us-benchmark-outlier/v1',
          lineItemIds: [line.id],
          data: { code: line.code, benchmark, unitPrice: line.unitPrice, multiple: Number(multiple.toFixed(2)) },
        },
      });
    }
    return findings;
  },
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(core): medicare benchmark seed and price-outlier detector"
```

---

### Task 8: Unbundling detector

**Files:**
- Create: `src/core/benchmarks/bundlePairs.ts`, `src/core/detectors/us/unbundling.ts`
- Test: `src/core/detectors/us/unbundling.test.ts`

**Interfaces:**
- Produces: `BUNDLE_PAIRS: { panel: string; component: string; label: string }[]`, `unbundling: Detector` (`id: 'us-unbundling'`).

- [ ] **Step 1: Write the failing test**

Create `src/core/detectors/us/unbundling.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from '../../__fixtures__/bills';
import { unbundling } from './unbundling';

describe('us-unbundling', () => {
  test('flags a component billed alongside its panel on the same date', () => {
    const bill = makeBill({
      lineItems: [
        makeLine({ code: '80053', serviceDate: '2026-06-01' }), // CMP panel
        makeLine({ code: '82947', serviceDate: '2026-06-01', amount: 550, unitPrice: 550 }), // glucose, part of CMP
      ],
    });
    const findings = unbundling.run(bill, {});
    expect(findings).toHaveLength(1);
    expect(findings[0].estimatedRecoverable).toBe(550);
  });

  test('silent when dates differ or only one code present', () => {
    const differentDates = makeBill({
      lineItems: [
        makeLine({ code: '80053', serviceDate: '2026-06-01' }),
        makeLine({ code: '82947', serviceDate: '2026-06-02' }),
      ],
    });
    expect(unbundling.run(differentDates, {})).toHaveLength(0);
    expect(unbundling.run(makeBill({ lineItems: [makeLine({ code: '80053' })] }), {})).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` → Expected: FAIL (modules not found).

- [ ] **Step 3: Write the implementations**

Create `src/core/benchmarks/bundlePairs.ts`:

```ts
/**
 * Panel/component pairs commonly billed together improperly ("unbundling").
 * A component billed on the same date as its parent panel is usually
 * already included in the panel price. Seed list — extend from NCCI edits.
 */
export const BUNDLE_PAIRS: { panel: string; component: string; label: string }[] = [
  { panel: '80053', component: '82947', label: 'Glucose is included in the comprehensive metabolic panel' },
  { panel: '80053', component: '84132', label: 'Potassium is included in the comprehensive metabolic panel' },
  { panel: '80053', component: '82565', label: 'Creatinine is included in the comprehensive metabolic panel' },
  { panel: '80061', component: '82465', label: 'Total cholesterol is included in the lipid panel' },
  { panel: '80061', component: '84478', label: 'Triglycerides are included in the lipid panel' },
  { panel: '85025', component: '85014', label: 'Hematocrit is included in the CBC' },
  { panel: '85025', component: '85018', label: 'Hemoglobin is included in the CBC' },
];
```

Create `src/core/detectors/us/unbundling.ts`:

```ts
import { BUNDLE_PAIRS } from '../../benchmarks/bundlePairs';
import type { Detector, Finding } from '../../types';

export const unbundling: Detector = {
  id: 'us-unbundling',
  market: 'US',
  run(bill): Finding[] {
    const findings: Finding[] = [];
    for (const pair of BUNDLE_PAIRS) {
      const panels = bill.lineItems.filter((l) => l.code === pair.panel);
      const components = bill.lineItems.filter((l) => l.code === pair.component);
      for (const panel of panels) {
        for (const component of components) {
          if (panel.serviceDate !== component.serviceDate) continue;
          findings.push({
            detectorId: this.id,
            severity: 'warn',
            confidence: 'medium',
            title: `Possible unbundled charge: ${component.description}`,
            explanation:
              `${pair.label}. Billing it separately on the same date usually double-charges you. ` +
              `Ask billing why code ${pair.component} was charged in addition to panel ${pair.panel}.`,
            estimatedRecoverable: component.amount,
            currency: bill.currency,
            evidence: {
              ruleId: 'us-unbundling/v1',
              lineItemIds: [panel.id, component.id],
              data: { panel: pair.panel, component: pair.component },
            },
          });
        }
      }
    }
    return findings;
  },
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(core): unbundling detector with seed panel/component pairs"
```

---

### Task 9: US pack registry + Rage Score

**Files:**
- Create: `src/core/packs.ts`, `src/core/rageScore.ts`, `src/core/benchmarks/corpusSeed.ts`
- Test: `src/core/rageScore.test.ts`, `src/core/packs.test.ts`

**Interfaces:**
- Consumes: all detectors from Tasks 5–8.
- Produces:
  - `usPack: Detector[]` (all five US detectors)
  - `computeRageScore(bill: NormalizedBill, ctx: DetectorContext): RageScore` where `RageScore = { multiple: number | null; percentile: number | null; headline: string }`
  - `CORPUS_SEED_MULTIPLES: number[]` (sorted ascending)

- [ ] **Step 1: Write the failing tests**

Create `src/core/packs.test.ts`:

```ts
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
```

Create `src/core/rageScore.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { makeBill, makeLine } from './__fixtures__/bills';
import { MEDICARE_SEED } from './benchmarks/medicareSeed';
import { CORPUS_SEED_MULTIPLES } from './benchmarks/corpusSeed';
import { computeRageScore } from './rageScore';

const ctx = { benchmarks: MEDICARE_SEED, corpusMultiples: CORPUS_SEED_MULTIPLES };

describe('computeRageScore', () => {
  test('reports the worst benchmark multiple with a percentile headline', () => {
    const bill = makeBill({
      lineItems: [
        makeLine({ code: '85025', quantity: 1, unitPrice: 12100, amount: 12100 }), // 11x
        makeLine({ code: '99213', quantity: 1, unitPrice: 9200, amount: 9200 }), // 1x
      ],
    });
    const score = computeRageScore(bill, ctx);
    expect(score.multiple).toBe(11);
    expect(score.percentile).toBeGreaterThan(50);
    expect(score.headline).toContain('11.0×');
    expect(score.headline).toContain('Medicare');
  });

  test('handles bills with no benchmark matches', () => {
    const bill = makeBill({ lineItems: [makeLine({ code: undefined })] });
    const score = computeRageScore(bill, ctx);
    expect(score.multiple).toBeNull();
    expect(score.percentile).toBeNull();
    expect(score.headline).toContain('No benchmark match');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test` → Expected: FAIL (modules not found).

- [ ] **Step 3: Write the implementations**

Create `src/core/packs.ts`:

```ts
import { benchmarkOutlier } from './detectors/us/benchmarkOutlier';
import { duplicateLines } from './detectors/us/duplicateLines';
import { mathError } from './detectors/us/mathError';
import { nonItemized } from './detectors/us/nonItemized';
import { unbundling } from './detectors/us/unbundling';
import type { Detector } from './types';

export const usPack: Detector[] = [
  duplicateLines,
  mathError,
  nonItemized,
  benchmarkOutlier,
  unbundling,
];
```

Create `src/core/benchmarks/corpusSeed.ts`:

```ts
/**
 * Seed distribution of worst-line benchmark multiples per scanned bill.
 * Sorted ascending. Replace with live corpus stats once real scans accrue.
 */
export const CORPUS_SEED_MULTIPLES: number[] = [
  0.8, 1.0, 1.1, 1.3, 1.5, 1.8, 2.0, 2.2, 2.5, 2.8,
  3.0, 3.4, 3.8, 4.2, 4.8, 5.5, 6.5, 8.0, 10.0, 14.0,
];
```

Create `src/core/rageScore.ts`:

```ts
import type { DetectorContext, NormalizedBill } from './types';

export interface RageScore {
  multiple: number | null;
  percentile: number | null;
  headline: string;
}

export function computeRageScore(bill: NormalizedBill, ctx: DetectorContext): RageScore {
  const benchmarks = ctx.benchmarks ?? {};
  let worst: number | null = null;
  for (const line of bill.lineItems) {
    if (!line.code || line.unitPrice === undefined) continue;
    const benchmark = benchmarks[line.code];
    if (!benchmark || benchmark <= 0) continue;
    const multiple = line.unitPrice / benchmark;
    if (worst === null || multiple > worst) worst = multiple;
  }

  if (worst === null) {
    return {
      multiple: null,
      percentile: null,
      headline: 'No benchmark match for these charges — see the findings below.',
    };
  }

  const corpus = ctx.corpusMultiples ?? [];
  let percentile: number | null = null;
  if (corpus.length > 0) {
    const below = corpus.filter((m) => m < worst).length;
    percentile = Math.round((below / corpus.length) * 100);
  }

  const pctText = percentile !== null ? ` — more overpriced than ${percentile}% of bills we've scanned` : '';
  return {
    multiple: worst,
    percentile,
    headline: `This bill is ${worst.toFixed(1)}× the Medicare rate${pctText}.`,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(core): US detector pack registry and Rage Score"
```

---

### Task 10: Extraction schema and prompt

**Files:**
- Create: `src/core/extraction/schema.ts`, `src/core/extraction/prompt.ts`
- Test: `src/core/extraction/schema.test.ts`

**Interfaces:**
- Produces:
  - `parseExtraction(raw: string, market: Market): NormalizedBill` — takes Claude's raw text output (JSON, possibly fenced), validates with zod, converts major→minor units, assigns line ids `li-0…`. Throws `ExtractionError` on invalid payloads.
  - `EXTRACTION_PROMPT: string` — instructs Claude to output only JSON in **major currency units** matching the schema, "extract only what is printed, never infer or invent charges".

- [ ] **Step 1: Write the failing test**

Create `src/core/extraction/schema.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { ExtractionError, parseExtraction } from './schema';

const valid = JSON.stringify({
  docType: 'PROVIDER_BILL',
  provider: 'St. Example Medical Center',
  currency: 'USD',
  isItemized: true,
  statedTotal: 235.5,
  patientResponsibility: null,
  pages: 1,
  lineItems: [
    { description: 'CBC blood test', code: '85025', quantity: 1, unitPrice: 110.5, amount: 110.5, serviceDate: '2026-06-01' },
    { description: 'Office visit', code: '99213', quantity: 1, unitPrice: 125.0, amount: 125.0, serviceDate: '2026-06-01' },
  ],
});

describe('parseExtraction', () => {
  test('parses valid JSON into minor units with generated ids', () => {
    const bill = parseExtraction(valid, 'US');
    expect(bill.market).toBe('US');
    expect(bill.statedTotal).toBe(23550);
    expect(bill.lineItems[0]).toMatchObject({ id: 'li-0', amount: 11050, unitPrice: 11050 });
  });

  test('unwraps markdown fences', () => {
    const fenced = '```json\n' + valid + '\n```';
    expect(parseExtraction(fenced, 'US').lineItems).toHaveLength(2);
  });

  test('rejects invalid payloads with ExtractionError', () => {
    expect(() => parseExtraction('not json at all', 'US')).toThrow(ExtractionError);
    expect(() => parseExtraction(JSON.stringify({ docType: 'PROVIDER_BILL' }), 'US')).toThrow(ExtractionError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` → Expected: FAIL (module not found).

- [ ] **Step 3: Write the implementations**

Create `src/core/extraction/schema.ts`:

```ts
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
```

Create `src/core/extraction/prompt.ts`:

```ts
export const EXTRACTION_PROMPT = `You are a medical billing document extractor.
Look at the attached document image(s) and output ONLY a JSON object — no prose, no markdown fences — with this exact shape:

{
  "docType": "PROVIDER_BILL" | "EOB" | "SETTLEMENT_LETTER",
  "provider": string | null,
  "currency": "USD" | "INR",
  "isItemized": boolean,        // true only if individual charges are listed
  "statedTotal": number | null, // the printed total, in major units (e.g. dollars)
  "patientResponsibility": number | null,
  "pages": number,
  "lineItems": [
    {
      "description": string,
      "code": string | null,     // CPT/HCPCS code ONLY if printed on the document
      "quantity": number,
      "unitPrice": number | null, // major units
      "amount": number,           // line total, major units
      "serviceDate": string | null // ISO yyyy-mm-dd if printed
    }
  ]
}

Rules:
- Extract ONLY what is printed. Never infer, estimate, or invent charges, codes, or dates.
- If the document shows only a balance with no individual charges, set isItemized to false and include the balance as a single line item.
- All money values in major units (dollars/rupees), as printed.`;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(core): extraction schema, validation, and Claude prompt"
```

---

### Task 11: Analyze pipeline + API route

**Files:**
- Create: `src/server/analyze.ts`, `app/api/analyze+api.ts`
- Test: `src/server/analyze.test.ts`

**Interfaces:**
- Consumes: `parseExtraction`, `EXTRACTION_PROMPT`, `usPack`, `runDetectors`, `computeRageScore`, `MEDICARE_SEED`, `CORPUS_SEED_MULTIPLES`.
- Produces:
  - `analyzeBill(images: ScanImage[], market: Market, callModel: CallModel): Promise<AnalyzeResult>` where `ScanImage = { base64: string; mediaType: 'image/jpeg' | 'image/png' }`, `CallModel = (prompt: string, images: ScanImage[]) => Promise<string>`, `AnalyzeResult = { bill: NormalizedBill; findings: Finding[]; rageScore: RageScore }`
  - `POST /api/analyze` accepting `{ market: 'US' | 'IN', images: ScanImage[] }`, returning `AnalyzeResult` as JSON (HTTP 200) or `{ error: string }` (HTTP 400/422/500).

- [ ] **Step 1: Write the failing test**

Create `src/server/analyze.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { analyzeBill } from './analyze';

const modelOutput = JSON.stringify({
  docType: 'PROVIDER_BILL',
  provider: 'St. Example',
  currency: 'USD',
  isItemized: true,
  statedTotal: 231.0,
  patientResponsibility: null,
  pages: 1,
  lineItems: [
    { description: 'CBC blood test', code: '85025', quantity: 1, unitPrice: 110.0, amount: 110.0, serviceDate: '2026-06-01' },
    { description: 'CBC blood test', code: '85025', quantity: 1, unitPrice: 110.0, amount: 110.0, serviceDate: '2026-06-01' },
    { description: 'Urinalysis', code: '81001', quantity: 1, unitPrice: 11.0, amount: 11.0, serviceDate: '2026-06-01' },
  ],
});

const images = [{ base64: 'ZmFrZQ==', mediaType: 'image/jpeg' as const }];

describe('analyzeBill', () => {
  test('runs extraction, detectors, and rage score end to end', async () => {
    const result = await analyzeBill(images, 'US', async () => modelOutput);
    expect(result.bill.lineItems).toHaveLength(3);
    // duplicate CBC ($110 = 10x benchmark) must be caught by both detectors
    const ids = result.findings.map((f) => f.detectorId);
    expect(ids).toContain('us-duplicate-lines');
    expect(ids).toContain('us-benchmark-outlier');
    expect(result.rageScore.multiple).toBe(10);
  });

  test('propagates ExtractionError for garbage model output', async () => {
    await expect(analyzeBill(images, 'US', async () => 'garbage')).rejects.toThrow(
      'Model output was not valid JSON',
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` → Expected: FAIL (module not found).

- [ ] **Step 3: Write the implementation**

Create `src/server/analyze.ts`:

```ts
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

export async function analyzeBill(
  images: ScanImage[],
  market: Market,
  callModel: CallModel,
): Promise<AnalyzeResult> {
  const raw = await callModel(EXTRACTION_PROMPT, images);
  const bill = parseExtraction(raw, market);
  const ctx = { benchmarks: MEDICARE_SEED, corpusMultiples: CORPUS_SEED_MULTIPLES };
  const findings = runDetectors(usPack, bill, ctx);
  const rageScore = computeRageScore(bill, ctx);
  return { bill, findings, rageScore };
}
```

Create `app/api/analyze+api.ts`:

```ts
import Anthropic from '@anthropic-ai/sdk';
import { ExtractionError } from '../../src/core/extraction/schema';
import { analyzeBill, type ScanImage } from '../../src/server/analyze';

const MAX_IMAGES = 8;

const callClaude = async (prompt: string, images: ScanImage[]): Promise<string> => {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const message = await client.messages.create({
    model: 'claude-sonnet-5',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          ...images.map((img) => ({
            type: 'image' as const,
            source: { type: 'base64' as const, media_type: img.mediaType, data: img.base64 },
          })),
          { type: 'text' as const, text: prompt },
        ],
      },
    ],
  });
  const textBlock = message.content.find((b) => b.type === 'text');
  return textBlock && textBlock.type === 'text' ? textBlock.text : '';
};

export async function POST(request: Request): Promise<Response> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'Server missing ANTHROPIC_API_KEY' }, { status: 500 });
  }
  let body: { market?: string; images?: ScanImage[] };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const market = body.market === 'IN' ? 'IN' : 'US';
  const images = (body.images ?? []).slice(0, MAX_IMAGES);
  if (images.length === 0 || images.some((i) => !i.base64 || !i.mediaType)) {
    return Response.json({ error: 'Provide at least one image with base64 and mediaType' }, { status: 400 });
  }
  try {
    const result = await analyzeBill(images, market, callClaude);
    return Response.json(result);
  } catch (error) {
    if (error instanceof ExtractionError) {
      return Response.json(
        { error: 'Could not read this document. Try a sharper, well-lit photo.' },
        { status: 422 },
      );
    }
    console.error('[analyze] failed', error);
    return Response.json({ error: 'Analysis failed. Please try again.' }, { status: 500 });
  }
}
```

Note: Expo API routes require server output — confirm `app.json` has `"web": { "output": "server" }` under `expo`, and add it if missing.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test` → Expected: PASS (all suites).

- [ ] **Step 5: Manual route check**

Create `.env` locally with a real `ANTHROPIC_API_KEY`. Run `npx expo start`, then in another terminal:

```bash
curl -s -X POST http://localhost:8081/api/analyze -H 'Content-Type: application/json' -d '{"images":[]}'
```

Expected: `{"error":"Provide at least one image with base64 and mediaType"}`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(server): analyze pipeline and /api/analyze route"
```

---

### Task 12: Scan screen (camera → analyze)

**Files:**
- Create: `src/app-state/resultStore.ts`, `src/lib/api.ts`
- Modify: `app/index.tsx` (replace placeholder)

**Interfaces:**
- Consumes: `POST /api/analyze` (Task 11), `AnalyzeResult` type.
- Produces: `setResult(r: AnalyzeResult): void`, `getResult(): AnalyzeResult | null` (module store consumed by Task 13's results screen); `apiUrl(path: string): string`.

- [ ] **Step 1: Write the store test**

Create `src/app-state/resultStore.test.ts`:

```ts
import { expect, test } from 'vitest';
import { getResult, setResult } from './resultStore';
import type { AnalyzeResult } from '../server/analyze';

test('stores and returns the last analysis result', () => {
  expect(getResult()).toBeNull();
  const fake = { bill: {}, findings: [], rageScore: { multiple: null, percentile: null, headline: '' } } as unknown as AnalyzeResult;
  setResult(fake);
  expect(getResult()).toBe(fake);
});
```

- [ ] **Step 2: Run test to verify it fails, then implement store + api helper**

Run: `npm test` → Expected: FAIL (module not found). Then create `src/app-state/resultStore.ts`:

```ts
import type { AnalyzeResult } from '../server/analyze';

let last: AnalyzeResult | null = null;

export function setResult(result: AnalyzeResult): void {
  last = result;
}

export function getResult(): AnalyzeResult | null {
  return last;
}
```

Create `src/lib/api.ts`:

```ts
// On web, relative URLs hit the same Expo server. On a phone (Expo Go),
// set EXPO_PUBLIC_API_ORIGIN to http://<your-mac-lan-ip>:8081 in .env.
export function apiUrl(path: string): string {
  const origin = process.env.EXPO_PUBLIC_API_ORIGIN ?? '';
  return `${origin}${path}`;
}
```

Run: `npm test` → Expected: PASS.

- [ ] **Step 3: Build the scan screen**

Replace `app/index.tsx`:

```tsx
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { setResult } from '../src/app-state/resultStore';
import { apiUrl } from '../src/lib/api';
import type { AnalyzeResult, ScanImage } from '../src/server/analyze';

async function pickImages(useCamera: boolean): Promise<ScanImage[]> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.8,
    base64: true,
    allowsMultipleSelection: !useCamera,
  };
  const result = useCamera
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled) return [];
  return result.assets
    .filter((a) => a.base64)
    .map((a) => ({ base64: a.base64 as string, mediaType: 'image/jpeg' as const }));
}

export default function Home() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const scan = async (useCamera: boolean) => {
    if (useCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera access needed', 'Enable camera access to scan your bill.');
        return;
      }
    }
    const images = await pickImages(useCamera);
    if (images.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/analyze'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ market: 'US', images }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Analysis failed');
      setResult(json as AnalyzeResult);
      router.push('/results');
    } catch (e) {
      Alert.alert('Scan failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>BillShield</Text>
      <Text style={styles.subtitle}>
        Medical bills are wrong more often than you think. Snap yours — we'll check it.
      </Text>
      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator size="large" />
          <Text style={styles.busyText}>Reading your bill line by line…</Text>
        </View>
      ) : (
        <>
          <Pressable style={styles.primary} onPress={() => scan(true)}>
            <Text style={styles.primaryText}>📸 Scan a bill</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={() => scan(false)}>
            <Text style={styles.secondaryText}>Choose from photos</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: '#0B0F14' },
  title: { fontSize: 40, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#9AA5B1', textAlign: 'center', marginBottom: 24 },
  primary: { backgroundColor: '#E5484D', borderRadius: 16, padding: 18, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  secondary: { borderColor: '#3A4653', borderWidth: 1, borderRadius: 16, padding: 18, alignItems: 'center' },
  secondaryText: { color: '#C9D3DC', fontSize: 16 },
  busy: { alignItems: 'center', gap: 12 },
  busyText: { color: '#9AA5B1' },
});
```

- [ ] **Step 4: Manual verification**

Run `npx expo start`; open in Expo Go on your phone (with `EXPO_PUBLIC_API_ORIGIN` set to your Mac's LAN IP in `.env`). Tap "Choose from photos", select any bill photo. Expected: spinner → navigates to `/results` (which 404s until Task 13 — the navigation attempt itself is the pass signal, visible as an "Unmatched route" screen).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(app): scan screen with camera/library capture and analyze call"
```

---

### Task 13: Shock screen (results)

**Files:**
- Create: `app/results.tsx`, `src/components/RageScoreBadge.tsx`, `src/components/FindingCard.tsx`
- Test: `src/components/findingPresenter.test.ts`, Create: `src/components/findingPresenter.ts`

**Interfaces:**
- Consumes: `getResult()` from Task 12, `formatMoney`, `Finding`, `RageScore`.
- Produces: `presentFinding(f: Finding): { badge: string; amountLabel: string | null }` (pure presenter, tested); screens are verified manually.

- [ ] **Step 1: Write the presenter test**

Create `src/components/findingPresenter.test.ts`:

```ts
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
```

- [ ] **Step 2: Run test to verify it fails, then implement the presenter**

Run: `npm test` → Expected: FAIL. Then create `src/components/findingPresenter.ts`:

```ts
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
```

Run: `npm test` → Expected: PASS.

- [ ] **Step 3: Build the components and screen**

Create `src/components/RageScoreBadge.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';
import type { RageScore } from '../core/rageScore';

export function RageScoreBadge({ score }: { score: RageScore }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>RAGE SCORE</Text>
      <Text style={styles.value}>{score.multiple !== null ? `${score.multiple.toFixed(1)}×` : '—'}</Text>
      <Text style={styles.headline}>{score.headline}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#1A0E10', borderColor: '#E5484D', borderWidth: 1, borderRadius: 16, padding: 20, alignItems: 'center', gap: 6 },
  label: { color: '#E5484D', fontWeight: '800', letterSpacing: 2, fontSize: 12 },
  value: { color: '#FFFFFF', fontSize: 48, fontWeight: '900' },
  headline: { color: '#C9D3DC', textAlign: 'center' },
});
```

Create `src/components/FindingCard.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';
import type { Finding } from '../core/types';
import { presentFinding } from './findingPresenter';

export function FindingCard({ finding }: { finding: Finding }) {
  const { badge, amountLabel } = presentFinding(finding);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.badge}>{badge}</Text>
        {amountLabel && <Text style={styles.amount}>{amountLabel}</Text>}
      </View>
      <Text style={styles.title}>{finding.title}</Text>
      <Text style={styles.explanation}>{finding.explanation}</Text>
      <Text style={styles.rule}>Rule: {finding.evidence.ruleId} · Confidence: {finding.confidence}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#121820', borderRadius: 12, padding: 16, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  badge: { color: '#C9D3DC', fontWeight: '700' },
  amount: { color: '#E5484D', fontWeight: '900', fontSize: 16 },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  explanation: { color: '#9AA5B1', lineHeight: 20 },
  rule: { color: '#5A6672', fontSize: 11 },
});
```

Create `app/results.tsx`:

```tsx
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { getResult } from '../src/app-state/resultStore';
import { FindingCard } from '../src/components/FindingCard';
import { RageScoreBadge } from '../src/components/RageScoreBadge';
import { formatMoney } from '../src/core/money';

export default function Results() {
  const router = useRouter();
  const result = getResult();

  if (!result) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No scan yet.</Text>
        <Pressable onPress={() => router.replace('/')}>
          <Text style={styles.link}>Scan a bill</Text>
        </Pressable>
      </View>
    );
  }

  const totalSuspicious = result.findings.reduce((acc, f) => acc + (f.estimatedRecoverable ?? 0), 0);

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      data={result.findings}
      keyExtractor={(f, i) => `${f.detectorId}-${i}`}
      ListHeaderComponent={
        <View style={styles.header}>
          <RageScoreBadge score={result.rageScore} />
          <Text style={styles.total}>
            {result.findings.length} finding{result.findings.length === 1 ? '' : 's'}
            {totalSuspicious > 0 ? ` · ${formatMoney(totalSuspicious, result.bill.currency)} worth checking` : ''}
          </Text>
        </View>
      }
      renderItem={({ item }) => <FindingCard finding={item} />}
      ListEmptyComponent={
        <Text style={styles.clean}>No red flags found. That's genuinely good news.</Text>
      }
      ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: '#0B0F14' },
  content: { padding: 16, gap: 0, paddingBottom: 48 },
  header: { gap: 12, marginBottom: 16 },
  total: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  clean: { color: '#9AA5B1', textAlign: 'center', marginTop: 24 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#0B0F14' },
  emptyText: { color: '#9AA5B1' },
  link: { color: '#E5484D', fontWeight: '700' },
});
```

- [ ] **Step 4: End-to-end manual verification (the real gate)**

1. `npx expo start`, open on phone via Expo Go.
2. Photograph a real medical bill (or display `https://example` sample bill image on screen and photograph it; any printed itemized invoice works for mechanics).
3. Expected: spinner → shock screen shows Rage Score card, findings list with badges/amounts, evidence rule ids visible.
4. Also verify the empty state by opening `/results` fresh after app reload.

- [ ] **Step 5: Run full test suite and commit**

Run: `npm test` → Expected: all suites PASS.

```bash
git add -A
git commit -m "feat(app): shock screen with rage score and findings feed"
```

---

### Task 14: Fixture library + README

**Files:**
- Create: `fixtures/README.md`, `README.md` (project root)

**Interfaces:**
- Produces: documented workflow for adding real bill photos to `fixtures/` (git-ignored images, tracked expected-findings JSON) — feeds detector tuning from here on.

- [ ] **Step 1: Create the fixture library structure**

Create `fixtures/README.md`:

```markdown
# Fixture Library

Real bill/EOB photos used to tune extraction and detectors. **Images are
git-ignored** (they contain PII); expected-output JSON files are tracked.

Layout:
- `fixtures/us/<slug>/photo-1.jpg …` — the document photos (ignored)
- `fixtures/us/<slug>/expected.json` — hand-verified expected findings:
  `{ "detectorIds": ["us-duplicate-lines"], "minRecoverable": 4500 }`

Workflow: scan the photo through the app (or POST to /api/analyze), review
the result by hand, record what SHOULD be found in expected.json. Every
detector change gets sanity-checked against this library before release.

First India fixtures (for Plan 3): the founder's own Aditya Birla policy
schedule + maternity claim settlement letter.
```

Add to `.gitignore`:

```
fixtures/**/*.jpg
fixtures/**/*.jpeg
fixtures/**/*.png
fixtures/**/*.pdf
```

- [ ] **Step 2: Write the project README**

Create `README.md`:

```markdown
# BillShield

Snap a medical bill. Catch the overcharge.

## Stack
Expo (React Native + Expo Router API routes) · TypeScript · Claude vision
(`claude-sonnet-5`) · deterministic detector engine · vitest.

## Run
1. `npm install`
2. Copy `.env.example` → `.env`; set `ANTHROPIC_API_KEY` and
   `EXPO_PUBLIC_API_ORIGIN` (your machine's LAN IP + `:8081` for phone testing).
3. `npx expo start` — scan the QR with Expo Go.

## Test
`npm test` — pure-core logic (detectors, rage score, extraction parsing,
analyze pipeline) runs in vitest with zero React Native dependencies.

## Design docs
- Spec: `docs/superpowers/specs/2026-07-13-billshield-design.md`
- This plan: `docs/superpowers/plans/2026-07-13-billshield-phase1-core.md`

## Guardrails
- Detectors are deterministic; the LLM only extracts and explains — it never
  invents a finding.
- All money is integer minor units.
- Benchmark copy says "above typical Medicare rates" — never accusations.
```

- [ ] **Step 3: Verify and commit**

Run: `npm test` → Expected: PASS (nothing broken).

```bash
git add -A
git commit -m "docs: fixture library workflow and project README"
```

---

## Self-Review Notes

- **Spec coverage (Plan 1 scope):** camera flow ✅ (T12), Claude vision extraction ✅ (T10–11), US detectors 5/7 — preventive-$0 and No-Surprises flags need EOB/insurance context that arrives with Supabase persistence in Plan 2; duplicates ✅, math ✅, non-itemized ✅, benchmark >3× ✅, unbundling ✅. Rage Score ✅ (T9, seeded percentiles per spec). Shock screen ✅ (T13). Paywall/share/Hall of Shame/push/India pack → Plans 2–3 by design.
- **Type consistency:** `Finding.evidence.ruleId`/`lineItemIds` used identically in T5–T8 and rendered in T13; `AnalyzeResult` produced in T11 and consumed in T12–13; money always minor-unit integers via `toMinorUnits`.
- **Placeholder scan:** all steps carry complete code; the two acknowledged seed tables (Medicare rates, corpus multiples) are real usable values marked for replacement with generated data in Plan 2 — that is a scoped decision, not a placeholder.
