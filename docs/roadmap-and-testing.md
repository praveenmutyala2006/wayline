# Testing, Audit Notes & Roadmap

What we actually tested, what we fixed after auditing the app, and what we'd build next.

## Verified Checks

- **Backend (`pytest -v`):** **16/16 passed** (`backend/tests/`):
  - Auth & unauthenticated `401` guards
  - 18+ DOB enforcement on email signup and first-time Google sign-in
  - Returning Google sign-in without re-asking DOB or `@tag`
  - Unique `@tag` enforcement and profile updates
  - IDOR checks on private journeys and connections
  - Mutual-consent privacy lock, disconnect revocation, and block enforcement
  - E2EE public key exchange (`403` before accept, `200` after accept) and `/hubs/nearby` fallback
  - Tip gibberish validation and dislike auto-hide
  - Multi-leg matching rules (same/different modes, opposite directions, incompatible timings, cancelled trips)
  - 2,000 randomized matching-invariant checks + 500-candidate scale test
- **Frontend:**
  - `npx tsc -b --noEmit` — exit `0`
  - `npm run lint` (`oxlint`) — `0` errors, `15` warnings (`set-state-in-effect` and 2 `exhaustive-deps`)
  - `npm audit --audit-level=moderate` — `0` vulnerabilities
- **Live AWS Checks (`ap-south-1`):**
  - `GET /journeys`, `/connections`, `/auth/me` (unauth) → `401`
  - CORS echoes `https://main.d255h2qrh87g0a.amplifyapp.com` and blocks arbitrary origins
  - `GET /hubs/nearby?hub=delhi&radiusKm=5` (cold) → `200` in `678 ms` (down from `4073 ms` before tuning Overpass timeout)
  - Live Amplify page title verified: `Wayline - Find People Travelling Your Way`

## Fixes Made During Pre-Release Audit

- Restricted API Gateway CORS from `*` to the Amplify origin and `localhost:5173`.
- Enabled API Gateway stage throttling (`40` burst / `20` req/s).
- Split `backend/requirements-dev.txt` from runtime `backend/requirements.txt` and cleaned `wayline.db` + `pytest` out of the Lambda package (`24.37 MB` → `23.75 MB`).
- Lowered Overpass API timeout from `3.5s` to `1.5s` so `/hubs/nearby` falls back quickly when Overpass is slow.
- Added GitHub Actions CI (`.github/workflows/ci.yml`) running `pytest`, `tsc`, `oxlint`, `npm audit`, and `vite build`.
- Removed unused `@fontsource/geist-mono` and `@fontsource/newsreader` packages and moved `@types/three` to `devDependencies`.

## Tools Not Run Locally

These weren't installed on this machine, so they were **not** run: `gitleaks`, `semgrep`, `k6`, `OWASP ZAP`, `Playwright` CLI, `Lighthouse` CLI, and `sam` CLI.

## Known Limitations & What's Next

1. **DynamoDB GSIs:** `dynamo_store.py` currently uses `.scan()` for several lookups (`19` total). Fine for hackathon/beta data, but before scaling we should add GSIs for `userId`, `publicHandle`, `parentConnId`, and `tipId`.
2. **E2EE key storage:** Private keys live in `localStorage` right now (single-device only; clearing storage loses access to older encrypted messages). Moving to non-extractable `IndexedDB` `CryptoKey` + adding CSP headers via Amplify `customHttp.yml` is next.
3. **Cold-start liquidity:** Launch corridor by corridor (dense university & commuter routes) rather than trying to cover every route globally on day one.
4. **Trust badges:** Add optional verified `.edu`/work email badges and phone OTP verification without exposing real names before acceptance.
5. **Live transit schedules:** Plug in GTFS / rail / flight status APIs so service numbers and delays auto-fill instead of manual entry.
6. **Frontend bundle splitting:** Split heavy 3D libraries (`three`, `cobe`, `vanta`) into lazy routes to shrink the `1.4 MB` (`401 KB` gzip) main JS chunk.
7. **Lint cleanup:** Resolve the remaining `oxlint` warnings and 3 silent `.catch(() => {})` handlers.
