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

## Testing

- **Backend (`pytest`):** 15/15 tests passing — covering auth, 18+ DOB gates, IDOR & block enforcement, mutual-consent privacy lock, tip validation & auto-hide, and 2,000-iteration randomized matching + 500-candidate scale benchmarks.
- **Frontend:** `oxlint` (0 errors) and `tsc -b && vite build` clean.

---

## Tech stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Lenis, GSAP, Three.js, COBE, Vanta.js, Lucide Icons, self-hosted `Manrope` and `JetBrains Mono`, Web Crypto API (ECDH P-256 + AES-GCM).
- **Backend & Cloud:** Python 3.13, FastAPI, Pydantic, Mangum, Boto3, Pytest, AWS SAM, API Gateway, Lambda, DynamoDB, Amplify Hosting, OpenStreetMap Overpass API.

---

## Production Roadmap

- **Cold-Start & Single-Player Utility:** Wayline delivers immediate value even with zero matches via radius-based transfer hub guides, OpenStreetMap nearby places, and delay re-matching, while targeting high-density university and commuter corridors first to build route liquidity.
- **Trust & Verification Beyond Self-Attestation:** Next milestone adds optional verified `.edu` / corporate email badges, phone OTP verification, and live station check-ins without exposing personal names or numbers prior to mutual consent.
- **Real-Time Transit Schedules:** Integrate live rail/flight/bus feed APIs (e.g., GTFS / aviation & rail status feeds) so service numbers and delay adjustments auto-populate instead of relying on manual entry.
