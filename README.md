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
