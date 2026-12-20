# Wayline

**Find people travelling your way.**

Wayline helps travellers find others who share part of a multi-leg trip — even when their starting city or final destination is different — and surfaces practical, time-filtered tips at stops along the way.

- **Live App:** https://main.d255h2qrh87g0a.amplifyapp.com
- **API:** https://yw5v7xftcc.execute-api.ap-south-1.amazonaws.com
- **Built for:** Winter Hacks 2026 (WeMakeDevs × AWS Builder Center)

---

## What it does

Most travel platforms only match identical start and end cities. In practice, people often share the same flight, train, or highway stretch while heading to different final stops.

For example, one person travelling **Hyderabad → Kochi → Kayamkulam → Kollam** and another travelling **Hyderabad → Kochi → Kayamkulam → Oachira** share both the flight and the train leg, plus a transfer window in Kochi.

### Core features

- **My trips (`/plan`):** Add individual travel legs (`Flight`, `Train`, `Bus`, `Auto`, `Cab`), adjust **Time flexibility** (`±15m` to `±90m`), **Max shared fare**, **Group size**, and simulate `+15m` / `+30m` delays to see who still overlaps.
- **Explainable matching (100-point score):** Every match shows why it fits:
  - **Route overlap (45 pts):** Shared directed legs along the same corridor.
  - **Time match (25 pts):** Compatible departure windows.
  - **Transport mode (15 pts):** Flights, trains, and road legs are scored separately and never merged.
  - **Transfer point (15 pts):** Shared transfer stops and layover windows.
- **Travel tips (`/hubs`):** Filter local food, charging, waiting, and transit tips by stop, category, and available layover minutes, clearly separated from official external transit links. Gibberish submissions are blocked, and tips flagged by the community (>60% of helpful votes) are automatically hidden.
- **Connections & privacy (`/connections`, `/profile`):**
  - Public results show only playful pseudonyms (`@blue_elephant`, `@pink_panther`) — never real names or contact details.
  - Receivers can **Accept**, **Save for later**, **Decline**, or **Block** incoming requests; senders can **Withdraw** outgoing requests.
  - Full names, contact handles, and in-app chat unlock only after both people accept.
  - **Share trip status (`/safety/:shareId`):** Generate a 24-hour, view-only route link for friends or family.
  - **18+ only:** Verified by Date of Birth on signup and Google sign-in.

---

## Architecture (AWS)

```text
Browser
  │
  ▼
AWS Amplify Hosting (React + TypeScript + Vite)
  │
  ▼
Amazon API Gateway (HTTP API v2)
  │
  ▼
AWS Lambda (Python 3.13 + FastAPI + Mangum)
  ├── Deterministic leg-by-leg matching engine
  ├── PBKDF2-SHA256 auth + HMAC-SHA256 session tokens
  └── Ownership, block, and mutual-consent checks
  │
  ▼
Amazon DynamoDB (PAY_PER_REQUEST · JourneysTable, ConnectionsTable, TipsTable)
```

---

## Local development

```powershell
# 1. Backend API (FastAPI + SQLite on port 8002)
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m uvicorn handlers.local_api:app --host 127.0.0.1 --port 8002

# 2. Frontend (Vite on port 5174)
cd frontend
npm install
npm run dev
```

---

## Documentation

Written in a straightforward, decision-first style so anyone reviewing the repo can follow what we built, what we ruled out, and what's next:

- [docs/problem-and-research.md](docs/problem-and-research.md) — Where the idea came from, existing tools compared, loopholes spotted early (privacy, why we skipped karma/ratings, cold start, fake tips), and what we decided.
- [docs/architecture.md](docs/architecture.md) — System layout, DynamoDB vs. SQLite storage, and boundaries that matter.
- [docs/api-contracts.md](docs/api-contracts.md) — All auth, trip, matching, connection, E2EE key exchange, and nearby-hub endpoints.
- [docs/matching-and-privacy.md](docs/matching-and-privacy.md) — Partial-route matching, mutual-consent identity lock, client-side E2EE (`ECDH P-256 + AES-GCM`), and AWS safeguards.
- [docs/roadmap-and-testing.md](docs/roadmap-and-testing.md) — Verified checks, pre-release audit fixes, tools not run locally, and known limitations / next steps.
- [docs/submission.md](docs/submission.md) — Copy-paste ready hackathon submission writeup and 2-minute demo walkthrough.

---

## Testing

- **Backend (`pytest -v`):** 16/16 tests passing — covering auth, 18+ DOB gates, returning Google sign-in, IDOR & block enforcement, mutual-consent privacy lock, E2EE key exchange, `/hubs/nearby` fallback, tip validation & auto-hide, and 2,000-iteration randomized matching + 500-candidate scale benchmarks.
- **Frontend:** `oxlint` (0 errors, 15 warnings), `tsc -b --noEmit` (exit `0`), and `npm audit` (0 vulnerabilities).
- **CI:** `.github/workflows/ci.yml` runs backend tests and frontend type check / lint / audit / build on every push and PR to `main`.

---

## Tech stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Lenis, GSAP, Three.js, COBE, Vanta.js, Lucide Icons, self-hosted `Manrope` and `JetBrains Mono`, Web Crypto API (ECDH P-256 + AES-GCM).
- **Backend & Cloud:** Python 3.13, FastAPI, Pydantic, Mangum, Boto3, Pytest, AWS SAM, API Gateway (CORS restricted + throttling), Lambda, DynamoDB, Amplify Hosting, OpenStreetMap Overpass API.

---

## What's Next

See [docs/roadmap-and-testing.md](docs/roadmap-and-testing.md) for the full list. Main priorities after the hackathon:
- Replace remaining DynamoDB `.scan()` calls with GSIs before scaling up.
- Move E2EE private keys from `localStorage` to non-extractable `IndexedDB` `CryptoKey` and add CSP headers.
- Launch corridor-by-corridor (university & commuter routes) to solve cold-start liquidity.
- Add optional `.edu` / work email and phone OTP verification badges without exposing names before acceptance.
- Connect live GTFS / rail / flight schedule feeds so service numbers and delays auto-fill.
