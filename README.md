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

## How it's built (AWS)

```text
Browser
  │
  ▼
AWS Amplify Hosting (React website)
  │
  ▼
Amazon API Gateway (receives API requests, limits traffic)
  │
  ▼
AWS Lambda (Python + FastAPI backend)
  ├── Compares trip legs and scores matches
  ├── Handles sign-in, passwords, and sessions
  └── Hides personal details until both people accept
  │
  ▼
Amazon DynamoDB (stores trips, users, connections, and tips)
```

---

## Local setup

```powershell
# 1. Backend (uses local SQLite when running on your computer)
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m uvicorn handlers.local_api:app --host 127.0.0.1 --port 8002

# 2. Frontend
cd frontend
npm install
npm run dev
```

---

## Docs

- [docs/problem-and-research.md](docs/problem-and-research.md) — Why we built this, other apps compared, and early decisions.
- [docs/architecture.md](docs/architecture.md) — How the frontend, backend, and database fit together.
- [docs/api-contracts.md](docs/api-contracts.md) — All backend API routes.
- [docs/matching-and-privacy.md](docs/matching-and-privacy.md) — How trip matching, privacy lock, and encrypted chat work.
- [docs/roadmap-and-testing.md](docs/roadmap-and-testing.md) — Tests run, fixes made, and what's next.
- [docs/submission.md](docs/submission.md) — Short project summary for Winter Hacks 2026.

---

## Testing

- **Backend:** 16/16 automated tests pass (`pytest -v`), covering sign-in, 18+ age check, privacy rules, encrypted chat key exchange, nearby places fallback, tip checks, 2,000 random match tests, and a 500-trip speed test.
- **Frontend:** Type check passes, `oxlint` has 0 errors (15 warnings), and `npm audit` shows 0 vulnerabilities.
- **GitHub Actions:** Runs tests, type check, lint, security check, and build on every push to `main`.

---

## Tech stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Three.js, COBE, Vanta.js, GSAP, Lenis, Lucide Icons, self-hosted `Manrope` and `JetBrains Mono`, browser Web Crypto API (for encrypted chat).
- **Backend & AWS:** Python 3.13, FastAPI, Pydantic, Mangum, Boto3, Pytest, AWS Amplify, API Gateway, Lambda, DynamoDB, Google Sign-In, OpenStreetMap Overpass API.

---

## What's next

- Speed up DynamoDB lookups by adding indexes instead of scanning full tables.
- Store chat encryption keys in `IndexedDB` instead of `localStorage` and add CSP headers.
- Focus on busy college and commuter routes first so new users find real matches faster.
- Add optional college/work email and phone OTP badges without showing real names before acceptance.
- Pull live train/flight/bus schedules and delays instead of typing them manually.
