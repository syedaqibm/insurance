# BillShield — Design Spec

**Date:** 2026-07-13
**Status:** Approved design, pre-implementation
**Working name:** BillShield (placeholder)

## One-liner

Your insurance is wrong more often than you think. We catch it.

Snap a medical bill (US) or a hospital bill + claim settlement letter (India) and get every error, overcharge, and illegitimate deduction flagged in 30 seconds — with the exact script and letter to fight it.

## Why this, why now

- Up to ~80% of US medical bills contain errors; in India, insurers routinely make claim deductions (non-payable items, proportionate room-rent cuts) that violate their own policy wording and IRDAI rules. Consumers can't read these documents; LLMs can.
- The origin story: this product's India detector pack was reverse-engineered from a real 56-page Aditya Birla Activ One policy analysis session — newborn addition rules, Annexure I–IV non-payable lists, the 15-day settlement + bank-rate+2% penalty clause nobody claims.
- Business model target: the "insanely simple app" consumer-subscription playbook (camera → instant AI shock moment → impulse paywall → organic short-form marketing from day one), staged toward a defensible continuous-audit agent.

## Markets

US (primary revenue) and India (founder's home market, faster testing, viral content). Market-agnostic core; per-country **detector packs**.

## Product phases

### Phase 1 — Snap-a-bill (build weeks 1–3, launch week 4)

**Flow:** camera (multi-page) → Claude vision extraction (line items, codes, amounts, provider, dates) → deterministic detector pass → **shock screen** (bill rendered with red flags + total suspicious amount) → paywall → full details + dispute kit + follow-up reminders.

**US detector pack (v1):**
1. Duplicate line items / duplicate claims
2. Math errors (line items vs totals)
3. Unbundling of procedure codes commonly billed together
4. Price outliers vs Medicare fee schedule benchmark (public CMS data; flag at >3× Medicare rate, severity scales with multiple)
5. Facility fees and junk charges
6. No Surprises Act balance-billing red flags (emergency / out-of-network at in-network facility)
7. Non-itemized bill → "demand the itemized bill" script (default finding; near-universal, zero-cost)

**India detector pack (v1, week 4–5):**
1. Claim-deduction audit: settlement letter deductions vs IRDAI standardized non-payable lists (Annexure I–IV); items that must be subsumed into room/procedure charges but were deducted from the patient
2. Proportionate room-rent deduction applied where the policy has no room-rent cap
3. Claim Protect / non-medical-expense-waiver rider present but consumables still deducted
4. Settlement-delay penalty: >15 days from claim submission → insurer owes bank rate + 2% interest (dates in, rupees out)
5. Dispute artifacts: pre-filled GRO complaint email → Bima Bharosa escalation → Ombudsman letter (the IRDAI escalation ladder)

**Inputs by market:** US — provider bill and/or EOB photos. India — hospital bill + insurer claim settlement letter photos; optional policy schedule upload to detect rider-specific wrongful deductions.

**Paywall:** free tier shows flag count + total suspicious amount. US: $6.99/wk (3-day trial) or $39.99/yr. India: ₹149 per bill audit (UPI) or ₹499/yr. RevenueCat.

**Built-in marketing engine:** every result screen generates an anonymized shareable card (provider stripped, absurd charge circled). Scan-time consent prompt ("help expose crazy medical bills?") feeds a daily short-form content pipeline (TikTok/Reels/Shorts; India: also Twitter/X outrage genre). Organic content from day one is the growth strategy, not an afterthought. Growth is creator-driven, not user-share-driven — daily content production for the first 90 days is a launch commitment, not an option.

**Rage Score™:** every scan produces an instant shareable stat — e.g., "This bill is 11× the Medicare rate — more overpriced than 97% of bills we've scanned." Computed at scan time (benchmark multiple + percentile vs the scan corpus; seeded percentiles from the fixture library until corpus is large enough). Available immediately — no waiting on dispute outcomes — and is the default share-card headline.

**Hall of Shame:** public, anonymized, opt-in feed of the most absurd charges scanned (charge description, amount, benchmark multiple, state/region — provider and patient identifiers stripped). Turns the app into a browsable content destination between billing events and gives creators/press an endless citable source. Moderated queue before anything goes public.

### Phase 2 — Money-finder agent (months 2–4, gated on Phase 1 metrics; US-only initially)

Connect your insurer → continuous automatic audit. Same brand, upsell on every Phase 1 result screen.

- **Rails:** Flexpa Link SDK (Plaid-style consent) → CMS Patient Access API FHIR resources: `ExplanationOfBenefit`, `Coverage`, `Patient`. Test mode for dev; production requires Flexpa commercial agreement (start conversation during Phase 1).
- **Pipeline:** normalize FHIR → rebuild accumulators (deductible / OOP-max per plan year) → deterministic detectors (preventive care billed with cost-share vs ACA $0 list; accumulator breach; in-network processed as out-of-network; duplicates; copay contradictions) → Claude enrichment (explanations, dispute drafts) → findings + push.
- **Notifications:** new finding; appeal deadline countdown (30/7 days); monthly "N claims checked, all clean" heartbeat.
- India has no FHIR/Flexpa equivalent — India stays snap-based until rails exist.

**Phase 1 → 2 gate (decide by week 8):** ≥1,000 scans, ≥3% scan→paid conversion, organic content demonstrably pulling installs. Miss → iterate detectors/hook, don't build Phase 2 infra.

## Architecture

- **App:** Expo (React Native, TypeScript), Expo Router, Expo Notifications, RevenueCat.
- **Backend:** Supabase (Postgres + RLS, Auth, Storage) + small Node worker (Inngest or Supabase cron/queue) for scan jobs and Phase 2 sync.
- **AI:** Claude API (`claude-sonnet-5`): vision extraction of bills/EOBs/settlement letters; explanation and dispute-letter drafting. All dollar/rupee claims come from deterministic detector code; the LLM never invents a finding.
- **Detector engine:** pure functions over normalized claim/bill structures; each detector independently testable against fixture documents; detectors belong to country packs; every finding stores its evidence (source lines + rule id).

### Data model (shared across phases)

- `users` — auth, market (US/IN), locale
- `scans` — uploaded document images, type (bill / EOB / settlement letter / policy schedule), extraction JSON
- `connections` (Phase 2) — payer, encrypted Flexpa token, sync cursor, status
- `claims` (Phase 2) — normalized EOB: service date, provider+NPI, network flag, CPT/HCPCS, billed/allowed/paid/patient-responsibility, adjustment codes, plan year
- `coverages` — plan metadata: deductible, OOP max, copays (US); riders, room-rent terms, SI (India)
- `findings` — detector id, country pack, linked scan/claims, estimated recoverable amount + currency, confidence, evidence, status (`new → viewed → disputed → recovered/dismissed`), deadline date
- `scans` additionally store: rage score (benchmark multiple + corpus percentile), hall-of-shame opt-in flag, anonymized public excerpt (moderation status: `pending → approved/rejected`)
- `disputes` — generated artifact (letter / script / GRO email / ombudsman letter), sent date, outcome

## App screens (Phase 1: seven)

1. Onboarding (3 swipes; market auto-detect with override; sign-in at moment of first scan)
2. Camera/scan (multi-page, doc-type hints per market)
3. Analyzing (live progress with visible work)
4. Shock screen / findings feed (headline: total suspicious amount; per-finding cards with confidence + severity)
5. Finding detail (evidence view; paywall for full detail)
6. Dispute composer (editable Claude draft; copy/share/PDF; "mark as sent" tracker; India: escalation ladder stages)
7. Settings (subscriptions, notification prefs, delete-everything button — real deletion)
8. Hall of Shame (public feed tab; browsable without an account; each entry deep-links to "check your own bill")

## Compliance & trust guardrails

- We draft; the user sends. Keeps v1 out of authorized-representative / public-adjuster territory (US) and out of regulated-intermediary territory (India).
- Not a HIPAA covered entity (user-provided documents; Phase 2 data via user's own access right through Flexpa consent) — but behave as if: encryption at rest, US-region hosting for US users, no data resale, FTC Health Breach Notification Rule readiness, plain-English privacy policy.
- Every artifact: "generated for your review — not legal or medical advice."
- India: complaint drafts reference IRDAI regs/policy clauses verbatim; no fee-for-recovery model (subscription/per-scan only) to stay clear of claims-consultancy regulation.
- Share cards strip provider and patient identifiers; sharing is opt-in at scan time.
- Hall of Shame entries are anonymized (no provider names, no patient data, region-level location only) and pass a moderation queue before publication; users can retract their entries anytime and retraction deletes the public record.
- Rage Score copy says "compared to Medicare rates / bills we've scanned" — a statistical comparison, never an accusation of fraud or illegality.

## Build plan (Phase 1)

- **W1:** Expo skeleton + Supabase + camera flow + Claude vision extraction into `scans`; fixture library (≥20 real US bills/EOBs, ≥10 India bills + settlement letters — founder's own Aditya Birla maternity claim is India test case #1)
- **W2:** US detector pack + shock screen (incl. Rage Score) + findings/detail screens with evidence rendering
- **W3:** Dispute composer, paywall (RevenueCat), share-card generator, Hall of Shame feed + moderation queue, push; TestFlight/Play beta
- **W4:** Launch US + content engine live (daily shorts); begin India pack
- **W5:** India pack + UPI per-scan pricing; India beta
- **W6–8:** Iterate on conversion; measure Phase 1 gate; open Flexpa conversation

## Success metrics

- Phase 1 gate (week 8): ≥1,000 scans; ≥3% scan→paid; organic installs attributable to content
- Quality bar: zero hallucinated findings — every flagged amount traces to a deterministic rule + visible evidence; detector precision reviewed on every fixture before each release
- Phase 2 (if built): ≥60% connection completion; ≥40% of connected users get ≥1 finding; ≥5 paying agent subscribers in beta

## Risks

- **Copycats:** the app is simple by design. Moat = speed, daily content engine, growing fixture library sharpening detectors, and Phase 2 infrastructure copycats won't build.
- **Extraction quality on bad photos:** mitigate with multi-page capture UX, re-shoot prompts, and "confidence: verify manually" downgrades instead of wrong findings.
- **US benchmark disputes:** Medicare-multiple flags are directional, not legal claims — copy must say "significantly above typical rates," never "illegal."
- **India ARPU:** low willingness-to-pay is offset by per-scan UPI pricing and virality; India's role is testing ground + content engine as much as revenue.
- **Flexpa dependency (Phase 2):** commercial agreement required; start early; Phase 2 is gated so no sunk cost if it stalls.
