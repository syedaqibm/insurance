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
