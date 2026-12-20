# Wayline

**Find people travelling your way.**

Wayline helps travellers find others who share part of a multi-leg trip — even when their starting city or final destination is different — and surfaces practical, time-filtered tips at stops along the way.

- **Live App:** https://main.d255h2qrh87g0a.amplifyapp.com
- **API Docs:** https://yw5v7xftcc.execute-api.ap-south-1.amazonaws.com/docs
- **Built for:** Winter Hacks 2026 (WeMakeDevs × AWS Builder Center)

---

## The problem

Most travel apps only match people who have the **exact same start and end cities**. In real life, you often share the same flight, train, or bus leg with someone going to a completely different final stop.

Otherwise, you end up posting in WhatsApp, Telegram, or Reddit groups — where phone numbers are visible to everyone and station tips get buried.

## The solution

Wayline breaks trips into **individual legs** and matches people who share **part of the route** around the same time.

For example, someone going **Hyderabad → Kochi → Kollam** and someone going **Hyderabad → Kochi → Oachira** both share the Hyderabad → Kochi leg and the Kochi transfer window, so Wayline matches them there.

Your real name and contact details stay hidden behind an anonymous `@tag` until **both** people accept.

## Features

- **Add your trip (`/plan`):** Enter flight, train, bus, auto, or cab legs and see who shares part of your route. Adjust time flexibility, fare limit, group size, or add a delay (`+15m` / `+30m`) to re-check matches.
- **Clear match scores:** Every match shows a simple 100-point breakdown (route overlap, timing, transport mode, and shared stop) so you know *why* it matched.
- **Privacy by default (`/connections`, `/profile`):** Everyone uses an editable `@tag` (like `@blue_elephant`). Contact details unlock only after both people accept. You can accept, save for later, decline, withdraw, disconnect, or block anytime.
- **Encrypted chat:** Once both people accept, chat uses browser-side `ECDH P-256 + AES-GCM` encryption so the server only stores ciphertext.
- **Travel tips & nearby places (`/hubs`):** Find food, waiting, charging, and transit tips filtered by stop, time needed, and a **1–25 km radius** — alongside nearby places from OpenStreetMap.
- **Trip status link (`/safety/:shareId`):** Share a 24-hour view-only route link with friends or family.
- **18+ only:** Date-of-birth check once at signup (email or first-time Google sign-in).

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

- [docs/problem-and-research.md](docs/problem-and-research.md) — Problem statement, existing tools compared, early trade-offs, and key design decisions.
- [docs/architecture.md](docs/architecture.md) — System layout, DynamoDB vs. SQLite storage, and architectural boundaries.
- [docs/api-contracts.md](docs/api-contracts.md) — Auth, trip, matching, connection, E2EE key exchange, and nearby-hub endpoints.
- [docs/matching-and-privacy.md](docs/matching-and-privacy.md) — Partial-route matching, mutual-consent privacy lock, client-side E2EE (`ECDH P-256 + AES-GCM`), and AWS safeguards.
- [docs/roadmap-and-testing.md](docs/roadmap-and-testing.md) — Test results, reliability and security improvements, and roadmap.
- [docs/submission.md](docs/submission.md) — Project overview and feature summary for Winter Hacks 2026.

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
