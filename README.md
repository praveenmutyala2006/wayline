# Wayline

**Find people travelling your way. Make every connection easier.**

> A multi-modal travel coordination platform that helps travellers discover others sharing overlapping segments of their journey and access context-aware, time-filtered tips at transfer points.

- **Live App (AWS Amplify):** https://main.d255h2qrh87g0a.amplifyapp.com
- **Live API (Amazon API Gateway + Lambda):** https://yw5v7xftcc.execute-api.ap-south-1.amazonaws.com
- **Built for:** Winter Hacks 2026 (WeMakeDevs × AWS Builder Center)

---

## Why Wayline?

Most travel apps only match identical origins and final destinations. In reality, intercity commuters, solo travellers, students, and holiday travellers frequently share the **middle legs** of a multi-modal trip—such as a flight, train, or highway corridor—even when they start or end in different cities.

For example, one traveller going **Hyderabad → Kochi → Kayamkulam → Amritapuri** and another going **Hyderabad → Kochi → Oachira** share both the flight and the onward rail leg, plus a transfer window in Kochi.

### How It Works

1. **Bias-Free `@tag` Profile:** Sign up with a unique `@handle` and 18+ age verification. Wayline intentionally excludes public karma scores, likes/dislikes, and profile photos to prevent appearance bias and rating abuse.
2. **3D Globe & Masked `50km` Pinpoint:** Pinpoint your nearest transit hub on an interactive 3D globe inside a `50km` masked radius—exact coordinates are never broadcast publicly.
3. **Deterministic 100-Point Leg Matching:** Compares journeys leg by leg (`Flight`, `Train`, `Bus`, `Auto`, `Cab`) with explainable scoring:
   - **Route overlap (45 pts):** Shared directed corridor segments.
   - **Time fit (25 pts):** Compatible departure/arrival windows (with live `+15m` / `+30m` delay simulation).
   - **Same mode (15 pts):** Never merges different transport modes into one leg.
   - **Transfer fit (15 pts):** Shared transfer hubs and layover-filtered local tips.
4. **3-Way Handshake & Negotiation Chat:** Receivers can **Accept**, **Queue**, or **Reject** requests. In-app negotiation chat and contact handles unlock only after mutual acceptance.
5. **Family Safety Corridor (`/safety/:shareId`):** Generate a read-only corridor checkpoint link to share with trusted friends or family.

---

## AWS Serverless Architecture

```text
User Browser
  │
  ▼
AWS Amplify Hosting (React + TypeScript + Vite · Primer Light/Dark UI)
  │
  ▼
Amazon API Gateway (HTTP API v2)
  │
  ▼
AWS Lambda (Python 3.13 + FastAPI + Mangum)
  ├── Deterministic Multi-Leg Matching Engine
  ├── PBKDF2-SHA256 Auth & Stateless HMAC-SHA256 Tokens
  └── IDOR Guards & Mutual-Consent Privacy Lock
  │
  ▼
Amazon DynamoDB (PAY_PER_REQUEST · JourneysTable, ConnectionsTable, TipsTable)
```

---

## Local Development

```powershell
# 1. Backend API (FastAPI + SQLite, port 8002)
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest tests/ -v
.\.venv\Scripts\python.exe -m uvicorn handlers.local_api:app --host 127.0.0.1 --port 8002

# 2. Frontend (Vite, port 5174)
cd frontend
npm install
npm run dev
```

---

## AWS Deployment (`ap-south-1`)

```powershell
# Deploy API Gateway + Lambda + DynamoDB
cd infrastructure
sam build
sam deploy --guided

# Seed DynamoDB demo corridors & transfer tips
cd ../backend
python scripts/seed_dynamo.py
```

---

## Tech Stack & Credits

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Lenis, GSAP, Motion, Three.js, COBE, Vanta.js, Lucide Icons, self-hosted `Manrope` & `JetBrains Mono`.
- **Backend & Cloud:** Python 3.13, FastAPI, Mangum, Pydantic, Boto3, Pytest (`13/13` passing, including 2,500+ randomized/scale tests), AWS SAM, API Gateway, Lambda, DynamoDB, Amplify Hosting.
- **AI Tooling Disclosure:** Built with Antigravity and reviewed with CodeRabbit.
